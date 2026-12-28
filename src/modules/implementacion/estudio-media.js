/* HACERLO · Producción audiovisual. Archivos privados e integraciones generativas opcionales. */
const CS_MEDIA_BUCKET='hacerlo-studio-media',CS_MEDIA_LIMIT=20*1024*1024,CS_RECORD_SECONDS=180;
const CS_MEDIA_TYPES={avatars:{'image/png':'png','image/jpeg':'jpg','image/webp':'webp','video/mp4':'mp4','video/webm':'webm'},audio:{'audio/mpeg':'mp3','audio/wav':'wav','audio/x-wav':'wav','audio/mp4':'m4a','audio/webm':'webm','audio/ogg':'ogg','audio/aac':'aac'}};
const CS_UUID='[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
let csRecordingJob=null,csMediaCache=new Map(),csMediaEpoch=0;
function csMediaOrg(){return typeof cloudOrgId!=='undefined'&&new RegExp('^'+CS_UUID+'$','i').test(String(cloudOrgId||''))?String(cloudOrgId):'';}
function csMediaType(kind,name,mime){const types=CS_MEDIA_TYPES[kind]||{},base=String(mime||'').split(';')[0].toLowerCase();if(types[base])return base;if(base&&base!=='application/octet-stream')return '';let ext=String(name||'').split('.').pop().toLowerCase();if(ext==='jpeg')ext='jpg';return Object.keys(types).find(k=>types[k]===ext)||'';}
function csMediaRef(kind,raw){
 if(!raw||typeof raw!=='object'||!CS_MEDIA_TYPES[kind])return null;
 const path=String(raw.path||''),pattern=new RegExp('^'+CS_UUID+'/'+kind+'/'+CS_UUID+'--[a-z0-9._-]{1,105}$','i');
 if(!pattern.test(path))return null;
 const mime=csMediaType(kind,path,raw.mime);if(!mime)return null;
 return {path,mime,name:csClip(raw.name||path.split('--').slice(1).join('--'),100)};
}
function csProductionNormalize(raw){
 const avatar=csMediaRef('avatars',raw?.avatar),audio=csMediaRef('audio',raw?.audio);
 let voice=['none','file','device','avatar'].includes(raw?.voice)?raw.voice:'none';
 if(voice==='file'&&!audio||voice==='avatar'&&!avatar?.mime.startsWith('video/'))voice='none';
 const aiAvatarJob=/^[A-Za-z0-9_-]+\.[a-f0-9]{64}$/.test(String(raw?.aiAvatarJob||''))?csClip(raw.aiAvatarJob,1500):'';
 return {avatar,audio,voice,voiceURI:csClip(raw?.voiceURI,200),...(aiAvatarJob?{aiAvatarJob}:{})};
}
function csProduction(d){return csProductionNormalize(d?.production);}
function csMediaClient(){const org=csMediaOrg();if(!org||typeof cloudReady==='undefined'||!cloudReady||typeof sb==='undefined'||!sb.storage)throw Error('Inicia sesión y conecta tu empresa para gestionar archivos.');return {org,bucket:sb.storage.from(CS_MEDIA_BUCKET)};}
function csMediaOwn(ref,kind,org=csMediaOrg()){const r=csMediaRef(kind,ref);if(!r||!org||!r.path.startsWith(org+'/'+kind+'/'))throw Error('Archivo no disponible en esta empresa.');return r;}
function csMediaValidate(kind,file){
 if(!file||!file.size)throw Error('Selecciona un archivo válido.');
 if(file.size>CS_MEDIA_LIMIT)throw Error('El archivo supera el máximo de 20 MB. Comprime el video o audio e intenta de nuevo.');
 const mime=csMediaType(kind,file.name,file.type);if(!mime)throw Error(kind==='avatars'?'Usa PNG, JPG, WebP, MP4 o WebM.':'Usa MP3, WAV, M4A, WebM, OGG o AAC.');
 return mime;
}
function csMediaFilename(kind,file,mime,org,id){const ext=CS_MEDIA_TYPES[kind][mime],name=csClip(file.name||('grabacion.'+ext),100),slug=name.replace(/\.[^.]+$/,'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,75)||'archivo';return {path:org+'/'+kind+'/'+id+'--'+slug+'.'+ext,mime,name};}
function csMediaRelease(){csMediaEpoch++;for(const value of csMediaCache.values())if(value.url)URL.revokeObjectURL(value.url);csMediaCache.clear();}
async function csMediaURL(kind,raw){
 const {org,bucket}=csMediaClient(),ref=csMediaOwn(raw,kind,org),epoch=csMediaEpoch;let entry=csMediaCache.get(ref.path);
 if(entry)return entry.promise;
 entry={};csMediaCache.set(ref.path,entry);
 entry.promise=(async()=>{try{const {data,error}=await bucket.download(ref.path);if(error||!data)throw Error(error?.message||'No se pudo descargar el archivo.');if(epoch!==csMediaEpoch||org!==csMediaOrg())throw Error('La sesión audiovisual cambió.');const blob=data.type===ref.mime?data:new Blob([data],{type:ref.mime});entry.blob=blob;entry.url=URL.createObjectURL(blob);return entry;}catch(err){if(csMediaCache.get(ref.path)===entry)csMediaCache.delete(ref.path);throw err;}})();return entry.promise;
}
function csMediaDirty(s,p){s.draft.production=p;s.dirty=true;s.notice='';s.preview=true;}
function csMediaSetVoice(mode){const s=csGet(current());if(s.busy||s.kind!=='video')return;csStopMedia();const p=csProduction(s.draft);if(mode==='file'&&!p.audio||mode==='avatar'&&!p.avatar?.mime.startsWith('video/'))return;p.voice=mode;csMediaDirty(s,p);s.voiceOpen=true;csRefresh();}
function csMediaChooseVoice(value){const s=csGet(current());if(s.busy||s.kind!=='video')return;csStopMedia();const p=csProduction(s.draft);p.voiceURI=csClip(value,200);p.voice='device';csMediaDirty(s,p);s.voiceOpen=true;csRefresh();}
function csMediaRemove(kind){const s=csGet(current());if(s.busy||s.kind!=='video')return;csStopMedia();const p=csProduction(s.draft);if(kind==='avatars'){p.avatar=null;if(p.voice==='avatar')p.voice='none';s.avatarOpen=true;}else{p.audio=null;if(p.voice==='file')p.voice='none';s.voiceOpen=true;}csMediaDirty(s,p);s.notice='Se desvinculó del video. El archivo sigue en la biblioteca de la empresa.';csRefresh();}
function csMediaFold(kind,open){const s=csGet(current());if(kind==='avatars')s.avatarOpen=open;else s.voiceOpen=open;}
function csMediaAttach(s,kind,ref){const p=csProduction(s.draft);if(kind==='avatars'){p.avatar=ref;if(p.voice==='avatar'&&!ref.mime.startsWith('video/'))p.voice='none';s.avatarOpen=true;}else{p.audio=ref;p.voice='file';s.voiceOpen=true;}csMediaDirty(s,p);}
async function csUploadMedia(s,kind,file){
 const mime=csMediaValidate(kind,file),{org,bucket}=csMediaClient(),ref=csMediaFilename(kind,file,mime,org,crypto.randomUUID()),epoch=csMediaEpoch;
 const typed=file.type===mime?file:new Blob([file],{type:mime});
 const {error}=await bucket.upload(ref.path,typed,{contentType:mime,upsert:false});if(error)throw Error(error.message||'No se pudo guardar el archivo.');
 if(csUI!==s||s.kind!=='video'||org!==csMediaOrg()||epoch!==csMediaEpoch)return false;
 const entry={blob:typed,url:URL.createObjectURL(typed)};entry.promise=Promise.resolve(entry);csMediaCache.set(ref.path,entry);csMediaAttach(s,kind,ref);s.mediaLibrary=null;s.notice='Archivo guardado en la biblioteca privada. Guarda el recurso para conservar el vínculo.';return true;
}
async function csPickMedia(kind,input,useAvatarVoice=false){const s=csGet(current()),file=input.files?.[0];if(!file||s.busy||s.kind!=='video')return;input.value='';try{const mime=csMediaValidate(kind,file);if(useAvatarVoice&&(kind!=='avatars'||!mime.startsWith('video/')))throw Error('Importa un video MP4 o WebM con voz incorporada.');csMediaClient();}catch(err){csNotice(err.message);return;}
 if(!confirm('¿Tienes autorización para utilizar y compartir este archivo dentro de tu empresa?'))return;csStopMedia();s.busy=true;s.notice='Cargando archivo…';if(kind==='avatars')s.avatarOpen=true;else s.voiceOpen=true;csRefresh();try{if(await csUploadMedia(s,kind,file)&&useAvatarVoice){const p=csProduction(s.draft);p.voice='avatar';csMediaDirty(s,p);s.notice='Avatar con audio original seleccionado. Reproduce el clip y guarda el recurso; ya puedes exportar con audio si el video contiene voz.';}}catch(err){if(csUI===s)s.notice='No se pudo cargar: '+err.message;}finally{if(csUI===s){s.busy=false;csRefresh();}}}
async function csMediaLibrary(kind){const s=csGet(current());if(s.busy||s.kind!=='video')return;
 try{const {org,bucket}=csMediaClient(),epoch=csMediaEpoch;s.busy=true;s.notice='Abriendo biblioteca…';if(kind==='avatars')s.avatarOpen=true;else s.voiceOpen=true;csRefresh();
  const rows=[];for(let offset=0;offset<1000;offset+=100){const {data,error}=await bucket.list(org+'/'+kind,{limit:100,offset,sortBy:{column:'created_at',order:'desc'}});if(error)throw Error(error.message);const batch=Array.isArray(data)?data:[];for(const f of batch){const r=csMediaRef(kind,{path:org+'/'+kind+'/'+f.name,mime:f.metadata?.mimetype,name:String(f.name).split('--').slice(1).join('--')});if(r)rows.push(r);}if(batch.length<100)break;}
  if(csUI===s&&epoch===csMediaEpoch&&org===csMediaOrg()){s.mediaLibrary={kind,rows};s.notice='';}
 }catch(err){if(csUI===s)s.notice='Biblioteca no disponible: '+err.message;}finally{if(csUI===s){s.busy=false;csRefresh();}}}
function csMediaSelect(kind,index){const s=csGet(current()),ref=s.mediaLibrary?.kind===kind?s.mediaLibrary.rows[Number(index)]:null;if(s.busy||!ref||s.kind!=='video')return;try{csMediaOwn(ref,kind);csStopMedia();csMediaAttach(s,kind,ref);s.mediaLibrary=null;csRefresh();}catch(err){csNotice(err.message);}}
function csMediaLibraryHTML(s,kind){if(s.mediaLibrary?.kind!==kind)return '';const rows=s.mediaLibrary.rows;return rows.length?'<label>Archivos de tu empresa<select aria-label="Seleccionar archivo guardado" onchange="if(this.value!==\'\')csMediaSelect(\''+kind+'\',this.value)"><option value="">Selecciona un archivo</option>'+rows.map((r,i)=>'<option value="'+i+'">'+csEsc(r.name)+'</option>').join('')+'</select></label>':'<p class="cs-note">Todavía no hay archivos de este tipo.</p>';}
function csVoiceLocale(v){return String(v?.lang||'').toLowerCase().replace(/_/g,'-');}
function csIsColombianVoice(v){return csVoiceLocale(v)==='es-co';}
function csIsNaturalVoice(v){return /\b(?:natural|neural|neuronal)\b/i.test(String(v?.name||''));}
function csLocalVoices(){return typeof speechSynthesis==='undefined'?[]:speechSynthesis.getVoices().filter(v=>v.localService&&/^es(?:-|$)/.test(csVoiceLocale(v)));}
function csStudioVoices(){
 if(typeof speechSynthesis==='undefined')return [];
 const voices=speechSynthesis.getVoices().filter(v=>v.voiceURI&&/^es(?:-|$)/.test(csVoiceLocale(v))&&(v.localService||csIsColombianVoice(v)||csIsNaturalVoice(v)));
 return voices.sort((a,b)=>Number(csIsColombianVoice(b))-Number(csIsColombianVoice(a))||Number(csIsNaturalVoice(b))-Number(csIsNaturalVoice(a))||Number(b.localService)-Number(a.localService));
}
function csVoiceOptions(p,voices=csStudioVoices()){
 const colombia=voices.filter(csIsColombianVoice),natural=voices.filter(v=>!csIsColombianVoice(v)&&csIsNaturalVoice(v)),other=voices.filter(v=>!csIsColombianVoice(v)&&!csIsNaturalVoice(v)),option=v=>'<option value="'+csEsc(v.voiceURI)+'" '+(p.voiceURI===v.voiceURI?'selected':'')+'>'+csEsc(v.name)+(v.localService?'':' · en línea')+'</option>';
 const missing=p.voiceURI&&!voices.some(v=>v.voiceURI===p.voiceURI)?'<option value="'+csEsc(p.voiceURI)+'" selected disabled>Voz guardada no disponible</option>':'';
 return '<option value="" '+(!p.voiceURI?'selected':'')+'>Voz del dispositivo</option>'+missing+
 '<optgroup label="Español (Colombia)">'+(colombia.length?colombia.map(option).join(''):'<option disabled>No disponible en este navegador</option>')+'</optgroup>'+
 (natural.length?'<optgroup label="Voces naturales · otros acentos">'+natural.map(option).join('')+'</optgroup>':'')+(other.length?'<optgroup label="Otras voces en español">'+other.map(option).join('')+'</optgroup>':'');
}
function csRefreshVoiceOptions(el){const s=csUI;if(!s||s.kind!=='video'||!el)return;const p=csProduction(s.draft),voices=csStudioVoices(),html=csVoiceOptions(p,voices);if(el.dataset.csVoiceOptions!==html){el.innerHTML=html;el.value=p.voiceURI;el.dataset.csVoiceOptions=html;}const note=document.querySelector('[data-cs-colombia-note]');if(note)note.hidden=voices.some(csIsColombianVoice);const natural=document.querySelector('[data-cs-natural-note]');if(natural)natural.textContent=csNaturalVoiceNote(voices);}
if(typeof speechSynthesis!=='undefined'&&speechSynthesis.addEventListener)speechSynthesis.addEventListener('voiceschanged',()=>{const el=typeof document!=='undefined'?document.querySelector('[data-cs-voice-select]'):null;if(el)csRefreshVoiceOptions(el);});
function csNaturalVoiceNote(voices){return voices.some(csIsNaturalVoice)?'Elige una voz Natural o Neural para una locución más fluida.':'Este navegador no ofrece voces identificadas como naturales. Para una locución más realista, puedes importar un audio de voz IA o una grabación.';}
function csResolveStudioVoice(p,voices=csStudioVoices()){
 if(p.voiceURI){const v=voices.find(v=>v.voiceURI===p.voiceURI);if(!v)throw Error('La voz seleccionada no está disponible. Elige otra voz.');return v;}
 const local=voices.filter(v=>v.localService);return local.find(csIsColombianVoice)||local[0]||null;
}
// Proveedores por API, opcionales. Las credenciales viven exclusivamente en el motor.
const CS_MEDIA_AI_ENGINE='https://hacerlo-engine.onrender.com/api/media';
async function csMediaAIRequest(s,route,data={},asBlob=false){
 const x=current();if(!x?._cloudId||!cloudReady)throw Error('Sincroniza la iniciativa e inicia sesión antes de conectar un proveedor.');
 const {data:{session}}=await sb.auth.getSession();if(!session?.access_token)throw Error('Tu sesión ha expirado.');
 if(csUI!==s||s.key!==csKey(current()))throw Error('La iniciativa cambió durante la operación.');
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),150000);
 try{const res=await fetch(CS_MEDIA_AI_ENGINE+'/'+route,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+session.access_token,'X-Supabase-Apikey':SUPABASE_PUBLISHABLE_KEY},body:JSON.stringify({initiative_id:x._cloudId,...data}),signal:controller.signal});
  if(!res.ok){const problem=await res.json().catch(()=>null);throw Error(typeof problem?.detail==='string'?problem.detail:'La integración no está disponible (HTTP '+res.status+').');}
  if(csUI!==s||s.key!==csKey(current()))throw Error('La iniciativa cambió durante la operación.');
  return asBlob?await res.blob():await res.json();
 }finally{clearTimeout(timer);}
}
function csMediaAIButton(label,handler,enabled){return '<button type="button" class="secondary cs-small" onclick="'+handler+'" '+(enabled?'':'disabled')+'>'+label+'</button>';}
function csMediaAIHeader(s,kind){
 const ready=kind==='voice'?s.mediaProviders?.voice_ready:s.mediaProviders?.avatar_ready;
 return '<small class="cs-ai-status">'+(ready?'Proveedor configurado':s.mediaProviders?'Pendiente de activar':'Pendiente de comprobar')+'</small>';
}
function csMediaAIVoiceHTML(s,p){
 const ready=!s.busy&&s.mediaProviders?.voice_ready;
 return '<details class="cs-ai-fold" '+(s.aiVoiceOpen?'open':'')+' ontoggle="csMediaAIFold(\'voice\',this.open)"><summary>Voz neuronal IA · Colombia '+csMediaAIHeader(s,'voice')+'</summary><div class="cs-media-fields"><label>Voz<select onchange="csSetNeuralVoice(this.value)" '+(s.busy?'disabled':'')+'><option value="es-CO-SalomeNeural" '+(s.aiVoice!=='es-CO-GonzaloNeural'?'selected':'')+'>Salomé · Femenina</option><option value="es-CO-GonzaloNeural" '+(s.aiVoice==='es-CO-GonzaloNeural'?'selected':'')+'>Gonzalo · Masculina</option></select></label><p class="cs-note">Microsoft Azure Speech · genera un archivo WAV con la locución de las escenas y lo guarda en tu biblioteca privada. Consumo según el plan contratado.</p><div class="cs-buttons">'+csMediaAIButton('Comprobar conexión','csCheckMediaProviders()',!s.busy)+csMediaAIButton('Generar voz IA','csGenerateNeuralVoice()',ready)+'</div></div></details>';
}
async function csCopyAvatarScript(){
 const s=csGet(current());if(s.busy||s.kind!=='video')return;
 const script=s.draft.sections.map(r=>String(r.narration||r.body||'').trim()).filter(Boolean).join('\n\n');
 if(!script){csNotice('Escribe primero la locución de las escenas.');return;}
 try{await navigator.clipboard.writeText(script);if(csUI===s)csNotice('Guion copiado. Pégalo en HeyGen; revisa que no contenga información confidencial.');}catch(_){if(csUI===s)csNotice('No se pudo copiar automáticamente. Copia la locución desde las escenas.');}
}
function csMediaAIAvatarHTML(s,p){
 const valid=!!p.avatar&&['image/png','image/jpeg'].includes(p.avatar.mime)&&p.voice==='file'&&['audio/wav','audio/x-wav'].includes(p.audio?.mime);
 return '<details class="cs-ai-fold" '+(s.aiAvatarOpen?'open':'')+' ontoggle="csMediaAIFold(\'avatar\',this.open)"><summary>Avatar con movimiento labial IA · API de pago '+csMediaAIHeader(s,'avatar')+'</summary><div class="cs-media-fields"><p class="cs-note">HeyGen · Avatar 6 Turbo. Selecciona una imagen PNG o JPG y una locución WAV de hasta 2 min. Tarifa de referencia: US$3 por minuto; se confirma antes de generar.</p><div class="cs-buttons">'+csMediaAIButton('Comprobar conexión','csCheckMediaProviders()',!s.busy)+(!p.aiAvatarJob?csMediaAIButton('Generar avatar IA','csStartAvatarAI()',!s.busy&&valid&&s.mediaProviders?.avatar_ready):csMediaAIButton('Consultar estado','csCheckAvatarAI()',!s.busy&&s.mediaProviders?.avatar_ready)+(s.aiAvatarStatus==='completed'?csMediaAIButton('Incorporar video','csImportAvatarAI()',!s.busy&&s.mediaProviders?.avatar_ready):'')+csMediaAIButton('Desvincular solicitud','csDetachAvatarAI()',!s.busy))+'</div>'+(p.aiAvatarJob?'<p class="cs-note">Solicitud '+({completed:'lista para incorporar',failed:'fallida',cancelled:'cancelada',processing:'en procesamiento',pending:'pendiente'}[s.aiAvatarStatus]||'guardada')+'. Guarda el recurso para poder recuperarla al regresar.</p>':'')+'</div></details>';
}
function csMediaAIFold(kind,open){const s=csGet(current());if(kind==='voice')s.aiVoiceOpen=open;else s.aiAvatarOpen=open;}
function csSetNeuralVoice(value){const s=csGet(current());if(!s.busy&&['es-CO-SalomeNeural','es-CO-GonzaloNeural'].includes(value))s.aiVoice=value;}
async function csMediaAIOperation(s,notice,operation){
 if(s.busy||s.kind!=='video')return;
 csStopMedia();s.busy=true;s.notice=notice;csRefresh();
 try{await operation();}catch(err){if(csUI===s)s.notice=err.message||'No fue posible completar la operación.';}
 finally{if(csUI===s){s.busy=false;csRefresh();}}
}
async function csCheckMediaProviders(){const s=csGet(current());await csMediaAIOperation(s,'Comprobando configuración de los proveedores…',async()=>{s.mediaProviders=await csMediaAIRequest(s,'status');s.notice=s.mediaProviders.voice_ready||s.mediaProviders.avatar_ready?'Estado de integraciones actualizado.':'Integraciones preparadas; faltan las credenciales o autorización de tu empresa. No se generó ningún cargo.';});}
async function csGenerateNeuralVoice(){
 const s=csGet(current());if(s.busy||s.kind!=='video'||!s.mediaProviders?.voice_ready)return;
 const text=s.draft.sections.map(r=>String(r.narration||r.body||'').trim()).filter(Boolean).join('\n\n'),voice=s.aiVoice||'es-CO-SalomeNeural';
 if(!text||text.length>2200){csNotice('La locución debe tener entre 1 y 2200 caracteres. Divide un guion largo en varios videos.');return;}
 if(!confirm('Se enviará el guion a Azure Speech ('+text.length+' caracteres). Evita datos personales o confidenciales. Puede consumir tu cuota de voz. El audio previo permanece en la biblioteca. ¿Generar?'))return;
 await csMediaAIOperation(s,'Generando locución neuronal…',async()=>{const audio=await csMediaAIRequest(s,'speech',{voice_id:voice,text,consent:true},true);if(csUI!==s)return;const file=new File([audio],'Locucion-'+(voice.includes('Gonzalo')?'Gonzalo':'Salome')+'.wav',{type:'audio/wav'});if(await csUploadMedia(s,'audio',file))s.notice='Locución neuronal guardada. Guarda el recurso para conservar el vínculo.';});
}
async function csStartAvatarAI(){
 const s=csGet(current()),p=csProduction(s.draft);if(s.busy||s.kind!=='video'||!s.mediaProviders?.avatar_ready||p.aiAvatarJob||p.voice!=='file'||!['image/png','image/jpeg'].includes(p.avatar?.mime)||!['audio/wav','audio/x-wav'].includes(p.audio?.mime))return;
 if(!confirm('HeyGen recibirá la imagen y el audio para sincronizar labios. Usa un avatar propio, ficticio o expresamente autorizado. El proveedor puede conservar copias. Tarifa de referencia US$3/min, máx. US$6 por 2 minutos antes de impuestos; consulta tu plan. ¿Autorizas este consumo?'))return;
 const refs=p.avatar.path+'|'+p.audio.path;if(s.aiAvatarRequest?.refs!==refs)s.aiAvatarRequest={refs,id:crypto.randomUUID()};
 await csMediaAIOperation(s,'Enviando la solicitud de avatar IA (puede tardar varios minutos)…',async()=>{const result=await csMediaAIRequest(s,'avatar',{image_path:p.avatar.path,audio_path:p.audio.path,request_id:s.aiAvatarRequest.id,consent:true});if(csUI!==s)return;const next=csProduction(s.draft);next.aiAvatarJob=result.token;csMediaDirty(s,next);s.aiAvatarStatus='pending';s.avatarOpen=true;s.notice='Solicitud iniciada. Guarda el recurso y consulta el estado en Avatar con movimiento labial IA.';});
}
async function csCheckAvatarAI(){
 const s=csGet(current()),p=csProduction(s.draft);if(s.busy||!p.aiAvatarJob||!s.mediaProviders?.avatar_ready)return;
 await csMediaAIOperation(s,'Consultando el estado del avatar IA…',async()=>{const result=await csMediaAIRequest(s,'avatar-status',{token:p.aiAvatarJob});s.aiAvatarStatus=result.status;s.notice=result.status==='completed'?'El video está listo. Pulsa Incorporar video.':['failed','cancelled'].includes(result.status)?'La generación no se completó. Revisa el proveedor antes de crear otra solicitud.':'Tu avatar sigue en procesamiento. Consulta nuevamente más tarde.';});
}
function csDetachAvatarAI(){const s=csGet(current()),p=csProduction(s.draft);if(s.busy||!p.aiAvatarJob||!confirm('Desvincular no cancela la generación ni revierte posibles cargos. ¿Continuar?'))return;delete p.aiAvatarJob;s.aiAvatarStatus=null;s.aiAvatarRequest=null;csMediaDirty(s,p);csRefresh();}
async function csImportAvatarAI(){
 const s=csGet(current()),p=csProduction(s.draft);if(s.busy||!p.aiAvatarJob||s.aiAvatarStatus!=='completed'||!s.mediaProviders?.avatar_ready)return;
 if(!confirm('Se reemplazará el avatar vinculado por el video con sincronización labial. La imagen y la locución anteriores permanecen en tu biblioteca. ¿Continuar?'))return;
 await csMediaAIOperation(s,'Incorporando video a la biblioteca privada…',async()=>{const video=await csMediaAIRequest(s,'avatar-download',{token:p.aiAvatarJob},true);if(csUI!==s)return;const file=new File([video],'Avatar-IA.mp4',{type:'video/mp4'});if(await csUploadMedia(s,'avatars',file)){const next=csProduction(s.draft);next.voice='avatar';delete next.aiAvatarJob;csMediaDirty(s,next);s.aiAvatarStatus=null;s.aiAvatarRequest=null;s.notice='Avatar con voz incorporado. Guarda el recurso para conservar el vínculo.';}});
}
function csMediaEditor(s){const p=csProduction(s.draft),disabled=s.busy?'disabled':'',voices=csStudioVoices(),recording=csRecordingJob?.owner===s;
 const avatarName=p.avatar?csEsc(p.avatar.name):'Sin avatar',voiceName=p.voice==='file'?csEsc(p.audio?.name||'Archivo'):p.voice==='avatar'?'Audio del avatar':p.voice==='device'?'Voz del dispositivo':'Sin voz';
 const mediaButton=(name,handler,extra='')=>'<button type="button" class="secondary cs-small '+extra+'" onclick="'+handler+'" '+disabled+'>'+name+'</button>';
 const pick=(kind,accept,label)=>'<label class="cs-file-label">'+label+'<input type="file" accept="'+accept+'" onchange="csPickMedia(\''+kind+'\',this)" '+disabled+'></label>';
 return '<details class="cs-media-fold" '+(s.avatarOpen?'open':'')+' ontoggle="csMediaFold(\'avatars\',this.open)"><summary><span>◉ Avatar o presentador</span><small>'+avatarName+'</small></summary><div class="cs-media-fields">'+
  '<div class="cs-external-avatar"><strong>Avatar hablando · Importar video</strong><p class="cs-note">Crea tu avatar en HeyGen (tiene un plan gratuito), descarga el MP4 con voz y súbelo aquí. Se conservará el audio original y la sincronización que trae el video. Verifica los límites y la marca de agua del plan.</p><div class="cs-buttons"><a class="cs-external-link" href="https://www.heygen.com/" target="_blank" rel="noopener noreferrer">Abrir HeyGen ↗</a>'+mediaButton('Copiar guion','csCopyAvatarScript()')+'</div><label class="cs-file-label">Importar avatar con voz<input type="file" accept="video/mp4,video/webm" onchange="csPickMedia(\'avatars\',this,true)" '+disabled+'></label><p class="cs-note">MP4 o WebM · máx. 20 MB. Revisa los permisos de uso; no envíes guiones confidenciales a proveedores externos.</p></div>'+
  pick('avatars','image/png,image/jpeg,image/webp,video/mp4,video/webm','Importar imagen o video (locución independiente)')+'<div class="cs-buttons">'+mediaButton('Biblioteca de avatares',"csMediaLibrary('avatars')")+(p.avatar?mediaButton('Sin avatar',"csMediaRemove('avatars')"):'')+'</div>'+csMediaLibraryHTML(s,'avatars')+'<p class="cs-note">PNG, JPG, WebP, MP4 o WebM · máx. 20 MB. Una imagen fija solo tiene animación básica; no sincroniza los labios. Para conservar un avatar hablando, importa el video con voz o utiliza la API opcional.</p>'+csMediaAIAvatarHTML(s,p)+'</div></details>'+
 '<details class="cs-media-fold" '+(s.voiceOpen||recording?'open':'')+' ontoggle="csMediaFold(\'audio\',this.open)"><summary><span>♫ Locución</span><small>'+voiceName+'</small></summary><div class="cs-media-fields">'+
 '<label>Origen de voz<select onchange="csMediaSetVoice(this.value)" '+disabled+'><option value="none" '+(p.voice==='none'?'selected':'')+'>Sin voz</option><option value="device" '+(p.voice==='device'?'selected':'')+'>Voz del dispositivo (vista previa)</option><option value="file" '+(p.voice==='file'?'selected':'')+' '+(!p.audio?'disabled':'')+'>Audio importado o grabado</option><option value="avatar" '+(p.voice==='avatar'?'selected':'')+' '+(!p.avatar?.mime.startsWith('video/')?'disabled':'')+'>Audio original del avatar</option></select></label>'+
 (p.voice==='device'?'<label>Voz en español<select data-cs-voice-select onfocus="csRefreshVoiceOptions(this)" onpointerdown="csRefreshVoiceOptions(this)" onchange="csMediaChooseVoice(this.value)" '+disabled+'>'+csVoiceOptions(p,voices)+'</select></label><p class="cs-note" data-cs-colombia-note '+(voices.some(csIsColombianVoice)?'hidden':'')+'>Para escuchar un acento colombiano, habilita una voz en español (Colombia) en tu dispositivo o prueba otro navegador. También puedes importar audio colombiano.</p><p class="cs-note" data-cs-natural-note>'+csEsc(csNaturalVoiceNote(voices))+'</p><p class="cs-note">Las voces del navegador sirven para escuchar el guion. Las voces en línea requieren tu autorización; para exportar con voz, importa o graba un audio.</p>':'')+
 pick('audio','audio/mpeg,audio/wav,audio/x-wav,audio/mp4,audio/webm,audio/ogg,audio/aac,.mp3,.wav,.m4a,.ogg,.webm','Importar voz IA o humana')+'<div class="cs-buttons">'+(s.recordingBackup?mediaButton('Descargar grabación pendiente','csDownloadRecording()'):'')+(recording?'<button class="secondary cs-small" type="button" onclick="csRecordStop()" '+(csRecordingJob.recorder?'':'disabled')+'>■ Terminar grabación</button><button class="secondary cs-small" type="button" onclick="csRecordStop(true)">Cancelar</button>':mediaButton('● Grabar mi voz','csRecordStart()')+mediaButton('Biblioteca de audios',"csMediaLibrary('audio')")+(p.audio?mediaButton('Quitar audio',"csMediaRemove('audio')") :''))+'</div>'+csMediaLibraryHTML(s,'audio')+(p.voice==='avatar'?'<p class="cs-note">Se conserva el audio que ya trae el clip, si lo contiene.</p>':'')+csMediaAIVoiceHTML(s,p)+'<p class="cs-note">Una pista para todo el video; las escenas se ajustan proporcionalmente a la locución. Máx. 20 MB por archivo, 3 min por grabación.</p></div></details>';
}
function csMediaPreview(d){const p=csProduction(d);return p.avatar?'<div class="cs-avatar-preview" data-cs-avatar-preview>'+(p.avatar.mime.startsWith('image/')?'<img data-cs-media="avatar" alt="Avatar seleccionado">':'<video data-cs-media="avatar" controls playsinline preload="metadata" '+(p.voice==='avatar'?'':'muted')+' aria-label="Avatar de video"></video>')+'</div>':'';}
// Anima la imagen durante la voz, o reproduce el clip importado silenciado junto a la pista.
function csAvatarSpeaking(active,audio=null){
 if(typeof document==='undefined')return;
 const box=document.querySelector('[data-cs-avatar-preview]');if(!box)return;
 box.classList.toggle('cs-avatar-speaking',active);
 const video=box.querySelector('video');if(!video||csProduction(csUI?.draft).voice==='avatar')return;
 if(!active){video.pause();return;}
 video.muted=true;video.loop=true;
 if(audio&&Number.isFinite(video.duration)&&video.duration>0){const time=audio.currentTime%video.duration;if(Number.isFinite(time)&&Math.abs(video.currentTime-time)>.35)video.currentTime=time;}
 const play=video.play();if(play?.catch)play.catch(()=>{});
}
function csMountVoiceMotion(el){
 if(el.dataset.csVoiceMotion)return;el.dataset.csVoiceMotion='1';
 el.addEventListener('playing',()=>{if(el.isConnected)csAvatarSpeaking(true,el);});
 for(const event of ['pause','ended','waiting','error','emptied'])el.addEventListener(event,()=>{if(el.isConnected)csAvatarSpeaking(false);});
 el.addEventListener('seeked',()=>{if(el.isConnected&&!el.paused&&!el.ended)csAvatarSpeaking(true,el);});
}
function csMediaAudioPreview(d){const p=csProduction(d);return p.voice==='file'?'<audio class="cs-audio-preview" data-cs-media="audio" controls preload="metadata" aria-label="Locución del video"></audio>':p.voice==='device'?'<div class="cs-buttons"><button type="button" class="secondary cs-small" onclick="csNarrateScene()">▷ Escuchar locución de esta escena</button><button type="button" class="secondary cs-small" onclick="csStopMedia()">■ Detener</button></div>':'';}
function csMediaMount(){if(!csActive||!csUI?.preview||csUI.kind!=='video'||typeof document==='undefined'||!document.querySelectorAll)return;const s=csUI,p=csProduction(s.draft);for(const el of document.querySelectorAll('[data-cs-media]')){const avatar=el.dataset.csMedia==='avatar',ref=avatar?p.avatar:p.audio;if(!ref)continue;if(!avatar&&p.voice==='file')csMountVoiceMotion(el);if(el.dataset.csLoaded===ref.path)continue;el.dataset.csLoaded=ref.path;csMediaURL(avatar?'avatars':'audio',ref).then(entry=>{if(csUI===s&&el.isConnected){el.onerror=()=>{if(csUI===s&&el.isConnected)csNotice('El navegador no puede reproducir este archivo. Prueba con otro formato.');};el.src=entry.url;}}).catch(err=>{if(csUI===s&&el.isConnected){delete el.dataset.csLoaded;csNotice('No se pudo abrir el archivo: '+err.message);}});}}
function csNarrateScene(){try{
 const {s,d}=csCurrentContent(),p=csProduction(d);
 if(s.kind!=='video'||p.voice!=='device'||typeof speechSynthesis==='undefined'||typeof SpeechSynthesisUtterance==='undefined')throw Error('La voz del navegador no está disponible.');
 const voice=csResolveStudioVoice(p);
 if(!voice)throw Error('No se encontró una voz local en español. Selecciona una voz colombiana disponible o importa un audio.');
 if(!voice.localService&&!confirm('Esta voz funciona en línea y enviará el texto de esta escena al servicio de voz del navegador. No uses datos personales o confidenciales. ¿Continuar?'))return;
 csStopMedia();const token=csAudioToken,r=d.sections[Math.min(s.slide,d.sections.length-1)],u=new SpeechSynthesisUtterance(r.narration||r.body);
 u.voice=voice;u.lang=voice.lang;u.rate=csIsNaturalVoice(voice)?1:.94;
 const motion=active=>{if(token===csAudioToken)csAvatarSpeaking(active);};
 u.onstart=()=>motion(true);u.onresume=()=>motion(true);u.onpause=()=>motion(false);u.onend=()=>motion(false);u.onerror=()=>{if(token===csAudioToken){motion(false);csNotice('No se pudo reproducir la voz seleccionada.');}};speechSynthesis.speak(u);
 }catch(err){csNotice(err.message);}}
