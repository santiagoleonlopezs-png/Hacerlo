/* Learning routes: published snapshots, server-side progress and shared capability links. */
const lrEsc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const lrKinds={capsule:'Cápsula de aprendizaje',capsuleQuiz:'Cápsula con pregunta',quiz:'Pregunta de evaluación',challenge:'Reto de aplicación',link:'Recurso o práctica por enlace',video:'Video interactivo',tutor:'Tutor personal IA'};
let lrState=null;
const lrList=v=>Array.isArray(v)?v:[];
const lrDefault=()=>({title:'',topic:'',sourceActionIds:[],sourceIdeaRefs:[],description:'',startsAt:'',audienceIds:['__transversal__'],identityMode:'code',plannedChannel:'web',certificate:true,passing:70,steps:[]});
function lrStep(){return {kind:'capsule',day:1,title:'',body:'',question:'',url:'',options:['','',''],correctIndex:0,feedback:'',tutorGoal:''};}
function lrGet(x){const key=csKey(x);if(lrState?.key!==key)lrState={key,routes:[],draft:null,id:null,quota:50,notice:'',busy:false,origin:'studio',topicFilter:'',results:null,resultsId:null,dirty:false};return lrState;}

const lrTopicKey=v=>String(v??'').normalize('NFC').trim().replace(/\s+/g,' ').toLocaleLowerCase('es');
function lrTopicCatalog(x){
 const map=new Map(),uniq=(a,b)=>[...new Set([...a,...lrList(b).map(String).filter(Boolean)])];
 const group=label=>{const key=lrTopicKey(label);if(!key)return null;if(!map.has(key))map.set(key,{key,label:String(label).trim(),actionIds:[],actionIndexes:[],ideaRefs:[],audienceIds:[],subtopics:[]});return map.get(key);};
 const rows=typeof ddSessionRows==='function'?ddSessionRows(x):lrList(x?.actions).map((action,index)=>({action,index})).filter(({action:a})=>a&&(a.learningDesign||a.designOrigin?.kind==='learning'||lrTopicKey(a.dimension)==='aprendizaje'));
 for(const {action:a,index} of rows){
  const t=group(a.learningDesign?.topic||a.name);if(!t)continue;
  if(a.id!=null&&String(a.id)!=='')t.actionIds=uniq(t.actionIds,[a.id]);t.actionIndexes.push(index);
  const source=typeof ddSessionSource==='function'?ddSessionSource(x,a):null,ref=typeof ddSessionLegacyRef==='function'&&lrList(source?.topics).includes(a.learningDesign?.topic)?ddSessionLegacyRef(x,a):null;if(ref)t.ideaRefs=uniq(t.ideaRefs,[ref]);
  const scope=typeof ddSessionScope==='function'?ddSessionScope(x,a):{audienceIds:a.audienceIds||[]};t.audienceIds=uniq(t.audienceIds,scope.audienceIds);
  t.subtopics=uniq(t.subtopics,typeof ddSessionSubtopics==='function'?ddSessionSubtopics(a):a.learningDesign?.subtopics);
 }
 if(typeof ddSessionIdeas==='function')for(const idea of ddSessionIdeas(x)){
  const t=group(idea.topic);if(!t)continue;t.ideaRefs=uniq(t.ideaRefs,[idea.ref]);
  t.audienceIds=uniq(t.audienceIds,typeof ddRecordAudienceIds==='function'?ddRecordAudienceIds(x,idea.record):idea.record?.audienceIds);
 }
 return [...map.values()].sort((a,b)=>a.label.localeCompare(b.label,'es'));
}
function lrHasSource(d){return lrList(d?.sourceActionIds).length+lrList(d?.sourceIdeaRefs).length>0;}
function lrLinked(d,t){return lrList(d?.sourceActionIds).some(id=>t.actionIds.includes(String(id)))||lrList(d?.sourceIdeaRefs).some(ref=>t.ideaRefs.includes(ref));}
function lrMatches(d,t){return lrHasSource(d)?lrLinked(d,t):lrTopicKey(d?.topic)===t.key;}
function lrApplyTopic(x,d,t){
 d.topic=t.label;d.sourceActionIds=[...t.actionIds];d.sourceIdeaRefs=[...t.ideaRefs];
 if(!d.title)d.title=t.label.slice(0,150);
 const valid=new Set(lrList(x.audiences).map(a=>String(a.id)));
 d.audienceIds=t.audienceIds.includes('__transversal__')?['__transversal__']:t.audienceIds.filter(id=>valid.has(id));
}
function lrCanLeave(){const x=current(),s=lrGet(x);return !s.busy&&(!s.dirty||confirm('¿Salir de la edición de la ruta sin guardar?'));}
function lrResetEditor(s){s.draft=null;s.dirty=false;s.id=null;}
function lrEnter(origin='studio',key=''){
 const x=current(),r=lrGet(x);
 if(r.designOpen&&!lrCanLeave())return;
 if(typeof page!=='undefined'&&page!=='Diseño del aprendizaje'){
  if(go('Diseño del aprendizaje')===false)return;
 }else if(typeof hcxPrepareNavigation==='function'&&!hcxPrepareNavigation())return;
 lrResetEditor(r);r.designOpen=true;r.origin=origin;r.topicFilter=key;render();void lrLoad();
}
function lrOpenTopic(i,origin='design'){const t=lrTopicCatalog(current())[i];if(t)lrEnter(origin,t.key);}
function lrOpenFromStudio(index){const t=lrTopicCatalog(current()).find(a=>a.actionIndexes.includes(index));lrEnter('studio',t?.key||'');}
function lrOpenFromAction(index){const t=lrTopicCatalog(current()).find(a=>a.actionIndexes.includes(index));lrEnter('design',t?.key||'');}
function lrFilterTopic(i){const x=current(),s=lrGet(x);s.topicFilter=lrTopicCatalog(x)[i]?.key||'';lrRefresh(x);}
function lrPickTopic(value){
 const x=current(),s=lrGet(x),d=s.draft;if(!d||s.busy)return;
 if(value==='manual'){d.sourceActionIds=[];d.sourceIdeaRefs=[];}
 else{const t=lrTopicCatalog(x)[Number(value)];if(!t)return;lrApplyTopic(x,d,t);}
 s.dirty=true;lrRefresh(x);
}
function lrDesignPanel(x){
 const topics=lrTopicCatalog(x);
 return '<section class="lr-design-entry"><div class="lr-heading"><div><h3>Rutas de aprendizaje</h3><p>Convierte los temas diseñados en recorridos de práctica y aprendizaje.</p></div><button type="button" class="secondary" onclick="lrEnter(\'design\')">Ver rutas ↗</button></div>'+
 (topics.length?'<div class="lr-topic-grid">'+topics.map((t,i)=>'<button type="button" class="lr-topic" onclick="lrOpenTopic('+i+',\'design\')"><strong>'+lrEsc(t.label)+'</strong><small>'+t.actionIndexes.length+' '+(t.actionIndexes.length===1?'acción':'acciones')+(t.subtopics.length?' · '+t.subtopics.length+' subtemas':'')+'</small><span>Gestionar rutas ↗</span></button>').join('')+'</div>':'<small>Los temas aparecerán aquí a medida que los diseñes.</small>')+'</section>';
}
function lrTopicFilters(x,s){
 const topics=lrTopicCatalog(x);
 return '<section class="lr-topic-section"><div class="lr-heading"><h3>Temas del diseño de aprendizaje</h3><button class="secondary lr-compact" type="button" onclick="lrReturnDesign()">Volver a las líneas de aprendizaje</button></div>'+
 (topics.length?'<div class="lr-topic-grid"><button type="button" class="lr-topic '+(!s.topicFilter?'is-active':'')+'" aria-pressed="'+!s.topicFilter+'" onclick="lrFilterTopic(-1)"><strong>Todos los temas</strong><small>'+s.routes.filter(r=>!r.definition?.tutorAssignment).length+' rutas</small></button>'+topics.map((t,i)=>'<button type="button" class="lr-topic '+(s.topicFilter===t.key?'is-active':'')+'" aria-pressed="'+(s.topicFilter===t.key)+'" onclick="lrFilterTopic('+i+')"><strong>'+lrEsc(t.label)+'</strong><small>'+t.actionIndexes.length+' acciones · '+s.routes.filter(r=>!r.definition?.tutorAssignment&&lrMatches(r.definition,t)).length+' rutas</small></button>').join('')+'</div>':'<p class="lr-muted">Aún no hay temas diseñados. Puedes ir al diseño o crear una ruta independiente.</p>')+'</section>';
}
function lrCloseToStudio(){const x=current(),s=lrGet(x);if(!csGet(x).routesOpen||!lrCanLeave())return;lrResetEditor(s);csGet(x).routesOpen=false;csRefresh();}
function lrReturnDesign(){
 if(!lrCanLeave())return;
 const r=lrGet(current());lrResetEditor(r);r.designOpen=false;render();
}

