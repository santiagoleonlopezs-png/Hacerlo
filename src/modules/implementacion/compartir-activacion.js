/* Compartir manualmente desde cualquier capacidad del Centro de Activación.
 * No publica recursos privados, no usa APIs de envío ni registra entregas. */
const AC_SHARE_CHANNELS={
 whatsapp:{label:'WhatsApp',home:'https://wa.me/'},
 teams:{label:'Microsoft Teams',home:'https://teams.microsoft.com/'},
 outlook:{label:'Outlook',home:'https://outlook.office.com/mail/deeplink/compose'},
 gmail:{label:'Gmail',home:'https://mail.google.com/mail/?view=cm&fs=1'}
};
function acShareMessage(title,body){return [String(title||'').trim(),String(body||'').trim()].filter(Boolean).join('\n\n');}
function acShareTarget(channel,title,body){
 const provider=AC_SHARE_CHANNELS[channel];if(!provider)return null;
 const enc=encodeURIComponent, message=acShareMessage(title,body);
 let url=provider.home;
 if(channel==='whatsapp')url+='?text='+enc(message);
 if(channel==='outlook')url+='?subject='+enc(title)+'&body='+enc(body);
 if(channel==='gmail')url+='&su='+enc(title)+'&body='+enc(body);
 // Teams recibe texto por pegado, no mediante un enlace privado o ficticio.
 if(channel==='teams'||url.length>7800)return {url:provider.home,copy:true};
 return {url,copy:false};
}
function acShareScope(){return [typeof cloudUserId==='undefined'?'':cloudUserId,typeof cloudOrgId==='undefined'?'':cloudOrgId,typeof current==='function'?current():null];}
function acShareOpen({title='',body='',file=null,note=''}={}){
 if(!String(title).trim()&&!String(body).trim()&&!file)return alert('Completa primero el contenido que quieres compartir.');
 const old=document.getElementById('ac-share-dialog');if(old){old.close();old.remove();}
 const scope=acShareScope(),dialog=document.createElement('dialog');dialog.id='ac-share-dialog';dialog.className='ac-share-dialog';dialog.setAttribute('aria-labelledby','ac-share-heading');
 dialog.innerHTML='<div class="ac-share-head"><h3 id="ac-share-heading">Compartir</h3><button class="secondary ac-share-close" type="button" data-close aria-label="Cerrar">×</button></div>'+
 '<label>Asunto o título<input data-title maxlength="150"></label><label>Mensaje<textarea data-body rows="6"></textarea></label>'+
 '<p data-file-note class="ac-share-note"></p><label class="ac-share-consent"><input type="checkbox" data-consent> Confirmo que puedo compartir este contenido con los destinatarios elegidos.</label>'+
 '<div class="ac-share-options">'+Object.entries(AC_SHARE_CHANNELS).map(([k,v])=>'<button class="secondary" type="button" data-channel="'+k+'">'+v.label+'</button>').join('')+'</div>'+
 '<div class="ac-share-options ac-share-extra"><button class="secondary" type="button" data-copy>Copiar texto</button><button class="secondary" type="button" data-native hidden>Compartir archivo</button><button class="secondary" type="button" data-download hidden>Descargar archivo</button></div>'+
 '<p class="ac-share-note">Elige los destinatarios y confirma el envío en la aplicación. HACERLO no lo envía ni verifica la entrega.</p><p data-status role="status" aria-live="polite" class="ac-share-status"></p>';
 document.body.append(dialog);
 const find=s=>dialog.querySelector(s),t=find('[data-title]'),b=find('[data-body]'),status=find('[data-status]'),consent=find('[data-consent]');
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
 find('[data-file-note]').textContent=[note,file?'Archivo disponible: '+file.name+'. En los canales web, adjúntalo desde Descargas o usa Compartir archivo si está disponible.':''].filter(Boolean).join(' ');
 find('[data-close]').onclick=()=>dialog.close();
 dialog.addEventListener('close',()=>dialog.remove(),{once:true});
 find('[data-copy]').onclick=async()=>{if(!check())return;tell(await copy()?'Texto copiado. Puedes pegarlo en el canal elegido.':'Selecciona y copia el asunto y el mensaje manualmente.');};
 dialog.querySelectorAll('[data-channel]').forEach(btn=>btn.onclick=async()=>{
  if(!check())return;const dest=acShareTarget(btn.dataset.channel,t.value.trim(),b.value.trim());
  if(!dest)return;
  // Iniciar la copia durante el gesto de usuario y abrir el canal sin esperar al portapapeles.
  const pending=dest.copy?copy():null;
  const link=document.createElement('a');link.href=dest.url;link.target='_blank';link.rel='noopener noreferrer';document.body.append(link);link.click();link.remove();
  const copied=pending?await pending:false;
  tell(dest.copy?(copied?'Texto copiado. Pégalo en '+AC_SHARE_CHANNELS[btn.dataset.channel].label+' y elige destinatarios.':'Copia manualmente el texto y pégalo en el canal abierto.'):'Revisa el mensaje y confirma el envío en el canal elegido.');
 });
 const native=find('[data-native]'),download=find('[data-download]');
 if(file){
  download.hidden=false;download.onclick=()=>{if(!check())return;const url=URL.createObjectURL(file),a=document.createElement('a');a.href=url;a.download=file.name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);tell('Archivo descargado. Adjúntalo en el canal elegido.');};
  try{native.hidden=!(typeof navigator.share==='function'&&navigator.canShare?.({files:[file]}));}catch(_){}
  native.onclick=async()=>{if(!check())return;try{await navigator.share({files:[file],title:t.value,text:b.value});tell('Archivo compartido con el dispositivo; la entrega no está verificada.');}catch(e){if(e?.name!=='AbortError')tell('No se pudo compartir el archivo directamente. Descárgalo y adjúntalo en el canal elegido.');}};
 }
 dialog.showModal();
}
