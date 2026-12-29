/* Compartir manualmente desde cualquier capacidad del Centro de Activación.
 * No publica recursos privados. La API de WhatsApp está limitada a la prueba autorizada. */
const AC_SHARE_CHANNELS={
 whatsapp:{label:'WhatsApp',home:'https://wa.me/'},
 teams:{label:'Microsoft Teams',home:'https://teams.microsoft.com/'},
 outlook:{label:'Outlook',home:'https://outlook.office.com/mail/deeplink/compose'},
 gmail:{label:'Gmail',home:'https://mail.google.com/mail/?view=cm&fs=1'}
};
function acShareMessage(title,body){return [String(title||'').trim(),String(body||'').trim()].filter(Boolean).join('\n\n');}
// Un celular colombiano de 10 dígitos se interpreta como +57; otros países necesitan prefijo +.
function acSharePhone(value){
 if(typeof audContactPhone==='function')return audContactPhone(value);
 const raw=String(value||'').trim();if(!raw)return '';
 if(!/^\+?[\d\s().-]+$/.test(raw))return null;
 const digits=raw.replace(/\D/g,'');
 if(!raw.startsWith('+')&&/^3\d{9}$/.test(digits))return '57'+digits;
 if(!raw.startsWith('+')&&/^573\d{9}$/.test(digits))return digits;
 return raw.startsWith('+')&&/^[1-9]\d{7,14}$/.test(digits)?digits:null;
}
// The manual channels never receive a recipient until the user confirms the action.
function acShareEmail(value){
 const email=String(value??'').trim().toLowerCase();
 return email.length<=254&&!email.includes('..')&&/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/.test(email)?email:null;
}
function acShareParse(value,kind){
 const tokens=String(value??'').split(kind==='phone'?/[\r\n,;]+/:/[\s,;]+/).map(v=>v.trim()).filter(Boolean),unique=new Set(),invalid=[];
 for(const token of tokens){const v=kind==='phone'?acSharePhone(token):acShareEmail(token);if(v)unique.add(v);else invalid.push(token);}
 return {values:[...unique],invalid,duplicates:tokens.length-unique.size-invalid.length};
}
function acShareRecipients(value){return Array.isArray(value)?value:[];}
function acShareDirectoryPeople(x,selection){
 const people=acShareRecipients(x?.audiencePeople),audiences=new Set(acShareRecipients(x?.audiences).map(a=>String(a.id)));
 const selectedAudiences=new Set(acShareRecipients(selection?.audienceIds||[selection?.audienceId]).filter(Boolean).map(String)),groups=new Set(acShareRecipients(selection?.audienceGroupIds).map(String)),contacts=new Set(acShareRecipients(selection?.contactIds).map(String));
 const groupRows=acShareRecipients(x?.audienceGroupsV1).filter(g=>groups.has(String(g.id))&&(!g.audienceId||audiences.has(String(g.audienceId))));
 const memberIds=new Map(people.map(p=>[String(p.id),new Set([p.audienceId,...acShareRecipients(p.additionalAudienceIds)].filter(Boolean).map(String))]));
 const members=new Set();
 for(const group of groupRows)for(const id of acShareRecipients(group.personIds)){
  const key=String(id);if(memberIds.has(key)&&(!group.audienceId||memberIds.get(key).has(String(group.audienceId))))members.add(key);
 }
 const transversal=selection?.all===true||selectedAudiences.has('__transversal__');
 // Explicit group assignments retain their narrower scope. No mailboxes or unrelated persons are inferred.
 return people.filter(p=>contacts.has(String(p.id))||members.has(String(p.id))||(!groups.size&&(transversal||[...memberIds.get(String(p.id))].some(id=>audiences.has(id)&&selectedAudiences.has(id)))));
}
function acShareDirectoryContacts(x,selection,phoneField='phone'){
 const people=acShareDirectoryPeople(x,selection),phones=new Set(),emails=new Set();let missingPhone=0,missingEmail=0;
 for(const p of people){
  const raw=phoneField==='phone'?(p.phone||p.celular||p.mobile||p.telefono||''):p.customFields?.[phoneField];
  const phone=acSharePhone(raw),email=acShareEmail(p.email||p.correo);
  if(phone)phones.add(phone);else missingPhone++;
  if(email)emails.add(email);else missingEmail++;
 }
 return {people:people.length,phones:[...phones],emails:[...emails],missingPhone,missingEmail};
}
function acShareTarget(channel,title,body,phone='',emails=[]){
 const provider=AC_SHARE_CHANNELS[channel];if(!provider)return null;
 const enc=encodeURIComponent,message=acShareMessage(title,body);
 let url=provider.home;
 if(channel==='whatsapp'){const number=acSharePhone(phone);if(number===null)return null;url+=number+'?text='+enc(message);}
 if(channel==='outlook'||channel==='gmail'){
  if(!Array.isArray(emails)||emails.some(v=>acShareEmail(v)!==v))return null;
  const base=provider.home+(channel==='outlook'?'?subject=':'&su=')+enc(title)+(emails.length?'&bcc='+enc(emails.join(',')):'');
  url=base+'&body='+enc(body);
  if(url.length>7800&&emails.length){if(base.length>7800)return null;return {url:base,copy:true};}
 }
 // Teams receives pasted content. Long messages are copied while the checked recipient is retained.
 if(channel==='teams'||url.length>7800)return {url:channel==='whatsapp'?provider.home+acSharePhone(phone):provider.home,copy:true};
 return {url,copy:false};
}
function acShareEmailBatches(channel,title,body,emails){
 const result=[];let batch=[];
 for(const email of emails){
  const next=[...batch,email];
  if(acShareTarget(channel,title,body,'',next))batch=next;
  else{if(batch.length)result.push(batch);batch=[email];if(!acShareTarget(channel,title,body,'',batch))return [];}
 }
 if(batch.length)result.push(batch);return result;
}
function acShareScope(){return [typeof cloudUserId==='undefined'?'':cloudUserId,typeof cloudOrgId==='undefined'?'':cloudOrgId,typeof current==='function'?current():null];}
async function acWhatsAppTestRequest(initiativeId,to,message){
 if(typeof cloudReady==='undefined'||!cloudReady||!initiativeId)throw Error('Sincroniza la iniciativa e inicia sesión antes de probar.');
 const {data:{session}}=await sb.auth.getSession();if(!session?.access_token)throw Error('Inicia sesión de nuevo.');
 const r=await fetch(SUPABASE_URL+'/functions/v1/hacerlo-whatsapp-test',{method:'POST',headers:{'Content-Type':'application/json',apikey:SUPABASE_PUBLISHABLE_KEY,Authorization:'Bearer '+session.access_token},body:JSON.stringify({action:'send',initiativeId,to,message,consent:true})});
 const v=await r.json().catch(()=>null);
 if(!r.ok||!v?.accepted)throw Error(v?.error||'No se pudo confirmar el envío de prueba. Revisa tu WhatsApp antes de reintentar.');
 return v;
}
// Distribución común por el proveedor de correo existente; jamás usa una clave privada en el navegador.
async function acShareEmailDirectRequest(payload){
 if(typeof cloudReady==='undefined'||!cloudReady||!payload.initiative_id)throw Error('Sincroniza la iniciativa e inicia sesión antes de enviar.');
 const {data:{session}}=await sb.auth.getSession();if(!session?.access_token)throw Error('Inicia sesión de nuevo.');
 const r=await fetch(SUPABASE_URL+'/functions/v1/hacerlo-activation-email',{method:'POST',headers:{'Content-Type':'application/json',apikey:SUPABASE_PUBLISHABLE_KEY,Authorization:'Bearer '+session.access_token},body:JSON.stringify(payload),signal:AbortSignal.timeout(60000)});
 const v=await r.json().catch(()=>null);
 if(!r.ok||!v?.ok)throw Error(v?.error||'No se pudo confirmar la respuesta del servicio de correo.');
 return v;
}
// Production WhatsApp has its own queue, auth and approved template; the test route never changes.
async function acShareWhatsAppDirectRequest(payload){
 if(typeof cloudReady==='undefined'||!cloudReady||!payload.initiativeId)throw Error('Sincroniza la iniciativa e inicia sesión.');
 const {data:{session}}=await sb.auth.getSession();if(!session?.access_token)throw Error('Inicia sesión de nuevo.');
 const r=await fetch(SUPABASE_URL+'/functions/v1/hacerlo-whatsapp-distribution',{method:'POST',headers:{'Content-Type':'application/json',apikey:SUPABASE_PUBLISHABLE_KEY,Authorization:'Bearer '+session.access_token},body:JSON.stringify(payload),signal:AbortSignal.timeout(45000)});
 const v=await r.json().catch(()=>null);if(!r.ok||!v?.ok)throw Error(v?.error||'WhatsApp de producción aún no está disponible.');return v;
}
function acShareWAResource(value){
 try{const u=new URL(value);return u.origin==='https://app.hacerlofc.com'&&!u.username&&!u.password&&['/recurso.html','/ruta.html','/responder.html','/practicar.html'].includes(u.pathname)&&(u.search||u.hash)?u.href:'';}catch{return '';}
}
function acShareOpen({title='',body='',file=null,note='',mode='',recipientScope=null,recipientMode='multiple',manualEmail=''}={}){
 const video=mode==='video',individual=recipientMode==='individual';if(video&&(!file?.size||!/^video\//.test(file.type)))return alert('Primero genera un archivo de video válido.');
 if(!String(title).trim()&&!String(body).trim()&&!file)return alert('Completa primero el contenido que quieres compartir.');
 const old=document.getElementById('ac-share-dialog');if(old){if(old.dataset.directBusy==='true')return;old.close();old.remove();}
 const scope=acShareScope(),x=scope[2],dialog=document.createElement('dialog');dialog.id='ac-share-dialog';dialog.className='ac-share-dialog';dialog.setAttribute('aria-labelledby','ac-share-heading');
 const channels='<div class="ac-share-options">'+Object.entries(AC_SHARE_CHANNELS).map(([k,v])=>'<button class="secondary" type="button" data-channel="'+k+'">'+v.label+(video?' · adjuntar':'')+'</button>').join('')+'</div>';
 const direct=!file?'<details class="ac-share-directory ac-share-direct"><summary>Enviar directamente o programar · Correo</summary><p class="ac-share-note">HACERLO enviará un correo privado a cada destinatario. Utiliza un enlace de la nube para distribuir recursos. Los correos externos al directorio tienen una protección inicial de 20 por usuario y día.</p><label>Momento del envío<select data-direct-mode><option value="now">Enviar ahora</option><option value="scheduled">Programar</option></select></label><label data-direct-when-wrap hidden>Fecha y hora local<input data-direct-when type="datetime-local"><small data-direct-zone></small></label><div class="ac-share-options"><button type="button" class="secondary" data-direct-preview>Revisar envío</button><button type="button" class="primary" data-direct-send disabled>Enviar ahora</button></div><p data-direct-status role="status" aria-live="polite" class="ac-share-note"></p></details><details class="ac-share-directory ac-share-direct"><summary>Enviar directamente o programar · WhatsApp</summary><p class="ac-share-note">Se enviará la plantilla aprobada de HACERLO con el título y el enlace, solo a personas con autorización registrada. Los envíos pueden consumir cuota de Meta.</p><div class="ac-share-options"><button type="button" class="secondary" data-wa-status>Comprobar conexión</button><button type="button" class="secondary" data-wa-history>Ver seguimiento</button></div><p data-wa-status-text class="ac-share-note" role="status">Conexión pendiente de comprobación.</p><div data-wa-history-list></div><details class="ac-share-directory"><summary>Autorización de destinatarios</summary><label>Fuente de consentimiento explícito<input data-wa-evidence maxlength="300" placeholder="Referencia del registro de autorización"></label><label class="ac-share-consent"><input type="checkbox" data-wa-optin>Confirmo que cada persona de esta lista autorizó recibir estos recursos por WhatsApp.</label><div class="ac-share-options"><button type="button" class="secondary" data-wa-consent>Registrar autorización</button><button type="button" class="secondary" data-wa-revoke>Revocar autorización</button></div></details><label>Enlace publicado en HACERLO<input type="url" data-wa-url placeholder="https://app.hacerlofc.com/recurso.html…"></label><label>Momento del envío<select data-wa-mode><option value="now">Enviar ahora</option><option value="scheduled">Programar</option></select></label><label data-wa-when-wrap hidden>Fecha y hora local<input data-wa-when type="datetime-local"><small data-wa-zone></small></label><div class="ac-share-options"><button type="button" class="secondary" data-wa-review>Revisar WhatsApp</button><button type="button" class="primary" data-wa-send disabled>Enviar ahora</button></div><p data-wa-review-text class="ac-share-note" role="status" aria-live="polite"></p></details>':'<p class="ac-share-note">Para enviar directamente o programar un recurso, publica primero su enlace de HACERLO; los archivos continúan disponibles para descargar y adjuntar.</p>';
 const extras='<div class="ac-share-options ac-share-extra"><button class="secondary" type="button" data-copy '+(video?'hidden':'')+'>Copiar texto</button><button class="'+(video?'primary':'secondary')+'" type="button" data-native hidden>'+(video?'Compartir video con dispositivo':'Compartir archivo')+'</button><button class="secondary" type="button" data-download hidden>'+(video?'Descargar video':'Descargar archivo')+'</button></div>';
 const scopeButton=recipientScope?'<button class="secondary" type="button" data-add-scope>'+(individual?'Cargar persona asignada':'Cargar destinatarios vinculados')+'</button>':'';
 dialog.innerHTML='<div class="ac-share-head"><h3 id="ac-share-heading">'+(video?'Compartir video':'Compartir')+'</h3><button class="secondary ac-share-close" type="button" data-close aria-label="Cerrar">×</button></div>'+
 '<div class="ac-share-tabs" role="tablist" aria-label="Preparar distribución">'+['Mensaje','Destinatarios','Confirmación'].map((v,i)=>'<button type="button" class="secondary" role="tab" data-share-step="'+(i+1)+'" id="ac-share-tab-'+(i+1)+'" aria-controls="ac-share-panel-'+(i+1)+'" aria-selected="'+(i===0)+'">'+v+'</button>').join('')+'</div>'+
 '<section id="ac-share-panel-1" role="tabpanel" aria-labelledby="ac-share-tab-1" data-share-panel="1"><label>Asunto o título<input data-title maxlength="150"></label><label>'+(video?'Mensaje opcional (el archivo se comparte por separado)':'Mensaje')+'<textarea data-body rows="'+(video?'2':'5')+'"></textarea></label><p data-file-note class="ac-share-note"></p></section>'+
 '<section id="ac-share-panel-2" role="tabpanel" aria-labelledby="ac-share-tab-2" data-share-panel="2" hidden>'+
 (individual?'<p class="ac-share-note">Enlace individual. Solo selecciona la persona que tiene asignado el recurso.</p>'+scopeButton:
 '<details class="ac-share-directory"><summary>Agregar desde audiencias y grupos</summary><label>Audiencia, grupo o persona<select data-directory-source><option value="">Elige destinatarios</option></select></label><label>Buscar persona, audiencia o grupo<input type="search" data-directory-search placeholder="Buscar por nombre o código"></label><label>Campo de celular<select data-phone-field><option value="phone">Celular registrado</option></select></label><div class="ac-share-options ac-share-extra"><button class="secondary" type="button" data-add-directory>Agregar a la lista</button>'+scopeButton+'</div><p data-directory-status class="ac-share-note" role="status"></p></details>')+
 '<label>Celulares para WhatsApp'+(individual?' (uno)':'')+'<textarea data-phone rows="3" inputmode="tel" autocomplete="off" placeholder="+57 300 000 0000"></textarea><small class="ac-share-note">'+(individual?'Escribe un celular.':'Pega un número por línea, separado por coma o punto y coma.')+' Colombia: 10 dígitos. Otro país: incluye + y código internacional.</small></label>'+
 '<label>Correos electrónicos'+(individual?' (uno)':'')+'<textarea data-email rows="3" autocomplete="off" spellcheck="false" placeholder="usuario@empresa.com"></textarea><small class="ac-share-note">Los correos múltiples se preparan en copia oculta (CCO).</small></label><p data-recipient-count role="status" aria-live="polite" class="ac-share-note"></p><button type="button" class="secondary" data-clear-recipients>Limpiar lista</button></section>'+
 '<section id="ac-share-panel-3" role="tabpanel" aria-labelledby="ac-share-tab-3" data-share-panel="3" hidden><div class="ac-share-review"><strong data-review-title></strong><p data-review-count class="ac-share-note"></p><label data-phone-choice-wrap hidden>Celular a abrir<select data-phone-choice></select></label><label data-email-choice-wrap hidden>Lote de correos<select data-email-choice></select></label></div>'+
 '<label class="ac-share-consent"><input type="checkbox" data-consent> Confirmo que puedo compartir este contenido con los destinatarios elegidos.</label>'+direct+'<h4>Compartir manualmente</h4>'+
 (video?extras+'<p class="ac-share-note">En un canal web, descarga el video para adjuntarlo. No se envía solo al abrir el canal.</p>'+channels:channels+extras)+
 '<button type="button" class="secondary" data-copy-emails>Copiar correos CCO</button>'+
 (!file?'<details><summary>WhatsApp Business API · prueba</summary><p class="ac-share-note">Envía texto o enlace al celular de prueba verificado en Meta. Responde primero al mensaje de Meta. No admite archivos, múltiples destinatarios ni envíos programados.</p><button class="secondary" type="button" data-wa-test>Enviar mensaje de prueba desde HACERLO</button></details>':'')+
 '<p class="ac-share-note">Confirma cada envío en el canal abierto. Abrir una conversación o correo no acredita la entrega. Las listas se descartan al cerrar.</p></section>'+
 '<div class="ac-share-nav"><button class="secondary" type="button" data-share-prev hidden>Anterior</button><button class="primary" type="button" data-share-next>Siguiente</button></div><p data-status role="status" aria-live="polite" class="ac-share-status"></p>';
 document.body.append(dialog);
 const find=s=>dialog.querySelector(s),t=find('[data-title]'),b=find('[data-body]'),status=find('[data-status]'),consent=find('[data-consent]'),phone=find('[data-phone]'),email=find('[data-email]'),phoneChoice=find('[data-phone-choice]'),emailChoice=find('[data-email-choice]');
 t.value=String(title);b.value=String(body);email.value=String(manualEmail||'');
 let step=1,lastPhone='',lastEmail='',batchChannel='gmail',phoneIndex=0,emailIndex=0,directPreview=null,directBusy=false,directTerminal=false,waPreview=null,waTerminal=false;
 const directMsg=m=>{const el=find('[data-direct-status]');if(el)el.textContent=m;};
 const clearWA=()=>{waPreview=null;const button=find('[data-wa-send]');if(button)button.disabled=true;const notice=find('[data-wa-review-text]');if(notice&&!waTerminal&&!directBusy)notice.textContent='';};
 const clearDirect=()=>{clearWA();directPreview=null;const btn=find('[data-direct-send]');if(btn)btn.disabled=true;if(!directBusy&&!directTerminal)directMsg('');};
 const tell=m=>{status.textContent=m;},sameScope=()=>acShareScope().every((v,i)=>v===scope[i]);
 const option=(select,value,label)=>{const el=document.createElement('option');el.value=String(value);el.textContent=String(label);select.append(el);};
 const parsed=()=>({p:acShareParse(phone.value,'phone'),e:acShareParse(email.value,'email')});
 const counts=(p,e)=>p.values.length+' celular(es) · '+e.values.length+' correo(s) únicos'+(p.invalid.length+e.invalid.length?' · '+(p.invalid.length+e.invalid.length)+' dato(s) inválido(s)':'')+(p.duplicates+e.duplicates?' · '+(p.duplicates+e.duplicates)+' duplicado(s) omitido(s)':'');
 const refresh=()=>{
  const {p,e}=parsed(),pk=p.values.join('|'),ek=e.values.join('|');
  if(pk!==lastPhone){phoneIndex=0;lastPhone=pk;}if(ek!==lastEmail){emailIndex=0;lastEmail=ek;}
  find('[data-recipient-count]').textContent=counts(p,e);find('[data-review-count]').textContent=counts(p,e);find('[data-review-title]').textContent=t.value.trim();
  const pval=p.values[phoneIndex];phoneChoice.textContent='';p.values.forEach((v,i)=>option(phoneChoice,i,'+'+v));if(pval)phoneChoice.value=String(phoneIndex);find('[data-phone-choice-wrap]').hidden=p.values.length<2;
  const batches=acShareEmailBatches(batchChannel,t.value.trim(),b.value.trim(),e.values);
  if(emailIndex>=batches.length)emailIndex=0;
  emailChoice.textContent='';batches.forEach((v,i)=>option(emailChoice,i,'Lote '+(i+1)+' de '+batches.length+' · '+v.length+' correo(s)'));
  emailChoice.value=String(emailIndex);find('[data-email-choice-wrap]').hidden=batches.length<2;
  return {p,e,batches};
 };
 const showStep=n=>{
  step=n;dialog.querySelectorAll('[data-share-step]').forEach(el=>{const active=Number(el.dataset.shareStep)===n;el.setAttribute('aria-selected',String(active));el.tabIndex=active?0:-1;});
  dialog.querySelectorAll('[data-share-panel]').forEach(el=>el.hidden=Number(el.dataset.sharePanel)!==n);
  find('[data-share-prev]').hidden=n===1;find('[data-share-next]').hidden=n===3;find('[data-share-next]').textContent=n===1?'Destinatarios →':'Confirmación →';
  if(n!==3){consent.checked=false;clearDirect();}refresh();
 };
 dialog.querySelectorAll('[data-share-step]').forEach(el=>{el.onclick=()=>showStep(Number(el.dataset.shareStep));el.onkeydown=e=>{const n=e.key==='ArrowLeft'?(step+1)%3+1:e.key==='ArrowRight'?step%3+1:e.key==='Home'?1:e.key==='End'?3:0;if(n){e.preventDefault();showStep(n);find('[data-share-step="'+n+'"]').focus();}};});
 find('[data-share-prev]').onclick=()=>showStep(Math.max(1,step-1));find('[data-share-next]').onclick=()=>showStep(Math.min(3,step+1));
 [t,b,phone,email].forEach(el=>el.addEventListener('input',()=>{consent.checked=false;clearDirect();if(el===t||el===b)emailIndex=0;refresh();}));
 phoneChoice.onchange=()=>{phoneIndex=Number(phoneChoice.value)||0;};emailChoice.onchange=()=>{emailIndex=Number(emailChoice.value)||0;};
 const check=(channel='')=>{
  if(directBusy){tell('Espera a que termine la distribución de correo.');return false;}
  if(!sameScope()){tell('La sesión o iniciativa cambió. Cierra y vuelve a abrir Compartir.');return false;}
  if(!consent.checked){tell('Confirma la autorización antes de compartir.');showStep(3);consent.focus();return false;}
  if(!t.value.trim()&&!b.value.trim()&&!file){tell('Completa el contenido.');showStep(1);return false;}
  const {p,e}=parsed();
  if(individual&&(p.values.length>1||e.values.length>1)){tell('Este enlace es individual. Deja un solo destinatario por canal.');return false;}
  if((channel==='whatsapp'&&p.invalid.length)||(['gmail','outlook','emails'].includes(channel)&&e.invalid.length)){tell('Corrige los datos inválidos del canal antes de continuar.');return false;}
  return true;
 };
 const append=(el,values,kind)=>{
  const existing=acShareParse(el.value,kind),union=[...new Set([...existing.values,...values])];
  el.value=[...union.map(v=>kind==='phone'?'+'+v:v),...existing.invalid].join('\n');
 };
 const getField=()=>find('[data-phone-field]')?.value||'phone';
 const addDirectory=selection=>{
  if(!sameScope()){tell('La iniciativa cambió. Cierra y abre nuevamente Compartir.');return;}
  const v=acShareDirectoryContacts(x,selection,getField());
  if(individual&&v.people!==1){tell('No se encontró una única persona asignada. Revisa su ficha.');return;}
  if(individual){phone.value=v.phones.map(p=>'+'+p).join('\n');email.value=v.emails.join('\n');}
  else{append(phone,v.phones,'phone');append(email,v.emails,'email');}
  const msg=v.people+' persona(s) consultadas · '+v.missingPhone+' sin celular válido · '+v.missingEmail+' sin correo válido.';
  const el=find('[data-directory-status]');if(el)el.textContent=msg;else tell(msg);
  consent.checked=false;clearDirect();refresh();
 };
 const directory=find('[data-directory-source]');
 if(directory){
  const rows=[{label:'Transversal · todas las personas',selection:{all:true}},...acShareRecipients(x?.audiences).map(a=>({label:'Audiencia · '+String(a.name||a.id),selection:{audienceIds:[String(a.id)]}})),...acShareRecipients(x?.audienceGroupsV1).map(g=>({label:'Grupo · '+String(g.name||g.id),selection:{audienceGroupIds:[String(g.id)]}})),...acShareRecipients(x?.audiencePeople).map(p=>({label:'Persona · '+String(p.name||p.code||p.id)+(p.code?' · '+p.code:''),selection:{contactIds:[String(p.id)]}}))];
  const renderDirectory=()=>{const search=find('[data-directory-search]').value.toLowerCase().trim();directory.textContent='';option(directory,'','Elige destinatarios');rows.forEach((r,i)=>{if(!search||r.label.toLowerCase().includes(search))option(directory,i,r.label);});};
  renderDirectory();find('[data-directory-search]').oninput=renderDirectory;
  find('[data-add-directory]').onclick=()=>{if(directory.value==='')return tell('Elige una audiencia, grupo o persona.');const row=rows[Number(directory.value)];if(row)addDirectory(row.selection);};
  for(const f of acShareRecipients(x?.audiencePersonFields))if(f?.id&&(!f.scope||f.scope==='general'))option(find('[data-phone-field]'),f.id,String(f.label||f.id));
 }
 if(find('[data-add-scope]'))find('[data-add-scope]').onclick=()=>addDirectory(recipientScope);
 find('[data-clear-recipients]').onclick=()=>{phone.value='';email.value='';consent.checked=false;clearDirect();refresh();tell('Lista vacía.');};
 const copy=async(value=acShareMessage(t.value,b.value))=>{try{await navigator.clipboard.writeText(value);return true;}catch(_){return false;}};
 const fileInfo=file?'Archivo disponible: '+file.name+' ('+Math.max(.01,file.size/1048576).toFixed(2)+' MB).':'';
 find('[data-file-note]').textContent=[note,fileInfo,video?(file.type.includes('webm')?'Formato WebM: si el canal no lo admite como video, adjúntalo como documento.':'El MP4 está listo para compartir.'):file?'En los canales web, adjúntalo desde Descargas o usa Compartir archivo si está disponible.':''].filter(Boolean).join(' ');
 let downloaded=false;
 const downloadFile=()=>{const url=URL.createObjectURL(file),a=document.createElement('a');a.href=url;a.download=file.name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);downloaded=true;};
 find('[data-close]').onclick=()=>{if(!directBusy)dialog.close();};
 dialog.addEventListener('cancel',e=>{if(directBusy)e.preventDefault();});
 dialog.addEventListener('close',()=>dialog.remove(),{once:true});
 find('[data-copy]').onclick=async()=>{if(!check())return;tell(await copy()?'Texto copiado. Puedes pegarlo en el canal elegido.':'Selecciona y copia el asunto y el mensaje manualmente.');};
 find('[data-copy-emails]').onclick=async()=>{if(!check('emails'))return;const values=parsed().e.values;if(!values.length)return tell('Agrega correos a la lista.');tell(await copy(values.join('; '))?'Correos copiados. Pégalos en CCO, no en Para.':'No se pudo copiar. Selecciona los correos en Destinatarios.');};
 dialog.querySelectorAll('[data-channel]').forEach(btn=>btn.onclick=async()=>{
  const channel=btn.dataset.channel;if(!check(channel))return;
  if(['gmail','outlook'].includes(channel)&&batchChannel!==channel){batchChannel=channel;emailIndex=0;}
  const {p,e,batches}=refresh(),ph=channel==='whatsapp'&&p.values.length?'+'+p.values[phoneIndex]:'',batch=['gmail','outlook'].includes(channel)?batches[emailIndex]||[]:[];
  if(['gmail','outlook'].includes(channel)&&e.values.length&&!batch.length)return tell('No se pudo preparar el lote. Usa Copiar correos CCO y abre tu correo manualmente.');
  const dest=acShareTarget(channel,video&&channel==='whatsapp'?'':t.value.trim(),b.value.trim(),ph,batch);
  if(!dest){tell('Revisa el destinatario o mensaje.');return;}
  const sequence=channel==='whatsapp'&&p.values.length?' Conversación '+(phoneIndex+1)+' de '+p.values.length+'.':batch.length?' Lote '+(emailIndex+1)+' de '+batches.length+' en CCO.':'';
  const pending=dest.copy&&(!video||['gmail','outlook'].includes(channel))?copy(['gmail','outlook'].includes(channel)&&batch.length?b.value:undefined):null;
  const link=document.createElement('a');link.href=dest.url;link.target='_blank';link.rel='noopener noreferrer';document.body.append(link);link.click();link.remove();
  if(channel==='whatsapp'&&phoneIndex<p.values.length-1)phoneIndex++;
  if(batch.length&&emailIndex<batches.length-1)emailIndex++;
  refresh();
  if(video){try{if(!downloaded)downloadFile();tell('Adjunta el archivo '+file.name+' desde Descargas en '+AC_SHARE_CHANNELS[channel].label+' y confirma el envío.'+sequence+(pending?((await pending)?' Mensaje copiado; pégalo en el correo.':' Copia el mensaje manualmente.') :''));}catch(_){tell('No se pudo iniciar la descarga. Pulsa Descargar video y adjúntalo en el canal abierto.');}return;}
  const copied=pending?await pending:false;
  tell((dest.copy?(copied?'Texto copiado. Pégalo en '+AC_SHARE_CHANNELS[channel].label+' y revisa los destinatarios.':'Copia manualmente el texto y pégalo en el canal abierto.'):'Revisa el mensaje y confirma el envío en el canal elegido.')+sequence+(sequence?' No se confirmó el envío.':''));
 });
 const directMode=find('[data-direct-mode]'),directWhen=find('[data-direct-when]'),directSend=find('[data-direct-send]'),directReview=find('[data-direct-preview]');
 if(directMode){
  const zone=find('[data-direct-zone]');zone.textContent=Intl.DateTimeFormat().resolvedOptions().timeZone||'Hora local del dispositivo';
  const changeSchedule=()=>{find('[data-direct-when-wrap]').hidden=directMode.value!=='scheduled';directSend.textContent=directMode.value==='scheduled'?'Confirmar programación':'Enviar ahora';clearDirect();};
  directMode.onchange=changeSchedule;directWhen.oninput=clearDirect;
  const lock=async(fn)=>{
   directBusy=true;dialog.dataset.directBusy='true';const controls=[...dialog.querySelectorAll('button,input,select,textarea')],previous=controls.map(el=>el.disabled);
   controls.forEach(el=>el.disabled=true);
   try{await fn();}finally{directBusy=false;delete dialog.dataset.directBusy;controls.forEach((el,i)=>el.disabled=previous[i]);directReview.disabled=directTerminal;directSend.disabled=directTerminal||!directPreview;}
  };
  const payload=()=>{
   const e=parsed().e.values;if(!e.length)throw Error('Agrega al menos un correo válido en Destinatarios.');
   const subject=t.value.trim(),message=b.value.trim();if(!subject||!message||subject.length>140||message.length>2400)throw Error('Completa el asunto (máximo 140 caracteres) y el mensaje (máximo 2400).');
   let when='';
   if(directMode.value==='scheduled'){const date=new Date(directWhen.value),delta=date.getTime()-Date.now();if(!Number.isFinite(delta)||delta<10*60000||delta>30*86400000)throw Error('Selecciona una fecha entre 10 minutos y 30 días a partir de ahora.');when=date.toISOString();}
   return {kind:'distribucion',initiative_id:scope[2]?._cloudId,subject,message,recipient_emails:e,scheduled_for:when};
  };
  directReview.onclick=async()=>{
   if(directTerminal||!check('emails'))return;
   let draft;try{draft=payload();}catch(e){directMsg(e.message);return;}
   clearDirect();
   await lock(async()=>{directMsg('Verificando destinatarios y conexión de correo…');
    try{const preview=await acShareEmailDirectRequest({...draft,mode:'preview'});
     if(!sameScope())throw Error('La iniciativa cambió; vuelve a abrir Compartir.');
     if(!preview.configured||typeof preview.confirmation_digest!=='string')throw Error('La distribución directa aún no está habilitada en el servidor. Conserva el envío manual.');
     if(preview.recipient_count!==draft.recipient_emails.length)throw Error('Cambió la cantidad de destinatarios; revisa nuevamente.');
     directPreview={draft,digest:preview.confirmation_digest,count:preview.recipient_count};
     directMsg('Revisado: '+preview.recipient_count+' correo(s) privados; '+Number(preview.manual_count||0)+' externos al directorio. '+(draft.scheduled_for?'Programación: '+new Date(draft.scheduled_for).toLocaleString('es-CO')+' ('+zone.textContent+').':'Listo para enviar cuando confirmes.')+' El proveedor puede aplicar cuotas.');
    }catch(e){directMsg(e.message||'No se pudo revisar el envío.');}
   });
  };
  directSend.onclick=async()=>{
   if(directTerminal||!directPreview||!check('emails'))return;
   const plan=directPreview;let draft;
   try{draft=payload();}catch(e){clearDirect();directMsg(e.message);return;}
   if(JSON.stringify(draft)!==JSON.stringify(plan.draft)){clearDirect();directMsg('Cambió el mensaje o la selección. Revisa otra vez.');return;}
   if(!confirm((draft.scheduled_for?'¿Programar':'¿Enviar ahora')+' '+plan.count+' correo(s) individuales desde HACERLO? Esta acción puede consumir cuota del proveedor.'))return;
   const key=crypto.randomUUID();directTerminal=true;
   await lock(async()=>{let offset=0,result;
    try{
     do{
      if(!sameScope())throw Error('La iniciativa cambió.');
      directMsg('Procesando '+offset+' de '+plan.count+' correo(s). Mantén esta ventana abierta.');
      result=await acShareEmailDirectRequest({...draft,mode:'send',request_key:key,expected_count:plan.count,confirmation_digest:plan.digest,consent_attested:true,supports_continuation:true,offset});
      if(result.status!=='processing')break;
      if(!Number.isSafeInteger(result.next_offset)||result.next_offset<=offset||result.next_offset>=plan.count)throw Error('No se pudo verificar la continuación.');
      offset=result.next_offset;
     }while(offset<plan.count);
     if(!['sent','scheduled','partial'].includes(result.status))throw Error('No se pudo confirmar el resultado.');
     directMsg((result.status==='scheduled'?'Programado por Resend: ':result.status==='partial'?'Parcial: ':'Aceptado por Resend: ')+Number(result.accepted_count||0)+' de '+plan.count+'. '+(result.status==='partial'?'Revisa Seguimiento antes de reintentar.':'La entrega aún no está confirmada.'));
     if(typeof cacLoadHistory==='function')void cacLoadHistory(true);
    }catch(e){directMsg('No se completó la solicitud: '+(e.message||'Error desconocido')+'. Consulta Seguimiento antes de volver a enviar; pueden existir correos aceptados.');}
    finally{directPreview=null;}
   });
  };
 }
 const waMode=find('[data-wa-mode]'),waWhen=find('[data-wa-when]'),waUrl=find('[data-wa-url]'),waSend=find('[data-wa-send]'),waReview=find('[data-wa-review]');
 if(waMode){
  const initiativeId=scope[2]?._cloudId,zone=find('[data-wa-zone]');
  zone.textContent=Intl.DateTimeFormat().resolvedOptions().timeZone||'Hora local del dispositivo';
  const statusWA=m=>{find('[data-wa-status-text]').textContent=m;},reviewWA=m=>{find('[data-wa-review-text]').textContent=m;};
  waUrl.value=(String(body).match(/https:\/\/app\.hacerlofc\.com\/[^\s<>"']+/g)||[]).map(acShareWAResource).find(Boolean)||'';
  const request=data=>acShareWhatsAppDirectRequest({...data,initiativeId});
  const setWAMode=()=>{find('[data-wa-when-wrap]').hidden=waMode.value!=='scheduled';waSend.textContent=waMode.value==='scheduled'?'Confirmar programación':'Enviar ahora';clearWA();};
  waMode.onchange=setWAMode;waWhen.oninput=clearWA;waUrl.oninput=clearWA;
  const waLock=async fn=>{
   if(directBusy||!sameScope()){statusWA('La iniciativa cambió o hay otra distribución en proceso.');return;}
   directBusy=true;dialog.dataset.directBusy='true';const controls=[...dialog.querySelectorAll('button,input,select,textarea')],before=controls.map(el=>el.disabled);controls.forEach(el=>el.disabled=true);
   try{await fn();}catch(e){reviewWA(e.message||'No se pudo completar la operación.');}
   finally{directBusy=false;delete dialog.dataset.directBusy;controls.forEach((el,i)=>el.disabled=before[i]);waReview.disabled=waTerminal;waSend.disabled=waTerminal||!waPreview;}
  };
  const phoneList=()=>{const p=parsed().p;if(!p.values.length||p.invalid.length||(individual&&p.values.length!==1))throw Error('Revisa la lista de celulares en Destinatarios.');return p.values;};
  const draftWA=()=>{
   const phones=phoneList(),title=t.value.trim(),resourceUrl=acShareWAResource(waUrl.value.trim());
   if(!title||title.length>120||/[\r\n\t]/.test(title)||!resourceUrl)throw Error('Escribe un título breve y un enlace publicado de HACERLO.');
   let scheduledFor='';if(waMode.value==='scheduled'){const d=new Date(waWhen.value),delta=d.getTime()-Date.now();if(!Number.isFinite(delta)||delta<10*60000||delta>30*86400000)throw Error('Selecciona fecha entre 10 minutos y 30 días.');scheduledFor=d.toISOString();}
   return {phones,title,resourceUrl,scheduledFor};
  };
  find('[data-wa-status]').onclick=()=>waLock(async()=>{statusWA('Comprobando conexión…');try{const r=await request({action:'status'});statusWA(r.note||'Conexión verificada.');}catch(e){statusWA(e.message);}});
  find('[data-wa-history]').onclick=()=>waLock(async()=>{const target=find('[data-wa-history-list]');target.textContent='Consultando…';try{const r=await request({action:'history'});target.textContent='';const labels={queued:'en cola',processing:'en proceso',accepted:'aceptado',sent:'enviado por Meta',delivered:'entregado',read:'leído',failed:'fallido',unknown:'incierto',cancelled:'cancelado'};for(const row of r.batches||[]){const p=document.createElement('p');p.className='ac-share-note';p.textContent=row.title+' · '+new Date(row.due_at).toLocaleString('es-CO')+' · '+row.recipient_count+' destinatarios · '+Object.entries(row.states||{}).map(([k,n])=>n+' '+(labels[k]||k)).join(' / ');target.append(p);if(Number(row.states?.queued)>0&&row.batch_id){const cancel=document.createElement('button');cancel.type='button';cancel.className='secondary';cancel.textContent='Cancelar pendientes';cancel.onclick=()=>{if(!confirm('¿Cancelar los mensajes aún en cola de esta distribución? Los ya procesados no se pueden retirar.'))return;return waLock(async()=>{const result=await request({action:'cancel',batchId:row.batch_id,attested:true});cancel.remove();p.textContent+=' · '+result.cancelled+' pendientes cancelados. Actualiza Seguimiento para ver los estados.';});};target.append(cancel);}}if(!target.textContent)target.textContent='Sin distribuciones registradas.';}catch(e){target.textContent=e.message;}});
  find('[data-wa-consent]').onclick=()=>{if(!check('whatsapp'))return;return waLock(async()=>{const phones=phoneList(),evidence=find('[data-wa-evidence]').value.trim();if(evidence.length<5||!find('[data-wa-optin]').checked)throw Error('Confirma y registra la referencia de autorización explícita de todos los destinatarios.');const r=await request({action:'consent',phones,evidence,attested:true});waPreview=null;reviewWA(r.recorded+' autorización(es) registradas. Revisa la distribución antes de enviar.');find('[data-wa-optin]').checked=false;});};
  find('[data-wa-revoke]').onclick=()=>waLock(async()=>{const phones=phoneList();if(!confirm('¿Revocar la autorización de '+phones.length+' celular(es) para próximas distribuciones de esta fábrica?'))return;const r=await request({action:'revoke',phones,attested:true});waPreview=null;reviewWA(r.revoked+' autorización(es) revocadas. No se reenviarán automáticamente.');});
  waReview.onclick=()=>{if(waTerminal||!check('whatsapp'))return;clearWA();return waLock(async()=>{const draft=draftWA(),r=await request({...draft,action:'preview'});if(!r.configured){reviewWA(r.note||'La conexión de producción aún no está habilitada.');return;}if(r.missing||r.consented!==draft.phones.length){reviewWA(r.consented+' de '+draft.phones.length+' celulares autorizados. Registra las autorizaciones faltantes.');return;}if(draft.phones.length>r.dailyLimit){reviewWA('La lista supera el límite diario configurado ('+r.dailyLimit+').');return;}if(typeof r.digest!=='string'||r.count!==draft.phones.length)throw Error('No se pudo validar el total.');waPreview={draft,digest:r.digest};reviewWA(r.count+' destinatarios autorizados. '+(draft.scheduledFor?'Programado para '+new Date(draft.scheduledFor).toLocaleString('es-CO')+' ('+zone.textContent+'). ':'Se pondrá en cola inmediatamente. ')+'Plantilla: '+String(r.template||'').replace('{{1}}',draft.title).replace('{{2}}',draft.resourceUrl));});};
  waSend.onclick=()=>{if(waTerminal||!waPreview||!check('whatsapp'))return;let draft;try{draft=draftWA();}catch(e){clearWA();reviewWA(e.message);return;}if(JSON.stringify(draft)!==JSON.stringify(waPreview.draft)){clearWA();reviewWA('Cambió la selección. Revisa de nuevo.');return;}if(!confirm((draft.scheduledFor?'¿Programar':'¿Poner en cola ahora')+' '+draft.phones.length+' mensajes de WhatsApp? Meta puede cobrar por cada mensaje.'))return;const digest=waPreview.digest,key=crypto.randomUUID();waTerminal=true;return waLock(async()=>{try{const r=await request({...draft,action:'enqueue',requestKey:key,digest,attested:true});reviewWA((r.status==='scheduled'?'Programación registrada: ':'En cola: ')+r.count+' mensajes. Consulta Seguimiento para verificar la aceptación y entrega.');}catch(e){reviewWA('No se confirmó la solicitud: '+e.message+'. Consulta Seguimiento antes de repetir.');}finally{waPreview=null;}});};
 }
 const waTest=find('[data-wa-test]');
 if(waTest)waTest.onclick=async()=>{
  if(!check('whatsapp')||waTest.disabled)return;
  const values=parsed().p.values,message=acShareMessage(t.value,b.value),initiativeId=scope[2]?._cloudId;
  if(values.length!==1){tell('La prueba de Meta requiere exactamente un celular verificado.');return;}
  const number=values[0];
  if(!message||[...message].length>3500){tell('Escribe un mensaje de hasta 3500 caracteres.');return;}
  if(!confirm('¿Enviar este texto o enlace al número de prueba +'+number+'? No se realizarán envíos masivos ni programados.'))return;
  waTest.disabled=true;tell('Enviando prueba a Meta…');
  try{await acWhatsAppTestRequest(initiativeId,number,message);tell('Meta aceptó el envío de prueba. Comprueba la recepción en tu WhatsApp.');}
  catch(e){tell(e?.message||'No se pudo confirmar el envío. Comprueba tu WhatsApp antes de volver a intentar.');}
  finally{waTest.disabled=false;}
 };
 const native=find('[data-native]'),download=find('[data-download]');
 if(file){
  download.hidden=false;download.onclick=()=>{if(!check())return;try{downloadFile();tell('Descarga iniciada. Adjunta el archivo en el canal elegido.');}catch(_){tell('No se pudo iniciar la descarga. Intenta nuevamente.');}};
  try{native.hidden=!(typeof navigator.share==='function'&&navigator.canShare?.({files:[file]}));}catch(_){}
  native.onclick=async()=>{if(!check())return;try{await navigator.share(video?{files:[file],...(t.value.trim()?{title:t.value.trim()}:{}),...(b.value.trim()?{text:b.value.trim()}: {})}:{files:[file],title:t.value,text:b.value});tell('Archivo compartido con el dispositivo; la entrega no está verificada.');}catch(e){if(e?.name!=='AbortError')tell('No se pudo compartir el archivo directamente. Descárgalo y adjúntalo en el canal elegido.');}};
 }
 showStep(1);dialog.showModal();
}

/* Catálogo informativo: ninguna capacidad de esta lista crea conexiones o gastos por sí sola. */
function acIntegrationsHTML(){
 const options=[
  ['Correo · Resend','Envío directo, programación y seguimiento desde el Centro de Activación','Requiere conexión de correo habilitada'],
  ['WhatsApp Business API','Distribución de enlaces con plantilla, consentimiento, cola de programación y seguimiento cuando la conexión de producción esté habilitada','Modo de prueba · producción requiere credenciales'],
  ['Microsoft Graph','Teams y Outlook: distribución autorizada','Compartir manual disponible'],
  ['Gmail API','Envío de correo desde cuentas autorizadas','Compartir manual disponible'],
  ['HeyGen u otro proveedor de avatares','Generación de video mediante API','Por integrar'],
  ['ElevenLabs u otro proveedor de voz','Generación de audio mediante API','Por integrar']
 ];
 return '<details class="cac-technical ac-integrations" ontoggle="cacFoldToggle(this)"><summary><span class="cac-fold-mark" aria-hidden="true">◇</span><span class="cac-fold-copy"><strong>Integraciones</strong><small>Canales, voz y video</small></span><span class="cac-fold-chevron" aria-hidden="true">⌄</span></summary><div class="cac-technical-content ac-integration-content">'+
 '<p>Las conexiones automáticas son opcionales. Cada organización podrá autorizar su proveedor y definir límites de consumo cuando estén habilitadas.</p>'+
 options.map(([name,desc,status])=>'<div class="ac-integration-row"><div><strong>'+name+'</strong><small>'+desc+'</small></div><span>'+status+'</span></div>').join('')+
 '<p class="ac-share-note">Las APIs de WhatsApp, Teams y multimedia para producción aún no están conectadas. WhatsApp tiene una prueba restringida a un destinatario autorizado; las demás integraciones requieren configuración segura, autorización y revisión de costos.</p></div></details>';
}