function lrOpen(){if(!csGet(current()).routesOpen)lrEnter('studio');}
function lrClose(){lrCloseToStudio();}
function lrRefresh(x){
 if(lrState?.key!==csKey(x)||csKey(current())!==csKey(x))return;
 if(lrState.designOpen&&page==='Diseño del aprendizaje')render();
 else if(csGet(x).routesOpen)csRefresh();
}
async function lrRequest(x,b){
 if(!cloudReady||!x?._cloudId)throw Error('Sincroniza la iniciativa primero.');
 const {data:{session}}=await sb.auth.getSession();if(!session?.access_token)throw Error('Inicia sesión de nuevo.');
 const r=await fetch(SUPABASE_URL+'/functions/v1/hacerlo-learning-routes',{method:'POST',headers:{'Content-Type':'application/json',apikey:SUPABASE_PUBLISHABLE_KEY,Authorization:'Bearer '+session.access_token},body:JSON.stringify({initiativeId:x._cloudId,...b})});
 const v=await r.json().catch(()=>null);if(!r.ok||!v)throw Error(v?.detail||(r.status===401?'Inicia sesión de nuevo.':'No se pudo consultar la ruta (HTTP '+r.status+').'));return v;
}
async function lrLoad(){const x=current(),s=lrGet(x);if(s.busy)return;s.busy=true;s.notice='Cargando rutas…';lrRefresh(x);try{const r=await lrRequest(x,{action:'list',kind:'route'});s.routes=r.routes||[];s.notice='';}catch(e){s.notice=e.message;}finally{s.busy=false;lrRefresh(x);}}
function lrEdit(index,duplicate=false){const x=current(),s=lrGet(x);if(s.busy||s.dirty&&!confirm('¿Descartar los cambios sin guardar?'))return;const r=s.routes[index];if(r&&r.status!=='draft'&&!duplicate)return;s.id=r&&!duplicate?r.id:null;s.draft=r?lrHydrate(r.definition):lrDefault();if(!r){const t=lrTopicCatalog(x).find(t=>t.key===s.topicFilter);if(t)lrApplyTopic(x,s.draft,t);}if(duplicate)s.draft.title+=' (copia)';s.quota=r?.max_attempts||50;s.dirty=false;s.notice='';lrRefresh(x);}
function lrChange(key,value){const s=lrGet(current());if(s.draft&&!s.busy){s.draft[key]=value;if(key==='topic'){s.draft.sourceActionIds=[];s.draft.sourceIdeaRefs=[];}s.dirty=true;}}
const lrAllAudiences='__transversal__';
const lrAudienceSearchKey=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLocaleLowerCase('es');
function lrAudienceChoices(x,d){
 const choices=[{id:lrAllAudiences,name:'Audiencias transversales'},...lrList(x?.audiences).filter(a=>a?.id!=null&&String(a.id)!==lrAllAudiences).map(a=>({id:String(a.id),name:String(a.name||'Audiencia sin nombre')}))];
 const known=new Set(choices.map(a=>a.id));
 for(const id of lrList(d?.audienceIds).map(String))if(!known.has(id)){choices.push({id,name:'Audiencia no disponible',unavailable:true});known.add(id);}
 return choices;
}
function lrAudienceSelection(previous,id,checked){
 const selected=lrList(previous).map(String);
 if(!checked)return [...new Set(selected.filter(v=>v!==id))];
 if(id===lrAllAudiences)return [lrAllAudiences];
 return [...new Set([...selected.filter(v=>v!==lrAllAudiences),id])];
}
function lrAudienceSummary(x,d){
 const ids=new Set(lrList(d?.audienceIds).map(String)),chosen=lrAudienceChoices(x,d).filter(a=>ids.has(a.id));
 if(!chosen.length)return '<span class="lr-audience-placeholder">Selecciona una o más audiencias</span>';
 return chosen.slice(0,2).map(a=>'<span class="lr-audience-chip" title="'+lrEsc(a.name)+'">'+lrEsc(a.name)+'</span>').join('')+
 (chosen.length>2?'<span class="lr-audience-more">+'+(chosen.length-2)+'</span>':'');
}
function lrAudiencePicker(x,d){
 const choices=lrAudienceChoices(x,d),selected=new Set(lrList(d?.audienceIds).map(String));
 const option=a=>'<label class="lr-audience-option'+(a.id===lrAllAudiences?' lr-audience-all':'')+'" data-audience-search="'+lrEsc(lrAudienceSearchKey(a.name))+'"><input type="checkbox" value="'+lrEsc(a.id)+'" '+(selected.has(a.id)?'checked':'')+' onchange="lrAudienceToggle(this)"><span>'+lrEsc(a.name)+(a.id===lrAllAudiences?'<small>Todas las audiencias de la iniciativa</small>':a.unavailable?'<small>Desmarca para quitar esta audiencia</small>':'')+'</span></label>';
 return '<div class="lr-audience-field" role="group" aria-label="Audiencias"><span class="lr-field-label">Audiencias</span><details class="lr-audience-picker"><summary><span class="lr-audience-selected" data-lr-audience-summary aria-live="polite">'+lrAudienceSummary(x,d)+'</span><span class="lr-audience-chevron" aria-hidden="true">⌄</span></summary><div class="lr-audience-panel"><input type="search" class="lr-audience-search" aria-label="Buscar audiencias" placeholder="Buscar audiencias…" oninput="lrAudienceFilter(this)"><div class="lr-audience-options">'+choices.map(option).join('')+'<p class="lr-audience-empty" data-lr-audience-empty hidden>No hay audiencias que coincidan.</p></div><div class="lr-audience-foot"><span data-lr-audience-count aria-live="polite">'+lrAudienceCount(d)+'</span><button type="button" class="secondary lr-audience-done" onclick="this.closest(\'details\').open=false">Listo</button></div></div></details><small>La selección orienta la distribución; el enlace se comparte con los destinatarios elegidos.</small></div>';
}
function lrAudienceCount(d){const ids=lrList(d?.audienceIds).map(String);return ids.includes(lrAllAudiences)?'Todas las audiencias':ids.length+' '+(ids.length===1?'audiencia seleccionada':'audiencias seleccionadas');}
function lrAudienceToggle(el){
 const x=current(),s=lrGet(x),picker=el.closest('.lr-audience-picker');if(!s.draft||s.busy||!picker)return;
 const next=lrAudienceSelection(s.draft.audienceIds,el.value,el.checked);
 lrChange('audienceIds',next);
 for(const checkbox of picker.querySelectorAll('input[type="checkbox"]'))checkbox.checked=next.includes(checkbox.value);
 picker.querySelector('[data-lr-audience-summary]').innerHTML=lrAudienceSummary(x,s.draft);
 picker.querySelector('[data-lr-audience-count]').textContent=lrAudienceCount(s.draft);
}
function lrAudienceFilter(el){
 const picker=el.closest('.lr-audience-picker');if(!picker)return;
 const term=lrAudienceSearchKey(el.value);let matches=0;
 for(const row of picker.querySelectorAll('[data-audience-search]')){row.hidden=!row.dataset.audienceSearch.includes(term);if(!row.hidden)matches++;}
 picker.querySelector('[data-lr-audience-empty]').hidden=!!matches;
}
function lrStepChange(i,k,v){const x=current(),s=lrGet(x),st=s.draft?.steps[i];if(!st||s.busy)return;if(st.resourceRef&&k!=='day')return;st[k]=v;s.dirty=true;if(k==='kind'){delete st.format;lrRefresh(x);}}
function lrOption(i,j,v){const s=lrGet(current()),st=s.draft?.steps[i];if(!st||s.busy||st.resourceRef)return;st.options[j]=v;s.dirty=true;}
function lrAdd(kind='capsule'){const x=current(),s=lrGet(x);if(!s.draft||s.busy||s.draft.steps.length>=25)return;const st=lrStep();if(kind==='tutor'){st.kind='tutor';st.title='Tutor personal';}st.day=s.draft.steps.at(-1)?.day||1;s.draft.steps.push(st);s.dirty=true;lrRefresh(x);}
function lrRemove(i){const x=current(),s=lrGet(x);if(s.busy||!s.draft?.steps.length)return;s.draft.steps.splice(i,1);s.dirty=true;lrRefresh(x);}
function lrMove(i,delta){const x=current(),s=lrGet(x),a=s.draft.steps,j=i+delta;if(s.busy||j<0||j>=a.length)return;[a[i],a[j]]=[a[j],a[i]];s.dirty=true;lrRefresh(x);}
function lrResources(x,d){const topic=lrHasSource(d)?lrTopicCatalog(x).find(t=>lrLinked(d,t)):null;return typeof csRows==='function'?csRows(x).filter(r=>!r.open&&(!lrHasSource(d)||topic?.actionIndexes.includes(r.index))).flatMap(r=>csResources(r.action).map(v=>({resource:v,action:r.action.name||'',actionId:String(r.action.id??''),actionIndex:r.index}))):[];}
function lrHydrate(def){
 const d=JSON.parse(JSON.stringify(def));d.steps=lrList(d.steps).map((st,i)=>{
  const link=lrList(d.resourceLinks).find(r=>r.step===i),combined=st.kind==='quiz'&&st.format==='capsuleQuiz';
  return {...lrStep(),...st,...(st.format==='tutor'?{kind:'tutor'}:{}),...(combined?{kind:'capsuleQuiz',body:st.capsuleBody||st.body,question:st.question||''}:{}),...(link?{resourceRef:{actionId:link.actionId,resourceId:link.resourceId,updatedAt:link.updatedAt||'',questionIndex:link.questionIndex??null}}:{})};
 });delete d.resourceLinks;return d;
}
function lrResourceSteps(entry,day){
 const r=entry?.resource,d=r?.content;if(!d||!r.id||!entry.actionId)throw Error('La acción de origen necesita un identificador guardado. Abre el Estudio de contenidos y revisa el recurso.');
 const ref=(questionIndex=null)=>({actionId:entry.actionId,resourceId:String(r.id),updatedAt:String(r.updatedAt||''),questionIndex});
 const text=[d.summary,...lrList(d.sections).map(q=>[q.heading,q.body].filter(Boolean).join(': '))].filter(Boolean).join('\n\n');
 const quiz=(q,i)=>({...lrStep(),kind:'quiz',day,title:d.title,body:q.question,options:[...q.options],correctIndex:q.correctIndex,feedback:q.feedback,resourceRef:ref(i)});
 if(r.kind==='video'&&d.learningVideo)return [{...lrStep(),kind:'video',day,title:d.title,body:d.summary||'Reproduce el video de aprendizaje.',video:JSON.parse(JSON.stringify(d.learningVideo)),resourceRef:ref()}];
 if(r.kind==='video'&&d.videoQuestion)throw Error('Para medir el video con pregunta en una ruta, expórtalo y cárgalo como video terminado en el Estudio. Se conservará la pregunta.');
 if(r.kind==='quiz')return lrList(d.questions).map(quiz);
 if(r.kind==='capsuleQuiz'){
  const q=lrList(d.questions)[0];if(!q||!text||text.length>1800)throw Error('Revisa el contenido y la pregunta de la cápsula en el Estudio.');
  return [{...quiz(q,0),kind:'capsuleQuiz',body:text,question:q.question,resourceRef:ref(0)}];
 }
 if(!text||text.length>2200)throw Error('El recurso supera la extensión de una cápsula. Crea una versión breve en el Estudio de contenidos.');
 return [{...lrStep(),kind:'capsule',day,title:d.title,body:text,resourceRef:ref()}];
}
function lrImport(){
 const x=current(),s=lrGet(x),entry=lrResources(x,s.draft)[Number(document.getElementById('lr-resource')?.value)];if(!s.draft||s.busy||!entry)return;
 try{const items=lrResourceSteps(entry,s.draft.steps.at(-1)?.day||1);if(!items.length)throw Error('El recurso no tiene actividades.');
 const blank=s.draft.steps.length===1&&!s.draft.steps[0].title&&!s.draft.steps[0].body,base=blank?[]:s.draft.steps;
 if(base.length+items.length>25)throw Error('Máximo 25 actividades por ruta.');
 if(!base.length){
  if(!s.draft.title.trim())s.draft.title=String(entry.resource.content.title||'').slice(0,150);
  if(!s.draft.topic.trim()&&!lrHasSource(s.draft))s.draft.topic=String(entry.action||entry.resource.content.title||'').slice(0,400);
 }
 s.draft.steps=[...base,...items];s.dirty=true;s.notice='Recurso vinculado desde el Estudio.';}catch(e){s.notice=e.message;}lrRefresh(x);
}
function lrTutorCopyReference(i){
 const x=current(),s=lrGet(x),st=s.draft?.steps[i],index=Number(document.getElementById('lr-tutor-resource-'+i)?.value),entry=lrResources(x,s.draft)[index];
 if(!st||st.kind!=='tutor'||s.busy||!entry)return;
 const d=entry.resource.content||{},body=[d.summary,...lrList(d.sections).map(q=>[q.heading,q.body].filter(Boolean).join(': '))].filter(Boolean).join('\n\n');
 if(!body){s.notice='Este recurso no contiene texto de referencia. Selecciona una cápsula o escribe el contenido.';lrRefresh(x);return;}
 if(body.length>2200){s.notice='El recurso supera los 2.200 caracteres. Usa una cápsula breve o pega un extracto autorizado.';lrRefresh(x);return;}
 if(st.body.trim()&&!confirm('¿Reemplazar el contenido de referencia del tutor por una copia del recurso?'))return;
 st.body=body;s.dirty=true;s.notice='Referencia copiada. Revisa el contenido antes de publicar.';lrRefresh(x);
}
function lrResourceEntry(x,d,st){return lrResources(x,d).find(e=>e.actionId===st.resourceRef?.actionId&&String(e.resource.id)===st.resourceRef?.resourceId);}
function lrUpdateResource(i){
 const x=current(),s=lrGet(x),st=s.draft?.steps[i];if(!st?.resourceRef||s.busy)return;
 try{const e=lrResourceEntry(x,s.draft,st);if(!e)throw Error('El recurso ya no está disponible para este tema. Conserva la copia o elimina la actividad.');
 const items=lrResourceSteps(e,Number(st.day)),item=items.find(a=>a.resourceRef.questionIndex===st.resourceRef.questionIndex);if(!item)throw Error('La pregunta de origen cambió. Vuelve a añadir el recurso.');
 s.draft.steps[i]=item;s.dirty=true;s.notice='Actividad actualizada desde el Estudio.';}catch(e){s.notice=e.message;}lrRefresh(x);
}
function lrUnlinkResource(i){const x=current(),s=lrGet(x),st=s.draft?.steps[i];if(!st?.resourceRef||s.busy||!confirm('¿Conservar una copia independiente de esta actividad? No cambiará el recurso original.'))return;delete st.resourceRef;s.dirty=true;lrRefresh(x);}
function lrLocalDate(value){if(!value)return '';const d=new Date(value);if(!Number.isFinite(d.getTime()))return '';return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16);}
function lrStartDate(value){if(!value){lrChange('startsAt','');return;}const d=new Date(value);if(Number.isFinite(d.getTime()))lrChange('startsAt',d.toISOString());}

