/* HACERLO · práctica contextual. Las transcripciones son temporales, no se escriben en app_state. */
const labAdaptiveTechniques={practice:'Ensayo y práctica',feedback:'Retroalimentación',demonstration:'Demostración',planning:'Plan de acción',problem_solving:'Resolución de problemas',prompts:'Señales y recordatorios'};
let labAdaptiveState=null, labAdaptiveRecognition=null;
function labAdaptiveKey(x){return String(typeof cloudUserId==='undefined'?'':cloudUserId)+'|'+String(x?._cloudId||x?.id||'');}
function labAdaptiveStopAudio(){
 if(labAdaptiveRecognition){try{labAdaptiveRecognition.abort()}catch{}labAdaptiveRecognition=null}
 if(typeof speechSynthesis!=='undefined')speechSynthesis.cancel();
}
function labAdaptiveClear(){labAdaptiveStopAudio();labAdaptiveState=null;}
function labAdaptiveGet(x){
 const key=labAdaptiveKey(x);
 if(labAdaptiveState?.key!==key){labAdaptiveStopAudio();labAdaptiveState={key,open:false,mode:'design',behavior:'',audience:'',difficulty:'media',scenario:null,history:[],notice:'',busy:false,voice:false,consent:false,evaluation:null,savedIndex:-1};}
 return labAdaptiveState;
}
const labAdaptiveList=v=>Array.isArray(v)?v:[];
function labAdaptiveOptions(rows,selected,label){
 return '<option value="">'+safe(label)+'</option>'+labAdaptiveList(rows).filter(r=>r?.id!=null).map(r=>'<option value="'+safe(r.id)+'" '+(String(r.id)===selected?'selected':'')+'>'+safe(r.name||r.behavior||'Sin nombre')+'</option>').join('');
}
function labAdaptiveSaved(x){return labAdaptiveList(x?.adaptiveLabV1).filter(r=>r?.scenario).slice(0,15)}
function renderAdaptiveLabPanel(x){
 if(!x)return '<section class="panel hla"><h2>Simulaciones personalizadas</h2><p>Selecciona una iniciativa para diseñar una práctica conductual.</p></section>';
 const s=labAdaptiveGet(x),disabled=s.busy?' disabled':'',list=labAdaptiveSaved(x),sc=s.scenario;
 const status='<p class="hla-status" role="status">'+safe(s.notice||'')+'</p>';
 let body='';
 if(s.mode==='design'){
  body=`<p class="hla-muted">Crea una situación ficticia para practicar un comportamiento de esta iniciativa.</p>
   ${list.length?'<div class="hla-saved"><h3>Simulaciones guardadas</h3>'+list.map((r,i)=>`<button type="button" class="secondary" onclick="labAdaptiveLoad(${i})" ${disabled}>${safe(r.scenario.title)}</button>`).join('')+'</div>':''}
   <div class="hla-fields"><label>Comportamiento objetivo<select id="hla-behavior" onchange="labAdaptiveSelection()" ${disabled}>${labAdaptiveOptions([{id:'__transversal__',name:'Transversal'},...(x.behaviors||[])],s.behavior,'Selecciona un comportamiento')}</select></label>
   <label>Audiencia<select id="hla-audience" onchange="labAdaptiveSelection()" ${disabled}>${labAdaptiveOptions(x.audiences,s.audience,'Selecciona una audiencia')}</select></label>
   <label>Dificultad<select id="hla-difficulty" onchange="labAdaptiveSelection()" ${disabled}>${['inicial','media','alta'].map(v=>`<option value="${v}" ${s.difficulty===v?'selected':''}>${v[0].toUpperCase()+v.slice(1)}</option>`).join('')}</select></label></div>
   <p class="hla-note">La IA utiliza los datos metodológicos seleccionados y algunos hallazgos generales. Revisa que no contengan datos personales o confidenciales. El caso generado no representa a una persona real.</p>
   <button type="button" onclick="labAdaptiveGenerate()" ${disabled||(!s.behavior||!s.audience?' disabled':'')}>${s.busy?'Creando…':'✦ Crear simulación con IA'}</button>`;
  if(sc)body+=`<div class="hla-editor"><h3>Revisa y ajusta la propuesta</h3>
   <label>Título<input id="hla-title" maxlength="120" value="${safe(sc.title)}" ${disabled}></label>
   <label>Personaje (rol ficticio)<input id="hla-role" maxlength="120" value="${safe(sc.role)}" ${disabled}></label>
   <label>Situación<textarea id="hla-situation" maxlength="900" rows="4" ${disabled}>${safe(sc.situation)}</textarea></label>
   <label>Primera frase del personaje<textarea id="hla-opening" maxlength="600" rows="3" ${disabled}>${safe(sc.opening)}</textarea></label>
   <label>Criterios observables (uno por línea, de 2 a 5)<textarea id="hla-criteria" rows="5" maxlength="1010" ${disabled}>${safe(sc.criteria.join('\n'))}</textarea></label>
   <p class="hla-muted">Técnicas sugeridas: ${safe(sc.techniques.map(k=>labAdaptiveTechniques[k]).filter(Boolean).join(' · ')||'Ensayo conductual')}</p>
   <div class="hla-buttons"><button type="button" class="secondary" onclick="labAdaptiveSave()" ${disabled}>Guardar simulación</button><button type="button" onclick="labAdaptiveStart(false)" ${disabled}>Practicar por chat</button><button type="button" class="secondary" onclick="labAdaptiveStart(true)" ${disabled}>Practicar con voz</button></div></div>`;
 }else if(s.mode==='practice'){
  const count=s.history.filter(m=>m.role==='participant').length, waiting=s.history.at(-1)?.role==='participant',max=count>=10;
  body=`<div class="hla-head"><div><h3>${safe(sc.title)}</h3><p class="hla-muted">Estás conversando con: ${safe(sc.role)} · ${count}/10 respuestas</p></div><button class="secondary" type="button" onclick="labAdaptiveBack()" ${disabled}>Salir de la práctica</button></div>
  <p>${safe(sc.situation)}</p><div class="hla-chat" id="hla-chat" role="log" aria-label="Conversación">${s.history.map(m=>`<div class="hla-bubble ${m.role==='participant'?'hla-you':''}"><small>${m.role==='participant'?'Tú':safe(sc.role)}</small><div>${safe(m.text)}</div></div>`).join('')}</div>
  ${s.voice?'<p class="hla-note">Modo voz por turnos. Tu navegador puede usar un servicio de reconocimiento de voz; no guardamos audio. Puedes escribir si no está disponible.</p>':''}
  ${!max&&!waiting?`<label>Tu respuesta<textarea id="hla-input" rows="3" maxlength="1200" placeholder="Responde al personaje…" ${disabled}></textarea></label><div class="hla-buttons">${s.voice?'<button class="secondary" type="button" onclick="labAdaptiveListen()" '+disabled+'>🎙 Dictar respuesta</button><button class="secondary" type="button" onclick="labAdaptiveReadLast()">Escuchar personaje</button>':''}<button type="button" onclick="labAdaptiveSend()" ${disabled}>${s.busy?'Esperando respuesta…':'Responder'}</button></div>`:waiting&&!max?`<button type="button" class="secondary" onclick="labAdaptiveTurn()" ${disabled}>Reintentar respuesta del personaje</button>`:''}
  <button type="button" class="secondary" onclick="labAdaptiveEvaluate()" ${disabled||(!count?' disabled':'')}>Finalizar y ver retroalimentación</button>`;
 }else{
  const ev=s.evaluation;
  body=`<h3>Retroalimentación de tu práctica</h3><p class="hla-score">${ev.score==null?'Sin evidencia suficiente':safe(ev.score)+'/100'} <small>${safe(ev.assessed)}/${safe(ev.assessments.length)} criterios con evidencia</small></p>
  ${ev.assessments.map(r=>`<div class="hla-result"><strong>${safe(r.criterion)}</strong><span>${r.score==null?'No observado':safe(r.score)+'/4'}</span><p>${safe(r.feedback)}</p>${r.evidence?'<blockquote>«'+safe(r.evidence)+'»</blockquote>':''}</div>`).join('')}
  <h3>Qué practicar ahora</h3><p>${safe(ev.next_step||'Repite el escenario y ensaya los criterios no observados.')}</p><p class="hla-note">${safe(ev.note)} La retroalimentación no se guarda en la iniciativa.</p>
  <div class="hla-buttons"><button type="button" onclick="labAdaptiveRepeat()">Volver a practicar</button><button type="button" class="secondary" onclick="labAdaptiveBack()">Volver al diseño</button></div>`;
 }
 return `<section class="panel hla" aria-labelledby="hla-title-section"><details ${s.open?'open':''} ontoggle="labAdaptiveToggle(this.open)"><summary><div><h2 id="hla-title-section">Simulaciones personalizadas</h2><p class="hla-muted">Practica conversaciones y decisiones vinculadas a tu iniciativa</p></div><span aria-hidden="true">⌄</span></summary><div class="hla-body">${body}${status}</div></details></section>`;
}
function labAdaptiveToggle(open){const x=current();if(x)labAdaptiveGet(x).open=open}
function labAdaptiveRefresh(s){if(typeof page!=='undefined'&&page==='Laboratorio'&&current()&&labAdaptiveState===s&&labAdaptiveKey(current())===s.key){render();const chat=document.getElementById('hla-chat');if(chat)chat.scrollTop=chat.scrollHeight;}}
function labAdaptiveSelection(){
 const s=labAdaptiveGet(current());if(s.busy)return;
 const b=document.getElementById('hla-behavior').value,a=document.getElementById('hla-audience').value,d=document.getElementById('hla-difficulty').value;
 if(b!==s.behavior||a!==s.audience||d!==s.difficulty){s.scenario=null;s.savedIndex=-1}
 Object.assign(s,{behavior:b,audience:a,difficulty:d,notice:''});labAdaptiveRefresh(s);
}
async function labAdaptiveRequest(x,s,operation){
 if(!cloudReady||!x._cloudId)throw Error('Inicia sesión y sincroniza la iniciativa.');
 if(operation==='generate'){const saved=await confirmCloudSave();if(!saved?.ok)throw Error(saved?.message||'No fue posible sincronizar.')}
 const {data:{session}}=await sb.auth.getSession();
 if(!session?.access_token)throw Error('Tu sesión ha expirado.');
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),143000);
 try{
  const res=await fetch(SUPABASE_URL+'/functions/v1/hacerlo-ai-gateway',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+session.access_token,apikey:SUPABASE_PUBLISHABLE_KEY},body:JSON.stringify({action:'adaptive_lab',payload:{initiative_id:x._cloudId,operation,behavior_id:s.behavior,audience_id:s.audience,difficulty:s.difficulty,scenario:operation==='generate'?{}:s.scenario,history:operation==='generate'?[]:s.history}}),signal:controller.signal});
  const result=await res.json().catch(()=>({}));
  if(!res.ok)throw Error(typeof result.detail==='string'?result.detail:'No se pudo consultar el motor de IA.');
  return result;
 }finally{clearTimeout(timer)}
}
async function labAdaptiveRun(operation,apply){
 const x=current(),s=labAdaptiveGet(x);if(!x||s.busy)return;
 s.busy=true;s.notice='Consultando el motor de IA…';labAdaptiveRefresh(s);
 try{const r=await labAdaptiveRequest(x,s,operation);if(labAdaptiveState!==s||labAdaptiveKey(current())!==s.key)return;apply(r,s);s.notice='';}
 catch(e){s.notice=e.name==='AbortError'?'La IA tardó demasiado. Puedes reintentar.':String(e.message||e)}
 finally{s.busy=false;labAdaptiveRefresh(s)}
}
function labAdaptiveGenerate(){
 const s=labAdaptiveGet(current());if(!s.behavior||!s.audience||s.busy)return;
 if(!confirm('Se enviará un resumen metodológico de esta iniciativa al proveedor de IA. Confirma que no contiene nombres, datos confidenciales ni información personal.'))return;
 void labAdaptiveRun('generate',(r,s)=>{if(!r.scenario||!Array.isArray(r.scenario.criteria))throw Error('Propuesta incompleta.');s.scenario=r.scenario;s.savedIndex=-1});
}
function labAdaptiveRead(s){
 const value=id=>document.getElementById('hla-'+id)?.value.trim()||'';
 const sc={title:value('title'),role:value('role'),situation:value('situation'),opening:value('opening'),criteria:[...new Set(value('criteria').split('\n').map(c=>c.trim()).filter(Boolean))],techniques:s.scenario?.techniques||[]};
 if(!sc.title||!sc.role||!sc.situation||!sc.opening||sc.criteria.length<2||sc.criteria.length>5||sc.criteria.some(c=>c.length>200)){alert('Completa el escenario y registra de 2 a 5 criterios de máximo 200 caracteres.');return false}
 s.scenario=sc;return true;
}
function labAdaptiveLoad(i){
 const x=current(),s=labAdaptiveGet(x),r=labAdaptiveSaved(x)[i];if(!r||s.busy)return;
 Object.assign(s,{behavior:String(r.behavior),audience:String(r.audience),difficulty:r.difficulty,scenario:JSON.parse(JSON.stringify(r.scenario)),savedIndex:i,notice:''});labAdaptiveRefresh(s)
}
async function labAdaptiveSave(){
 const x=current(),s=labAdaptiveGet(x);if(s.busy||!labAdaptiveRead(s))return;
 const list=labAdaptiveSaved(x).slice();
 if(s.savedIndex<0&&list.length>=15){s.notice='Máximo 15 simulaciones guardadas por iniciativa.';labAdaptiveRefresh(s);return}
 const record={behavior:s.behavior,audience:s.audience,difficulty:s.difficulty,scenario:JSON.parse(JSON.stringify(s.scenario))};
 if(s.savedIndex>=0)list[s.savedIndex]=record;else{list.push(record);s.savedIndex=list.length-1}
 x.adaptiveLabV1=list;s.busy=true;s.notice='Guardando…';labAdaptiveRefresh(s);
 try{save();const res=await confirmCloudSave();s.notice=res?.ok?'Simulación guardada en la iniciativa.':'No se confirmó en el servidor. '+(res?.message||'')}
 catch(e){s.notice='No se confirmó el guardado: '+String(e.message||e)}
 finally{s.busy=false;labAdaptiveRefresh(s)}
}
function labAdaptiveStart(voice){
 const s=labAdaptiveGet(current());if(s.busy||!labAdaptiveRead(s))return;
 if(!confirm('Es una práctica ficticia. No incluyas información personal o confidencial. El texto de la conversación se envía a la IA para responder y evaluar. '+(voice?'El reconocimiento y la reproducción de voz dependen del navegador. ':'' )+'No se guardarán las respuestas en la iniciativa. ¿Continuar?'))return;
 Object.assign(s,{mode:'practice',voice,history:[{role:'character',text:s.scenario.opening}],evaluation:null,notice:''});labAdaptiveRefresh(s);
 if(voice)labAdaptiveReadLast()
}
function labAdaptiveSend(){
 const s=labAdaptiveGet(current()),input=document.getElementById('hla-input'),t=input?.value.trim();
 if(s.busy||!t||s.history.at(-1)?.role!=='character'||s.history.filter(m=>m.role==='participant').length>=10)return;
 labAdaptiveStopAudio();s.history.push({role:'participant',text:t.slice(0,1200)});void labAdaptiveTurn()
}
function labAdaptiveTurn(){
 const s=labAdaptiveGet(current());if(s.busy||s.history.at(-1)?.role!=='participant'||s.history.filter(m=>m.role==='participant').length>=10){labAdaptiveRefresh(s);return}
 void labAdaptiveRun('turn',(r,s)=>{if(typeof r.reply!=='string'||!r.reply.trim())throw Error('El personaje no respondió.');s.history.push({role:'character',text:r.reply});if(s.voice&&typeof page!=='undefined'&&page==='Laboratorio')labAdaptiveSpeak(r.reply)})
}
function labAdaptiveEvaluate(){
 const s=labAdaptiveGet(current());if(s.busy||!s.history.some(m=>m.role==='participant'))return;
 labAdaptiveStopAudio();void labAdaptiveRun('evaluate',(r,s)=>{if(!r.evaluation||!Array.isArray(r.evaluation.assessments))throw Error('Evaluación incompleta.');s.evaluation=r.evaluation;s.mode='result'})
}
function labAdaptiveBack(){
 const s=labAdaptiveGet(current());if(s.mode==='practice'&&!confirm('¿Salir? Se perderá la conversación de esta práctica.'))return;
 labAdaptiveStopAudio();Object.assign(s,{mode:'design',history:[],evaluation:null,notice:''});labAdaptiveRefresh(s)
}
function labAdaptiveRepeat(){
 const s=labAdaptiveGet(current());Object.assign(s,{mode:'practice',history:[{role:'character',text:s.scenario.opening}],evaluation:null,notice:''});labAdaptiveRefresh(s);if(s.voice)labAdaptiveReadLast()
}
function labAdaptiveSpeak(text){
 if(typeof speechSynthesis==='undefined'||typeof SpeechSynthesisUtterance==='undefined')return;
 speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(text);u.lang='es-CO';speechSynthesis.speak(u)
}
function labAdaptiveReadLast(){const s=labAdaptiveGet(current());const message=s.history.filter(m=>m.role==='character').at(-1);if(message)labAdaptiveSpeak(message.text)}
function labAdaptiveListen(){
 const s=labAdaptiveGet(current()),input=document.getElementById('hla-input'),Recognition=window.SpeechRecognition||window.webkitSpeechRecognition;
 if(!Recognition||!input){s.notice='Tu navegador no permite dictado web. Escribe tu respuesta.';labAdaptiveRefresh(s);return}
 labAdaptiveStopAudio();const rec=new Recognition();labAdaptiveRecognition=rec;rec.lang='es-CO';rec.interimResults=false;rec.maxAlternatives=1;
 const original=input.value;rec.onresult=e=>{if(labAdaptiveState===s&&document.getElementById('hla-input')===input)input.value=(original+' '+e.results[0][0].transcript).trim().slice(0,1200)};
 rec.onerror=()=>{if(labAdaptiveState===s){const status=document.querySelector('.hla-status');if(status)status.textContent='No se pudo usar el micrófono. Escribe tu respuesta.'}};
 rec.onend=()=>{if(labAdaptiveRecognition===rec)labAdaptiveRecognition=null};try{rec.start()}catch{labAdaptiveRecognition=null;s.notice='Micrófono no disponible.';labAdaptiveRefresh(s)}
}
