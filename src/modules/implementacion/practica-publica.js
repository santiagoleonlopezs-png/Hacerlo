/* Standalone exercise, no administrative app. Login is enabled only by the saved link. */
const PRACTICE_BASE='https://mflakxgdkpuhemgslgsa.supabase.co';
const PRACTICE_URL=PRACTICE_BASE+'/functions/v1/hacerlo-practice';
const PRACTICE_KEY='sb_publishable_LK085bNiIRbeQ0uuMOozWw_jYrAiXuk';
const safe=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const practiceToken=location.hash.slice(1),practiceRoot=document.getElementById('practice-root'),practiceContext={id:'external-practice'};
let practiceDefinition=null,practiceSession='',practiceBusy=false,practiceDone=false,practiceAuth=null;
function current(){return practiceContext;}
function render(){practiceRoot.innerHTML=renderAdaptiveLabPanel(practiceContext,true);}
labAdaptivePage=()=>!!practiceSession&&!practiceDone;
function practiceAuthClient(){
 if(!practiceAuth){if(!window.supabase?.createClient)throw Error('No se pudo cargar el inicio de sesión. Actualiza la página.');
  practiceAuth=window.supabase.createClient(PRACTICE_BASE,PRACTICE_KEY,{auth:{persistSession:false,autoRefreshToken:true,detectSessionInUrl:false,storageKey:'hacerlo-external-practice-v1'}});}
 return practiceAuth;
}
async function practiceRequest(body,authenticated=false){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),130000);
 try{
  const headers={apikey:PRACTICE_KEY,'Content-Type':'application/json'};
  if(authenticated){const {data:{session}}=await practiceAuthClient().auth.getSession();if(!session?.access_token)throw Error('Tu sesión de HACERLO no está activa.');headers.Authorization='Bearer '+session.access_token;}
  let res;try{res=await fetch(PRACTICE_URL,{method:'POST',headers,body:JSON.stringify(body),signal:controller.signal});}catch{throw Error('No se pudo conectar. Reintenta sin salir de la práctica.')}
  const data=await res.json().catch(()=>null);if(!res.ok||!data)throw Error(data?.detail||'La práctica no está disponible.');return data;
 }finally{clearTimeout(timer)}
}
function practiceStatus(msg){const el=document.getElementById('practice-status');if(el)el.textContent=msg;}
function practiceLogin(){
 practiceRoot.innerHTML='<section class="panel hla-public-start"><h1>Inicia sesión para practicar</h1><p>Este enlace requiere tu cuenta de HACERLO. Tus respuestas quedarán asociadas a tu usuario.</p><form id="practice-login"><label>Correo electrónico<input name="email" type="email" required autocomplete="username"></label><label>Contraseña<input name="password" type="password" required autocomplete="current-password"></label><button class="primary" type="submit">Iniciar sesión</button><p id="practice-status" class="hla-status" role="status"></p></form><p class="muted">Si no tienes una cuenta, solicita acceso al responsable de la práctica.</p></section>';
 document.getElementById('practice-login').addEventListener('submit',practiceSignIn);
}
async function practiceSignIn(e){
 e.preventDefault();if(practiceBusy)return;
 const form=e.currentTarget,btn=form.querySelector('button'),fields=new FormData(form);
 practiceBusy=true;btn.disabled=true;practiceStatus('Verificando tu cuenta…');
 try{
  const {error}=await practiceAuthClient().auth.signInWithPassword({email:String(fields.get('email')||'').trim(),password:String(fields.get('password')||'')});
  form.elements.password.value='';
  if(error)throw Error('No se pudo iniciar sesión. Revisa tu correo y contraseña.');
  const detail=await practiceRequest({action:'info',token:practiceToken},true);
  if(!detail.loginRequired||!detail.title)throw Error('El enlace ya no está disponible.');
  practiceDefinition=detail;practiceLanding();
 }catch(err){practiceStatus(err.message);btn.disabled=false;}finally{practiceBusy=false;}
}
function practiceLanding(){
 const d=practiceDefinition,who=d.loginRequired?'<p class="hla-account-label"><strong>Cuenta verificada:</strong> '+safe(d.participant)+'</p>':'<label>'+(d.identityMode==='name'?'Tu nombre completo':'Tu código de participante')+'<input name="participant" maxlength="120" required autocomplete="off"></label>';
 practiceRoot.innerHTML='<section class="panel hla-public-start"><p class="muted">Práctica '+(d.mode==='voice'?'por llamada':'por chat')+'</p><h1>'+safe(d.title)+'</h1><p>'+safe(d.situation)+'</p><form id="practice-start"><p class="muted">Personaje IA: '+safe(d.role)+'</p><p class="muted">Tu rol: '+safe(d.participantRole||'Participante')+' · '+(d.starter==='participant'?'Tú inicias':'El personaje inicia')+'</p>'+who+'<label class="hla-public-consent"><input name="consent" type="checkbox" required><span>Entiendo que el personaje es ficticio. Mis respuestas textuales se enviarán a la IA para responder y generar retroalimentación. HACERLO guardará mis respuestas, identificación y resultados para el responsable de esta práctica. No se guardan grabaciones de audio. No compartiré información confidencial ni datos personales de terceros.</span></label><button class="primary" type="submit">'+(d.mode==='voice'?'Iniciar llamada':'Iniciar práctica')+'</button><p id="practice-status" class="hla-status" role="status"></p></form></section>';
 document.getElementById('practice-start').addEventListener('submit',practiceBegin);
}
async function practiceBegin(e){
 e.preventDefault();if(practiceBusy||practiceSession)return;
 const form=e.currentTarget,btn=form.querySelector('button'),fields=new FormData(form);
 if(practiceDefinition.mode==='voice'&&(!('speechSynthesis' in window)||!(window.SpeechRecognition||window.webkitSpeechRecognition))){practiceStatus('Abre este enlace en Chrome o Edge para practicar por voz.');return;}
 practiceBusy=true;btn.disabled=true;practiceStatus('Preparando la práctica…');
 try{
  const r=await practiceRequest({action:'start',token:practiceToken,participant:String(fields.get('participant')||''),consent:fields.get('consent')==='on'},practiceDefinition.loginRequired===true);
  practiceSession=r.session;const s=labAdaptiveGet(practiceContext);
  Object.assign(s,{mode:'practice',publicPractice:true,voice:r.mode==='voice',responseMode:r.mode,scenario:r.scenario,history:labAdaptiveInitialHistory(r.scenario),notice:''});render();
  if(s.voice&&s.history.length)labAdaptiveReadLast();
 }catch(err){practiceStatus(err.message);btn.disabled=false;}finally{practiceBusy=false;}
}
labAdaptiveRequest=async(_x,s,operation)=>{
 if(!practiceSession||!['turn','evaluate'].includes(operation))throw Error('Práctica no disponible.');
 const count=s.history.filter(m=>m.role==='participant').length,last=s.history.filter(m=>m.role==='participant').at(-1)?.text||'';
 const key=operation+':'+count;
 if(s.publicRequest?.key!==key)s.publicRequest={key,id:crypto.randomUUID()};
 const result=await practiceRequest({action:operation,session:practiceSession,requestId:s.publicRequest.id,count,text:last},practiceDefinition.loginRequired===true);
 s.publicRequest=null;return result;
};
// Reserve and persist the tenth response with evaluation rather than leaving it on the device.
const originalPracticeTurn=labAdaptiveTurn;
labAdaptiveTurn=()=>{const s=labAdaptiveGet(practiceContext);if(s.history.filter(m=>m.role==='participant').length===10)return labAdaptiveEvaluate();return originalPracticeTurn();};
labAdaptiveBack=()=>{
 if(!confirm('¿Salir de la práctica? Las respuestas ya registradas permanecerán. No podrás continuar este intento.'))return;
 labAdaptiveStopAudio();practiceSession='';practiceDone=true;
 practiceRoot.innerHTML='<section class="panel hla-public-start"><h1>Práctica finalizada</h1><p>Has salido de la práctica. Si necesitas comenzar de nuevo, abre el enlace compartido.</p></section>';
};
labAdaptiveRepeat=()=>{if(practiceSession){practiceSession='';practiceDone=true;labAdaptiveStopAudio();}location.reload();};
window.addEventListener('pagehide',()=>labAdaptiveStopAudio());
(async()=>{
 try{if(!/^[a-f0-9]{64}$/.test(practiceToken))throw Error('El enlace de práctica no es válido.');practiceDefinition=await practiceRequest({action:'info',token:practiceToken});if(practiceDefinition.loginRequired)practiceLogin();else practiceLanding();}
 catch(e){practiceRoot.innerHTML='<section class="panel hla-public-start"><h1>Práctica no disponible</h1><p>'+safe(e.message)+'</p></section>';}
})();