function lrTopics(x,d){
 const topics=lrTopicCatalog(x),index=topics.findIndex(t=>lrLinked(d,t)),linked=index>=0,selected=linked?String(index):'manual',fallback=typeof labAdaptiveTopics==='function'?labAdaptiveTopics(x):[];
 return '<div><label>Tema del diseño de aprendizaje'+lrSelect([['manual','Tema independiente / sin vínculo'],...topics.map((t,i)=>[i,t.label])],selected,'lrPickTopic(this.value)')+'</label>'+
 (linked?'<div class="lr-source"><strong>Vinculado al diseño</strong><small>'+topics[index].actionIndexes.length+' acciones asociadas'+(topics[index].subtopics.length?' · '+lrEsc(topics[index].subtopics.join(', ')):'')+'</small><small>El tema aporta sus audiencias y recursos; puedes ajustar la selección antes de publicar.</small></div>':'<label>Tema de aprendizaje<input list="lr-topics" maxlength="400" value="'+lrEsc(d.topic)+'" oninput="lrChange(\'topic\',this.value)" placeholder="Escribe un tema"><datalist id="lr-topics">'+fallback.map(t=>'<option value="'+lrEsc(t)+'"></option>').join('')+'</datalist></label>'+(lrHasSource(d)?'<small>El tema original ya no está disponible. Selecciona uno vigente o cambia el nombre para desvincular la ruta.</small>':''))+'</div>';
}
const lrSelect=(values,value,handler)=>'<select onchange="'+handler+'">'+values.map(([v,label])=>'<option value="'+lrEsc(v)+'" '+(String(value)===String(v)?'selected':'')+'>'+lrEsc(label)+'</option>').join('')+'</select>';
function lrStepHTML(st,i,n){
 const code=k=>'lrStepChange('+i+',\''+k+'\',this.value)',input=(label,k,type='text',max=150)=>'<label>'+label+'<input type="'+type+'" '+(type==='number'?'min="1" max="30"':'maxlength="'+max+'"')+' value="'+lrEsc(st[k])+'" oninput="'+code(k)+'"></label>';
 const quiz=st.kind==='quiz'||st.kind==='capsuleQuiz',combined=st.kind==='capsuleQuiz',linked=!!st.resourceRef;
 const tutorResources=st.kind==='tutor'?lrResources(current(),lrGet(current()).draft):[],tutorImport=tutorResources.length?'<div class="lr-import"><label>Copiar referencia del Estudio<select id="lr-tutor-resource-'+i+'">'+tutorResources.map((r,j)=>'<option value="'+j+'">'+lrEsc(r.resource.content.title)+' · '+lrEsc(r.action)+'</option>').join('')+'</select></label><button class="secondary" type="button" onclick="lrTutorCopyReference('+i+')">Usar copia del contenido</button></div>':'';
 const editor=input('Título','title')+(st.kind==='tutor'?'<label>Comportamiento objetivo<textarea maxlength="700" rows="2" oninput="'+code('tutorGoal')+'">'+lrEsc(st.tutorGoal)+'</textarea></label><small>El tutor adapta las explicaciones a las respuestas anteriores de esa persona. Usa únicamente contenidos autorizados; no incluyas datos confidenciales.</small>':'')+tutorImport+'<label>'+(st.kind==='quiz'?'Pregunta':st.kind==='challenge'?'Instrucción del reto':st.kind==='tutor'?'Contenidos de referencia del tutor':'Contenido o instrucciones')+'<textarea maxlength="'+(combined?1800:2200)+'" rows="4" oninput="'+code('body')+'">'+lrEsc(st.body)+'</textarea></label>'+(combined?'<label>Pregunta de comprobación<textarea maxlength="350" rows="2" oninput="'+code('question')+'">'+lrEsc(st.question)+'</textarea></label>':'')+(st.kind==='link'?input('Enlace HTTPS (video, recurso o práctica compartida)','url','url',1600)+'<small>Se registra la confirmación de realización, no los resultados de un sitio externo.</small>':'')+(quiz?'<div class="lr-options">'+lrList(st.options).map((v,j)=>'<label>Opción '+(j+1)+'<input maxlength="200" value="'+lrEsc(v)+'" oninput="lrOption('+i+','+j+',this.value)"></label>').join('')+'</div><label>Respuesta correcta'+lrSelect(lrList(st.options).map((_,j)=>[j,'Opción '+(j+1)]),st.correctIndex,code('correctIndex'))+'</label><label>Retroalimentación y refuerzo<textarea maxlength="500" rows="2" oninput="'+code('feedback')+'">'+lrEsc(st.feedback)+'</textarea></label>':'');
 const e=linked?lrResourceEntry(current(),lrGet(current()).draft,st):null,changed=e&&String(e.resource.updatedAt||'')!==String(st.resourceRef.updatedAt||'');
 const videoInfo=st.kind==='video'&&st.video?'<p><strong>'+lrEsc(st.video.name)+'</strong> · '+Math.round(st.video.duration)+' s · '+st.video.threshold+'% requerido'+(st.video.question?' · Pregunta '+(st.video.question.at==='end'?'al completar el porcentaje':'en segundo '+st.video.question.at):'')+'</p>':'';
 const detail=linked?'<div class="lr-resource-preview"><div class="lr-heading"><div><strong>Recurso del Estudio · '+lrEsc(st.title)+'</strong><small>'+(!e?'Origen no disponible; se conserva la copia.':changed?'Hay una versión nueva en el Estudio.':'Contenido preparado en el Estudio de contenidos.')+'</small></div>'+(e?'<button type="button" class="secondary lr-compact" onclick="lrUpdateResource('+i+')">Actualizar recurso</button>':'')+'</div><details><summary>Vista previa del contenido</summary><p class="lr-body">'+lrEsc(st.body)+'</p>'+videoInfo+(quiz?'<p><strong>'+lrEsc(combined?st.question:'Opciones')+'</strong></p><ul>'+lrList(st.options).map(v=>'<li>'+lrEsc(v)+'</li>').join('')+'</ul>':'')+'</details><button type="button" class="secondary lr-compact" onclick="lrUnlinkResource('+i+')">Usar copia independiente</button></div>':editor;
 return '<details class="lr-step" '+(i===n-1?'open':'')+'><summary><span><strong>Día '+lrEsc(st.day)+' · '+lrEsc(st.title||lrKinds[st.kind])+'</strong><small>'+lrEsc(lrKinds[st.kind])+(linked?' · Vinculado al Estudio':'')+'</small></span></summary><div class="lr-step-body"><div class="lr-two">'+input('Día de liberación','day','number')+(linked?'<div class="lr-linked-kind"><small>Tipo de actividad</small><strong>'+lrEsc(lrKinds[st.kind])+'</strong></div>':'<label>Tipo de actividad'+lrSelect(Object.entries(lrKinds).filter(([k])=>k!=='video'||st.kind==='video'),st.kind,code('kind'))+'</label>')+'</div>'+detail+'<div class="lr-actions"><button class="secondary" type="button" onclick="lrMove('+i+',-1)" '+(i===0?'disabled':'')+'>↑ Subir</button><button class="secondary" type="button" onclick="lrMove('+i+',1)" '+(i===n-1?'disabled':'')+'>↓ Bajar</button><button class="secondary" type="button" onclick="lrRemove('+i+')">Quitar</button></div></div></details>';
}