async function csRecordStart(){const s=csGet(current());if(s.busy||s.kind!=='video'||csRecordingJob)return;try{csMediaClient();if(typeof navigator==='undefined'||!navigator.mediaDevices?.getUserMedia||typeof MediaRecorder==='undefined')throw Error('Este navegador no permite grabar el micrófono. Puedes importar un audio.');}catch(err){csNotice(err.message);return;}
 if(!confirm('Se solicitará acceso al micrófono. La grabación se guardará en la biblioteca privada al terminar. ¿Continuar?'))return;
 csStopMedia();const job={owner:s,recorder:null,stream:null,canceled:false,chunks:[],timer:null};csRecordingJob=job;s.busy=true;s.voiceOpen=true;s.notice='Esperando permiso del micrófono…';csRefresh();
 try{job.stream=await navigator.mediaDevices.getUserMedia({audio:true});if(job.canceled||csRecordingJob!==job||csUI!==s){job.stream.getTracks().forEach(t=>t.stop());return;}
  const mime=['audio/webm;codecs=opus','audio/mp4','audio/webm','audio/ogg'].find(t=>MediaRecorder.isTypeSupported(t));if(!mime)throw Error('No hay un formato de audio compatible. Importa un archivo de voz.');
  const recorder=new MediaRecorder(job.stream,{mimeType:mime});job.recorder=recorder;
  recorder.ondataavailable=e=>{if(e.data?.size)job.chunks.push(e.data);};recorder.onerror=()=>{job.canceled=true;s.notice='No se pudo grabar. Intenta de nuevo.';csRecordStop(true);};
  recorder.onstop=async()=>{clearTimeout(job.timer);job.stream?.getTracks().forEach(t=>t.stop());
   if(csRecordingJob===job)csRecordingJob=null;if(csUI!==s||job.canceled){if(csUI===s){s.busy=false;csRefresh();}return;}
   let blob;try{const actual=csMediaType('audio','',recorder.mimeType)||mime.split(';')[0];blob=new Blob(job.chunks,{type:actual});blob.name='Grabacion-'+new Date().toISOString().replace(/[:.]/g,'-')+'.'+CS_MEDIA_TYPES.audio[actual];s.notice='Guardando grabación…';csRefresh();await csUploadMedia(s,'audio',blob);s.recordingBackup=null;}catch(err){if(csUI===s){if(blob?.size){s.recordingBackup={blob,name:blob.name};s.dirty=true;}s.notice='No se pudo guardar la grabación: '+err.message+(s.recordingBackup?' Descárgala desde Locución para conservarla.':'');}}finally{if(csUI===s){s.busy=false;csRefresh();}}};
  recorder.start(500);job.timer=setTimeout(()=>{if(csRecordingJob===job)csRecordStop();},CS_RECORD_SECONDS*1000);s.notice='Grabando… pulsa Terminar grabación cuando finalices.';csRefresh();
 }catch(err){job.stream?.getTracks().forEach(t=>t.stop());if(csRecordingJob===job)csRecordingJob=null;if(csUI===s&&!job.canceled){s.busy=false;s.notice='No se pudo usar el micrófono: '+err.message;csRefresh();}}}
