/* HACERLO · práctica contextual. Las transcripciones son temporales, no se escriben en app_state. */
const labAdaptiveTechniques={practice:'Ensayo y práctica',feedback:'Retroalimentación',demonstration:'Demostración',planning:'Plan de acción',problem_solving:'Resolución de problemas',prompts:'Señales y recordatorios'};
let labAdaptiveState=null, labAdaptiveRecognition=null;
const LAB_TRANSVERSAL='__transversal__';
function labAdaptiveKey(x){return String(typeof cloudUserId==='undefined'?'':cloudUserId)+'|'+String(x?._cloudId||x?.id||'');}
function labAdaptiveStopAudio(){
 if(labAdaptiveRecognition){try{labAdaptiveRecognition.abort()}catch{}labAdaptiveRecognition=null}
 if(typeof speechSynthesis!=='undefined')speechSynthesis.cancel();
}
function labAdaptiveClear(){labAdaptiveStopAudio();labAdaptiveState=null;}
function labAdaptiveGet(x){
 const key=labAdaptiveKey(x);
 if(labAdaptiveState?.key!==key){labAdaptiveStopAudio();labAdaptiveState={key,mode:'design',behavior:'',audienceIds:[],audOpen:false,training:'learning',topic:'',difficulty:'media',scenario:null,history:[],notice:'',busy:false,voice:false,consent:false,evaluation:null,savedIndex:-1};}
 return labAdaptiveState;
}
const labAdaptiveList=v=>Array.isArray(v)?v:[];
function labAdaptiveOptions(rows,selected,label){
 return '<option value="">'+safe(label)+'</option>'+labAdaptiveList(rows).filter(r=>r?.id!=null).map(r=>'<option value="'+safe(r.id)+'" '+(String(r.id)===selected?'selected':'')+'>'+safe(r.name||r.behavior||'Sin nombre')+'</option>').join('');
}
function labAdaptiveSaved(x){return labAdaptiveList(x?.adaptiveLabV1).filter(r=>r?.scenario).slice(0,15)}
function labAdaptiveAudiences(x){return labAdaptiveList(x?.audiences).filter(a=>a?.id!=null&&String(a.id)!==LAB_TRANSVERSAL);}
function labAdaptiveNormalizeAudiences(ids){
 const chosen=[...new Set(labAdaptiveList(ids).map(String).filter(Boolean))];
 return chosen.includes(LAB_TRANSVERSAL)?[LAB_TRANSVERSAL]:chosen;
}
function labAdaptiveAudienceValid(x,ids){
 const selected=labAdaptiveNormalizeAudiences(ids),available=new Set(labAdaptiveAudiences(x).map(a=>String(a.id)));
 return selected.length>0&&(selected[0]===LAB_TRANSVERSAL?available.size>0:selected.every(id=>available.has(id)));
}
function labAdaptiveAudLabel(x,ids){
 if(ids.includes(LAB_TRANSVERSAL))return 'Audiencias transversales · todas';
 const names=labAdaptiveAudiences(x).filter(a=>ids.includes(String(a.id))).map(a=>a.name||'Sin nombre');
 return names.length>2?names.length+' audiencias seleccionadas':names.join(', ')||'Selecciona una o varias audiencias';
}
function labAdaptiveTopics(x){
 // El catálogo se reconstruye desde la iniciativa actual, igual que Diseño del aprendizaje.
 const actions=typeof ddSessionRows==='function'?ddSessionRows(x).map(r=>r.action):labAdaptiveList(x?.actions).filter(a=>a?.designOrigin?.kind==='learning'||a?.learningDesign||String(a?.dimension||'').trim().toLocaleLowerCase('es')==='aprendizaje');
 const ideas=typeof ddSessionIdeas==='function'?ddSessionIdeas(x).map(i=>i.topic):labAdaptiveList(x?.learningDesignV1).flatMap(r=>labAdaptiveList(r?.topics));
 const subtopics=actions.flatMap(a=>{const raw=a.learningDesign?.subtopics??a.learningDesign?.topics??a.subtopics??[];return Array.isArray(raw)?raw:typeof raw==='string'?raw.split(/\r?\n/):[];});
 const seen=new Set(),topics=[];
 for(const t of [...actions.map(a=>(typeof a.learningDesign?.topic==='string'?a.learningDesign.topic.trim():'')||a.name),...ideas,...subtopics]){
  if(typeof t!=='string'||!t.trim())continue;
  const label=t.trim().slice(0,600),key=label.normalize('NFC').replace(/\s+/g,' ').toLocaleLowerCase('es');
  if(!seen.has(key)){seen.add(key);topics.push(label);}
 }
 return topics;
}
function labAdaptiveTopicField(x,s,locked){
 const disabled=locked?'disabled':'',input=(placeholder)=>'<input id="hla-topic" maxlength="600" oninput="labAdaptiveTopic(this)" placeholder="'+safe(placeholder)+'" value="'+safe(s.topic)+'" '+disabled+'>';
 if(s.training!=='learning')return '<label class="hla-topic">Situación o tema (opcional)'+input('Describe la situación a practicar')+'</label>';
 const topics=labAdaptiveTopics(x),selected=topics.find(t=>t===s.topic),manual=!selected&&(!!s.topic||s.customTopic);
 return '<div class="hla-topic"><label>Tema o habilidad a entrenar<select id="hla-topic-select" onchange="labAdaptiveChooseTopic(this)" '+disabled+'><option value="" '+(!selected&&!manual?'selected':'')+'>'+safe(topics.length?'Selecciona un tema de aprendizaje':'No hay temas registrados')+'</option>'+topics.map(t=>'<option value="topic:'+safe(t)+'" '+(selected===t?'selected':'')+'>'+safe(t)+'</option>').join('')+'<option value="custom" '+(manual?'selected':'')+'>Escribir otro tema…</option></select></label>'+(manual?'<label>Otro tema o habilidad'+input('Escribe el tema que quieres entrenar')+'</label>':'')+'</div>';
}
function labAdaptiveChooseTopic(input){
 const x=current(),s=labAdaptiveGet(x);if(s.busy||s.scenario)return;
 const value=input.value,chosen=value.startsWith('topic:')?value.slice(6):'';
 if(chosen&&!labAdaptiveTopics(x).includes(chosen))return;
 s.customTopic=value==='custom';s.topic=chosen;s.notice='';labAdaptiveRefresh(s);
 if(s.customTopic)document.getElementById('hla-topic')?.focus();
}
function labAdaptiveAudiencePicker(x,s,locked){
 const rows=labAdaptiveAudiences(x),ids=s.audienceIds;
 return `<div class="hla-audience-field"><span class="hla-label">Audiencias</span><details class="hla-audience" ${s.audOpen?'open':''} ontoggle="labAdaptiveAudOpen(this.open)"><summary>${safe(labAdaptiveAudLabel(x,ids))}<span aria-hidden="true">⌄</span></summary><div class="hla-audience-options"><label><input type="checkbox" data-id="__transversal__" ${ids.includes(LAB_TRANSVERSAL)?'checked':''} ${locked||!rows.length?'disabled':''} onchange="labAdaptivePick(this)"><span>Audiencias transversales <small>Todas las audiencias</small></span></label>${rows.map(a=>`<label><input type="checkbox" data-id="${safe(a.id)}" ${ids.includes(String(a.id))?'checked':''} ${locked?'disabled':''} onchange="labAdaptivePick(this)"><span>${safe(a.name||'Sin nombre')}</span></label>`).join('')||'<p class="hla-muted">Registra una audiencia primero.</p>'}</div></details></div>`;
}
function labAdaptiveBehaviorIds(value){const ids=[...new Set((Array.isArray(value?.behaviorIds)?value.behaviorIds:[value?.behavior]).map(v=>String(v??'')).filter(Boolean))];return ids.includes(LAB_TRANSVERSAL)?[LAB_TRANSVERSAL]:ids;}
function labAdaptiveBehaviorPicker(x,s,locked){
 const ids=labAdaptiveBehaviorIds(s),rows=labAdaptiveList(x.behaviors).filter(b=>b?.id!=null&&String(b.id)!==LAB_TRANSVERSAL);
 const names=rows.filter(b=>ids.includes(String(b.id))).map(b=>b.name||b.behavior||'Sin nombre');
 const label=ids.includes(LAB_TRANSVERSAL)?'Comportamientos transversales · todos':names.length>2?names.length+' comportamientos seleccionados':names.join(', ')||'Selecciona uno o varios comportamientos';
 return '<div class="hla-audience-field"><span class="hla-label">Comportamientos objetivo</span><details class="hla-audience" '+(s.behOpen?'open':'')+' ontoggle="labAdaptiveBehaviorOpen(this.open)"><summary>'+safe(label)+'<span aria-hidden="true">⌄</span></summary><div class="hla-audience-options">'+[{id:LAB_TRANSVERSAL,name:'Comportamientos transversales · todos'},...rows].map(b=>'<label><input type="checkbox" data-id="'+safe(b.id)+'" '+(ids.includes(String(b.id))?'checked':'')+' '+(locked?'disabled':'')+' onchange="labAdaptiveBehaviorPick(this)"><span>'+safe(b.name||b.behavior||'Sin nombre')+'</span></label>').join('')+'</div></details></div>';
}
function labAdaptiveBehaviorOpen(open){const x=current();if(x)labAdaptiveGet(x).behOpen=open;}
function labAdaptiveBehaviorPick(input){
 const x=current(),s=labAdaptiveGet(x);if(s.busy||s.scenario)return;
 const id=String(input.dataset.id),valid=labAdaptiveList(x.behaviors).some(b=>String(b.id)===id);if(id!==LAB_TRANSVERSAL&&!valid)return;
 const ids=labAdaptiveBehaviorIds(s);
 s.behaviorIds=id===LAB_TRANSVERSAL?(input.checked?[id]:[]):[...ids.filter(v=>v!==LAB_TRANSVERSAL&&v!==id),...(input.checked?[id]:[])];
 s.behavior=s.behaviorIds[0]||'';s.behOpen=true;s.notice='';labAdaptiveRefresh(s);
}
function labAdaptiveCanGenerate(x,s){
 const ids=labAdaptiveBehaviorIds(s),valid=new Set(labAdaptiveList(x?.behaviors).map(b=>String(b.id)));
 return ids.length>0&&(ids[0]===LAB_TRANSVERSAL||ids.every(id=>valid.has(id)))&&labAdaptiveAudienceValid(x,s.audienceIds)&&(s.training!=='learning'||!!s.topic.trim());
}
function labAdaptivePage(){return typeof page!=='undefined'&&page==='Centro de activación'&&typeof csIsSimulating==='function'&&csIsSimulating();}
function labAdaptiveStage(s){
 const state=s.busy?(s.operation==='evaluate'?'Analizando tus respuestas…':s.operation==='turn'?'El personaje está preparando una respuesta…':'Creando el escenario…'):'Listo para conversar';
 return `<aside class="hla-stage"><div class="hla-stage-top"><span class="hla-live-dot"></span> Personaje simulado</div><div class="hla-orbit ${s.busy?'is-active':''}"><div class="hla-avatar"><span class="hla-avatar-head"></span><span class="hla-avatar-body"></span></div></div><h3>${safe(s.scenario.role)}</h3><div class="hla-wave ${s.busy?'is-active':''}" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div><p id="hla-live-status" role="status">${safe(state)}</p><details class="hla-context"><summary>Contexto de la práctica</summary><p>${safe(s.scenario.situation)}</p></details></aside>`;
}
function renderAdaptiveLabPanel(x,embedded=false){
 const title='Simulación con IA';
 if(!x)return '<section class="panel hla"><h2>'+title+'</h2><p>Selecciona una iniciativa para diseñar una práctica.</p></section>';
 const s=labAdaptiveGet(x),disabled=s.busy?' disabled':'',locked=s.busy||!!s.scenario,list=labAdaptiveSaved(x),sc=s.scenario;
 const header=embedded?'':typeof hcxHero==='function'?hcxHero(title,x,'Practica conocimientos, habilidades y situaciones de cambio.','RDAIM · IMPLEMENTACIÓN','◉'):'<h2>'+title+'</h2>';
 const steps=['Diseñar','Practicar','Retroalimentación'],active=['design','practice','result'].indexOf(s.mode);
 const progress='<div class="hla-progress" aria-label="Progreso de simulación">'+steps.map((label,i)=>`<span class="${i===active?'is-current':i<active?'is-done':''}" ${i===active?'aria-current="step"':''}><i>${i<active?'✓':i+1}</i>${label}</span>`).join('')+'</div>';
 const status='<p class="hla-status" role="status">'+safe(s.notice||'')+'</p>';
 let body='';
 if(s.mode==='design'){
  body=`<div class="hla-head"><h3>Configura tu práctica</h3>${sc?'<button type="button" class="secondary" onclick="labAdaptiveNew()" '+disabled+'>Nueva simulación</button>':''}</div>
   ${list.length?'<details class="hla-saved"><summary>Simulaciones guardadas ('+list.length+')</summary><div>'+list.map((r,i)=>`<button type="button" class="secondary" onclick="labAdaptiveLoad(${i})" ${disabled}>${safe(r.scenario.title)}</button>`).join('')+'</div></details>':''}
   <div class="hla-fields"><label>Tipo de práctica<select id="hla-training" onchange="labAdaptiveSelection()" ${locked?'disabled':''}><option value="learning" ${s.training==='learning'?'selected':''}>Conocimiento o habilidad</option><option value="behavior" ${s.training==='behavior'?'selected':''}>Situación de cambio</option></select></label>
   ${labAdaptiveBehaviorPicker(x,s,locked)}
   ${labAdaptiveAudiencePicker(x,s,locked)}
   ${labAdaptiveTopicField(x,s,locked)}
   <label>Dificultad<select id="hla-difficulty" onchange="labAdaptiveSelection()" ${locked?'disabled':''}>${['inicial','media','alta'].map(v=>`<option value="${v}" ${s.difficulty===v?'selected':''}>${v[0].toUpperCase()+v.slice(1)}</option>`).join('')}</select></label></div>
   <p class="hla-note">Se utiliza el contexto metodológico de la iniciativa. No incluyas datos personales ni confidenciales. El personaje es ficticio.</p>
   ${!sc?`<button id="hla-generate" type="button" onclick="labAdaptiveGenerate()" ${disabled||(!labAdaptiveCanGenerate(x,s)?' disabled':'')}>${s.busy?'Creando…':'✦ Crear simulación con IA'}</button>`:''}`;
  if(sc)body+=`<div class="hla-editor"><h3>Revisa y ajusta la propuesta</h3>
   <label>Título<input id="hla-title" maxlength="120" value="${safe(sc.title)}" ${disabled}></label>
   <label>Personaje (rol ficticio)<input id="hla-role" maxlength="120" value="${safe(sc.role)}" ${disabled}></label>
   <label>Situación<textarea id="hla-situation" maxlength="900" rows="4" ${disabled}>${safe(sc.situation)}</textarea></label>
   <label>Primera frase del personaje<textarea id="hla-opening" maxlength="600" rows="3" ${disabled}>${safe(sc.opening)}</textarea></label>
   <div class="hla-buttons"><button type="button" class="secondary" onclick="labAdaptiveNaturalize()" ${disabled}>${s.busy&&s.operation==='refine'?'Mejorando el inicio…':'✦ Hacer más natural'}</button><small class="hla-muted">Conserva la situación y los criterios.</small></div>
   <label>Criterios observables (2 a 5, uno por línea)<textarea id="hla-criteria" rows="4" maxlength="1010" ${disabled}>${safe(sc.criteria.join('\n'))}</textarea></label>
   <p class="hla-muted">Verifica que los criterios reflejen el conocimiento correcto y la práctica esperada. Técnicas sugeridas: ${safe(sc.techniques.map(k=>labAdaptiveTechniques[k]).filter(Boolean).join(' · ')||'Ensayo conductual')}</p>
   <div class="hla-buttons"><button type="button" class="secondary" onclick="labAdaptiveSave()" ${disabled}>Guardar simulación</button>${embedded?'<button type="button" class="secondary" onclick="labAdaptiveShareScenario()" '+disabled+'>Compartir</button>':''}<button type="button" onclick="labAdaptiveStart(false)" ${disabled}>Practicar por chat</button><button type="button" class="secondary" onclick="labAdaptiveStart(true)" ${disabled}>Practicar con voz</button></div></div>`;
 }else if(s.mode==='practice'){
  const count=s.history.filter(m=>m.role==='participant').length,waiting=s.history.at(-1)?.role==='participant',max=count>=10;
  body=`<div class="hla-head"><div><h3>${safe(sc.title)}</h3><p class="hla-muted">${count}/10 respuestas</p></div><button class="secondary" type="button" onclick="labAdaptiveBack()" ${disabled}>Salir de la práctica</button></div>
   <div class="hla-practice">${labAdaptiveStage(s)}<div class="hla-conversation"><div class="hla-chat" id="hla-chat" role="log" aria-label="Conversación">${s.history.map(m=>`<div class="hla-bubble ${m.role==='participant'?'hla-you':''}"><small>${m.role==='participant'?'Tú':safe(sc.role)}</small><div>${safe(m.text)}</div></div>`).join('')}${s.busy&&s.operation==='turn'?'<div class="hla-typing" aria-label="Preparando respuesta"><i></i><i></i><i></i></div>':''}</div>
    ${s.voice?'<p class="hla-note">Voz por turnos usando el reconocimiento y la reproducción del navegador; no guardamos audio.</p>':''}
    ${!max&&!waiting?`<label>Tu respuesta<textarea id="hla-input" rows="3" maxlength="1200" placeholder="Responde al personaje…" ${disabled}></textarea></label><div class="hla-buttons">${s.voice?'<button id="hla-mic" class="secondary" type="button" onclick="labAdaptiveListen()" '+disabled+'>🎙 Dictar</button><button class="secondary" type="button" onclick="labAdaptiveReadLast()">Escuchar</button>':''}<button type="button" onclick="labAdaptiveSend()" ${disabled}>Responder</button></div>`:waiting&&!max&&!s.busy?`<button type="button" class="secondary" onclick="labAdaptiveTurn()">Reintentar respuesta del personaje</button>`:''}
    <button type="button" class="secondary" onclick="labAdaptiveEvaluate()" ${disabled||(!count?' disabled':'')}>Finalizar y ver retroalimentación</button></div></div>`;
 }else{
  const ev=s.evaluation;
  body=`<h3>Retroalimentación de tu práctica</h3><div class="hla-overview"><div class="hla-score" style="--hla-score:${ev.score==null?0:Math.min(100,Math.max(0,Number(ev.score)||0))}%"><span>${ev.score==null?'—':safe(ev.score)}</span><small>/100</small></div><div><strong>${ev.score==null?'Sin evidencia suficiente':'Resultado formativo'}</strong><p class="hla-muted">${safe(ev.assessed)}/${safe(ev.assessments.length)} criterios con evidencia</p></div></div>
  ${ev.assessments.map(r=>`<div class="hla-result"><strong>${safe(r.criterion)}</strong><span>${r.score==null?'No observado':safe(r.score)+'/4'}</span><div class="hla-meter" aria-hidden="true"><i style="width:${r.score==null?0:Math.min(100,Math.max(0,Number(r.score)*25||0))}%"></i></div><p>${safe(r.feedback)}</p>${r.evidence?'<blockquote>«'+safe(r.evidence)+'»</blockquote>':''}</div>`).join('')}
  <h3>Qué practicar ahora</h3><p>${safe(ev.next_step||'Repite el escenario y ensaya los criterios no observados.')}</p><p class="hla-note">${safe(ev.note)} La retroalimentación no se guarda en la iniciativa.</p>
  <div class="hla-buttons"><button type="button" onclick="labAdaptiveRepeat()">Volver a practicar</button><button type="button" class="secondary" onclick="labAdaptiveBack()">Volver al diseño</button></div>`;
 }
 return header+`<section class="panel hla">${progress}<div class="hla-body">${body}${status}</div></section>`;
}
function labAdaptiveAudOpen(open){const x=current();if(x)labAdaptiveGet(x).audOpen=open}
function labAdaptiveRefresh(s){if(labAdaptivePage()&&current()&&labAdaptiveState===s&&labAdaptiveKey(current())===s.key){render();const chat=document.getElementById('hla-chat');if(chat)chat.scrollTop=chat.scrollHeight;}}
function labAdaptivePick(input){
 const x=current(),s=labAdaptiveGet(x),id=String(input.dataset.id);if(s.busy||s.scenario)return;
 if(id===LAB_TRANSVERSAL)s.audienceIds=input.checked?[LAB_TRANSVERSAL]:[];
 else {const selected=s.audienceIds.filter(v=>v!==LAB_TRANSVERSAL&&v!==id);if(input.checked)selected.push(id);s.audienceIds=labAdaptiveNormalizeAudiences(selected);}
 s.audOpen=true;s.notice='';labAdaptiveRefresh(s);
}
function labAdaptiveTopic(input){
 const x=current(),s=labAdaptiveGet(x);if(s.busy||s.scenario)return;
 s.topic=input.value.slice(0,600);const button=document.getElementById('hla-generate');if(button)button.disabled=!labAdaptiveCanGenerate(x,s);
}
function labAdaptiveSelection(){
 const s=labAdaptiveGet(current());if(s.busy||s.scenario)return;
 Object.assign(s,{difficulty:document.getElementById('hla-difficulty').value,training:document.getElementById('hla-training').value,notice:'',audOpen:false});labAdaptiveRefresh(s);
}
function labAdaptiveNew(){
 const s=labAdaptiveGet(current());if(s.busy||!confirm('¿Crear otra simulación? Los cambios del escenario que no hayas guardado se perderán.'))return;
 Object.assign(s,{scenario:null,savedIndex:-1,history:[],evaluation:null,notice:'',mode:'design'});labAdaptiveRefresh(s);
}
async function labAdaptiveRequest(x,s,operation){
 if(!cloudReady||!x._cloudId)throw Error('Inicia sesión y sincroniza la iniciativa.');
 if(operation==='generate'){const saved=await confirmCloudSave();if(!saved?.ok)throw Error(saved?.message||'No fue posible sincronizar.')}
 const {data:{session}}=await sb.auth.getSession();
 if(!session?.access_token)throw Error('Tu sesión ha expirado.');
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),143000);
 try{
  const res=await fetch(SUPABASE_URL+'/functions/v1/hacerlo-ai-gateway',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+session.access_token,apikey:SUPABASE_PUBLISHABLE_KEY},body:JSON.stringify({action:'adaptive_lab',payload:{initiative_id:x._cloudId,operation,free_only:s.freeOnly===true,behavior_id:labAdaptiveBehaviorIds(s)[0],behavior_ids:labAdaptiveBehaviorIds(s),audience_id:s.audienceIds[0],audience_ids:s.audienceIds,training:s.training,topic:s.topic.trim(),difficulty:s.difficulty,scenario:operation==='generate'?{}:s.scenario,history:['generate','refine'].includes(operation)?[]:s.history}}),signal:controller.signal});
  const result=await res.json().catch(()=>({}));
  if(!res.ok)throw Error(typeof result.detail==='string'?result.detail:'No se pudo consultar el motor de IA.');
  return result;
 }finally{clearTimeout(timer)}
}
async function labAdaptiveRun(operation,apply){
 const x=current(),s=labAdaptiveGet(x);if(!x||s.busy)return;
 s.busy=true;s.operation=operation;s.notice='Consultando el motor de IA…';labAdaptiveRefresh(s);
 try{const r=await labAdaptiveRequest(x,s,operation);if(labAdaptiveState!==s||labAdaptiveKey(current())!==s.key)return;apply(r,s);s.notice=operation==='refine'?'Inicio actualizado. Puedes editarlo o guardar la simulación.':'';}
 catch(e){s.notice=e.name==='AbortError'?'La IA tardó demasiado. Puedes reintentar.':String(e.message||e)}
 finally{s.busy=false;s.operation='';labAdaptiveRefresh(s)}
}
function labAdaptiveGenerate(){
 const x=current(),s=labAdaptiveGet(x);if(!labAdaptiveCanGenerate(x,s)||s.busy)return;
 if(!confirm('Se enviará un resumen metodológico de esta iniciativa al proveedor de IA. Confirma que no contiene nombres, datos confidenciales ni información personal.'))return;
 void labAdaptiveRun('generate',(r,s)=>{if(!r.scenario||!Array.isArray(r.scenario.criteria))throw Error('Propuesta incompleta.');s.scenario=r.scenario;s.savedIndex=-1});
}
function labAdaptiveNaturalize(){
 const x=current(),s=labAdaptiveGet(x);if(s.busy||!s.scenario||!labAdaptiveCanGenerate(x,s)||!labAdaptiveRead(s))return;
 if(!confirm('Se enviará el escenario ficticio al proveedor de IA para mejorar el diálogo. Revisa que no contenga datos personales ni confidenciales. ¿Continuar?'))return;
 return labAdaptiveRun('refine',(r,s)=>{const sc=r.scenario;if(!sc||typeof sc.role!=='string'||!sc.role.trim()||typeof sc.opening!=='string'||!sc.opening.trim())throw Error('No se pudo mejorar el inicio. Conservas tu propuesta anterior.');s.scenario={...s.scenario,role:sc.role.trim().slice(0,120),opening:sc.opening.trim().slice(0,600)};});
}
function labAdaptiveRead(s){
 const value=id=>document.getElementById('hla-'+id)?.value.trim()||'';
 const sc={title:value('title'),role:value('role'),situation:value('situation'),opening:value('opening'),criteria:[...new Set(value('criteria').split('\n').map(c=>c.trim()).filter(Boolean))],techniques:s.scenario?.techniques||[]};
 if(!sc.title||!sc.role||!sc.situation||!sc.opening||sc.criteria.length<2||sc.criteria.length>5||sc.criteria.some(c=>c.length>200)){alert('Completa el escenario y registra de 2 a 5 criterios de máximo 200 caracteres.');return false}
 s.scenario=sc;return true;
}
function labAdaptiveShareScenario(){
 const s=labAdaptiveGet(current());if(s.busy||!labAdaptiveRead(s))return;
 const sc=s.scenario;
 acShareOpen({title:sc.title,body:['Situación: '+sc.situation,'Personaje: '+sc.role,'Inicio: '+sc.opening].join('\n\n'),note:'Se comparte el contexto de la práctica, no un enlace de acceso a la simulación ni las respuestas o calificaciones.'});
}
function labAdaptiveLoad(i){
 const x=current(),s=labAdaptiveGet(x),r=labAdaptiveSaved(x)[i];if(!r||s.busy)return;
 Object.assign(s,{behavior:labAdaptiveBehaviorIds(r)[0]||'',behaviorIds:labAdaptiveBehaviorIds(r),audienceIds:labAdaptiveNormalizeAudiences(r.audienceIds||[r.audience].filter(Boolean)),training:r.training||'behavior',topic:r.topic||'',customTopic:false,audOpen:false,difficulty:r.difficulty,scenario:JSON.parse(JSON.stringify(r.scenario)),savedIndex:i,notice:''});labAdaptiveRefresh(s)
}
async function labAdaptiveSave(){
 const x=current(),s=labAdaptiveGet(x);if(s.busy||!labAdaptiveCanGenerate(current(),s)||!labAdaptiveRead(s)){if(!s.busy&&!labAdaptiveCanGenerate(current(),s))alert('El contexto de esta simulación cambió. Crea una nueva con audiencias y comportamientos disponibles.');return;}
 const list=labAdaptiveSaved(x).slice();
 if(s.savedIndex<0&&list.length>=15){s.notice='Máximo 15 simulaciones guardadas por iniciativa.';labAdaptiveRefresh(s);return}
 const record={behavior:labAdaptiveBehaviorIds(s)[0],behaviorIds:labAdaptiveBehaviorIds(s),audienceIds:[...s.audienceIds],training:s.training,topic:s.topic.trim(),difficulty:s.difficulty,scenario:JSON.parse(JSON.stringify(s.scenario))};
 if(s.savedIndex>=0)list[s.savedIndex]=record;else{list.push(record);s.savedIndex=list.length-1}
 x.adaptiveLabV1=list;s.busy=true;s.notice='Guardando…';labAdaptiveRefresh(s);
 try{save();const res=await confirmCloudSave();s.notice=res?.ok?'Simulación guardada en la iniciativa.':'No se confirmó en el servidor. '+(res?.message||'')}
 catch(e){s.notice='No se confirmó el guardado: '+String(e.message||e)}
 finally{s.busy=false;s.operation='';labAdaptiveRefresh(s)}
}
function labAdaptiveStart(voice){
 const s=labAdaptiveGet(current());if(s.busy||!labAdaptiveCanGenerate(current(),s)||!labAdaptiveRead(s)){if(!s.busy&&!labAdaptiveCanGenerate(current(),s))alert('El contexto de esta simulación cambió. Crea una nueva con audiencias y comportamientos disponibles.');return;}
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
 void labAdaptiveRun('turn',(r,s)=>{if(typeof r.reply!=='string'||!r.reply.trim())throw Error('El personaje no respondió.');s.history.push({role:'character',text:r.reply});if(s.voice&&labAdaptivePage())labAdaptiveSpeak(r.reply)})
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
 speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(text);u.lang='es-CO';u.onstart=()=>labAdaptiveAudioStatus('Hablando…',true);u.onend=u.onerror=()=>labAdaptiveAudioStatus('Listo para conversar',false);speechSynthesis.speak(u)
}
function labAdaptiveReadLast(){const s=labAdaptiveGet(current());const message=s.history.filter(m=>m.role==='character').at(-1);if(message)labAdaptiveSpeak(message.text)}
function labAdaptiveAudioStatus(message,active){
 if(!labAdaptivePage())return;const status=document.getElementById('hla-live-status');if(status)status.textContent=message;
 document.querySelectorAll('.hla-wave,.hla-orbit').forEach(el=>el.classList.toggle('is-active',active));
}
function labAdaptiveListen(){
 const s=labAdaptiveGet(current()),input=document.getElementById('hla-input'),Recognition=window.SpeechRecognition||window.webkitSpeechRecognition;
 if(labAdaptiveRecognition)return;
 if(!Recognition||!input){s.notice='Tu navegador no permite dictado web. Escribe tu respuesta.';labAdaptiveRefresh(s);return}
 labAdaptiveStopAudio();const rec=new Recognition();labAdaptiveRecognition=rec;rec.lang='es-CO';rec.interimResults=false;rec.maxAlternatives=1;
 const original=input.value;rec.onresult=e=>{if(labAdaptiveState===s&&document.getElementById('hla-input')===input)input.value=(original+' '+e.results[0][0].transcript).trim().slice(0,1200)};
 rec.onerror=()=>{if(labAdaptiveState===s){const status=document.querySelector('.hla-status');if(status)status.textContent='No se pudo usar el micrófono. Escribe tu respuesta.'}};
 rec.onstart=()=>labAdaptiveAudioStatus('Escuchando…',true);rec.onend=()=>{if(labAdaptiveRecognition===rec){labAdaptiveRecognition=null;labAdaptiveAudioStatus('Listo para conversar',false)}};try{rec.start()}catch{labAdaptiveRecognition=null;s.notice='Micrófono no disponible.';labAdaptiveRefresh(s)}
}
