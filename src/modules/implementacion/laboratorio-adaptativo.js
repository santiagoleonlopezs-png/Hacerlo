/* HACERLO · práctica contextual. Las transcripciones son temporales, no se escriben en app_state. */
const labAdaptiveTechniques={practice:'Ensayo y práctica',feedback:'Retroalimentación',demonstration:'Demostración',planning:'Plan de acción',problem_solving:'Resolución de problemas',prompts:'Señales y recordatorios'};
let labAdaptiveState=null, labAdaptiveRecognition=null, labAdaptiveUtterance=null;
const LAB_TRANSVERSAL='__transversal__';
function labAdaptiveKey(x){return String(typeof cloudUserId==='undefined'?'':cloudUserId)+'|'+String(x?._cloudId||x?.id||'');}
function labAdaptiveStopAudio(){
 const rec=labAdaptiveRecognition;labAdaptiveRecognition=null;labAdaptiveUtterance=null;
 if(rec){try{rec.abort()}catch{}}
 if(typeof speechSynthesis!=='undefined')speechSynthesis.cancel();
 if(labAdaptiveState)labAdaptiveState.audioState='idle';
}
function labAdaptiveClear(){labAdaptiveStopAudio();labAdaptiveState=null;}
function labAdaptiveGet(x){
 const key=labAdaptiveKey(x);
 if(labAdaptiveState?.key!==key){labAdaptiveStopAudio();labAdaptiveState={key,mode:'design',behavior:'',audienceIds:[],audOpen:false,training:'learning',topic:'',difficulty:'media',scenario:null,history:[],notice:'',busy:false,voice:false,responseMode:'chat',loginRequired:false,identityMode:'code',audioState:'idle',consent:false,evaluation:null,savedIndex:-1};}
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
 return `<div class="hla-audience-field"><span class="hla-label">Audiencias</span><details id="hla-audience-picker" class="hla-audience" ${s.audOpen?'open':''} ontoggle="labAdaptiveAudOpen(this.open)"><summary>${safe(labAdaptiveAudLabel(x,ids))}<span aria-hidden="true">⌄</span></summary><div class="hla-audience-options"><label><input type="checkbox" data-id="__transversal__" ${ids.includes(LAB_TRANSVERSAL)?'checked':''} ${locked||!rows.length?'disabled':''} onchange="labAdaptivePick(this)"><span>Audiencias transversales <small>Todas las audiencias</small></span></label>${rows.map(a=>`<label><input type="checkbox" data-id="${safe(a.id)}" ${ids.includes(String(a.id))?'checked':''} ${locked?'disabled':''} onchange="labAdaptivePick(this)"><span>${safe(a.name||'Sin nombre')}</span></label>`).join('')||'<p class="hla-muted">Registra una audiencia primero.</p>'}</div></details></div>`;
}
function labAdaptiveBehaviorIds(value){const ids=[...new Set((Array.isArray(value?.behaviorIds)?value.behaviorIds:[value?.behavior]).map(v=>String(v??'')).filter(Boolean))];return ids.includes(LAB_TRANSVERSAL)?[LAB_TRANSVERSAL]:ids;}
function labAdaptiveBehaviorPicker(x,s,locked){
 const ids=labAdaptiveBehaviorIds(s),rows=labAdaptiveList(x.behaviors).filter(b=>b?.id!=null&&String(b.id)!==LAB_TRANSVERSAL);
 const names=rows.filter(b=>ids.includes(String(b.id))).map(b=>b.name||b.behavior||'Sin nombre');
 const label=ids.includes(LAB_TRANSVERSAL)?'Comportamientos transversales · todos':names.length>2?names.length+' comportamientos seleccionados':names.join(', ')||'Selecciona uno o varios comportamientos';
 return '<div class="hla-audience-field"><span class="hla-label">Comportamientos objetivo</span><details id="hla-behavior-picker" class="hla-audience" '+(s.behOpen?'open':'')+' ontoggle="labAdaptiveBehaviorOpen(this.open)"><summary>'+safe(label)+'<span aria-hidden="true">⌄</span></summary><div class="hla-audience-options">'+[{id:LAB_TRANSVERSAL,name:'Comportamientos transversales · todos'},...rows].map(b=>'<label><input type="checkbox" data-id="'+safe(b.id)+'" '+(ids.includes(String(b.id))?'checked':'')+' '+(locked||!rows.length?'disabled':'')+' onchange="labAdaptiveBehaviorPick(this)"><span>'+safe(b.name||b.behavior||'Sin nombre')+'</span></label>').join('')+(!rows.length?'<p class="hla-muted">Registra un comportamiento primero.</p>':'')+'</div></details></div>';
}
function labAdaptiveBehaviorOpen(open){const x=current();if(x)labAdaptiveGet(x).behOpen=open;}
function labAdaptiveBehaviorPick(input){
 const x=current(),s=labAdaptiveGet(x);if(s.busy||s.scenario)return;
 const id=String(input.dataset.id),valid=labAdaptiveList(x.behaviors).some(b=>String(b.id)===id);if(id!==LAB_TRANSVERSAL&&!valid)return;
 const ids=labAdaptiveBehaviorIds(s);
 s.behaviorIds=id===LAB_TRANSVERSAL?(input.checked?[id]:[]):[...ids.filter(v=>v!==LAB_TRANSVERSAL&&v!==id),...(input.checked?[id]:[])];
 s.behavior=s.behaviorIds[0]||'';s.behOpen=true;s.notice='';labAdaptiveRefresh(s);
}
function labAdaptiveEffectiveTopic(s){
 const topic=String(s.topic||'').trim();
 if(topic||s.training!=='learning')return topic;
 return String((s.scenario?s.scenario.brief:s.draft?.brief)||'').trim().slice(0,600);
}
function labAdaptiveGenerationIssues(x,s){
 const ids=labAdaptiveBehaviorIds(s),valid=new Set(labAdaptiveList(x?.behaviors).filter(b=>b?.id!=null&&String(b.id)!==LAB_TRANSVERSAL).map(b=>String(b.id))),issues=[];
 if(!ids.length||!(ids[0]===LAB_TRANSVERSAL?valid.size>0:ids.every(id=>valid.has(id))))issues.push({field:'hla-behavior-picker',label:valid.size?'seleccionar un comportamiento objetivo':'registrar un comportamiento en la iniciativa'});
 if(!labAdaptiveAudienceValid(x,s.audienceIds))issues.push({field:'hla-audience-picker',label:labAdaptiveAudiences(x).length?'seleccionar una audiencia':'registrar una audiencia en la iniciativa'});
 if(s.training==='learning'&&!labAdaptiveEffectiveTopic(s))issues.push({field:s.customTopic?'hla-topic':'hla-topic-select',label:'seleccionar un tema o escribir el guion base'});
 return issues;
}
function labAdaptiveCanGenerate(x,s){return !labAdaptiveGenerationIssues(x,s).length;}
function labAdaptiveGenerateFeedback(x,s){
 const issues=labAdaptiveGenerationIssues(x,s),c=labAdaptiveConfig(s.draft);
 if(issues.length)return 'Completa: '+issues.map(i=>i.label).join(' · ')+'.';
 if(c.role.trim()&&c.participantRole.trim()&&c.role.trim().toLowerCase()===c.participantRole.trim().toLowerCase())return 'Los roles de IA y participante deben ser distintos.';
 if(s.training==='learning'&&!String(s.topic||'').trim()&&labAdaptiveEffectiveTopic(s))return 'El guion base se utilizará como tema de la práctica.';
 return '';
}
function labAdaptiveUpdateGenerateFeedback(x,s){
 if(typeof document==='undefined')return;
 const el=document.getElementById('hla-generate-feedback');if(el)el.textContent=labAdaptiveGenerateFeedback(x,s);
}
function labAdaptiveFocusGenerationField(id){
 if(typeof document==='undefined')return;
 const el=document.getElementById(id);if(!el)return;
 if(el.tagName==='DETAILS'){el.open=true;el.querySelector('summary')?.focus();}
 else el.focus?.();
 el.scrollIntoView?.({block:'center',behavior:'smooth'});
}
function labAdaptivePage(){return typeof page!=='undefined'&&page==='Centro de activación'&&typeof csIsSimulating==='function'&&csIsSimulating();}
const labAdaptiveEmotions=['Tranquilo','Confundido','Frustrado','Enojado','Desconfiado','Ansioso','Entusiasmado'];
function labAdaptiveConfig(sc={}){
 return {role:sc.role||'',participantRole:sc.participantRole||'',starter:sc.starter==='participant'?'participant':'character',emotion:labAdaptiveEmotions.includes(sc.emotion)?sc.emotion:'Tranquilo',intensity:Number.isInteger(sc.intensity)&&sc.intensity>=1&&sc.intensity<=10?sc.intensity:5,adaptiveEmotion:sc.adaptiveEmotion!==false,brief:sc.brief||''};
}
function labAdaptiveWeights(n){return Array.from({length:n},(_,i)=>Math.floor(100/n)+(i<100%n?1:0));}
function labAdaptiveInitialHistory(sc){return sc.starter==='participant'?[]:[{role:'character',text:sc.opening}];}
function labAdaptiveCanSpeak(s){return s.history.at(-1)?.role==='character'||(!s.history.length&&s.scenario?.starter==='participant');}
function labAdaptiveDraftChange(input){
 const s=labAdaptiveGet(current());if(s.busy||s.scenario)return;
 const field=input.dataset.field;s.draft={...labAdaptiveConfig(s.draft),[field]:field==='intensity'?Number(input.value):field==='adaptiveEmotion'?input.checked:input.value};
 if(field==='intensity'&&typeof document!=='undefined'){const out=document.getElementById('hla-intensity-value');if(out)out.textContent=input.value+'/10';}
 labAdaptiveUpdateGenerateFeedback(current(),s);
}
function labAdaptiveProfileMarkup(sc,disabled,draft=false){
 const c=labAdaptiveConfig(sc),change=(f)=>draft?' data-field="'+f+'" oninput="labAdaptiveDraftChange(this)"':'';
 const toggle=draft?'':' onchange="labAdaptiveStarterChanged(this)"';
 return `<details class="hla-config" open><summary>Asignación de roles <span aria-hidden="true">⌄</span></summary>
 <div class="hla-config-grid">
 <label class="hla-role-card"><small>Personaje · Inteligencia artificial</small>Rol de la IA<input id="hla-role" maxlength="120" placeholder="Ej. Cliente inconforme" value="${safe(c.role)}" ${disabled}${change('role')}></label>
 <label class="hla-role-card"><small>Persona · Usuario</small>Rol del participante<input id="hla-participantRole" maxlength="120" placeholder="Ej. Asesor de servicio" value="${safe(c.participantRole)}" ${disabled}${change('participantRole')}></label>
 <label>¿Quién inicia?<select id="hla-starter" ${disabled}${change('starter')}${toggle}><option value="character" ${c.starter==='character'?'selected':''}>Personaje IA</option><option value="participant" ${c.starter==='participant'?'selected':''}>Participante</option></select></label>
 </div>${draft?'<p class="hla-muted">Si dejas los roles vacíos, la IA propondrá ambos según el contexto.</p>':''}</details>
 <details class="hla-config"><summary>Perfil emocional del personaje <span aria-hidden="true">⌄</span></summary><div class="hla-config-grid">
 <label>Emoción inicial<select id="hla-emotion" ${disabled}${change('emotion')}>${labAdaptiveEmotions.map(e=>'<option '+(e===c.emotion?'selected':'')+'>'+safe(e)+'</option>').join('')}</select></label>
 <label>Intensidad emocional <output id="hla-intensity-value">${c.intensity}/10</output><input type="range" id="hla-intensity" min="1" max="10" value="${c.intensity}" ${disabled}${draft?change('intensity'):` oninput="document.getElementById('hla-intensity-value').textContent=this.value+'/10'"`}></label>
 <label class="hla-check"><input type="checkbox" id="hla-adaptiveEmotion" ${c.adaptiveEmotion?'checked':''} ${disabled}${change('adaptiveEmotion')}>Adaptar la emoción a las respuestas del usuario</label></div></details>
 ${draft?`<details class="hla-config"><summary>Guion base (opcional) <span aria-hidden="true">⌄</span></summary><label>Describe la situación, la intención del personaje y lo que no debe hacer<textarea id="hla-brief" maxlength="1400" rows="4" ${disabled}${change('brief')} placeholder="Ej. Un cliente llama por un pedido retrasado. Quiere una solución, no puede resolverlo por sí mismo.">${safe(c.brief)}</textarea></label></details>`:''}`;
}
function labAdaptiveStarterChanged(input){const el=document.getElementById('hla-opening-field');if(el)el.hidden=input.value==='participant';}
function labAdaptiveStage(s,call=false){
 const state=s.audioState==='speaking'?'Hablando…':s.audioState==='listening'?'Escuchando…':s.busy?(s.operation==='evaluate'?'Analizando tus respuestas…':s.operation==='turn'?'El personaje está preparando una respuesta…':'Creando el escenario…'):(s.history.at(-1)?.role==='participant'?'Respuesta pendiente':!s.history.length?'Inicia la conversación':'Listo para conversar');
 const active=s.busy||['speaking','listening'].includes(s.audioState);
 return `<aside class="hla-stage"><div class="hla-stage-top"><span class="hla-live-dot"></span> Personaje simulado</div><div class="hla-orbit ${active?'is-active':''}"><div class="hla-avatar"><span class="hla-avatar-head"></span><span class="hla-avatar-body"></span></div></div><h3>${safe(s.scenario.role)}</h3><small class="hla-role-caption">Tu rol: ${safe(s.scenario.participantRole||'Participante')}</small><div class="hla-wave ${active?'is-active':''}" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div><p id="hla-live-status" role="status">${safe(state)}</p>${call?'':'<details class="hla-context"><summary>Contexto de la práctica</summary><p>'+safe(s.scenario.situation)+'</p></details>'}</aside>`;
}
function labAdaptiveCallMarkup(s){
 const count=s.history.filter(m=>m.role==='participant').length,waiting=s.history.at(-1)?.role==='participant',max=count>=10,listening=s.audioState==='listening',speaking=s.audioState==='speaking';
 const mic=(!max&&!waiting&&!s.busy)?'<button id="hla-mic" type="button" class="hla-call-control hla-mic '+(listening?'is-recording':'')+'" onclick="labAdaptiveListen()" '+(speaking?'disabled':'')+' aria-pressed="'+listening+'"><span aria-hidden="true">🎙</span>'+ (listening?'Terminar de hablar':'Hablar')+'</button>':'';
 const replay=(!s.busy&&!waiting&&s.history.some(m=>m.role==='character'))?'<button type="button" class="hla-call-control" onclick="labAdaptiveReadLast()" '+(listening||speaking?'disabled':'')+'><span aria-hidden="true">↻</span>Volver a escuchar</button>':'';
 const retry=waiting&&!max&&!s.busy?'<button type="button" class="secondary" onclick="labAdaptiveTurn()">Reintentar respuesta</button>':'';
 const hang='<button type="button" class="hla-call-control hla-hang" onclick="labAdaptiveHangup()" '+(s.busy?'disabled':'')+'><span aria-hidden="true">☎</span>Colgar'+(count?' y finalizar':'')+'</button>';
 return '<div class="hla-call"><div class="hla-call-top"><span><span class="hla-live-dot"></span> Llamada de práctica</span><span>'+count+'/10 respuestas</span></div>'+labAdaptiveStage(s,true)+
 '<div class="hla-call-controls">'+replay+mic+hang+'</div>'+retry+
 '<p class="hla-call-help">'+(s.busy?'Preparando la respuesta…':max?'Llegaste al límite de respuestas. Cuelga para ver tu retroalimentación.':waiting?'Tu respuesta está conservada. Reintenta la respuesta del personaje sin volver a hablar.':listening?'Habla con naturalidad. Cuando termines, el personaje recibirá tu respuesta.':speaking?'Escucha al personaje.':!s.history.length?'Tú inicias. Pulsa Hablar para comenzar.':'Pulsa Hablar para activar el micrófono.')+'</p><small class="hla-muted">Voz por turnos · No se guarda audio.</small></div>';
}
function labAdaptiveHangup(){
 const s=labAdaptiveGet(current());if(s.busy)return;
 if(s.history.some(m=>m.role==='participant'))labAdaptiveEvaluate();else labAdaptiveBack();
}
function labAdaptiveSetResponseMode(input){const s=labAdaptiveGet(current());if(s.busy)return;s.responseMode=input.value==='voice'?'voice':'chat';const btn=document.getElementById('hla-preview-start');if(btn)btn.textContent=s.responseMode==='voice'?'Iniciar llamada de práctica':'Practicar por chat';}
function labAdaptiveSetAccess(input){
 const s=labAdaptiveGet(current());if(s.busy)return;s.loginRequired=input.value==='login';
 const identity=document.getElementById('hla-guest-identity');if(identity){identity.hidden=s.loginRequired;const select=identity.querySelector('select');if(select)select.disabled=s.loginRequired;}
 if(typeof hlaLinksRefresh==='function')hlaLinksRefresh(current());
}
function labAdaptiveSetIdentity(input){const s=labAdaptiveGet(current());if(s.busy)return;s.identityMode=input.value==='name'?'name':'code';if(typeof hlaLinksRefresh==='function')hlaLinksRefresh(current());}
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
   ${!sc?labAdaptiveProfileMarkup(s.draft||{},disabled,true):''}
   ${!sc?`<div class="hla-generate-actions"><button id="hla-generate" type="button" class="primary cs-small" onclick="labAdaptiveGenerate()" aria-describedby="hla-generate-feedback" ${disabled}>${s.busy?'Generando…':'✦ Crear simulación con IA'}</button><p id="hla-generate-feedback" class="hla-generate-feedback" role="status">${safe(labAdaptiveGenerateFeedback(x,s))}</p></div>${status}`:''}`;
  if(sc)body+=`<div class="hla-editor"><h3>Revisa y ajusta la propuesta</h3>
   <label>Título<input id="hla-title" maxlength="120" value="${safe(sc.title)}" ${disabled}></label>
   ${labAdaptiveProfileMarkup(sc,disabled)}
   <details class="hla-config" open><summary>Contexto y guion base <span aria-hidden="true">⌄</span></summary><label>Guion base<textarea id="hla-brief" maxlength="1400" rows="3" ${disabled}>${safe(sc.brief||'')}</textarea></label>
   <label>Situación<textarea id="hla-situation" maxlength="900" rows="4" ${disabled}>${safe(sc.situation)}</textarea></label>
   <label>Intención del personaje<textarea id="hla-intention" maxlength="600" rows="2" ${disabled}>${safe(sc.intention||'')}</textarea></label>
   <label>Límites del personaje<textarea id="hla-boundaries" maxlength="1000" rows="3" ${disabled}>${safe(sc.boundaries||'')}</textarea></label>
   <label id="hla-opening-field" ${sc.starter==='participant'?'hidden':''}>Primera frase del personaje<textarea id="hla-opening" maxlength="600" rows="3" ${disabled}>${safe(sc.opening)}</textarea></label>
   <div class="hla-buttons"><button type="button" class="secondary" onclick="labAdaptiveNaturalize()" ${disabled}>${s.busy&&s.operation==='refine'?'Mejorando el inicio…':'✦ Hacer más natural'}</button><small class="hla-muted">Conserva los roles asignados, la situación y los criterios.</small></div></details>
   <details class="hla-config"><summary>Criterios de evaluación <span aria-hidden="true">⌄</span></summary><label>Criterios observables (2 a 5, uno por línea)<textarea id="hla-criteria" rows="4" maxlength="1010" ${disabled}>${safe(sc.criteria.join('\n'))}</textarea></label>
   <label>Pesos (%) en el mismo orden<input id="hla-weights" value="${safe((sc.weights||labAdaptiveWeights(sc.criteria.length)).join(', '))}" ${disabled} placeholder="20, 25, 20, 25, 10"></label><small class="hla-muted">Separa los porcentajes con comas; deben sumar 100. Deja vacío para repartir por igual.</small>
   <p class="hla-muted">Verifica que los criterios reflejen el conocimiento correcto y la práctica esperada. Técnicas sugeridas: ${safe(sc.techniques.map(k=>labAdaptiveTechniques[k]).filter(Boolean).join(' · ')||'Ensayo conductual')}</p></details>
   <label>Modalidad de respuesta<select id="hla-response-mode" onchange="labAdaptiveSetResponseMode(this)" ${disabled}><option value="chat" ${s.responseMode!=='voice'?'selected':''}>Chat</option><option value="voice" ${s.responseMode==='voice'?'selected':''}>Llamada por voz</option></select></label>
   <label>Acceso al enlace<select id="hla-access" onchange="labAdaptiveSetAccess(this)" ${disabled}><option value="open" ${s.loginRequired?'':'selected'}>Sin iniciar sesión</option><option value="login" ${s.loginRequired?'selected':''}>Requiere iniciar sesión</option></select></label>
   <div id="hla-guest-identity" ${s.loginRequired?'hidden':''}><label>Identificación obligatoria del participante<select id="hla-identity" onchange="labAdaptiveSetIdentity(this)" ${s.loginRequired||s.busy?'disabled':''}><option value="code" ${s.identityMode!=='name'?'selected':''}>Código del participante</option><option value="name" ${s.identityMode==='name'?'selected':''}>Nombre del participante</option></select></label></div>
   <div class="hla-buttons"><button type="button" class="secondary" onclick="labAdaptiveSave()" ${disabled}>Guardar simulación</button>${embedded?'<button type="button" class="secondary" onclick="hlaLinksOpen()" '+disabled+'>Compartir enlace</button>':''}<button id="hla-preview-start" type="button" class="primary cs-small" onclick="labAdaptiveStart(labAdaptiveGet(current()).responseMode==='voice')" ${disabled}>${s.responseMode==='voice'?'Iniciar llamada de práctica':'Practicar por chat'}</button></div></div>`;
 }else if(s.mode==='practice'){
  const count=s.history.filter(m=>m.role==='participant').length,waiting=s.history.at(-1)?.role==='participant',max=count>=10;
  body=s.voice?'<div class="hla-head"><h3>'+safe(sc.title)+'</h3></div>'+labAdaptiveCallMarkup(s):`<div class="hla-head"><div><h3>${safe(sc.title)}</h3><p class="hla-muted">${count}/10 respuestas</p></div><button class="secondary" type="button" onclick="labAdaptiveBack()" ${disabled}>Salir de la práctica</button></div>
   <div class="hla-practice">${labAdaptiveStage(s)}<div class="hla-conversation"><div class="hla-chat" id="hla-chat" role="log" aria-label="Conversación">${s.history.map(m=>`<div class="hla-bubble ${m.role==='participant'?'hla-you':''}"><small>${m.role==='participant'?'Tú · '+safe(sc.participantRole||'Participante'):safe(sc.role)}</small><div>${safe(m.text)}</div></div>`).join('')}${s.busy&&s.operation==='turn'?'<div class="hla-typing" aria-label="Preparando respuesta"><i></i><i></i><i></i></div>':''}</div>
    ${!max&&!waiting?`<label>Tu respuesta<textarea id="hla-input" rows="3" maxlength="1200" placeholder="${s.history.length?'Responde al personaje…':'Inicia la conversación…'}" ${disabled}></textarea></label><div class="hla-buttons"><button type="button" class="primary cs-small" onclick="labAdaptiveSend()" ${disabled}>Responder</button></div>`:waiting&&!max&&!s.busy?`<button type="button" class="secondary" onclick="labAdaptiveTurn()">Reintentar respuesta del personaje</button>`:''}
    <button type="button" class="secondary" onclick="labAdaptiveEvaluate()" ${disabled||(!count?' disabled':'')}>Finalizar y ver retroalimentación</button></div></div>`;
 }else{
  const ev=s.evaluation;
  body=`<h3>Retroalimentación de tu práctica</h3><div class="hla-overview"><div class="hla-score" style="--hla-score:${ev.score==null?0:Math.min(100,Math.max(0,Number(ev.score)||0))}%"><span>${ev.score==null?'—':safe(ev.score)}</span><small>/100</small></div><div><strong>${ev.score==null?'Sin evidencia suficiente':'Resultado formativo'}</strong><p class="hla-muted">${safe(ev.assessed)}/${safe(ev.assessments.length)} criterios con evidencia</p></div></div>
  ${ev.assessments.map(r=>`<div class="hla-result"><strong>${safe(r.criterion)}${r.weight!=null?' · '+safe(r.weight)+'%':''}</strong><span>${r.score==null?'No observado':safe(r.score)+'/4'}</span><div class="hla-meter" aria-hidden="true"><i style="width:${r.score==null?0:Math.min(100,Math.max(0,Number(r.score)*25||0))}%"></i></div><p>${safe(r.feedback)}</p>${r.evidence?'<blockquote>«'+safe(r.evidence)+'»</blockquote>':''}</div>`).join('')}
  <h3>Qué practicar ahora</h3><p>${safe(ev.next_step||'Repite el escenario y ensaya los criterios no observados.')}</p><p class="hla-note">${safe(ev.note)} ${s.publicPractice?'El resultado formativo quedó registrado en la práctica.':'La retroalimentación no se guarda en la iniciativa.'}</p>
  <div class="hla-buttons"><button type="button" class="primary cs-small" onclick="labAdaptiveRepeat()">${s.publicPractice?'Iniciar otra práctica':'Volver a practicar'}</button>${s.publicPractice?'':'<button type="button" class="secondary" onclick="labAdaptiveBack()">Volver al diseño</button>'}</div>`;
 }
 if(s.mode==='design'&&typeof hlaLinksRender==='function')body+=hlaLinksRender(x,s);
 return header+`<section class="panel hla">${progress}<div class="hla-body">${body}${s.mode==='design'&&!sc?'':status}</div></section>`;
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
 s.topic=input.value.slice(0,600);labAdaptiveUpdateGenerateFeedback(x,s);
}
function labAdaptiveSelection(){
 const s=labAdaptiveGet(current());if(s.busy||s.scenario)return;
 Object.assign(s,{difficulty:document.getElementById('hla-difficulty').value,training:document.getElementById('hla-training').value,notice:'',audOpen:false});labAdaptiveRefresh(s);
}
function labAdaptiveNew(){
 const s=labAdaptiveGet(current());if(s.busy||!confirm('¿Crear otra simulación? Los cambios del escenario que no hayas guardado se perderán.'))return;
 Object.assign(s,{scenario:null,draft:{},savedIndex:-1,history:[],evaluation:null,notice:'',mode:'design'});labAdaptiveRefresh(s);
}
async function labAdaptiveRequest(x,s,operation){
 if(!cloudReady||!x._cloudId)throw Error('Inicia sesión y sincroniza la iniciativa.');
 if(operation==='generate'){const saved=await confirmCloudSave();if(!saved?.ok)throw Error(saved?.message||'No fue posible sincronizar.')}
 const {data:{session}}=await sb.auth.getSession();
 if(!session?.access_token)throw Error('Tu sesión ha expirado.');
 const payload={initiative_id:x._cloudId,operation,free_only:s.freeOnly===true,behavior_id:labAdaptiveBehaviorIds(s)[0],behavior_ids:labAdaptiveBehaviorIds(s),audience_id:s.audienceIds[0],audience_ids:s.audienceIds,training:s.training,topic:labAdaptiveEffectiveTopic(s),difficulty:s.difficulty,scenario:operation==='generate'?labAdaptiveConfig(s.draft):s.scenario,history:['generate','refine'].includes(operation)?[]:s.history};
 const direct=s.retryDirect===operation&&typeof HACERLO_ENGINE_URL!=='undefined';
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),143000);
 try{
  let res;
  try{res=await fetch(direct?HACERLO_ENGINE_URL+'/api/ai/adaptive-lab':SUPABASE_URL+'/functions/v1/hacerlo-ai-gateway',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+session.access_token,...(direct?{'X-Supabase-Apikey':SUPABASE_PUBLISHABLE_KEY}:{apikey:SUPABASE_PUBLISHABLE_KEY})},body:JSON.stringify(direct?payload:{action:'adaptive_lab',payload}),signal:controller.signal});}
  catch(e){s.retryDirect=direct?'':operation;throw Error(e.name==='AbortError'?'La conexión tardó demasiado. Tu respuesta se conserva; reintenta.':'No se pudo conectar con la IA. Tu respuesta se conserva; reintenta'+(direct?'.':' para usar la conexión alternativa.'));}
  const result=await res.json().catch(()=>null);
  if(!res.ok){if([502,503,504].includes(res.status)&&!result?.detail)s.retryDirect=direct?'':operation;else s.retryDirect='';throw Error(typeof result?.detail==='string'?result.detail:res.status===401?'Inicia sesión de nuevo; tu respuesta sigue en esta pantalla.':'El motor de IA no está disponible (HTTP '+res.status+'). Reintenta.');}
  if(!result||typeof result!=='object')throw Error('El motor no respondió correctamente. Reintenta.');
  s.retryDirect='';return result;
 }finally{clearTimeout(timer)}
}
async function labAdaptiveRun(operation,apply){
 const x=current(),s=labAdaptiveGet(x);if(!x||s.busy)return;
 s.busy=true;s.operation=operation;s.notice='Consultando el motor de IA…';labAdaptiveRefresh(s);
 try{const r=await labAdaptiveRequest(x,s,operation);if(labAdaptiveState!==s||labAdaptiveKey(current())!==s.key)return;s.notice='';apply(r,s);if(operation==='refine')s.notice='Inicio actualizado. Puedes editarlo o guardar la simulación.';}
 catch(e){s.notice=e.name==='AbortError'?'La IA tardó demasiado. Puedes reintentar.':String(e.message||e)}
 finally{s.busy=false;s.operation='';labAdaptiveRefresh(s);if(s.voice&&s.mode==='practice'&&s.pendingSpeech&&labAdaptiveState===s&&labAdaptivePage()){const message=s.pendingSpeech;s.pendingSpeech='';labAdaptiveSpeak(message);}}
}
function labAdaptiveGenerate(){
 const x=current(),s=labAdaptiveGet(x);if(s.busy||s.scenario)return;
 const issues=labAdaptiveGenerationIssues(x,s);
 if(issues.length){labAdaptiveUpdateGenerateFeedback(x,s);labAdaptiveFocusGenerationField(issues[0].field);return;}
 const cfg=labAdaptiveConfig(s.draft);if(cfg.role.trim()&&cfg.participantRole.trim()&&cfg.role.trim().toLowerCase()===cfg.participantRole.trim().toLowerCase()){labAdaptiveUpdateGenerateFeedback(x,s);labAdaptiveFocusGenerationField('hla-participantRole');return;}
 if(!confirm('Se enviará un resumen metodológico de esta iniciativa al proveedor de IA. Confirma que no contiene nombres, datos confidenciales ni información personal.'))return;
 const topic=labAdaptiveEffectiveTopic(s);
 void labAdaptiveRun('generate',(r,s)=>{if(!r.scenario||!Array.isArray(r.scenario.criteria))throw Error('Propuesta incompleta.');if(!String(s.topic||'').trim()&&topic){s.topic=topic;s.customTopic=true;}s.scenario={...r.scenario,rolesExplicit:true};s.savedIndex=-1});
}
function labAdaptiveNaturalize(){
 const x=current(),s=labAdaptiveGet(x);if(s.busy||!s.scenario||!labAdaptiveCanGenerate(x,s)||!labAdaptiveRead(s))return;
 if(!confirm('Se enviará el escenario ficticio al proveedor de IA para mejorar el diálogo. Revisa que no contenga datos personales ni confidenciales. ¿Continuar?'))return;
 return labAdaptiveRun('refine',(r,s)=>{const sc=r.scenario;if(!sc||typeof sc.role!=='string'||!sc.role.trim()||typeof sc.opening!=='string'||!sc.opening.trim())throw Error('No se pudo mejorar el inicio. Conservas tu propuesta anterior.');s.scenario={...s.scenario,role:s.scenario.rolesExplicit?s.scenario.role:sc.role.trim().slice(0,120),opening:sc.opening.trim().slice(0,600)};});
}
function labAdaptiveRead(s){
 const value=id=>document.getElementById('hla-'+id)?.value.trim()||'';
 const previous=s.scenario||{},cfg=labAdaptiveConfig(previous);
 const role=value('role'),participantRole=value('participantRole')||cfg.participantRole||'Participante';
 const emotion=value('emotion')||cfg.emotion,starter=value('starter')||cfg.starter;
 const intensity=Number(value('intensity')||cfg.intensity),adaptiveInput=document.getElementById('hla-adaptiveEmotion');
 const criteria=[...new Set(value('criteria').split('\n').map(c=>c.trim()).filter(Boolean))],rawWeights=value('weights');
 const weights=rawWeights?rawWeights.split(',').map(v=>Number(v.trim())):labAdaptiveWeights(criteria.length);
 const sc={...previous,title:value('title'),role,participantRole,starter,emotion,intensity,adaptiveEmotion:typeof adaptiveInput?.checked==='boolean'?adaptiveInput.checked:cfg.adaptiveEmotion,brief:value('brief'),intention:value('intention'),boundaries:value('boundaries'),rolesExplicit:previous.rolesExplicit===true||!!value('participantRole'),situation:value('situation'),opening:value('opening'),criteria,weights,techniques:previous.techniques||[]};
 if(!sc.title||!sc.role||!sc.participantRole||!sc.situation||(sc.starter!=='participant'&&!sc.opening)||sc.criteria.length<2||sc.criteria.length>5||sc.criteria.some(c=>c.length>200)){alert('Completa el escenario y registra de 2 a 5 criterios de máximo 200 caracteres.');return false}
 if(sc.role.toLowerCase()===sc.participantRole.toLowerCase()){alert('Los roles de IA y del participante deben ser distintos.');return false}
 if(weights.length!==criteria.length||weights.some(w=>!Number.isInteger(w)||w<1||w>100)||weights.reduce((a,b)=>a+b,0)!==100){alert('Los pesos deben coincidir con los criterios y sumar 100%.');return false}
 s.scenario=sc;return true;
}
function labAdaptiveShareScenario(){
 const s=labAdaptiveGet(current());if(s.busy||!labAdaptiveRead(s))return;
 const sc=s.scenario;
 acShareOpen({title:sc.title,body:['Situación: '+sc.situation,'Personaje: '+sc.role,'Inicio: '+sc.opening].join('\n\n'),note:'Se comparte el contexto de la práctica, no un enlace de acceso a la simulación ni las respuestas o calificaciones.'});
}
function labAdaptiveLoad(i){
 const x=current(),s=labAdaptiveGet(x),r=labAdaptiveSaved(x)[i];if(!r||s.busy)return;
 Object.assign(s,{behavior:labAdaptiveBehaviorIds(r)[0]||'',behaviorIds:labAdaptiveBehaviorIds(r),audienceIds:labAdaptiveNormalizeAudiences(r.audienceIds||[r.audience].filter(Boolean)),training:r.training||'behavior',topic:r.topic||'',responseMode:r.responseMode==='voice'?'voice':'chat',loginRequired:r.loginRequired===true,identityMode:r.identityMode==='name'?'name':'code',customTopic:false,audOpen:false,difficulty:r.difficulty,scenario:JSON.parse(JSON.stringify(r.scenario)),savedIndex:i,notice:''});labAdaptiveRefresh(s)
}
async function labAdaptiveSave(){
 const x=current(),s=labAdaptiveGet(x);if(s.busy||!labAdaptiveCanGenerate(current(),s)||!labAdaptiveRead(s)){if(!s.busy&&!labAdaptiveCanGenerate(current(),s))alert('El contexto de esta simulación cambió. Crea una nueva con audiencias y comportamientos disponibles.');return;}
 const list=labAdaptiveSaved(x).slice();
 if(s.savedIndex<0&&list.length>=15){s.notice='Máximo 15 simulaciones guardadas por iniciativa.';labAdaptiveRefresh(s);return}
 const record={behavior:labAdaptiveBehaviorIds(s)[0],behaviorIds:labAdaptiveBehaviorIds(s),audienceIds:[...s.audienceIds],training:s.training,topic:s.topic.trim(),responseMode:s.responseMode==='voice'?'voice':'chat',loginRequired:s.loginRequired===true,identityMode:s.identityMode==='name'?'name':'code',difficulty:s.difficulty,scenario:JSON.parse(JSON.stringify(s.scenario))};
 if(s.savedIndex>=0)list[s.savedIndex]=record;else{list.push(record);s.savedIndex=list.length-1}
 x.adaptiveLabV1=list;s.busy=true;s.notice='Guardando…';labAdaptiveRefresh(s);
 try{save();const res=await confirmCloudSave();s.notice=res?.ok?'Simulación guardada en la iniciativa.':'No se confirmó en el servidor. '+(res?.message||'')}
 catch(e){s.notice='No se confirmó el guardado: '+String(e.message||e)}
 finally{s.busy=false;s.operation='';labAdaptiveRefresh(s)}
}
function labAdaptiveStart(voice){
 const s=labAdaptiveGet(current());if(s.busy||!labAdaptiveCanGenerate(current(),s)||!labAdaptiveRead(s)){if(!s.busy&&!labAdaptiveCanGenerate(current(),s))alert('El contexto de esta simulación cambió. Crea una nueva con audiencias y comportamientos disponibles.');return;}
 if(!confirm('Es una práctica ficticia. No incluyas información personal o confidencial. El texto de la conversación se envía a la IA para responder y evaluar. '+(voice?'El reconocimiento y la reproducción de voz dependen del navegador. ':'' )+'No se guardarán las respuestas en la iniciativa. ¿Continuar?'))return;
 Object.assign(s,{mode:'practice',voice,responseMode:voice?'voice':'chat',audioState:'idle',retryDirect:'',pendingSpeech:'',history:labAdaptiveInitialHistory(s.scenario),evaluation:null,notice:''});labAdaptiveRefresh(s);
 if(voice&&s.history.length)labAdaptiveReadLast()
}
function labAdaptiveSend(){
 const s=labAdaptiveGet(current()),input=document.getElementById('hla-input'),t=input?.value.trim();
 if(s.voice)return;labAdaptiveSubmitSpeech(s,t)
}
function labAdaptiveSubmitSpeech(s,t){
 if(s.busy||!t||!labAdaptiveCanSpeak(s)||s.history.filter(m=>m.role==='participant').length>=10||s.mode!=='practice')return;
 labAdaptiveStopAudio();s.history.push({role:'participant',text:t.slice(0,1200)});void labAdaptiveTurn();
}
function labAdaptiveTurn(){
 const s=labAdaptiveGet(current());if(s.busy||s.history.at(-1)?.role!=='participant'||s.history.filter(m=>m.role==='participant').length>=10){labAdaptiveRefresh(s);return}
 void labAdaptiveRun('turn',(r,s)=>{if(typeof r.reply!=='string'||!r.reply.trim())throw Error('El personaje no respondió.');s.history.push({role:'character',text:r.reply});if(s.voice)s.pendingSpeech=r.reply})
}
function labAdaptiveEvaluate(){
 const s=labAdaptiveGet(current());if(s.busy||!s.history.some(m=>m.role==='participant'))return;
 labAdaptiveStopAudio();void labAdaptiveRun('evaluate',(r,s)=>{if(!r.evaluation||!Array.isArray(r.evaluation.assessments))throw Error('Evaluación incompleta.');s.evaluation=r.evaluation;s.mode='result'})
}
function labAdaptiveBack(){
 const s=labAdaptiveGet(current());if(s.mode==='practice'&&!confirm('¿Salir? Se perderá la conversación de esta práctica.'))return;
 labAdaptiveStopAudio();Object.assign(s,{mode:'design',history:[],evaluation:null,notice:'',pendingSpeech:'',retryDirect:'',audioState:'idle'});labAdaptiveRefresh(s)
}
function labAdaptiveRepeat(){
 const s=labAdaptiveGet(current());Object.assign(s,{mode:'practice',history:labAdaptiveInitialHistory(s.scenario),evaluation:null,notice:''});labAdaptiveRefresh(s);if(s.voice&&s.history.length)labAdaptiveReadLast()
}
function labAdaptiveSpeak(text){
 const s=labAdaptiveGet(current());
 if(typeof speechSynthesis==='undefined'||typeof SpeechSynthesisUtterance==='undefined'){s.notice='Tu navegador no permite reproducir voz. Prueba Chrome o Edge.';labAdaptiveRefresh(s);return;}
 labAdaptiveStopAudio();const u=new SpeechSynthesisUtterance(text);u.lang='es-CO';u.rate=.98;
 const voices=speechSynthesis.getVoices?.()||[],natural=v=>/natural|neural|online/i.test(v.name||''),co=v=>/^es[-_]CO$/i.test(v.lang||''),lat=v=>/^es[-_](CO|MX|US|AR|CL|PE|VE|419)$/i.test(v.lang||'');
 const selected=voices.find(v=>co(v)&&natural(v))||voices.find(co)||voices.find(v=>lat(v)&&natural(v))||voices.find(lat)||voices.find(v=>/^es/i.test(v.lang||''));
 if(selected){u.voice=selected;u.lang=selected.lang;}
 labAdaptiveUtterance=u;s.audioState='speaking';labAdaptiveRefresh(s);
 u.onstart=()=>{if(labAdaptiveUtterance===u&&labAdaptiveState===s)labAdaptiveAudioStatus('speaking')};
 const finish=(error)=>{if(labAdaptiveUtterance!==u||labAdaptiveState!==s)return;labAdaptiveUtterance=null;s.audioState='idle';if(error)s.notice='No se pudo reproducir la voz. Pulsa Volver a escuchar.';labAdaptiveRefresh(s);};
 u.onend=()=>finish(false);u.onerror=()=>finish(true);
 try{speechSynthesis.speak(u)}catch{finish(true)}
}
function labAdaptiveReadLast(){const s=labAdaptiveGet(current());if(s.busy||s.audioState==='listening')return;const message=s.history.filter(m=>m.role==='character').at(-1);if(message)labAdaptiveSpeak(message.text)}
function labAdaptiveAudioStatus(state){
 const s=labAdaptiveState;if(!s||!labAdaptivePage())return;s.audioState=state;labAdaptiveRefresh(s);
}
function labAdaptiveListen(){
 const s=labAdaptiveGet(current()),Recognition=window.SpeechRecognition||window.webkitSpeechRecognition;
 if(!s.voice||s.busy||s.audioState==='speaking'||!labAdaptiveCanSpeak(s)||s.history.filter(m=>m.role==='participant').length>=10)return;
 if(labAdaptiveRecognition){try{labAdaptiveRecognition.stop()}catch{}return;}
 if(!Recognition){s.notice='Tu navegador no permite reconocimiento de voz. Abre la práctica en Chrome o Edge con permiso de micrófono.';labAdaptiveRefresh(s);return}
 labAdaptiveStopAudio();const rec=new Recognition();labAdaptiveRecognition=rec;rec.lang='es-CO';rec.interimResults=false;rec.maxAlternatives=1;rec.continuous=false;
 let spoken='',failed=false;
 rec.onresult=e=>{if(labAdaptiveRecognition!==rec||labAdaptiveState!==s)return;spoken=Array.from(e.results).filter(r=>r.isFinal!==false).map(r=>r[0]?.transcript||'').join(' ').trim().slice(0,1200)};
 rec.onerror=()=>{if(labAdaptiveRecognition!==rec||labAdaptiveState!==s)return;failed=true;s.notice='No se pudo escuchar. Revisa el permiso del micrófono y pulsa Hablar de nuevo.';};
 rec.onstart=()=>{if(labAdaptiveRecognition===rec&&labAdaptiveState===s){s.notice='';labAdaptiveAudioStatus('listening')}};
 rec.onend=()=>{if(labAdaptiveRecognition!==rec||labAdaptiveState!==s)return;labAdaptiveRecognition=null;s.audioState='idle';if(spoken&&!failed&&labAdaptivePage()){labAdaptiveSubmitSpeech(s,spoken);return;}if(!failed)s.notice='No detectamos una respuesta. Pulsa Hablar para intentarlo otra vez.';labAdaptiveRefresh(s);};
 try{s.audioState='listening';labAdaptiveRefresh(s);rec.start()}catch{labAdaptiveRecognition=null;s.audioState='idle';s.notice='Micrófono no disponible. Revisa los permisos.';labAdaptiveRefresh(s)}
}