function csDownloadRecording(){const s=csGet(current()),r=s.recordingBackup;if(r)csDownload(r.blob,r.name);}
function csRecordStop(cancel=false){const j=csRecordingJob;if(!j)return;j.canceled=j.canceled||cancel;clearTimeout(j.timer);if(j.recorder&&j.recorder.state!=='inactive'){j.recorder.stop();j.stream?.getTracks().forEach(t=>t.stop());}else{j.stream?.getTracks().forEach(t=>t.stop());csRecordingJob=null;if(csUI===j.owner){j.owner.busy=false;if(cancel)j.owner.notice='Grabación cancelada.';csRefresh();}}}
function csMediaStop(){csAvatarSpeaking(false);const j=csRecordingJob;if(j){j.canceled=true;clearTimeout(j.timer);csRecordingJob=null;if(j.recorder?.state!=='inactive')try{j.recorder?.stop();}catch(_){}j.stream?.getTracks().forEach(t=>t.stop());if(csUI===j.owner)j.owner.busy=false;}
 if(typeof document!=='undefined'&&document.querySelectorAll)document.querySelectorAll('[data-cs-media]').forEach(el=>{if(typeof el.pause==='function')el.pause();});}
function csSceneDurations(sections,duration){if(!Number.isFinite(duration)||duration<=0)return sections.map(r=>Math.max(4,Math.min(9,String(r.body||'').length*.045)));const weights=sections.map(r=>Math.max(1,String(r.narration||r.body||'').trim().split(/\s+/).length)),sum=weights.reduce((a,b)=>a+b,0),base=Math.min(1.5,duration/(2*sections.length));return weights.map(w=>base+(duration-base*sections.length)*w/sum);}
function csWaitMedia(el,success){return new Promise((resolve,reject)=>{const timeout=setTimeout(()=>finish(Error('El navegador no pudo abrir el archivo multimedia.')),15000);function finish(err){clearTimeout(timeout);el.removeEventListener(success,ready);el.removeEventListener('error',failed);err?reject(err):resolve(el);}function ready(){finish();}function failed(){finish(Error('Formato multimedia no compatible en este navegador.'));}el.addEventListener(success,ready,{once:true});el.addEventListener('error',failed,{once:true});});}
async function csLoadAvatar(ref){if(!ref)return null;const {url}=await csMediaURL('avatars',ref);const image=ref.mime.startsWith('image/'),el=document.createElement(image?'img':'video');if(!image){el.playsInline=true;el.preload='auto';}const ready=csWaitMedia(el,image?'load':'loadeddata');el.src=url;await ready;return el;}
function csVoiceMotionLevel(analyser,samples){if(!analyser||!samples)return 0;analyser.getByteTimeDomainData(samples);let sum=0;for(const n of samples)sum+=((n-128)/128)**2;return Math.min(1,Math.sqrt(sum/samples.length)*5);}
function csVideoFrame(c,d,i,avatar,level=0,elapsed=0){const ctx=c.getContext('2d');if(!ctx)throw Error('Canvas no disponible.');const r=d.sections[i],width=avatar?700:1120;
 ctx.fillStyle='#10353f';ctx.fillRect(0,0,c.width,c.height);ctx.fillStyle='#40ddc3';ctx.fillRect(64,84,70,7);ctx.font='24px system-ui';ctx.fillStyle='#bcdbdc';ctx.fillText((i+1)+' / '+d.sections.length,c.width-145,55);
 let font=46,title,body,bodyFont=36,leading=57;
 for(;font>=30;font-=4){ctx.font='700 '+font+'px system-ui';title=csWrap(ctx,r.heading,width);leading=font*1.22;if(title.length*leading<245)break;}
 ctx.fillStyle='#eafffb';ctx.font='700 '+font+'px system-ui';const y=csDrawLines(ctx,title,64,165,leading);
 for(;bodyFont>=22;bodyFont-=3){ctx.font=bodyFont+'px system-ui';body=csWrap(ctx,r.body,width);if(y+40+body.length*bodyFont*1.25<665)break;}
 ctx.fillStyle='#f4ffff';ctx.font=bodyFont+'px system-ui';csDrawLines(ctx,body,64,y+40,bodyFont*1.25);
 if(avatar){const iw=avatar.videoWidth||avatar.naturalWidth,ih=avatar.videoHeight||avatar.naturalHeight;if(iw&&ih){const box={x:812,y:125,w:404,h:530},fit=Math.min(box.w/iw,box.h/ih),motion=avatar.tagName==='IMG'?Math.max(0,Math.min(1,level)):0,scale=avatar.tagName==='IMG'?.96+.034*motion:1,w=iw*fit*scale,h=ih*fit*scale,dx=motion*Math.sin(elapsed*5)*Math.min(3,(box.w-w)/2),dy=motion*Math.cos(elapsed*6)*Math.min(4,(box.h-h)/2);ctx.fillStyle='#163e48';ctx.fillRect(box.x,box.y,box.w,box.h);ctx.drawImage(avatar,box.x+(box.w-w)/2+dx,box.y+(box.h-h)/2+dy,w,h);}}
 // Firma de marca discreta, reservada debajo del contenido y del presentador.
 const brand='✣ HACERLO';ctx.font='500 18px system-ui';ctx.fillStyle='#91b2b5';ctx.fillText(brand,c.width-64-ctx.measureText(brand).width,c.height-23);
}
function csVideoHasAudio(p){return p.voice==='file'&&!!p.audio||p.voice==='avatar'&&!!p.avatar?.mime.startsWith('video/');}
function csVideoExportLabel(d){return csVideoHasAudio(csProduction(d))?'Exportar video con audio':'Exportar video sin audio';}
function csVideoButtons(job){if(!document.querySelectorAll)return;document.querySelectorAll('[data-cs-export-video],[data-cs-share-video],[data-cs-resource-link]').forEach(el=>{el.disabled=!!job;});document.querySelectorAll('[data-cs-cancel-video]').forEach(el=>{el.hidden=!job;});}
function csCancelVideo(){if(csVideoJob){csVideoJob.cancel=true;csNotice('Cancelando exportación…');}}
async function csExportVideo({share=false,forLink=false}={}){
 let job=null,avatar=null,ctx=null,stream=null,recorder=null,source=null,canvasStream=null,destination=null,analyser=null,samples=null;
 try{const {s,d}=csCurrentContent();if(s.kind!=='video'||s.busy||csVideoJob)return;const p=csProduction(d),withAudio=csVideoHasAudio(p),canvas=document.createElement('canvas');canvas.width=1280;canvas.height=720;
  if(!canvas.captureStream||typeof MediaRecorder==='undefined')throw Error('Este navegador no admite exportar video. Prueba en Chrome o Edge de escritorio.');
  const mimes=withAudio?['video/mp4','video/webm;codecs=vp8,opus','video/webm']:['video/mp4','video/webm;codecs=vp8','video/webm'];const mime=mimes.find(t=>MediaRecorder.isTypeSupported(t));if(!mime)throw Error('No hay un formato de grabación compatible.');
  csStopMedia();job={cancel:false,owner:s,ref:s.ref,key:s.key};csVideoJob=job;csVideoButtons(job);csNotice(share?'Generando el archivo para compartir. Mantén esta pantalla abierta.':'Preparando video. Mantén esta pantalla abierta.');
  // Resume el contexto durante el gesto del usuario, antes de descargar archivos.
  if(withAudio){const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)throw Error('Este navegador no permite incorporar audio.');ctx=new Audio();await ctx.resume();destination=ctx.createMediaStreamDestination();}
  avatar=await csLoadAvatar(p.avatar);if(job.cancel)return;let duration=null;
  if(p.voice==='file'&&p.audio){const asset=await csMediaURL('audio',p.audio);const buffer=await ctx.decodeAudioData(await asset.blob.arrayBuffer());if(!Number.isFinite(buffer.duration)||buffer.duration<=0)throw Error('El audio no tiene una duración válida.');duration=buffer.duration;source=ctx.createBufferSource();source.buffer=buffer;source.connect(destination);}
  if(avatar&&p.voice==='avatar'){duration=avatar.duration;if(!Number.isFinite(duration)||duration<=0)throw Error('El video del avatar no tiene una duración válida.');avatar.loop=false;avatar.muted=false;source=ctx.createMediaElementSource(avatar);source.connect(destination);}
  else if(avatar?.tagName==='VIDEO'){avatar.muted=true;avatar.loop=true;}
  if(source&&avatar?.tagName==='IMG'&&typeof ctx?.createAnalyser==='function'){analyser=ctx.createAnalyser();analyser.fftSize=256;samples=new Uint8Array(analyser.fftSize);source.connect(analyser);}
  if(duration>600)throw Error('Usa una pista de hasta 10 minutos para exportar en el navegador.');
  if(job.cancel)return;const durations=csSceneDurations(d.sections,duration),total=durations.reduce((a,b)=>a+b,0),ends=durations.map((_,i)=>durations.slice(0,i+1).reduce((a,b)=>a+b,0));
  csVideoFrame(canvas,d,0,avatar);canvasStream=canvas.captureStream(24);stream=withAudio?new MediaStream([...canvasStream.getVideoTracks(),...destination.stream.getAudioTracks()]):canvasStream;const chunks=[];
  recorder=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:2500000});recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};const complete=new Promise((resolve,reject)=>{recorder.onstop=resolve;recorder.onerror=()=>reject(Error('No se pudo grabar el video.'));});
  // Evita rechazos sin manejar si la grabación falla antes de completar el ciclo.
  complete.catch(()=>{});recorder.start(1000);
  const start=performance.now();if(p.voice==='file'&&source)source.start();if(avatar?.tagName==='VIDEO')await avatar.play();
  let last=-1;while(!job.cancel&&recorder.state!=='inactive'){const elapsed=(performance.now()-start)/1000;if(elapsed>=total)break;const index=Math.max(0,ends.findIndex(end=>elapsed<end));csVideoFrame(canvas,d,index,avatar,csVoiceMotionLevel(analyser,samples),elapsed);if(index!==last){last=index;csNotice('Exportando '+(index+1)+' / '+d.sections.length+(withAudio?' · con audio':' · sin audio'));}await new Promise(r=>setTimeout(r,42));}
  if(recorder.state!=='inactive')recorder.stop();await complete;
  if(!job.cancel&&chunks.length){const actual=recorder.mimeType||mime;const blob=new Blob(chunks,{type:actual}),name=csFilename(d,actual.includes('mp4')?'mp4':'webm');if((share||forLink)&&(csUI!==s||s.key!==csKey(current())||s.ref!==job.ref||s.kind!=='video'||JSON.stringify(csNormalize(s.kind,s.draft))!==JSON.stringify(d)))throw Error('El recurso cambió mientras se generaba el video. Vuelve a pulsar Compartir video.');
  csRememberExport(s,d,blob,name);if(share){csOpenVideoShare(s,d);csNotice('Video listo. Elige cómo compartir el archivo.');}else if(forLink){csNotice('Video generado. Preparando enlace en la nube.');}else{csDownload(blob,name);csNotice(withAudio?'Video con audio listo para descargar.':'Video sin audio listo para descargar.');}}
  else if(!job.cancel)throw Error('No se generó ningún cuadro de video.');
 }catch(err){if(!job?.cancel)csNotice(err.message+' El recurso sigue guardado.');}
 finally{if(recorder&&recorder.state!=='inactive')try{recorder.stop();}catch(_){}if(avatar?.tagName==='VIDEO')avatar.pause();if(source&&typeof source.stop==='function')try{source.stop();}catch(_){}stream?.getTracks().forEach(t=>t.stop());canvasStream?.getTracks().forEach(t=>t.stop());destination?.stream.getTracks().forEach(t=>t.stop());if(ctx)try{await ctx.close();}catch(_){}if(csVideoJob===job){csVideoJob=null;csVideoButtons(null);}if(job?.cancel&&csActive&&csUI===job.owner)csNotice('Exportación cancelada.');}
}