function lrDesigner(x,s){const d=s.draft,res=lrResources(x,d);return '<section class="lr-card"><div class="lr-heading"><div><h3>Configurar y programar ruta</h3><p>Selecciona contenidos guardados en el Estudio y define cuándo estarán disponibles. Los días se cuentan desde el inicio de cada participante.</p></div></div><fieldset '+(s.busy?'disabled':'')+'><div class="lr-two"><label>Nombre de la ruta<input maxlength="150" value="'+lrEsc(d.title)+'" oninput="lrChange(\'title\',this.value)" placeholder="Ej. Creación de Nexo"></label>'+lrTopics(x,d)+'</div><label>Objetivo o descripción<textarea rows="2" maxlength="700" oninput="lrChange(\'description\',this.value)">'+lrEsc(d.description)+'</textarea></label><div class="lr-two">'+lrAudiencePicker(x,d)+'<div><label>Acceso'+lrSelect([['code','Sin sesión · código obligatorio'],['name','Sin sesión · nombre obligatorio'],['account','Con cuenta de HACERLO']],d.identityMode,'lrChange(\'identityMode\',this.value)')+'</label><label>Límite de participantes<input type="number" min="1" max="100" value="'+lrEsc(s.quota)+'" oninput="lrGet(current()).quota=this.value;lrGet(current()).dirty=true"></label></div></div><div class="lr-two"><label>Canal de distribución'+lrSelect([['web','Web · enlace disponible'],['whatsapp','WhatsApp · prueba desde Compartir']],d.plannedChannel,'lrChange(\'plannedChannel\',this.value)')+'</label><div><label class="lr-check"><input type="checkbox" '+(d.certificate?'checked':'')+' onchange="lrChange(\'certificate\',this.checked)"> Emitir constancia al finalizar</label><label>Calificación mínima (%)<input type="number" min="0" max="100" value="'+lrEsc(d.passing)+'" oninput="lrChange(\'passing\',this.value)"></label></div></div><div class="lr-two"><label>Fecha y hora de apertura (opcional)<input type="datetime-local" value="'+lrEsc(lrLocalDate(d.startsAt))+'" onchange="lrStartDate(this.value)"><small>Hora local de tu dispositivo. El enlace puede compartirse antes de la apertura.</small></label><div class="lr-source"><strong>Programación de actividades</strong><small>El día 1 se habilita cuando inicia el participante; los siguientes, cada 24 horas. No se envían mensajes automáticamente.</small></div></div><h4>Actividades de la ruta</h4>'+(res.length?'<div class="lr-import"><label>Vincular recurso '+(lrHasSource(d)?'del tema':'del Estudio de contenidos')+'<select id="lr-resource">'+res.map((r,i)=>'<option value="'+i+'">'+lrEsc(r.resource.content.title)+' · '+lrEsc(r.resource.kind==='video'&&r.resource.content.learningVideo?'Video interactivo':r.resource.kind==='capsuleQuiz'?'Cápsula con pregunta':r.resource.kind==='quiz'?'Evaluación':r.resource.kind==='capsule'?'Cápsula':'Versión de texto')+' · '+lrEsc(r.action)+'</option>').join('')+'</select></label><button type="button" class="secondary" onclick="lrImport()">Vincular a la ruta</button></div>':'<div class="lr-source"><strong>Sin recursos disponibles del tema</strong><small>Crea y guarda el contenido en el Estudio; luego vuelve para vincularlo a la ruta.</small></div>')+(!d.steps.length?'<p class="lr-muted">Vincula un recurso guardado para configurar la primera actividad.</p>':'')+d.steps.map((st,i)=>lrStepHTML(st,i,d.steps.length)).join('')+'<button type="button" class="secondary" onclick="lrAdd()">＋ Añadir actividad independiente</button> <button type="button" class="secondary" onclick="lrAdd(\'tutor\')">＋ Tutor personal IA</button><p role="status" class="lr-notice">'+lrEsc(s.notice)+'</p><div class="lr-actions"><button type="button" class="primary" onclick="lrSave(false)">Guardar borrador</button><button type="button" class="secondary" onclick="lrSave(true)">Guardar y publicar</button></div></fieldset></section>';}
async function lrSave(publish){
 const x=current(),s=lrGet(x);
 if(!s.draft||s.busy)return;
 if(publish&&!confirm('Se guardará la ruta y se intentará publicar. Revisa el acceso y la información que vas a compartir. ¿Continuar?'))return;
 s.busy=true;s.notice='Guardando borrador…';
 let saved=false;
 try{
  lrRefresh(x);
  const {route}=await lrRequest(x,{action:'save',routeId:s.id,definition:s.draft,maxAttempts:Number(s.quota)});
  s.id=route.id;s.dirty=false;saved=true;
  s.routes=[route,...s.routes.filter(a=>a.id!==route.id)];
  s.notice='Borrador guardado.';
  if(publish){
   s.notice='Borrador guardado. Validando la publicación…';lrRefresh(x);
   const result=await lrRequest(x,{action:'publish',routeId:s.id,revision:route.definition.revision});
   s.routes[0]=result.route;s.draft=null;s.id=null;
   s.notice='Ruta publicada. Copia el enlace para compartir.';
  }
 }catch(e){s.notice=(saved?'Borrador guardado. No se publicó. ':'No se confirmó el guardado. ')+e.message;}
 finally{s.busy=false;lrRefresh(x);if(typeof document!=='undefined')document.querySelector('.lr-workspace .lr-notice')?.scrollIntoView?.({block:'nearest'});}
}
async function lrPublishOrClose(i,action){const x=current(),s=lrGet(x),r=s.routes[i];if(action==='publish'&&r&&s.id===r.id&&s.draft)return lrSave(true);if(!r||s.busy||!confirm(action==='publish'?'¿Publicar este borrador? Revisa que no contenga información confidencial.':'¿Cerrar el enlace? Los resultados permanecerán.'))return;s.busy=true;lrRefresh(x);try{const {route}=await lrRequest(x,{action,routeId:r.id,revision:r.definition.revision});s.routes[i]=route;s.notice=action==='publish'?'Ruta publicada.':'Ruta cerrada.';}catch(e){s.notice=e.message;}finally{s.busy=false;lrRefresh(x);}}
function lrShare(i){const r=lrGet(current()).routes[i];if(r?.status==='published')acShareOpen({title:r.definition.title,recipientMode:r.definition.tutorAssignment?'individual':'multiple',recipientScope:r.definition.tutorAssignment?{contactIds:[r.definition.tutorAssignment.personId]}:r.definition,body:'Te invito a completar esta ruta de aprendizaje: '+r.url,note:'Compártelo con participantes autorizados. No se envía automáticamente.'});}
async function lrCopy(i){const x=current(),s=lrGet(x),r=s.routes[i];if(r?.status!=='published')return;try{await navigator.clipboard.writeText(r.url);s.notice='Enlace copiado.';}catch{s.notice=r.url;}lrRefresh(x);}
async function lrResults(i){const x=current(),s=lrGet(x),r=s.routes[i];if(!r||s.busy)return;s.busy=true;s.resultsId=r.id;s.results=null;lrRefresh(x);try{s.results=(await lrRequest(x,{action:'results',routeId:r.id})).enrollments||[];}catch(e){s.notice=e.message;}finally{s.busy=false;lrRefresh(x);}}
function lrVideoResults(r,a){return r.definition.steps.map((st,i)=>{if(st.kind!=='video')return '';const v=a.video_progress?.[String(i)]||{},p=Math.min(100,Math.floor((v.watchedSeconds||0)*100/st.video.duration));return '<div class="lr-video-result"><div><strong>'+lrEsc(st.title)+'</strong><span>'+p+'% · '+(!v.startedAt?'Sin iniciar':v.completed?'Completado':!v.watchedSeconds?'Abierto · sin reproducción':'En progreso')+'</span></div><progress max="100" value="'+p+'"></progress><small>'+Math.floor(v.watchedSeconds||0)+' s vistos · '+Math.floor(v.position||0)+' s última posición'+(v.ended?' · llegó al final':'')+(v.answer!=null?' · '+(v.correct?'Respuesta correcta':'Respuesta incorrecta')+': '+lrEsc(v.answer):'')+'</small></div>';}).join('');}
function lrVideoSummary(r,rows){return r.definition.steps.map((st,i)=>{if(st.kind!=='video')return '';const p=rows.map(a=>a.video_progress?.[String(i)]||{}),seen=p.filter(v=>v.watchedSeconds>0).length,completed=p.filter(v=>v.completed).length,answered=p.filter(v=>v.answer!=null).length,correct=p.filter(v=>v.correct===true).length;return '<div class="lr-video-result"><strong>'+lrEsc(st.title)+'</strong><div><span>'+seen+'/'+rows.length+' vieron</span><span>'+completed+' completaron</span>'+(st.video.question?'<span>'+correct+'/'+answered+' respuestas correctas</span>':'')+'</div></div>';}).join('');}
function lrResultsHTML(r,rows){const total=r.definition.steps.length,finished=rows.filter(a=>a.finished_at).length,cert=rows.filter(a=>a.certificate).length;return '<div class="lr-results"><div class="lr-metrics"><span><b>'+rows.length+'</b> Participantes</span><span><b>'+finished+'</b> Finalizadas</span><span><b>'+cert+'</b> Constancias</span></div>'+lrVideoSummary(r,rows)+(!rows.length?'<p>No hay participantes aún.</p>':rows.map(a=>'<details class="lr-result"><summary><span><strong>'+lrEsc(a.participant)+'</strong><small>'+(a.participant_user_id?'Cuenta verificada':'Identificación declarada')+' · '+a.next_step+'/'+total+' actividades · '+a.points+' puntos'+(typeof a.tutor_turns==='number'?' · '+a.tutor_turns+' consultas respondidas al tutor':'')+(a.finished_at?' · Finalizada':'')+'</small></span></summary><div>'+lrVideoResults(r,a)+lrList(a.answers).map(v=>'<p><strong>'+lrEsc(v.title)+'</strong><br>'+lrEsc(v.answer)+(v.kind==='quiz'?' · '+lrEsc(v.correct?'Correcta':'Incorrecta'):'')+'</p>').join('')+(a.certificate?'<small>Folio de constancia: '+lrEsc(a.certificate)+'</small>':'')+'</div></details>').join(''))+'</div>';}
function lrRender(x){const s=lrGet(x),t=lrTopicCatalog(x).find(a=>a.key===s.topicFilter),visible=s.routes.map((r,i)=>({r,i})).filter(({r})=>!r.definition?.tutorAssignment&&(!t||lrMatches(r.definition,t)));return '<section class="lr-workspace"><div class="lr-heading"><div><h2>Rutas de aprendizaje</h2><p>Crea recorridos vinculados a los temas de aprendizaje, con seguimiento individual.</p></div><button type="button" class="primary" onclick="lrEdit(-1)" '+(s.busy?'disabled':'')+'>＋ Nueva ruta</button></div><div class="lr-channel"><span><strong>Web:</strong> enlace independiente</span><span>WhatsApp · prueba desde Compartir</span></div>'+lrTopicFilters(x,s)+'<p role="status" class="lr-notice">'+lrEsc(s.notice)+'</p>'+ (s.draft?lrDesigner(x,s):'')+'<section class="lr-card lr-saved"><div class="lr-heading"><h3>'+ (t?'Rutas · '+lrEsc(t.label):'Rutas guardadas')+' <small>('+visible.length+')</small></h3><button class="secondary" onclick="lrLoad()" '+(s.busy?'disabled':'')+'>Actualizar</button></div>'+(!visible.length?'<div class="lr-empty"><p>'+ (t?'Este tema aún no tiene rutas.':'No hay rutas guardadas en la iniciativa.')+'</p><button type="button" class="secondary" onclick="lrEdit(-1)" '+(s.busy?'disabled':'')+'>＋ Crear ruta'+(t?' para este tema':'')+'</button></div>':visible.map(({r,i})=>'<details class="lr-result" '+(s.resultsId===r.id?'open':'')+'><summary><span><strong>'+lrEsc(r.definition.title||'Ruta sin título')+'</strong><small>'+lrEsc(r.definition.topic)+(lrHasSource(r.definition)?(lrTopicCatalog(x).some(t=>lrLinked(r.definition,t))?' · Vinculada al diseño':' · Tema original no disponible'):'')+' · '+r.definition.steps.length+' actividades · '+(r.definition.startsAt?'Apertura: '+lrEsc(new Date(r.definition.startsAt).toLocaleString('es-CO'))+' · ':'')+({draft:'Borrador',published:'Publicada',closed:'Cerrada'}[r.status]||'')+' · '+r.attempts+'/'+r.max_attempts+' participantes</small></span></summary><div class="lr-actions">'+(r.status==='draft'?'<button class="secondary" onclick="lrEdit('+i+')">Editar</button><button class="secondary" onclick="lrPublishOrClose('+i+',\'publish\')">Publicar</button>':r.status==='published'?'<button class="secondary" onclick="lrCopy('+i+')">Copiar enlace</button><button class="secondary" onclick="lrShare('+i+')">Compartir</button><button class="secondary" onclick="lrPublishOrClose('+i+',\'close\')">Cerrar enlace</button>':'')+'<button class="secondary" onclick="lrEdit('+i+',true)">Duplicar</button><button class="secondary" onclick="lrResults('+i+')">Ver resultados</button></div>'+(s.resultsId===r.id&&s.results?lrResultsHTML(r,s.results):'')+'</details>').join(''))+'</section></section>';}



