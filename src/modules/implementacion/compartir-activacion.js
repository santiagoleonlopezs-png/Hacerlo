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
 const raw=String(value||'').trim();if(!raw)return '';
 if(!/^\+?[\d\s().-]+$/.test(raw))return null;
 const digits=raw.replace(/\D/g,'');
 if(!raw.startsWith('+')&&/^3\d{9}$/.test(digits))return '57'+digits;
 if(!raw.startsWith('+')&&/^573\d{9}$/.test(digits))return digits;
 return raw.startsWith('+')&&/^[1-9]\d{7,14}$/.test(digits)?digits:null;
}
function acShareTarget(channel,title,body,phone=''){
 const provider=AC_SHARE_CHANNELS[channel];if(!provider)return null;
 const enc=encodeURIComponent, message=acShareMessage(title,body);
 let url=provider.home;
 if(channel==='whatsapp'){const number=acSharePhone(phone);if(number===null)return null;url+=number+'?text='+enc(message);}
 if(channel==='outlook')url+='?subject='+enc(title)+'&body='+enc(body);
 if(channel==='gmail')url+='&su='+enc(title)+'&body='+enc(body);
 // Teams recibe texto por pegado, no mediante un enlace privado o ficticio.
 if(channel==='teams'||url.length>7800)return {url:channel==='whatsapp'?provider.home+acSharePhone(phone):provider.home,copy:true};
 return {url,copy:false};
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
function acShareOpen({title='',body='',file=null,note='',mode=''}={}){
 const video=mode==='video';if(video&&(!file?.size||!/^video\//.test(file.type)))return alert('Primero genera un archivo de video válido.');
 if(!String(title).trim()&&!String(body).trim()&&!file)return alert('Completa primero el contenido que quieres compartir.');
 const old=document.getElementById('ac-share-dialog');if(old){old.close();old.remove();}
 const scope=acShareScope(),dialog=document.createElement('dialog');dialog.id='ac-share-dialog';dialog.className='ac-share-dialog';dialog.setAttribute('aria-labelledby','ac-share-heading');
 const channels='<div class="ac-share-options">'+Object.entries(AC_SHARE_CHANNELS).map(([k,v])=>'<button class="secondary" type="button" data-channel="'+k+'">'+v.label+(video?' · adjuntar':'')+'</button>').join('')+'</div>';
 const extras='<div class="ac-share-options ac-share-extra"><button class="secondary" type="button" data-copy '+(video?'hidden':'')+'>Copiar texto</button><button class="'+(video?'primary':'secondary')+'" type="button" data-native hidden>'+(video?'Compartir video con dispositivo':'Compartir archivo')+'</button><button class="secondary" type="button" data-download hidden>'+(video?'Descargar video':'Descargar archivo')+'</button></div>';
 dialog.innerHTML='<div class="ac-share-head"><h3 id="ac-share-heading">'+(video?'Compartir video':'Compartir')+'</h3><button class="secondary ac-share-close" type="button" data-close aria-label="Cerrar">×</button></div>'+
 '<label>Asunto o título<input data-title maxlength="150"></label><label>'+(video?'Mensaje opcional (el archivo se comparte por separado)':'Mensaje')+'<textarea data-body rows="'+(video?'2':'6')+'"></textarea></label>'+
 '<label>Celular para WhatsApp (opcional)<input type="tel" inputmode="tel" data-phone autocomplete="off" maxlength="25" placeholder="Ej. 300 000 0000 o +57…"><small class="ac-share-note">Colombia: 10 dígitos. Otro país: incluye + y código internacional. El número no se guarda.</small></label>'+
 '<p data-file-note class="ac-share-note"></p><label class="ac-share-consent"><input type="checkbox" data-consent> Confirmo que puedo compartir este contenido con los destinatarios elegidos.</label>'+
 (video?extras+'<p class="ac-share-note">Si eliges un canal web, se descargará el video para que lo adjuntes en la conversación o el correo. No se envía solo al abrir el canal.</p>'+channels:channels+extras)+
 (!file?'<details><summary>WhatsApp Business API · prueba</summary><p class="ac-share-note">Envía este texto o enlace al celular de prueba verificado en Meta. Responde primero al mensaje de Meta para abrir la conversación. No envía archivos ni mensajes programados.</p><button class="secondary" type="button" data-wa-test>Enviar mensaje de prueba desde HACERLO</button></details>':'')+
 '<p class="ac-share-note">En los canales manuales debes confirmar el envío en la aplicación. La prueba por API requiere credenciales privadas y no confirma la entrega.</p><p data-status role="status" aria-live="polite" class="ac-share-status"></p>';
 document.body.append(dialog);
 const find=s=>dialog.querySelector(s),t=find('[data-title]'),b=find('[data-body]'),status=find('[data-status]'),consent=find('[data-consent]'),phone=find('[data-phone]');
 t.value=String(title);b.value=String(body);
 const tell=m=>{status.textContent=m;};
 const check=()=>{
  if(acShareScope().some((v,i)=>v!==scope[i])){tell('La sesión o iniciativa cambió. Cierra y vuelve a abrir Compartir.');return false;}
  if(!consent.checked){tell('Confirma la autorización antes de compartir.');consent.focus();return false;}
  if(!t.value.trim()&&!b.value.trim()&&!file){tell('Completa el contenido.');return false;}
  return true;
 };
 const copy=async()=>{
  const msg=acShareMessage(t.value,b.value);
  try{await navigator.clipboard.writeText(msg);return true;}catch(_){return false;}
 };
 const fileInfo=file?'Archivo disponible: '+file.name+' ('+Math.max(.01,file.size/1048576).toFixed(2)+' MB).':'';
 find('[data-file-note]').textContent=[note,fileInfo,video?(file.type.includes('webm')?'Formato WebM: si el canal no lo admite como video, adjúntalo como documento.':'El MP4 está listo para compartir.'):file?'En los canales web, adjúntalo desde Descargas o usa Compartir archivo si está disponible.':''].filter(Boolean).join(' ');
 let downloaded=false;
 const downloadFile=()=>{const url=URL.createObjectURL(file),a=document.createElement('a');a.href=url;a.download=file.name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);downloaded=true;};
 find('[data-close]').onclick=()=>dialog.close();
 dialog.addEventListener('close',()=>dialog.remove(),{once:true});
 find('[data-copy]').onclick=async()=>{if(!check())return;tell(await copy()?'Texto copiado. Puedes pegarlo en el canal elegido.':'Selecciona y copia el asunto y el mensaje manualmente.');};
 dialog.querySelectorAll('[data-channel]').forEach(btn=>btn.onclick=async()=>{
  if(!check())return;const channel=btn.dataset.channel,dest=acShareTarget(channel,video&&channel==='whatsapp'?'':t.value.trim(),b.value.trim(),phone.value);
  if(!dest){tell('Revisa el número de celular: ingresa 10 dígitos de Colombia o el prefijo internacional con +.');phone.focus();return;}
  // Iniciar la copia durante el gesto de usuario y abrir el canal sin esperar al portapapeles.
  const pending=!video&&dest.copy?copy():null;
  const link=document.createElement('a');link.href=dest.url;link.target='_blank';link.rel='noopener noreferrer';document.body.append(link);link.click();link.remove();
  if(video){try{if(!downloaded)downloadFile();tell('Adjunta el archivo '+file.name+' desde Descargas en '+AC_SHARE_CHANNELS[channel].label+' y confirma el envío. Si no lo encuentras, pulsa Descargar video.');}catch(_){tell('No se pudo iniciar la descarga. Pulsa Descargar video y adjúntalo en el canal abierto.');}return;}
  const copied=pending?await pending:false;
  tell(dest.copy?(copied?'Texto copiado. Pégalo en '+AC_SHARE_CHANNELS[btn.dataset.channel].label+' y elige destinatarios.':'Copia manualmente el texto y pégalo en el canal abierto.'):'Revisa el mensaje y confirma el envío en el canal elegido.');
 });
 const waTest=find('[data-wa-test]');
 if(waTest)waTest.onclick=async()=>{
  if(!check()||waTest.disabled)return;
  const number=acSharePhone(phone.value),message=acShareMessage(t.value,b.value),initiativeId=scope[2]?._cloudId;
  if(!number){tell('Ingresa el celular verificado como destinatario de prueba en Meta.');phone.focus();return;}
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
 dialog.showModal();
}

/* Catálogo informativo: ninguna capacidad de esta lista crea conexiones o gastos por sí sola. */
function acIntegrationsHTML(){
 const options=[
  ['WhatsApp Business API','Prueba de texto y enlaces desde Compartir; envíos automáticos aún no habilitados','Modo de prueba · requiere credenciales'],
  ['Microsoft Graph','Teams y Outlook: distribución autorizada','Compartir manual disponible'],
  ['Gmail API','Envío de correo desde cuentas autorizadas','Compartir manual disponible'],
  ['HeyGen u otro proveedor de avatares','Generación de video mediante API','Por integrar'],
  ['ElevenLabs u otro proveedor de voz','Generación de audio mediante API','Por integrar']
 ];
 return '<details class="cac-technical ac-integrations" ontoggle="cacFoldToggle(this)"><summary><span class="cac-fold-mark" aria-hidden="true">◇</span><span class="cac-fold-copy"><strong>Integraciones</strong><small>Canales, voz y video</small></span><span class="cac-fold-chevron" aria-hidden="true">⌄</span></summary><div class="cac-technical-content ac-integration-content">'+
 '<p>Las conexiones automáticas son opcionales. Cada organización podrá autorizar su proveedor y definir límites de consumo cuando estén habilitadas.</p>'+
 options.map(([name,desc,status])=>'<div class="ac-integration-row"><div><strong>'+name+'</strong><small>'+desc+'</small></div><span>'+status+'</span></div>').join('')+
 '<p class="ac-share-note">Las APIs de producción aún no están conectadas. WhatsApp tiene una prueba restringida a un destinatario autorizado; las demás integraciones requieren configuración segura, autorización y revisión de costos.</p></div></details>';
}
