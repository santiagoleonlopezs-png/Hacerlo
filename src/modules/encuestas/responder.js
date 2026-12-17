/* Configuración pública; nunca contiene claves secretas ni respuestas correctas. */
const EE_PUBLIC_URL='https://mflakxgdkpuhemgslgsa.supabase.co';
const EE_PUBLIC_KEY='sb_publishable_LK085bNiIRbeQ0uuMOozWw_jYrAiXuk';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let formDefinition,submitting=false;const token=new URLSearchParams(location.search).get('t'),root=document.getElementById('form-root');
async function rpc(name,body){const res=await fetch(EE_PUBLIC_URL+'/rest/v1/rpc/'+name,{method:'POST',headers:{apikey:EE_PUBLIC_KEY,'Content-Type':'application/json'},body:JSON.stringify(body)});const data=await res.json();if(!res.ok)throw Error(data.message||'No se pudo conectar.');return data;}
function responseControl(q){
 const attrs='name="'+esc(q.id)+'" '+(q.required?'required':'');
 if(formDefinition?.communicationPulseV1&&q.id==='reaction'&&q.type==='choice'){
  const faces=['😟','🙁','😐','🙂','😄'];
  return '<div class="ee-pulse-faces" role="radiogroup" aria-label="'+esc(q.label)+'">'+q.options.map((o,i)=>'<label><input type="radio" name="'+esc(q.id)+'" value="'+esc(o)+'" '+(q.required?'required':'')+'><span><b aria-hidden="true">'+(faces[i]||'•')+'</b><small>'+esc(o)+'</small></span></label>').join('')+'</div>';
 }
 if(q.type==='text')return '<textarea '+attrs+' maxlength="5000"></textarea>';
 if(['choice','knowledge'].includes(q.type))
  return '<div class="ee-choice-options" role="radiogroup" aria-label="'+esc(q.label)+'">'+
   EE.shuffleChoices(q).map(o=>'<label class="ee-choice-option"><input type="radio" name="'+esc(q.id)+'" value="'+esc(o)+'" '+(q.required?'required':'')+'><span>'+esc(o)+'</span></label>').join('')+
   '</div>';
 return EE.scaleMarkup(q,esc);
}

