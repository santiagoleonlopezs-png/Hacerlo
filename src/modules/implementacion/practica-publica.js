/* Standalone exercise, no admin app or account session is loaded. */
const PRACTICE_URL='https://mflakxgdkpuhemgslgsa.supabase.co/functions/v1/hacerlo-practice';
const PRACTICE_KEY='sb_publishable_LK085bNiIRbeQ0uuMOozWw_jYrAiXuk';
const safe=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const practiceToken=location.hash.slice(1),practiceRoot=document.getElementById('practice-root'),practiceContext={id:'external-practice'};
let practiceDefinition=null,practiceSession='',practiceBusy=false,practiceDone=false;
function current(){return practiceContext;}
function render(){practiceRoot.innerHTML=renderAdaptiveLabPanel(practiceContext,true);}
labAdaptivePage=()=>!!practiceSession&&!practiceDone;
async function practiceRequest(body){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),130000);
 try{
  let res;try{res=await fetch(PRACTICE_URL,{method:'POST',headers:{apikey:PRACTICE_KEY,'Content-Type':'application/json'},body:JSON.stringify(body),signal:controller.signal});}catch{throw Error('No se pudo conectar. Reintenta sin salir de la práctica.')}
  const data=await res.json().catch(()=>null);if(!res.ok||!data)throw Error(data?.detail||'La práctica no está disponible.');return data;
 }finally{clearTimeout(timer)}
}
function practiceStatus(msg){const el=document.getElementById('practice-status');if(el)el.textContent=msg;}
function practiceLanding(){
 const d=practiceDefinition;practiceRoot.innerHTML='<section class="panel hla-public-start"><p class="muted">Práctica '+(d.mode==='voice'?'por llamada':'por chat')+'</p><h1>'+safe(d.title)+'</h1><p>'+safe(d.situation)+'</p><form id="practice-start"><label>Personaje<input value="'+safe(d.role)+'" readonly></label>'+(d.identityMode==='anonymous'?'':('<label>'+(d.identityMode==='code'?'Tu código de participante':'Tu nombre')+'<input name="participant" maxlength="120" required autocomplete="off"></label>'))+'<label class="hla-public-consent"><input name="consent" type="checkbox" required><span>Entiendo que el personaje es ficticio y que mis respuestas textuales se enviarán a la IA para obtener retroalimentación. HACERLO registra la práctica y sus resultados'+(d.identityMode==='anonymous'?' de forma anónima':' con la identificación indicada')+'. El texto se conserva temporalmente mientras se procesa el intento. No se guarda audio. No compartiré datos personales de terceros ni información confidencial.</span></label><button class="primary" type="submit">'+(d.mode==='voice'?'Iniciar llamada':'Iniciar práctica')+'</button><p id="practice-status" class="hla-status" role="status"></p></form></section>';
 document.getElementById('practice-start').addEventListener('submit',practiceBegin);
}
async function practiceBegin(e){
 e.preventDefault();if(practiceBusy||practiceSession)return;
 const form=e.currentTarget,btn=form.querySelector('button'),fields=new FormData(form);
 if(practiceDefinition.mode==='voice'&&(!('speechSynthesis' in window)||!(window.SpeechRecognition||window.webkitSpeechRecognition))){practiceStatus('Abre este enlace en Chrome o Edge para practicar por voz.');return;}
 practiceBusy=true;btn.disabled=true;practiceStatus('Preparando la práctica…');
 try{
  const r=await practiceRequest({action:'start',token:practiceToken,participant:String(fields.get('participant')||''),consent:fields.get('consent')==='on'});
  practiceSession=r.session;const s=labAdaptiveGet(practiceContext);
  Object.assign(s,{mode:'practice',publicPractice:true,voice:r.mode==='voice',responseMode:r.mode,scenario:r.scenario,history:[{role:'character',text:r.scenario.opening}],notice:''});render();
  if(s.voice)labAdaptiveReadLast();
 }catch(err){practiceStatus(err.message);btn.disabled=false;}finally{practiceBusy=false;}
}
labAdaptiveRequest=async(_x,s,operation)=>{
 if(!practiceSession||!['turn','evaluate'].includes(operation))throw Error('Práctica no disponible.');
 const count=s.history.filter(m=>m.role==='participant').length,last=s.history.filter(m=>m.role==='participant').at(-1)?.text||'';
 const key=operation+':'+count;
 if(s.publicRequest?.key!==key)s.publicRequest={key,id:crypto.randomUUID()};
 const result=await practiceRequest({action:operation,session:practiceSession,requestId:s.publicRequest.id,count,text:last});
 s.publicRequest=null;return result;
};
labAdaptiveBack=()=>{
 if(!confirm('¿Salir de la práctica? No podrás continuar este intento.'))return;
 labAdaptiveStopAudio();practiceSession='';practiceDone=true;
 practiceRoot.innerHTML='<section class="panel hla-public-start"><h1>Práctica finalizada</h1><p>Has salido de la práctica. Si necesitas comenzar de nuevo, abre el enlace compartido.</p></section>';
};
labAdaptiveRepeat=()=>{if(practiceSession){practiceSession='';practiceDone=true;labAdaptiveStopAudio();}location.reload();};
window.addEventListener('pagehide',()=>labAdaptiveStopAudio());
(async()=>{
 try{if(!/^[a-f0-9]{64}$/.test(practiceToken))throw Error('El enlace de práctica no es válido.');practiceDefinition=await practiceRequest({action:'info',token:practiceToken});practiceLanding();}
 catch(e){practiceRoot.innerHTML='<section class="panel hla-public-start"><h1>Práctica no disponible</h1><p>'+safe(e.message)+'</p></section>';}
})();
