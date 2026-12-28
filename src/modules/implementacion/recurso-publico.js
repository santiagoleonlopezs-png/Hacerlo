/* No workspace/login UI, no third-party scripts, no answer keys in the open response. */
const resourceBase='https://mflakxgdkpuhemgslgsa.supabase.co',resourceKey='sb_publishable_LK085bNiIRbeQ0uuMOozWw_jYrAiXuk',resourceToken=location.hash.slice(1),resourceRoot=document.getElementById('resource-root');
const resourceEsc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const resourceLabels={capsule:'Cápsula de lectura',capsuleQuiz:'Cápsula con pregunta',quiz:'Evaluación',guide:'Guía práctica',infographic:'Infografía',podcast:'Audio o podcast',video:'Video de aprendizaje'};
let resourceVisitor='',resourceRevision='',resourceData=null,resourceAnswerSet=new Set(),resourceVideoQuestionShown=false,resourceBusy=false;
function resourceVisitorId(){
 const key='hacerlo-resource:'+resourceToken;
 try{let value=sessionStorage.getItem(key);if(!/^[a-f0-9-]{36}$/i.test(value||'')){value=crypto.randomUUID();sessionStorage.setItem(key,value);}return value;}catch{return crypto.randomUUID();}
}
async function resourceRequest(action,extra={}){
 const r=await fetch(resourceBase+'/functions/v1/hacerlo-resource-links',{method:'POST',headers:{apikey:resourceKey,'Content-Type':'application/json'},body:JSON.stringify({action,token:resourceToken,visitor:resourceVisitor,revision:resourceRevision,...extra}),signal:AbortSignal.timeout(25000)});
 const data=await r.json().catch(()=>null);if(!r.ok||!data)throw Error(data?.detail||'No se pudo abrir el recurso.');return data;
}
function resourceStatus(message){const el=document.getElementById('resource-status');if(el)el.textContent=message;}
function resourceQuestion(q,i){return '<form class="hr-question" data-question="'+i+'"><fieldset style="border:0;padding:0;margin:0"><legend>'+resourceEsc(q.question)+'</legend>'+q.options.map((o,j)=>'<label><input type="radio" name="answer" value="'+j+'" required><span>'+resourceEsc(o)+'</span></label>').join('')+'</fieldset><button type="submit" class="hr-primary">Comprobar respuesta</button><p class="hr-feedback" role="status"></p></form>';}
function resourceBindQuestions(){
 resourceRoot.querySelectorAll('form[data-question]').forEach(form=>{if(form.dataset.bound)return;form.dataset.bound='1';form.addEventListener('submit',async e=>{
  e.preventDefault();const btn=form.querySelector('button'),selected=form.querySelector('input:checked'),feedback=form.querySelector('.hr-feedback'),index=Number(form.dataset.question);
  if(!selected||btn.disabled)return;btn.disabled=true;feedback.textContent='Comprobando…';
  try{const result=await resourceRequest('answer',{index,selected:Number(selected.value)});
   resourceAnswerSet.add(index);feedback.textContent=(result.correct?'Correcto. ':'Revisa esta explicación. ')+result.feedback;form.querySelectorAll('input').forEach(el=>el.disabled=true);btn.hidden=true;
   if(resourceData.kind==='video'){const video=document.querySelector('.hr-video');video?.play?.().catch(()=>{});}
  }catch(err){feedback.textContent=err.message;btn.disabled=false;}
 });});
}
function resourceRender(d){
 const sections=(d.sections||[]).map(b=>'<section class="hr-block"><h2>'+resourceEsc(b.heading)+'</h2><p>'+resourceEsc(b.body)+'</p></section>').join('');
 const questions=(d.questions||[]).map(resourceQuestion).join('');
 const video=d.video?'<video class="hr-video" controls playsinline preload="metadata" aria-label="'+resourceEsc(d.title)+'"></video><p class="hr-small" id="resource-video-status">Preparando el video…</p><div id="resource-video-question"></div>':'';
 const body=d.kind==='video'?video:sections+questions;
 resourceRoot.innerHTML='<article class="hr-card '+(d.kind==='infographic'?'hr-infographic':'')+'"><p class="hr-brand">'+resourceEsc(resourceLabels[d.kind]||'Recurso de aprendizaje')+'</p><h1>'+resourceEsc(d.title)+'</h1>'+(d.summary?'<p>'+resourceEsc(d.summary)+'</p>':'')+body+
 (d.kind==='podcast'?'<div class="hr-actions"><button type="button" id="resource-listen">Escuchar</button><button type="button" id="resource-stop">Detener</button></div><p class="hr-small">Lectura con la voz local disponible en tu dispositivo.</p>':'')+
 '<div class="hr-actions"><button id="resource-complete" type="button" class="hr-primary">Marcar como realizado</button></div><p id="resource-status" role="status" class="hr-status"></p><p class="hr-small">Se registran aperturas, respuestas y finalizaciones declaradas de forma anónima. No se solicita tu identificación.</p></article>';
 resourceBindQuestions();
 document.getElementById('resource-complete').addEventListener('click',resourceComplete);
 document.getElementById('resource-listen')?.addEventListener('click',()=>{if(!window.speechSynthesis||!window.SpeechSynthesisUtterance)return resourceStatus('La lectura por voz no está disponible.');const voices=speechSynthesis.getVoices().filter(v=>v.localService&&v.lang.toLowerCase().startsWith('es'));if(!voices.length)return resourceStatus('Activa una voz local en español en tu dispositivo.');speechSynthesis.cancel();for(const b of d.sections){const u=new SpeechSynthesisUtterance(b.heading+'. '+b.body);u.lang=voices[0].lang;u.voice=voices[0];speechSynthesis.speak(u);}});
 document.getElementById('resource-stop')?.addEventListener('click',()=>window.speechSynthesis?.cancel());
 if(d.video)void resourceVideo(d.video);
}
async function resourceVideo(v){
 const el=document.querySelector('.hr-video'),status=document.getElementById('resource-video-status');
 try{
  if(!Array.isArray(v.urls)||!v.urls.length||v.urls.some(u=>{try{return new URL(u).origin!==resourceBase;}catch{return true;}}))throw Error('El video no está disponible.');
  if(v.urls.length>1)await vlPlayParts(el,v.urls,v.mime,n=>{status.textContent='Preparando video… '+n+'%';});else el.src=v.urls[0];
  status.textContent='Reproduce el video para continuar.';
  el.addEventListener('error',()=>{status.textContent='No se pudo reproducir. Actualiza esta página e inténtalo nuevamente.';});
  const showQuestion=()=>{if(!v.question||resourceVideoQuestionShown)return;resourceVideoQuestionShown=true;el.pause();const slot=document.getElementById('resource-video-question');slot.innerHTML=resourceQuestion(v.question,0);resourceBindQuestions();slot.scrollIntoView?.({block:'nearest'});};
  if(v.question){
   const moment=v.question.at==='end'?v.duration*v.threshold/100:Number(v.question.at);
   el.addEventListener('timeupdate',()=>{if(el.currentTime>=moment)showQuestion();});el.addEventListener('ended',showQuestion);
  }
 }catch(e){status.textContent=e.message;}
}
async function resourceComplete(){
 if(resourceBusy)return;
 const required=resourceData.kind==='video'?(resourceData.video?.question?1:0):(resourceData.questions?.length||0);
 if(resourceAnswerSet.size<required)return resourceStatus('Responde las preguntas antes de marcar el recurso como realizado.');
 resourceBusy=true;const btn=document.getElementById('resource-complete');btn.disabled=true;resourceStatus('Registrando…');
 try{await resourceRequest('complete');resourceStatus('Finalización declarada registrada.');btn.textContent='Realizado';}catch(e){resourceStatus(e.message);btn.disabled=false;}finally{resourceBusy=false;}
}
(async()=>{try{
 if(!/^[a-f0-9]{64}$/.test(resourceToken))throw Error('El enlace no es válido.');
 resourceVisitor=resourceVisitorId();const data=await resourceRequest('open');
 resourceRevision=data.revision;resourceData=data.resource;resourceRender(resourceData);
}catch(e){resourceRoot.innerHTML='<article class="hr-card"><h1>Recurso no disponible</h1><p>'+resourceEsc(e.message)+'</p></article>';}})();