function localPublicTime(value){
 if(!value)return '';
 const d=new Date(value);
 if(!Number.isFinite(d.getTime()))return '';
 return d.toLocaleString('es-CO',{timeZone:'America/Bogota',dateStyle:'medium',timeStyle:'short'});
}
function publicApplicationFields(s){
 const params=new URLSearchParams(location.search);
 const linkedAudience=params.get('a')||'';
 const linkedWave=params.get('w')||'';
 const audiences=Array.isArray(s.audiences)?s.audiences.filter(a=>a?.id&&a?.name):[];
 const scopedIds=Array.isArray(s.audienceIds)&&s.audienceIds.length?s.audienceIds.map(String):audiences.map(a=>String(a.id));
 const allowedAudiences=audiences.filter(a=>scopedIds.includes(String(a.id)));
 const selfSelect=s.collectAudience===true;
 let audienceField='';
 if(linkedAudience){
  if(!scopedIds.includes(linkedAudience))throw Error('Este enlace no corresponde a una audiencia habilitada.');
  audienceField='<input type="hidden" name="_audienceId" value="'+esc(linkedAudience)+'">';
 }else if(selfSelect&&allowedAudiences.length>1){
  audienceField='<label class="ee-public-audience">¿A qué audiencia perteneces?'+
   '<select name="_audienceId" required><option value="">Selecciona tu audiencia</option>'+
   allowedAudiences.map(a=>'<option value="'+esc(a.id)+'">'+esc(a.name)+'</option>').join('')+'</select></label>';
 }else{
  const assigned=selfSelect&&allowedAudiences.length===1?String(allowedAudiences[0].id):'';
  audienceField='<input type="hidden" name="_audienceId" value="'+esc(assigned)+'">';
 }
 const waves=s.waveMode==='Todas'?['Antes','Durante','Después']:[s.waveMode||s.wave||'Antes'];
 let waveField='';
 if(linkedWave){
  if(!waves.includes(linkedWave))throw Error('Este enlace no corresponde a una ola habilitada.');
  waveField='<input type="hidden" name="_wave" value="'+esc(linkedWave)+'">';
 }else if(waves.length>1){
  waveField='<label class="ee-public-wave">Momento de la medición'+
   '<select name="_wave" required><option value="">Selecciona el momento</option>'+
   waves.map(w=>'<option value="'+esc(w)+'">'+esc(w)+'</option>').join('')+'</select></label>';
 }else waveField='<input type="hidden" name="_wave" value="'+esc(waves[0])+'">';
 return '<div class="ee-public-meta">'+audienceField+waveField+'</div>';
}
async function load(){
 try{
  if(!/^[0-9a-f-]{36}$/i.test(token||''))throw Error('Enlace de encuesta inválido.');
  formDefinition=await rpc('ee_get_form',{p_token:token});
  if(!formDefinition)throw Error('Esta encuesta no está disponible en este momento. Comprueba su fecha de aplicación o solicita un enlace vigente.');
  const s=formDefinition;
  let windowText=s.applicationStart&&s.applicationEnd?
    '<p class="muted">Disponible del '+esc(localPublicTime(s.applicationStart))+' al '+esc(localPublicTime(s.applicationEnd))+' (hora de Colombia).</p>':'';
  root.innerHTML='<h1>'+esc(s.title)+'</h1>'+(String(s.description||'').trim()?'<p class="ee-public-intro">'+esc(s.description)+'</p>':'')+windowText+

    '<p class="ee-public-intro">'+(s.anonymous!==false&&s.questions.some(q=>q.segmentField)?'Esta encuesta es anónima y segmentada. No solicitamos datos de identificación personal. Tus respuestas nos ayudarán a comprender mejor la experiencia de cada grupo y a orientar las acciones.':'Las respuestas se utilizarán para mejorar el acompañamiento al cambio. '+(s.anonymous===false?'Esta aplicación solicita un dato de identificación.':'Esta aplicación no solicita nombre ni correo.'))+'</p>'+
    '<form id="response-form">'+(s.anonymous===false?'<label>'+esc(s.identityLabel||'Nombre o identificación')+'<input name="respondent" maxlength="100" autocomplete="off" required></label>':'')+
    publicApplicationFields(s)+
    (s.questions.some(q=>q.segmentField)?'<div class="ee-public-meta"> '+s.questions.filter(q=>q.segmentField).map(q=>'<label>'+esc(q.label)+'<select class="ee-segment-select" name="'+esc(q.id)+'" required><option value="" disabled selected hidden>Selecciona una opción</option>'+[...new Set([...q.options,'Prefiero no responder'])].map(o=>'<option value="'+esc(o)+'">'+esc(o)+'</option>').join('')+'</select></label>').join('')+'</div>':'')+
    s.questions.filter(q=>!q.segmentField).map(q=>'<div class="ee-response-question"><p class="ee-response-question-label">'+esc(q.label)+(q.required?' <span aria-hidden="true">*</span>':'')+'</p>'+responseControl(q)+'</div>').join('')+
    '<div class="ee-public-submit">'+
    '<p class="muted" id="ee-submit-notice">Al enviar tus respuestas, aceptas que se utilicen para el análisis de esta iniciativa.</p>'+
    '<button class="primary" type="submit" id="submit-response" aria-describedby="ee-submit-notice">Enviar respuesta</button></div>'+
    '<p id="response-message" role="status"></p></form>';
  document.getElementById('response-form').addEventListener('submit',submit);
 }catch(e){root.textContent=e.message;}
}
async function submit(e){
 e.preventDefault();if(submitting)return;
 const data=Object.fromEntries(new FormData(e.target));
 // Los enlaces publicados antes del cambio admitían la abstención como campo vacío.
 // Exigir una elección explícita en el formulario sin invalidar esos enlaces.
 const msg=document.getElementById('response-message');
 for(const q of formDefinition.questions.filter(q=>q.segmentField)){
  if(!data[q.id]){msg.textContent=q.label+': selecciona una opción.';return;}
  if(data[q.id]==='Prefiero no responder'&&!q.options.includes(data[q.id])&&!q.required)delete data[q.id];
 }
 const v=EE.validateResponse(formDefinition,data);
 if(v.errors.length){msg.textContent=v.errors.join('; ');return;}
 submitting=true;document.getElementById('submit-response').disabled=true;
 const key='ee-pending:'+token;let id;
 try{id=sessionStorage.getItem(key)||EE.uid();sessionStorage.setItem(key,id);}catch{id=EE.uid();}
 try{
  await rpc('ee_submit',{p_token:token,p_response_id:id,
    p_answers:{...v.answers,_audienceId:data._audienceId||'',_wave:data._wave||''},
    p_respondent:formDefinition.anonymous===false?(data.respondent||''):''});
  try{sessionStorage.removeItem(key);}catch{}
  root.innerHTML='<h1>Gracias por compartir tu experiencia.</h1><p>Tu respuesta quedó registrada. Ya puedes cerrar esta página.</p>';
 }catch(err){msg.textContent=err.message+' Puedes volver a intentar.';submitting=false;document.getElementById('submit-response').disabled=false;}
}

load();