// Individual tutors are a practice, not a route the operator must assemble.
// The published one-activity route is the existing secure delivery/telemetry mechanism.
let ltState=null;
function ltGet(x){
 const key=csKey(x);
 if(ltState?.key!==key)ltState={key,routes:[],draft:null,id:null,busy:false,dirty:false,notice:'',resultId:null,results:null};
 return ltState;
}
function ltPeople(x){return lrList(x?.audiencePeople).filter(p=>p?.id!=null&&String(p.id)!==''&&String(p.name||'').trim()).sort((a,b)=>String(a.name).localeCompare(String(b.name),'es'));}
function ltPerson(x,id){return ltPeople(x).find(p=>String(p.id)===String(id));}
function ltEmail(p){return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(p?.email||p?.correo||'').trim());}
function ltCanLeave(){
 const s=ltGet(current());if(s.busy)return false;
 if(s.dirty&&!confirm('¿Descartar la configuración del tutor sin activar?'))return false;
 if(s.dirty){s.dirty=false;s.draft=null;s.id=null;}return true;
}
function ltRefresh(x){if(csKey(current())===csKey(x)&&csGet(x).tutorOpen)csRefresh();}
function ltDefaults(x,independent=false){
 const row=!independent&&typeof csRow==='function'?csRow(x):null,a=row?.action,t=lrTopicCatalog(x).find(t=>t.actionIndexes.includes(row?.index));
 const d=lrDefault();d.certificate=false;d.passing=0;d.identityMode='name';
 if(t)lrApplyTopic(x,d,t);else d.topic=String(a?.learningDesign?.topic||a?.name||'').slice(0,400);
 d.title=(d.topic?'Tutor · '+d.topic:'Tutor personal IA').slice(0,150);d.tutorAssignment={personId:''};
 const scope=a&&typeof ddSessionScope==='function'?ddSessionScope(x,a):a,behavior=scope&&typeof ddBehaviorIds==='function'&&typeof ddBehavior==='function'?ddBehavior(x,ddBehaviorIds(scope)):null;
 const goal=String(behavior?.name||a?.learningDesign?.purpose||'').slice(0,700);
 d.steps=[{...lrStep(),kind:'tutor',title:d.title,tutorGoal:goal,body:''}];
 const first=lrResources(x,d).find(e=>e.actionIndex===row?.index&&['capsule','guide','capsuleQuiz'].includes(e.resource.kind));
 if(first){const body=ltReference(first);if(body.length<=2200)d.steps[0].body=body;}
 return d;
}
function ltReference(e){const r=e?.resource?.content||{};return [r.summary,...lrList(r.sections).map(v=>[v.heading,v.body].filter(Boolean).join(': '))].filter(Boolean).join('\n\n');}
function ltOpen(independent=false){
 const x=current(),cs=csGet(x),s=ltGet(x);
 if(cs.busy||s.busy||typeof csCanLeaveInstruction==='function'&&!csCanLeaveInstruction())return;
 cs.phase=3;cs.tutorOpen=true;cs.inbox=false;cs.simulationOpen=false;cs.routesOpen=false;
 if(!s.draft)s.draft=ltDefaults(x,independent);
 ltRefresh(x);void ltLoad();
}
function ltBack(){const x=current();if(!ltCanLeave())return;csGet(x).tutorOpen=false;ltRefresh(x);csRefresh();}
async function ltLoad(){
 const x=current(),s=ltGet(x);if(s.busy)return;s.busy=true;s.notice='Cargando tutores…';ltRefresh(x);
 try{s.routes=(await lrRequest(x,{action:'list',kind:'tutor'})).routes.filter(r=>r.definition?.tutorAssignment);s.notice='';}
 catch(e){s.notice=e.message;}finally{s.busy=false;ltRefresh(x);}
}
function ltChange(k,v){
 const x=current(),s=ltGet(x),d=s.draft;if(!d||s.busy)return;s.dirty=true;
 if(k==='personId'){d.tutorAssignment={personId:v};if(d.identityMode==='account'&&!ltEmail(ltPerson(x,v)))d.identityMode='name';ltRefresh(x);return;}
 if(k==='tutorGoal'||k==='body')d.steps[0][k]=v;else{d[k]=v;if(k==='title')d.steps[0].title=v;if(k==='topic'){d.sourceActionIds=[];d.sourceIdeaRefs=[];}}
}
function ltAudienceFor(x,p){
 const raw=typeof audPersonAudienceIds==='function'?audPersonAudienceIds(p):lrList(p?.audienceIds??(p?.audienceId?[p.audienceId]:[]));
 const valid=new Set(lrList(x.audiences).map(a=>String(a.id))),ids=[...new Set(raw.map(String).filter(id=>valid.has(id)))];return ids.length?ids:['__transversal__'];
}
function ltUseReference(){
 const x=current(),s=ltGet(x),d=s.draft,e=lrResources(x,d)[Number(document.getElementById('lt-resource')?.value)];if(!d||s.busy||!e)return;
 const v=ltReference(e);if(!v||v.length>2200){s.notice='Selecciona un recurso de texto de hasta 2.200 caracteres.';ltRefresh(x);return;}
 if(d.steps[0].body&&!confirm('¿Reemplazar los contenidos de referencia?'))return;ltChange('body',v);s.notice='Contenido copiado. Revísalo antes de activar.';ltRefresh(x);
}
function ltNew(){const x=current(),s=ltGet(x);if(!ltCanLeave())return;s.id=null;s.draft=ltDefaults(x);s.notice='';ltRefresh(x);}
function ltEdit(i){const x=current(),s=ltGet(x),r=s.routes[i];if(!r||r.status!=='draft'||!ltCanLeave())return;s.id=r.id;s.draft=lrHydrate(r.definition);s.dirty=false;s.notice='';ltRefresh(x);}
async function ltActivate(){
 const x=current(),s=ltGet(x),d=s.draft;if(!d||s.busy)return;
 const person=ltPerson(x,d.tutorAssignment.personId);
 if(!person||!d.title.trim()||!d.topic.trim()||!d.steps[0].tutorGoal.trim()||!d.steps[0].body.trim()){s.notice='Completa la persona, el tema, el título, el comportamiento objetivo y los contenidos de referencia.';ltRefresh(x);return;}
 if(d.identityMode==='account'&&!ltEmail(person)){s.notice='La persona necesita un correo válido para verificar su cuenta.';ltRefresh(x);return;}
 if(!confirm('¿Activar este tutor para '+person.name+'? Se generará un enlace individual; no se enviará automáticamente.'))return;
 s.busy=true;s.notice='Activando tutor…';ltRefresh(x);
 try{
  d.audienceIds=ltAudienceFor(x,person);
  const {route}=await lrRequest(x,{action:'save',routeId:s.id,definition:d,maxAttempts:1});
  s.id=route.id;s.dirty=false;s.routes=[route,...s.routes.filter(r=>r.id!==route.id)];
  // Refuse to publish if an older Edge implementation silently drops the individual assignment.
  if(route.definition?.tutorAssignment?.personId!==String(person.id)||route.max_attempts!==1)throw Error('El servidor no confirmó la asignación individual. No se publicó.');
  const {route:published}=await lrRequest(x,{action:'publish',routeId:route.id,revision:route.definition.revision});
  s.routes=[published,...s.routes.filter(r=>r.id!==published.id)];s.id=null;s.draft=null;s.notice='Tutor activado. Copia o comparte el enlace privado con la persona seleccionada.';
 }catch(e){s.notice=(s.id?'Borrador conservado. ':'')+e.message;}finally{s.busy=false;ltRefresh(x);}
}
async function ltCopy(i){
 const x=current(),s=ltGet(x),r=s.routes[i];if(s.busy||r?.status!=='published')return;
 try{await navigator.clipboard.writeText(r.url);s.notice='Enlace individual copiado.';}catch{s.notice=r.url;}ltRefresh(x);
}
function ltShare(i){const r=ltGet(current()).routes[i];if(r?.status==='published')acShareOpen({title:r.definition.title,recipientMode:'individual',recipientScope:{contactIds:[r.definition.tutorAssignment?.personId].filter(Boolean)},body:'Te invito a conversar con tu tutor personal de HACERLO: '+r.url,note:'Enlace individual. Compártelo únicamente con la persona asignada.'});}
async function ltResults(i){
 const x=current(),s=ltGet(x),r=s.routes[i];if(!r||s.busy)return;s.busy=true;s.resultId=r.id;s.results=null;ltRefresh(x);
 try{s.results=(await lrRequest(x,{action:'results',routeId:r.id})).enrollments||[];s.notice='';}catch(e){s.notice=e.message;}finally{s.busy=false;ltRefresh(x);}
}
async function ltDeactivate(i){
 const x=current(),s=ltGet(x),r=s.routes[i];if(!r||s.busy||r.status!=='published'||!confirm('¿Cerrar el acceso a este tutor? Se conservarán los resultados.'))return;
 s.busy=true;ltRefresh(x);try{const {route}=await lrRequest(x,{action:'close',routeId:r.id});s.routes[i]=route;s.notice='Tutor cerrado.';}catch(e){s.notice=e.message;}finally{s.busy=false;ltRefresh(x);}
}
function ltRender(x){
 const s=ltGet(x),d=s.draft,people=ltPeople(x),disabled=s.busy?'disabled':'',p=d&&ltPerson(x,d.tutorAssignment.personId);
 const input=(label,k,max)=>'<label>'+label+'<input maxlength="'+max+'" value="'+lrEsc(d[k])+'" oninput="ltChange(\''+k+'\',this.value)"></label>';
 const materials=d?lrResources(x,d).filter(e=>ltReference(e)):[],all=d?lrResources(x,d):[];
 return '<section class="lr-workspace lt-workspace"><div class="lr-heading"><div><button type="button" class="secondary lr-compact" onclick="ltBack()" '+disabled+'>← Volver a Practicar</button><h2>Tutor personal IA</h2><p>Asigna un acompañamiento individual y sigue su avance.</p></div><button type="button" class="primary" onclick="ltNew()" '+disabled+'>＋ Nuevo tutor</button></div><p class="lr-notice" role="status">'+lrEsc(s.notice)+'</p>'+
 (d?'<section class="lr-card"><h3>'+((s.id?'Editar':'Configurar')+' tutor individual')+'</h3><fieldset '+disabled+'><div class="lr-two"><label>Persona a acompañar<select onchange="ltChange(\'personId\',this.value)"><option value="">Selecciona una persona de la iniciativa</option>'+people.map(v=>'<option value="'+lrEsc(v.id)+'" '+(String(v.id)===String(d.tutorAssignment.personId)?'selected':'')+'>'+lrEsc(v.name)+(v.email||v.correo?' · '+lrEsc(v.email||v.correo):'')+'</option>').join('')+'</select>'+(!people.length?'<small>Registra personas en Gestión de audiencias para asignar un tutor.</small>':'')+'</label><label>Acceso'+lrSelect([['name','Enlace privado · sin cuenta'],...(ltEmail(p)?[['account','Cuenta HACERLO · correo verificado']]:[])],d.identityMode,'ltChange(\'identityMode\',this.value)')+'<small>Sin cuenta, la persona declara su nombre; el enlace admite una inscripción, no verifica identidad. Con cuenta, solo accede el correo asignado.</small></label></div><div class="lr-two">'+input('Tema de aprendizaje','topic',400)+input('Nombre del tutor','title',150)+'</div><label>Comportamiento objetivo<textarea maxlength="700" rows="2" oninput="ltChange(\'tutorGoal\',this.value)">'+lrEsc(d.steps[0].tutorGoal)+'</textarea></label>'+
 (materials.length?'<div class="lr-import"><label>Contenido del Estudio<select id="lt-resource">'+materials.map(e=>'<option value="'+all.indexOf(e)+'">'+lrEsc(e.resource.content.title)+'</option>').join('')+'</select></label><button type="button" class="secondary" onclick="ltUseReference()">Copiar referencia</button></div>':'')+
 '<label>Contenidos de referencia<textarea maxlength="2200" rows="4" oninput="ltChange(\'body\',this.value)" placeholder="Incluye los conocimientos, criterios y ejemplos que el tutor debe utilizar.">'+lrEsc(d.steps[0].body)+'</textarea></label><small>Usa contenidos autorizados, sin datos confidenciales. 8 consultas por tutor; no requiere contratar otro plan.</small><div class="lr-actions"><button type="button" class="primary" onclick="ltActivate()" '+(!people.length?'disabled':'')+'>Activar tutor y generar enlace</button></div></fieldset></section>':'')+
 '<section class="lr-card lr-saved"><div class="lr-heading"><h3>Tutores asignados <small>('+s.routes.length+')</small></h3><button type="button" class="secondary" onclick="ltLoad()" '+disabled+'>Actualizar</button></div>'+
 (!s.routes.length?'<p class="lr-muted">Aún no hay tutores individuales asignados.</p>':s.routes.map((r,i)=>'<details class="lr-result" '+(s.resultId===r.id||i===0?'open':'')+'><summary><span><strong>'+lrEsc(r.definition.tutorAssignment.name||ltPerson(x,r.definition.tutorAssignment.personId)?.name||'Persona no disponible')+' · '+lrEsc(r.definition.title)+'</strong><small>'+({draft:'Borrador',published:r.attempts?'Activado · inició':'Activado · sin iniciar',closed:'Cerrado'}[r.status]||'')+' · '+(r.definition.identityMode==='account'?'Cuenta verificada':'Enlace privado')+'</small></span></summary><div class="lr-actions">'+(r.status==='draft'?'<button type="button" class="secondary" onclick="ltEdit('+i+')" '+disabled+'>Editar y activar</button>':r.status==='published'?'<button type="button" class="secondary" onclick="ltCopy('+i+')" '+disabled+'>Copiar enlace</button><button type="button" class="secondary" onclick="ltShare('+i+')" '+disabled+'>Compartir</button><button type="button" class="secondary" onclick="ltDeactivate('+i+')" '+disabled+'>Cerrar acceso</button>':'')+'<button type="button" class="secondary" onclick="ltResults('+i+')" '+disabled+'>Ver avance</button></div>'+(s.resultId===r.id&&s.results?lrResultsHTML(r,s.results):'')+'</details>').join(''))+'</section></section>';
}
