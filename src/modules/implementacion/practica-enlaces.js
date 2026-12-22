/* Enlaces de práctica: gestión independiente de respuestas, sin escribirlas en app_state. */
let hlaLinksState=null;
function hlaLinksGet(x){const key=labAdaptiveKey(x);if(hlaLinksState?.key!==key)hlaLinksState={key,open:false,busy:false,links:[],attempts:[],quota:25,notice:''};return hlaLinksState;}
async function hlaLinksRequest(x,body){
 if(!x?._cloudId||!cloudReady)throw Error('Sincroniza la iniciativa primero.');
 const {data:{session}}=await sb.auth.getSession();if(!session?.access_token)throw Error('Inicia sesión de nuevo.');
 const r=await fetch(SUPABASE_URL+'/functions/v1/hacerlo-practice',{method:'POST',headers:{'Content-Type':'application/json',apikey:SUPABASE_PUBLISHABLE_KEY,Authorization:'Bearer '+session.access_token},body:JSON.stringify({initiativeId:x._cloudId,...body})});
 const v=await r.json().catch(()=>null);if(!r.ok||!v)throw Error(v?.detail||'El servicio de enlaces no está disponible aún.');return v;
}
function hlaLinkAttempt(a){
 const finished=a.status==='completed',status=finished?'Finalizada':a.status==='closed'?'Cerrada':'En curso';
 const date=a.finished_at||a.started_at;
 return '<details class="hla-attempt"><summary><strong>'+safe(a.participant||'Sin identificación')+'</strong><small>'+safe(a.participant_user_id?'Cuenta verificada':'Identificación declarada')+' · '+safe(status)+' · '+safe(date?new Date(date).toLocaleString('es-CO'):'')+(finished?' · '+safe(a.evaluation?.score??'Sin evidencia')+'/100':'')+'</small></summary><small>'+safe(a.responses)+' respuestas registradas</small>'+
 (labAdaptiveList(a.answers).length?'<ol class="hla-answer-list">'+a.answers.map(t=>'<li><p class="hla-muted">'+safe(t.prompt)+'</p><strong>Respuesta</strong><p>'+safe(t.answer)+'</p></li>').join('')+'</ol>':'<p class="hla-muted">Aún no hay respuestas registradas.</p>')+
 (finished?'<h4>Retroalimentación formativa</h4>'+labAdaptiveList(a.evaluation?.assessments).map(c=>'<p><strong>'+safe(c.criterion)+'</strong> · '+safe(c.score==null?'No observado':c.score+'/4')+'<br>'+safe(c.feedback)+'</p>').join(''):'')+'</details>';
}
function hlaLinksRender(x,s){
 const state=hlaLinksGet(x),access=s.loginRequired?'Inicio de sesión requerido':s.identityMode==='name'?'Sin sesión · nombre obligatorio':'Sin sesión · código obligatorio';
 return '<details class="hla-link-panel" '+(state.open?'open':'')+' ontoggle="hlaLinksToggle(this)"><summary>Enlaces de práctica y resultados</summary><div class="hla-link-content">'+
 (s.scenario?'<p class="hla-muted">'+safe(access)+' · '+(s.responseMode==='voice'?'Llamada':'Chat')+'. El enlace vence en 7 días. Se registran las respuestas por participante, sin guardar audio.</p><div class="hla-link-settings"><label>Límite de intentos<input id="hla-link-quota" type="number" min="1" max="50" value="'+safe(state.quota)+'" onchange="hlaLinksGet(current()).quota=this.value"></label></div><button type="button" class="secondary" onclick="hlaLinksCreate()" '+(state.busy||s.busy?'disabled':'')+'>Generar enlace de práctica</button>':'<p class="hla-muted">Crea o abre una simulación para generar su enlace.</p>')+
 '<button type="button" class="secondary" onclick="hlaLinksLoad()" '+(state.busy?'disabled':'')+'>Actualizar resultados</button><p role="status" class="hla-muted">'+safe(state.notice)+'</p>'+
 state.links.map((l,i)=>{const attempts=state.attempts.filter(a=>a.link_id===l.id),completed=attempts.filter(a=>a.status==='completed'),scores=completed.map(a=>a.evaluation?.score).filter(v=>typeof v==='number'),avg=scores.length?Math.round(scores.reduce((a,b)=>a+b,0)/scores.length):'—',active=l.active&&Date.parse(l.expiresAt)>Date.now();return '<details class="hla-link-row"><summary><strong>'+safe(l.title)+'</strong><small>'+safe(l.mode==='voice'?'Llamada':'Chat')+' · '+safe(l.loginRequired?'Con sesión':'Sin sesión')+' · '+completed.length+' finalizadas · '+safe(avg)+'/100 '+(active?'':'· Cerrado')+'</small></summary><p class="hla-muted">'+safe(l.attempts)+'/'+safe(l.maxAttempts)+' intentos · Vence '+safe(new Date(l.expiresAt).toLocaleDateString('es-CO'))+'</p><div class="hla-buttons"><button type="button" class="secondary" onclick="hlaLinksCopy('+i+')">Copiar enlace</button>'+(active?'<button type="button" class="secondary" onclick="hlaLinksShare('+i+')">Compartir</button><button type="button" class="secondary" onclick="hlaLinksClose('+i+')">Cerrar enlace</button>':'')+'</div>'+(attempts.length?attempts.map(hlaLinkAttempt).join(''):'<p class="hla-muted">Todavía no se han registrado intentos.</p>')+'</details>'}).join('')+'</div></details>';
}
function hlaLinksRefresh(x){const el=document.querySelector('.hla-link-panel');if(el&&hlaLinksState?.key===labAdaptiveKey(x)&&labAdaptivePage())el.outerHTML=hlaLinksRender(x,labAdaptiveGet(x));}
function hlaLinksOpen(){const el=document.querySelector('.hla-link-panel');if(el){el.open=true;el.scrollIntoView({block:'nearest',behavior:'smooth'});}}
function hlaLinksToggle(el){const x=current();if(!x||!el.isConnected)return;const state=hlaLinksGet(x),changed=state.open!==el.open;state.open=el.open;if(changed&&el.open)void hlaLinksLoad();}
async function hlaLinksLoad(){
 const x=current(),state=hlaLinksGet(x);if(state.busy)return;state.busy=true;state.notice='Cargando enlaces…';
 try{const r=await hlaLinksRequest(x,{action:'list'});state.links=r.links||[];state.attempts=r.attempts||[];state.notice=state.links.length?'':'Todavía no hay enlaces de práctica.';}
 catch(e){state.notice=e.message;}finally{state.busy=false;if(hlaLinksState===state&&labAdaptiveKey(current())===state.key)hlaLinksRefresh(x);}
}
async function hlaLinksCreate(){
 const x=current(),s=labAdaptiveGet(x),state=hlaLinksGet(x);if(state.busy||s.busy||!s.scenario||!labAdaptiveCanGenerate(x,s)||!labAdaptiveRead(s))return;
 const quota=Number(document.getElementById('hla-link-quota').value);state.quota=quota;
 if(!Number.isInteger(quota)||quota<1||quota>50){alert('Indica entre 1 y 50 intentos.');return;}
 if(!confirm('Publicaremos una copia del escenario con '+(s.loginRequired?'inicio de sesión requerido':'identificación declarada obligatoria')+'. Revisa que no incluya información confidencial. Los participantes practicarán y sus respuestas y resultados formativos quedarán registrados. ¿Generar?'))return;
 state.busy=true;state.notice='Generando enlace…';hlaLinksRefresh(x);
 try{const r=await hlaLinksRequest(x,{action:'create',scenario:s.scenario,mode:s.responseMode,topic:s.topic,audienceIds:s.audienceIds,behaviorIds:labAdaptiveBehaviorIds(s),difficulty:s.difficulty,maxAttempts:quota,loginRequired:s.loginRequired===true,identityMode:s.identityMode==='name'?'name':'code'});state.links=[r.link,...state.links];state.notice='Enlace generado. Pulsa Copiar enlace para compartirlo.';}
 catch(e){state.notice=e.message;}finally{state.busy=false;if(hlaLinksState===state&&labAdaptiveKey(current())===state.key)hlaLinksRefresh(x);}
}
async function hlaLinksCopy(i){const x=current(),state=hlaLinksGet(x),url=state.links[i]?.url;if(!url)return;try{await navigator.clipboard.writeText(url);state.notice='Enlace copiado.';}catch{state.notice=url;}hlaLinksRefresh(x);}
async function hlaLinksClose(i){const x=current(),state=hlaLinksGet(x),l=state.links[i];if(!l||state.busy||!confirm('¿Cerrar este enlace? Las respuestas y resultados existentes permanecerán.'))return;state.busy=true;try{await hlaLinksRequest(x,{action:'close',linkId:l.id});l.active=false;state.notice='Enlace cerrado.';}catch(e){state.notice=e.message;}finally{state.busy=false;hlaLinksRefresh(x);}}

function hlaLinksShare(i){const x=current(),l=hlaLinksGet(x).links[i];if(!l?.active||Date.parse(l.expiresAt)<=Date.now())return;acShareOpen({title:l.title,body:'Te invito a practicar en HACERLO. Abre este enlace: '+l.url,note:'Se comparte el enlace de práctica, no las respuestas ni las calificaciones.'});}
