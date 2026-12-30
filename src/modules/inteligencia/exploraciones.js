/* HACERLO · Portafolio de exploraciones. Enlaza registros existentes sin convertir simulaciones en evidencia. */
const HEXP=(()=>{
 const text=v=>String(v??'').trim(), list=v=>Array.isArray(v)?v:[], uuid=()=>crypto.randomUUID();
 const all=x=>list(x?.explorationsV1).filter(e=>e?.version==='exploration-v1'&&text(e.id));
 const get=(x,key)=>all(x).find(e=>e.id===text(key));
 const copy=v=>JSON.parse(JSON.stringify(v));
 function scope(x,form){
  const behaviorId=text(form.behaviorId),audienceId=text(form.audienceId),indicatorId=text(form.indicatorId);
  const b=BIA.find(x.behaviors,behaviorId),u=BIA.find(x.audiences,audienceId),k=BIA.find(x.indicators,indicatorId);
  if((behaviorId&&!b)||(audienceId&&(!b||!u||!BIA.audienceRefs(x,b,true).includes(audienceId)))||
    (indicatorId&&(!b||!k||!BIA.behaviorRefs(x,k,true).includes(behaviorId))))throw Error('Selecciona un ámbito compatible y registrado en la iniciativa.');
  return {behaviorId,audienceId,indicatorId};
 }
 function create(x,form,source={},newId=uuid,now=new Date().toISOString()){
  if(!x||x.temporary)throw Error('Selecciona una iniciativa guardada.');
  const key=text(source.key),existing=key&&all(x).find(e=>e.origin.key===key);
  if(existing)return existing;
  const title=text(form.title),hypothesis=text(form.hypothesis);
  if(!title||title.length>500||hypothesis.length>4000)throw Error('Completa una pregunta o situación de hasta 500 caracteres.');
  const e={version:'exploration-v1',id:newId(),title,hypothesis,scope:scope(x,form),origin:{kind:source.kind||'Identificación propia',key,at:source.at||now,
   rationale:text(source.rationale),validation:text(source.validation),limit:text(source.limit),evidence:list(source.evidence).map(copy)},createdAt:now,
   simulations:[],observationPlans:[],reviews:[]};
  (x.explorationsV1||=[]).push(e);return e;
 }
 function fromAI(x,index,newId=uuid,now=new Date().toISOString()){
  const a=x?.integratedAIAnalysis,h=list(a?.hypotheses)[index];
  if(!h||!text(h.title))throw Error('Esta hipótesis ya no está disponible.');
  const key='ai:'+JSON.stringify([a.generatedAt||'',index,h.title,h.rationale||'']);
  return create(x,{title:text(h.title).slice(0,500),hypothesis:[h.title,h.rationale].map(text).filter(Boolean).join('\n').slice(0,4000)},
   {kind:'Interpretación con IA',key,at:a.generatedAt||now,rationale:h.rationale,validation:h.validation,limit:h.evidence_limit,
   evidence:list(a.strategicEvidence).filter(e=>list(h.evidence_refs).includes(e.ref))},newId,now);
 }
 function fromSignal(x,signal,newId=uuid,now=new Date().toISOString()){
  if(!signal?.key||!signal.title)throw Error('La señal ya no está disponible.');
  return create(x,{title:text(signal.title).slice(0,500),hypothesis:''},{kind:signal.source||'Señal de la iniciativa',key:'signal:'+signal.key,
   rationale:signal.detail,at:now},newId,now);
 }
 const actions=(x,e)=>list(x.actions).filter(r=>r.explorationId===e.id);
 const experiments=(x,e)=>list(x.experiments).filter(r=>r.version==='bia1'&&r.explorationId===e.id);
 const trials=(x,e)=>typeof BIA_ML!=='undefined'?list(BIA_ML.state(x).trials).filter(r=>r.explorationId===e.id):[];
 const contrasts=(x,e)=>{const ids=new Set(experiments(x,e).map(r=>r.id));return BIA.evidence(x).filter(r=>ids.has(r.experimentId));};
 const observations=e=>list(e.observationPlans).filter(p=>p.result);
 function activity(x,e){return {actions:actions(x,e),simulations:list(e.simulations),plans:list(e.observationPlans),experiments:experiments(x,e),trials:trials(x,e),contrasts:contrasts(x,e),observations:observations(e)};}
 function empirical(x,e){
  const a=activity(x,e);
  return [...a.observations.map(p=>'observation:'+p.id),...a.contrasts.map(o=>'contrast:'+o.id),
   ...a.trials.filter(t=>BIA_ML.trialEffect(t).status==='complete').map(t=>'trial:'+t.id)];
 }
 function status(x,e){
  const a=activity(x,e),review=list(e.reviews).at(-1),observed=empirical(x,e);
  const pending=a.plans.some(p=>!p.result)||a.experiments.some(t=>!a.contrasts.some(o=>o.experimentId===t.id))||a.trials.some(t=>BIA_ML.trialEffect(t).status!=='complete');
  if(review&&JSON.stringify(review.evidenceIds.slice().sort())===JSON.stringify(observed.slice().sort())&&review.simulationCount===a.simulations.length&&review.planCount===a.plans.length&&review.experimentCount===a.experiments.length&&review.trialCount===a.trials.length)return pending?'Revisión parcial · pruebas pendientes':'Revisada';
  if(observed.length)return 'Con resultados por revisar';
  if(a.plans.length||a.experiments.length||a.trials.length)return 'Por contrastar';
  if(a.simulations.length)return 'Escenarios explorados';
  return 'Pendiente de explorar';
 }
 function setScope(x,e,form){
  if(!e||get(x,e.id)!==e)throw Error('Exploración no disponible.');
  const next=scope(x,form),a=activity(x,e);
  if((a.actions.length||a.simulations.length||a.plans.length||a.experiments.length||a.trials.length)&&JSON.stringify(next)!==JSON.stringify(e.scope))throw Error('La exploración ya tiene actividades vinculadas. Crea otra si necesitas cambiar su ámbito.');
  e.scope=next;return e;
 }
 function check(x,key,form,method){
  if(!key)return null;
  const e=get(x,key);if(!e)throw Error('La exploración vinculada ya no está disponible.');
  const s=e.scope||{};
  if(s.behaviorId&&s.behaviorId!==text(form.behaviorId))throw Error('El comportamiento no coincide con el de la exploración.');
  if(s.indicatorId&&method!=='simulation'&&s.indicatorId!==text(form.indicatorId))throw Error('El indicador no coincide con el de la exploración.');
  const aud=list(form.audienceIds).map(text);
  if(s.audienceId&&(method==='simulation'||method==='trial'?(aud.length!==1||aud[0]!==s.audienceId):s.audienceId!==text(form.audienceId)))
   throw Error('La audiencia no coincide con el ámbito de la exploración. Para una prueba de varias audiencias, utiliza una exploración sin audiencia específica.');
  return e;
 }
 function attachRun(x,e,run,newId=uuid){
  if(!e||get(x,e.id)!==e)return;
  if(!run.id)run.id=newId();run.explorationId=e.id;
  const f=run.result?.final||{},v=f.difference?.mean;
  (e.simulations||=[]).push({runId:run.id,at:run.date,behaviorId:run.behaviorId,behavior:run.behavior,scenario:run.scenario,
    audienceIds:list(run.settings?.selectedAudienceIds).slice(),periods:run.settings?.periods,meanDifference:typeof v==='number'&&Number.isFinite(v)?v:null,
    modelFingerprint:run.modelFingerprint,evidenceKind:'simulation'});
 }
 function prepareAction(x,e,form,newId=uuid,now=new Date().toISOString()){
  if(get(x,e.id)!==e)throw Error('Exploración no disponible.');
  const name=text(form.name),sc=scope(x,form);
  if(!name||name.length>180||!sc.behaviorId||!sc.audienceId)throw Error('Define la intervención, el comportamiento y la audiencia.');
  check(x,e.id,{...sc,indicatorId:e.scope.indicatorId},'action');
  const existing=actions(x,e).find(a=>text(a.name).toLowerCase()===name.toLowerCase()&&BIA.behaviorRefs(x,a).includes(sc.behaviorId)&&BIA.audienceRefs(x,a).includes(sc.audienceId));
  if(existing)return existing;
  const action={id:newId(),explorationId:e.id,name,behaviorIds:[sc.behaviorId],audienceIds:[sc.audienceId],
    dimension:'Por definir',owner:'',start:'',end:'',hypothesis:e.hypothesis||e.title,measurement:'',status:'Pendiente',
    source:'Exploración · borrador',createdAt:now};
  (x.actions||=[]).push(action);return action;
 }
 function planObservation(x,e,form,newId=uuid,now=new Date().toISOString()){
  if(get(x,e.id)!==e)throw Error('Exploración no disponible.');
  const question=text(form.question),method=text(form.method),start=BIA.date(form.start),end=BIA.date(form.end);
  if(!question||!method||!start||!end||start>end||start<BIA.date(now))throw Error('Define qué observarás, cómo y un periodo válido a partir de hoy.');
  const p={id:newId(),question,method,start,end,createdAt:now,result:null};(e.observationPlans||=[]).push(p);return p;
 }
 function recordObservation(x,e,id,form,now=new Date().toISOString()){
  if(get(x,e.id)!==e)throw Error('Exploración no disponible.');
  const p=list(e.observationPlans).find(v=>v.id===id);
  const date=BIA.date(form.date),result=text(form.result),source=text(form.source),limits=text(form.limits);
  if(!p||p.result)throw Error('Esta observación no está pendiente.');
  if(!date||date<p.start||date>p.end||date>BIA.date(now)||!result||!source||!limits)throw Error('Registra fecha del periodo, resultado observado, fuente y límites de la observación.');
  p.result={date,result,source,limits,recordedAt:now,evidenceKind:'declared_observation'};return p;
 }
 function review(x,e,form,now=new Date().toISOString()){
  if(get(x,e.id)!==e)throw Error('Exploración no disponible.');
  const a=activity(x,e),ids=empirical(x,e),assessment=text(form.assessment),learning=text(form.learning),limit=text(form.limit);
  if(!learning||!limit||!['exploratory','supported','not-supported','inconclusive'].includes(assessment))throw Error('Registra la lectura, sus límites y una conclusión.');
  if(!ids.length&&assessment!=='exploratory')throw Error('Una simulación no permite afirmar que una hipótesis está respaldada o no. Registra evidencia observada primero.');
  if(!ids.length&&!a.simulations.length)throw Error('Primero realiza una exploración o registra resultados.');
  const v={assessment,learning,limit,evidenceIds:ids,simulationCount:a.simulations.length,planCount:a.plans.length,experimentCount:a.experiments.length,trialCount:a.trials.length,at:now};
  (e.reviews||=[]).push(v);return v;
 }
 return {all,get,create,fromAI,fromSignal,setScope,check,attachRun,prepareAction,planObservation,recordObservation,review,activity,empirical,status};
})();
const explorationSessions=new WeakMap();
function explorationState(x){if(!explorationSessions.has(x))explorationSessions.set(x,{selected:'',mode:'',draft:{},design:'',simulation:'',node:'origin',zoom:1,panX:0,panY:0,expanded:false,fitted:false});return explorationSessions.get(x);}
function explorationCurrent(x){return HEXP.get(x,explorationState(x).selected);}
function explorationDraft(x,method){return HEXP.get(x,explorationState(x).draft[method]);}
function explorationNavigate(x,question,id){const s=explorationState(x);if(id&&s.selected!==id){s.selected=id;s.node='origin';s.panX=0;s.panY=0;s.fitted=false;}s.mode='';s.simulation='';s.design='';s.draft={};if(question!=='anticipate')s.expanded=false;intelGuideState(x).question=question;if(typeof page!=='undefined'&&page!=='Inteligencia integrada')go('Inteligencia integrada');else render();if(question==='anticipate')explorationFitInitial();}
function explorationSave(x,question,e){save();explorationNavigate(x,question,e.id);}
function explorationFromAI(index){const x=current();try{const e=HEXP.fromAI(x,index);explorationSave(x,'anticipate',e);}catch(err){alert(err.message);}}
function explorationFromSignal(key){const x=current();try{const signal=BIA.decisions(x).find(s=>s.key===key);const e=HEXP.fromSignal(x,signal);explorationSave(x,'anticipate',e);}catch(err){alert(err.message);}}
function explorationSelect(id,question='anticipate'){const x=current();if(HEXP.get(x,id))explorationNavigate(x,question,id);}
function explorationMode(mode){const x=current();explorationState(x).mode=mode;render();explorationRestoreCanvas();}
function explorationNew(event){event.preventDefault();const x=current();try{const e=HEXP.create(x,Object.fromEntries(new FormData(event.target)));explorationSave(x,'anticipate',e);}catch(err){alert(err.message);}}
function explorationSetScope(event){event.preventDefault();const x=current(),e=explorationCurrent(x);try{HEXP.setScope(x,e,Object.fromEntries(new FormData(event.target)));explorationSave(x,'anticipate',e);}catch(err){alert(err.message);}}
function explorationScopeChanged(form){
 const x=current(),b=BIA.find(x.behaviors,form.elements.behaviorId.value);
 form.elements.audienceId.innerHTML=b?biaOptions(BIA.arr(x.audiences).filter(a=>BIA.audienceRefs(x,b,true).includes(String(a.id))),'Todas o por definir',form.elements.audienceId.value):biaOptions([],'Por definir');
 form.elements.indicatorId.innerHTML=b?biaOptions(BIA.arr(x.indicators).filter(k=>BIA.behaviorRefs(x,k,true).includes(String(k.id))),'Por definir',form.elements.indicatorId.value):biaOptions([],'Por definir');
}
function explorationScopeFields(x,e){
 const s=e?.scope||{},b=BIA.find(x.behaviors,s.behaviorId);
 return '<div class="grid"><label>Comportamiento<select name="behaviorId" onchange="explorationScopeChanged(this.form)">'+biaOptions(BIA.arr(x.behaviors),'Por definir',s.behaviorId)+'</select></label><label>Audiencia<select name="audienceId">'+biaOptions(b?BIA.arr(x.audiences).filter(a=>BIA.audienceRefs(x,b,true).includes(String(a.id))):[],'Todas o por definir',s.audienceId)+'</select></label><label>Indicador<select name="indicatorId">'+biaOptions(b?BIA.arr(x.indicators).filter(k=>BIA.behaviorRefs(x,k,true).includes(String(k.id))):[],'Por definir',s.indicatorId)+'</select></label></div>';
}
// A suggestion is not an observed effect. Only unique, explicitly named records are inherited.
function explorationContextScope(x,e){
 const sc={...(e.scope||{})},norm=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
 const text=norm([e.title,e.hypothesis,e.origin?.rationale,e.origin?.validation,...(e.origin?.evidence||[]).map(v=>v.label)].join(' '));
 const mentioned=rows=>{const hits=rows.filter(r=>{const n=norm(BIA.name(r));return n.length>2&&(' '+text+' ').includes(' '+n+' ');});return hits.length===1?String(hits[0].id):'';};
 const behaviors=BIA.arr(x.behaviors),audiences=BIA.arr(x.audiences),indicators=BIA.arr(x.indicators);
 if(!sc.behaviorId)sc.behaviorId=mentioned(behaviors)||(behaviors.length===1?String(behaviors[0].id):'');
 const b=BIA.find(behaviors,sc.behaviorId);
 if(b&&!sc.audienceId){const allowed=audiences.filter(a=>BIA.audienceRefs(x,b,true).includes(String(a.id)));sc.audienceId=mentioned(allowed)||(allowed.length===1?String(allowed[0].id):'');}
 if(b&&!sc.indicatorId)sc.indicatorId=mentioned(indicators.filter(k=>BIA.behaviorRefs(x,k,true).includes(String(k.id))));
 return sc;
}
function explorationScenarioPlan(x,e){
 const actions=HEXP.activity(x,e).actions,action=actions.length===1?actions[0]:null;
 const text=[e.title,e.hypothesis,e.origin?.rationale,action?.name].join(' ').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 const rules=[
  {id:'training',pattern:/\b(guias?|capacitacion|formacion|aprendizaje|conocimiento|habilidades?|entrenamiento|instrucciones?|tutor|comprension|saber)\b/,name:'Facilitar el aprendizaje y la comprensión',reason:'Capacidad: probar si una ayuda para realizar el comportamiento modifica la adopción.'},
  {id:'friction',pattern:/\b(fricciones?|obstaculos?|demoras?|acceso|disponibilidad|tiempo|recursos?|simplificar|permisos?|herramientas?)\b/,name:'Reducir obstáculos del entorno',reason:'Oportunidad: probar si cambiar las condiciones facilita el comportamiento.'},
  {id:'incentives',pattern:/\b(motivacion|incentivos?|recompensas?|reconocimiento|interes|beneficios?|confianza|actitud|intencion|resistencia)\b/,name:'Reforzar la motivación',reason:'Motivación: probar si una palanca motivacional modifica la adopción.'},
  {id:'ambassadors',pattern:/\b(influencia|referentes?|lideres?|embajadores?|pares|normas? sociales|redes?|contagio)\b/,name:'Activar referentes e influencia social',reason:'Influencia: probar si activar referentes modifica la adopción.'}
 ];
 const matches=rules.filter(r=>r.pattern.test(text));
 const title=action?BIA.name(action):/\bguias?\b/.test(text)?'Crear o facilitar el uso de una guía':matches.length===1?matches[0].name:e.title;
 return {title:String(title).slice(0,160),candidates:matches.map(({id,name,reason})=>({id,name,reason})),actionId:action?.id||'',detail:e.hypothesis||e.title};
}
function explorationMethod(method){
 const x=current(),e=explorationCurrent(x),s=explorationState(x);if(!e)return;
 if(method==='simulation'){
  const sc=explorationContextScope(x,e),plan=explorationScenarioPlan(x,e);
  const bi=BIA.arr(x.behaviors).findIndex(b=>String(b.id)===sc.behaviorId);
  if(e.scope?.behaviorId&&bi<0)return alert('El comportamiento vinculado ya no está disponible.');
  const prior=BIA.arr(x.modelRuns).filter(r=>r.explorationId===e.id&&r.settings).at(-1);
  // Start from this hypothesis's own last run, never another exploration's settings.
  const initialScenario=plan.candidates.length===1?plan.candidates[0].id:'';
  x.abmSettings=prior?{...prior.settings}:{behaviorIndex:bi,scenario:initialScenario};
  if(!x.abmSettings.intervention?.ref)x.abmSettings.intervention={ref:'hypothesis:'+e.id,name:plan.title,scenario:x.abmSettings.scenario};
  if(sc.behaviorId)x.abmSettings.behaviorIndex=bi;
  const activeIndex=x.abmSettings.behaviorIndex,behavior=x.behaviors?.[activeIndex];
  if(behavior){
   const key=abmV2BehaviorKey(behavior,activeIndex);
   (x.abmAudienceSelection||={})[key]=sc.audienceId?[sc.audienceId]:prior?.settings?.selectedAudienceIds||[];
  }
  s.simulation=e.id;s.expanded=false;s.design='';go('Simulación de agentes');return;
 }
 if(method==='observation'){s.node='observation';s.mode='observation';render();explorationRestoreCanvas();return;}
 if(method==='experiment'||method==='trial'){
  s.draft={ [method]:e.id };s.design=method;s.mode='';s.expanded=false;intelGuideState(x).advanced=false;biaOpen=method==='trial'?'causal':'experiments';render();
  document.querySelector('[data-exploration-design]')?.scrollIntoView?.({block:'start'});return;
 }
}
function explorationDesignWorkspace(x){
 const s=explorationState(x),method=s.design,e=explorationDraft(x,method);
 if(!e||!['experiment','trial'].includes(method))return '';
 const c=BIA.catalog(x),sc=explorationContextScope(x,e),plan=explorationScenarioPlan(x,e);
 const isTrial=method==='trial',linked=HEXP.activity(x,e).actions;
 return '<div class="hcx-intel intel-guide" data-exploration-design>'+hcxHero('Motor causal',x,'','RDAIM · ANÁLISIS','◇')+
 '<div class="flex">'+explorationSelectBtn(e,'anticipate','← Volver al laboratorio')+'</div>'+
 '<section class="panel"><h2>'+(isTrial?'Diseñar prueba con comparador':'Diseñar experimento')+'</h2><p><strong>Hipótesis vinculada:</strong> '+safe(e.title)+'</p>'+explorationOrigin(e)+
 '<p class="muted">'+(isTrial?'Compara grupos de audiencias independientes con asignación aleatoria.':'Planifica una comparación antes y después. No identifica causalidad por sí sola.')+'</p></section>'+
 '<section class="panel">'+(isTrial&&e.scope?.audienceId?'<p class="notice">Esta exploración está vinculada a una sola audiencia. El comparador aleatorizado requiere audiencias independientes y una exploración sin una audiencia específica.</p>'+explorationBtn('Diseñar experimento descriptivo','explorationMethod(\'experiment\')','',true):isTrial?biaMlTrialForm(x,c):biaExperimentForm(x,c))+'</section>'+
 (!isTrial?'<details class="hcx-fold"><summary><strong>Preparar intervención como borrador</strong></summary><div class="hcx-fold-content"><p class="muted">Si la intervención todavía no existe, prepárala aquí y vuelve al diseño. No se ejecutará automáticamente.</p><form onsubmit="explorationPrepareAction(event)"><label>Intervención<input required name="name" maxlength="180" value="'+safe(plan.title)+'"></label>'+explorationScopeFields(x,{scope:sc})+'<button class="primary">Guardar borrador</button></form></div></details>':'')+
 (linked.length?'<section class="panel"><h3>Intervenciones vinculadas</h3>'+linked.map(a=>'<p>'+safe(BIA.name(a))+'</p>').join('')+'</section>':'')+'</div>';
}
function explorationCancelDraft(method){const x=current();delete explorationState(x).draft[method];explorationState(x).design='';render();}
function explorationBeforeExperiment(x,v,method){return HEXP.check(x,v.explorationId,v,method);}
function explorationLinkedExperiment(x,e,record,method){if(!e)return;record.explorationId=e.id;delete explorationState(x).draft[method];explorationState(x).design='';explorationState(x).selected=e.id;intelGuideState(x).question='act';intelGuideState(x).advanced=false;}
function explorationExperimentPrefill(x,method){const e=explorationDraft(x,method);return e?{...e,scope:explorationContextScope(x,e)}:undefined;}
function explorationOpenContrast(id){
 const x=current(),e=explorationCurrent(x);if(!e||!HEXP.activity(x,e).experiments.some(v=>v.id===id))return;
 const s=explorationState(x);s.contrast=id;intelGuideState(x).question='learn';intelGuideState(x).advanced=true;biaOpen='adaptation';render();document.querySelector('[data-bia-section="adaptation"]')?.scrollIntoView?.({block:'start'});
}
function explorationContrastPrefill(x){return explorationState(x).contrast||'';}
function explorationSimulationContext(x){return HEXP.get(x,explorationState(x).simulation);}
function explorationDetachSimulation(){explorationState(current()).simulation='';render();}
function explorationSimulationBanner(x){
 const e=explorationSimulationContext(x);if(!e)return '';
 const sc=explorationContextScope(x,e),b=BIA.find(x.behaviors,sc.behaviorId),u=BIA.find(x.audiences,sc.audienceId),k=BIA.find(x.indicators,sc.indicatorId);
 const scope=[b?'Comportamiento: '+BIA.name(b):'',u?'Audiencia: '+BIA.name(u):'',k?'Indicador de referencia: '+BIA.name(k):''].filter(Boolean).join(' · ');
 return '<section class="panel hexp-sim-banner"><div><small class="muted">Exploración vinculada · resultado simulado</small><h3>'+safe(e.title)+'</h3><p class="muted">'+safe(e.hypothesis||e.title)+'<br><strong>Cómo contrastar:</strong> '+safe(e.origin.validation||'Ajusta los supuestos del modelo; no se comprobará automáticamente la hipótesis.')+'</p>'+(scope?'<p>'+safe(scope)+'</p>':'')+(k?'<p class="muted">El modelo simula adopción; el indicador vinculado es una referencia para contrastar después, no una predicción de su valor.</p>':'')+'</div><div class="flex"><button class="secondary" type="button" onclick="explorationSelect(this.dataset.exploration,\'anticipate\')" data-exploration="'+safe(e.id)+'">Volver a la exploración ↗</button><button class="secondary" type="button" onclick="explorationDetachSimulation()">Desvincular</button></div></section>';
}
function explorationSimulationBefore(x,behavior,selected){
 const e=explorationSimulationContext(x);if(!e)return null;
 return HEXP.check(x,e.id,{behaviorId:behavior?.id,audienceIds:selected.map(a=>a.id)},'simulation');
}
function explorationSimulationAttach(x,e,run){if(e)HEXP.attachRun(x,e,run);}
function explorationPrepareAction(event){event.preventDefault();const x=current(),e=explorationCurrent(x);try{HEXP.prepareAction(x,e,Object.fromEntries(new FormData(event.target)));if(explorationState(x).design){save();render();}else explorationSave(x,'anticipate',e);}catch(err){alert(err.message);}}
function explorationPlanObservation(event){event.preventDefault();const x=current(),e=explorationCurrent(x);try{HEXP.planObservation(x,e,Object.fromEntries(new FormData(event.target)));explorationSave(x,'act',e);}catch(err){alert(err.message);}}
function explorationRecordObservation(event){event.preventDefault();const x=current(),e=explorationCurrent(x),v=Object.fromEntries(new FormData(event.target));try{HEXP.recordObservation(x,e,v.observationId,v);explorationSave(x,'learn',e);}catch(err){alert(err.message);}}
function explorationReview(event){event.preventDefault();const x=current(),e=explorationCurrent(x);try{HEXP.review(x,e,Object.fromEntries(new FormData(event.target)));explorationSave(x,'learn',e);}catch(err){alert(err.message);}}
function explorationBtn(label,handler,attrs='',primary=false){return '<button type="button" class="'+(primary?'primary':'secondary')+'" '+attrs+' onclick="'+handler+'">'+safe(label)+'</button>';}
function explorationSelectBtn(e,question,label){return explorationBtn(label,'explorationSelect(this.dataset.exploration,\''+question+'\')','data-exploration="'+safe(e.id)+'"');}
function explorationHeader(e){return '<small class="muted">'+safe(e.origin.kind)+'</small><h3>'+safe(e.title)+'</h3>';}
function explorationOrigin(e){return '<details class="hcx-ai-result-extra"><summary>Origen y evidencia de la exploración</summary><div class="hcx-result-body">'+(e.hypothesis?'<p><b>Hipótesis o supuesto:</b> '+safe(e.hypothesis)+'</p>':'')+(e.origin.rationale?'<p><b>Qué la sugiere:</b> '+safe(e.origin.rationale)+'</p>':'')+(e.origin.validation?'<p><b>Cómo contrastarla:</b> '+safe(e.origin.validation)+'</p>':'')+(e.origin.limit?'<p><b>Límite:</b> '+safe(e.origin.limit)+'</p>':'')+e.origin.evidence.map(v=>'<p><b>'+safe(v.source)+'</b> · '+safe(v.label)+'<br><small>'+safe(v.detail)+'</small></p>').join('')+'</div></details>';}
function explorationActivities(x,e,kind,filter='all'){
 const a=HEXP.activity(x,e);
 const simNames={friction:'Reducir fricciones',training:'Formación',incentives:'Incentivos',ambassadors:'Embajadores'};
 const rows=(filter==='all'||filter==='simulation'?a.simulations:[]).map(r=>'<article class="hexp-item"><small>Simulación · supuesto del modelo</small><strong>'+safe(simNames[r.scenario]||r.scenario)+'</strong><p>'+safe(r.behavior)+' · '+safe(r.periods)+' periodos'+(r.meanDifference!==null?' · Diferencia simulada: '+safe((r.meanDifference*100).toFixed(1))+' puntos porcentuales':'')+'</p><small>'+safe(String(r.at).slice(0,10))+' · No es evidencia observada.</small></article>');
 for(const d of (filter==='all'||filter==='experiment'||filter==='observed'?a.actions:[]))rows.push('<article class="hexp-item"><small>Intervención · '+safe(d.status||'Pendiente')+'</small><strong>'+safe(d.name)+'</strong>'+explorationBtn('Abrir intervenciones ↗','go(\'Intervenciones\')')+'</article>');
 for(const p of (filter==='all'||filter==='observation'||filter==='observed'?a.plans:[]))rows.push('<article class="hexp-item"><small>Observación · '+(p.result?'Registrada':'Planificada')+'</small><strong>'+safe(p.question)+'</strong><p>'+safe(p.start)+' → '+safe(p.end)+' · '+safe(p.method)+'</p>'+(p.result?'<p>'+safe(p.result.result)+'</p><small>Fuente: '+safe(p.result.source)+' · Límite: '+safe(p.result.limits)+'</small>':kind==='learn'?'<form onsubmit="explorationRecordObservation(event)"><input type="hidden" name="observationId" value="'+safe(p.id)+'"><label>Fecha observada<input type="date" name="date" required min="'+safe(p.start)+'" max="'+safe(p.end)+'"></label><label>Qué ocurrió<textarea required maxlength="2000" name="result"></textarea></label><label>Fuente verificable<input required name="source" maxlength="500"></label><label>Límites o factores alternativos<textarea required name="limits" maxlength="1000"></textarea></label><button class="primary">Registrar observación</button></form>':'')+'</article>');
 for(const t of (filter==='all'||filter==='experiment'||filter==='observed'?a.experiments:[])){const result=a.contrasts.find(o=>o.experimentId===t.id);rows.push('<article class="hexp-item"><small>Prueba de intervención · '+(result?'Con contraste':'Planificada')+'</small><strong>'+safe(t.name)+'</strong><p>'+safe(t.intervention)+' · '+safe(t.audience)+' · '+safe(t.start)+' → '+safe(t.end)+'</p>'+(result?'<p>'+safe(result.baseline)+' → '+safe(result.observed)+' '+safe(result.unit)+' · '+safe(result.learning)+'</p><small>Fuente: '+safe(result.source)+' · Comparación descriptiva</small>':kind==='learn'?explorationBtn('Registrar resultado','explorationOpenContrast(this.dataset.test)','data-test="'+safe(t.id)+'"'):'')+'</article>');}
 for(const t of (filter==='all'||filter==='experiment'||filter==='observed'?a.trials:[])){const effect=BIA_ML.trialEffect(t);rows.push('<article class="hexp-item"><small>Prueba con comparador · '+(effect.status==='complete'?'Con resultados':'Planificada')+'</small><strong>'+safe(t.name)+'</strong><p>'+safe(t.start)+' → '+safe(t.end)+' · '+(effect.status==='complete'?'Diferencia de cambios: '+safe(effect.effect)+' '+safe(t.unit)+' · p: '+safe(effect.p):safe(effect.observed)+'/'+safe(effect.total)+' resultados')+'</p>'+intelGuideAdvancedButton('causal','Consultar prueba y resultados')+'</article>');}
 return rows.length?'<div class="hexp-activities">'+rows.join('')+'</div>':'<p class="muted">Todavía no hay simulaciones, observaciones o pruebas asociadas.</p>';
}
// The visual circuit reads the original exploration records; it never creates evidence or changes their status.
const HEXP_CANVAS_NODES={
 origin:{label:'Origen',icon:'bulb',color:'purple',x:82,y:202},
 simulation:{label:'Simular',icon:'wave',color:'blue',x:273,y:82},
 observation:{label:'Observar',icon:'eye',color:'teal',x:273,y:202},
 experiment:{label:'Experimentar',icon:'flask',color:'gold',x:273,y:322},
 modeled:{label:'Escenarios',icon:'curve',color:'blue',x:475,y:110},
 observed:{label:'Evidencia',icon:'chart',color:'teal',x:475,y:262},
 learning:{label:'Aprendizaje',icon:'star',color:'green',x:665,y:202}
};
const HEXP_CANVAS_ICONS={
 bulb:'<path d="M9 18h6m-5 3h4M8 15c-5-4-3-11 4-11s9 7 4 11v3H8z"/>',
 wave:'<path d="M3 18 9 9l5 5 7-10m-6 0h6v6"/>',
 eye:'<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
 flask:'<path d="M9 3h6M10 3v7l-6 9a1.5 1.5 0 0 0 1.5 2h13a1.5 1.5 0 0 0 1.5-2l-6-9V3M7 15h10"/>',
 curve:'<path d="M3 19V4m0 15h18M6 16c6 0 4-8 8-8s4-4 7-4" stroke-dasharray="3 2"/>',
 chart:'<path d="M3 3v18h18M7 17v-5m5 5V7m5 10v-8"/>',
 star:'<path d="m12 2 2.8 6.7 7.2.6-5.5 4.7 1.7 7L12 17.1 5.8 21l1.7-7L2 9.3l7.2-.6z"/>'
};
function explorationCanvasStatus(x,e){
 const a=HEXP.activity(x,e),modeled=a.simulations.length,empirical=HEXP.empirical(x,e).length,
  observed=a.observations.length,planned=a.plans.length,experiments=a.experiments.length+a.trials.length,
  reviewed=e.reviews?.length||0;
 return {
  origin:{text:e.hypothesis?'Hipótesis':'Exploración',lit:true},
  simulation:{text:modeled?modeled+' escenario'+(modeled===1?'':'s'):'Sin simular',lit:!!modeled},
  observation:{text:observed?observed+' registrada'+(observed===1?'':'s'):planned?planned+' planificada'+(planned===1?'':'s'):'Por planear',lit:!!planned},
  experiment:{text:experiments?experiments+' prueba'+(experiments===1?'':'s')+' vinculada'+(experiments===1?'':'s'):'Por diseñar',lit:!!experiments},
  modeled:{text:modeled?modeled+' resultado'+(modeled===1?'':'s')+' simulado'+(modeled===1?'':'s'):'Sin resultados',lit:!!modeled},
  observed:{text:empirical?empirical+' registro'+(empirical===1?'':'s')+' observado'+(empirical===1?'':'s'):'Sin evidencia observada',lit:!!empirical},
  learning:{text:reviewed?HEXP.status(x,e):'Sin revisión',lit:!!reviewed},
  observedFromObservation:!!observed,observedFromExperiment:!!(a.contrasts.length||a.trials.some(t=>BIA_ML.trialEffect(t).status==='complete'))
 };
}
function explorationFitInitial(){
 const x=current(),s=x&&explorationState(x);if(!s||s.fitted)return;
 const button=document.querySelector?.('.hexp-lab [data-exploration-center]');
 const viewport=button?.closest?.('.hexp-lab')?.querySelector?.('[data-exploration-viewport]');
 if(viewport?.clientWidth>0)explorationZoom(button,0);
}
function explorationRestoreCanvas(){
 const x=current(),s=x&&explorationState(x),v=document.querySelector?.('.hexp-lab [data-exploration-viewport]');
 if(v&&s){v.scrollLeft=s.panX;v.scrollTop=s.panY;}
}
function explorationFocusNode(key){
 const x=current(),s=explorationState(x);if(!HEXP_CANVAS_NODES[key]||!explorationCurrent(x))return;
 s.node=key;s.mode='';
 const lab=document.querySelector?.('.hexp-lab'),panel=lab?.querySelector?.('.hexp-workbench');
 if(panel){
  panel.outerHTML=explorationWorkbench(x,explorationCurrent(x),s);
  for(const button of lab.querySelectorAll('[data-exploration-node]'))button.setAttribute('aria-pressed',String(button.dataset.explorationNode===key));
 }else{render();explorationRestoreCanvas();}
 document.querySelector?.('.hexp-lab [data-exploration-node="'+key+'"]')?.focus?.({preventScroll:true});
}
function explorationRememberPan(v){const s=explorationState(current());s.panX=v.scrollLeft;s.panY=v.scrollTop;}
function explorationZoom(button,delta){
 const s=explorationState(current()),box=button.closest('.hexp-lab'),viewport=box.querySelector('[data-exploration-viewport]');
 const zoom=delta===0?Math.max(.55,Math.min(1,viewport.clientWidth/744)):Math.max(.55,Math.min(1.65,s.zoom+delta));
 s.zoom=Math.round(zoom*100)/100;s.fitted=true;const inner=box.querySelector('[data-exploration-size]');
 inner.style.width=(744*s.zoom)+'px';inner.style.height=(402*s.zoom)+'px';
 box.querySelector('[data-exploration-chain]').style.transform='scale('+s.zoom+')';
 box.querySelector('[data-exploration-zoom]').textContent=Math.round(s.zoom*100)+'%';
 if(delta===0){viewport.scrollLeft=0;viewport.scrollTop=0;}
}
let explorationPan=null;
function explorationPanStart(event,viewport){
 if(event.button!==0||event.pointerType==='touch'||event.target.closest?.('button'))return;
 explorationPan={viewport,pointer:event.pointerId,x:event.clientX,y:event.clientY,left:viewport.scrollLeft,top:viewport.scrollTop};
 viewport.setPointerCapture?.(event.pointerId);viewport.classList.add('is-panning');event.preventDefault();
}
function explorationPanMove(event,viewport){
 const p=explorationPan;if(!p||p.viewport!==viewport||p.pointer!==event.pointerId)return;
 viewport.scrollLeft=p.left-(event.clientX-p.x);viewport.scrollTop=p.top-(event.clientY-p.y);
}
function explorationPanEnd(event,viewport){
 if(explorationPan?.viewport!==viewport)return;
 explorationPan=null;viewport.classList.remove('is-panning');
 if(viewport.hasPointerCapture?.(event.pointerId))viewport.releasePointerCapture(event.pointerId);
}
function explorationExpand(){
 const s=explorationState(current());s.expanded=!s.expanded;
 const lab=document.querySelector?.('.hexp-lab'),button=lab?.querySelector?.('[data-exploration-expand]');
 if(button){
  lab.classList.toggle('is-expanded',s.expanded);button.textContent=s.expanded?'Salir de vista ampliada':'Ampliar lienzo';button.setAttribute('aria-expanded',String(s.expanded));button.focus?.({preventScroll:true});
 }else{render();explorationRestoreCanvas();}

}
function explorationCanvas(x,e,s){
 const a=explorationCanvasStatus(x,e),link=(path,lit,tone)=>'<path class="hexp-wire '+(lit?'is-lit ':'')+'wire-'+tone+'" d="'+path+'"/>';
 // Independent paths stay separate. Modeled results are not observed evidence.
 const links=link('M112 202 H152 Q172 202 172 182 V102 Q172 82 192 82 H243',a.simulation.lit,'blue')+
 link('M112 202 H243',a.observation.lit,'teal')+
 link('M112 202 H152 Q172 202 172 222 V302 Q172 322 192 322 H243',a.experiment.lit,'gold')+
 link('M303 82 H372 Q402 82 402 110 H445',a.modeled.lit,'blue')+
 link('M303 202 H376 Q402 202 402 232 V242 Q402 262 425 262 H445',a.observedFromObservation,'teal')+
 link('M303 322 H376 Q402 322 402 292 V282 Q402 262 425 262 H445',a.observedFromExperiment,'gold')+
 link('M505 110 H560 Q585 110 585 135 V182 Q585 202 610 202 H635',a.modeled.lit&&a.learning.lit,'blue')+
 link('M505 262 H560 Q585 262 585 237 V222 Q585 202 610 202 H635',a.observed.lit&&a.learning.lit,'green');
 const nodes=Object.entries(HEXP_CANVAS_NODES).map(([id,n])=>{
  const label=id==='origin'?(e.hypothesis?'Hipótesis':'Situación'):n.label;
  return '<button type="button" class="hexp-node node-'+n.color+(a[id].lit?' is-lit':'')+'" style="left:'+n.x+'px;top:'+n.y+'px" data-exploration-node="'+id+'" aria-pressed="'+(s.node===id)+'" onclick="explorationFocusNode(this.dataset.explorationNode)"><span class="hexp-node-ring"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+HEXP_CANVAS_ICONS[n.icon]+'</svg></span><strong>'+label+'</strong><small>'+safe(a[id].text)+'</small></button>';
 }).join('');
 return '<div class="hexp-canvas"><div class="hexp-canvas-bar"><span><i></i> Cadena de exploración</span><div class="hexp-zoom-controls"><button type="button" class="secondary" aria-label="Alejar lienzo" onclick="explorationZoom(this,-.15)">−</button><span data-exploration-zoom>'+Math.round(s.zoom*100)+'%</span><button type="button" class="secondary" aria-label="Acercar lienzo" onclick="explorationZoom(this,.15)">+</button><button type="button" class="secondary" data-exploration-center onclick="explorationZoom(this,0)">Centrar</button></div></div>'+
 '<div class="hexp-viewport" data-exploration-viewport tabindex="0" role="region" aria-label="Lienzo desplazable de la exploración" onscroll="explorationRememberPan(this)" onpointerdown="explorationPanStart(event,this)" onpointermove="explorationPanMove(event,this)" onpointerup="explorationPanEnd(event,this)" onpointercancel="explorationPanEnd(event,this)" onlostpointercapture="explorationPanEnd(event,this)"><div class="hexp-canvas-size" data-exploration-size style="width:'+744*s.zoom+'px;height:'+402*s.zoom+'px"><div class="hexp-chain" data-exploration-chain style="transform:scale('+s.zoom+')"><svg class="hexp-wires" width="744" height="402" viewBox="0 0 744 402" aria-hidden="true">'+links+'</svg>'+nodes+'</div></div></div>'+
 '<div class="hexp-canvas-legend"><span><i class="hexp-model-key"></i> Resultados simulados</span><span><i class="hexp-observed-key"></i> Evidencia observada</span><span>Selecciona un nodo para trabajar.</span></div></div>';
}
function explorationWorkbench(x,e,s){
 const a=HEXP.activity(x,e),locked=a.actions.length||a.simulations.length||a.plans.length||a.experiments.length||a.trials.length;
 const scopeForm=!locked?'<details class="hcx-ai-result-extra"><summary>Definir comportamiento, audiencia e indicador</summary><form onsubmit="explorationSetScope(event)">'+explorationScopeFields(x,e)+'<button class="secondary">Guardar ámbito</button></form></details>':'<p class="muted">Ámbito registrado: '+safe(BIA.find(x.behaviors,e.scope.behaviorId)?.name||'Por definir')+' · '+safe(BIA.find(x.audiences,e.scope.audienceId)?.name||'Sin audiencia específica')+' · '+safe(BIA.find(x.indicators,e.scope.indicatorId)?.name||'Sin indicador específico')+'</p>';
 const actionForm=s.mode==='action'?'<form class="hexp-form" onsubmit="explorationPrepareAction(event)"><h4>Preparar intervención como borrador</h4><label>Intervención que queremos probar<input name="name" required maxlength="180" placeholder="Ej. Crear guía de consulta"></label>'+explorationScopeFields(x,e)+'<p class="muted">Se guarda en Intervenciones sin ejecutar ni programar envíos.</p><div class="flex"><button class="primary">Guardar borrador</button>'+explorationBtn('Cancelar','explorationMode(\'\')')+'</div></form>':'';
 const plan=s.mode==='observation'?'<form class="hexp-form" onsubmit="explorationPlanObservation(event)"><h4>Planear observación</h4><label>Qué necesitamos observar<textarea name="question" required maxlength="1500">'+safe(e.origin.validation||e.hypothesis||e.title)+'</textarea></label><label>Cómo lo observaremos<input required name="method" maxlength="500" placeholder="Método y fuente prevista"></label><div class="grid"><label>Inicio<input required type="date" name="start" min="'+BIA.today()+'"></label><label>Fin<input required type="date" name="end" min="'+BIA.today()+'"></label></div><div class="flex"><button class="primary">Guardar observación planificada</button>'+explorationBtn('Cancelar','explorationMode(\'\')')+'</div></form>':'';
 let panel='';
 switch(s.node){
  case 'simulation':panel='<h3>Simular escenarios</h3><p class="muted">Compara posibilidades con el modelo de agentes. Los resultados dependen de los supuestos.</p>'+explorationBtn('Simular escenario ↗','explorationMethod(\'simulation\')','',true)+explorationActivities(x,e,'anticipate','simulation');break;
  case 'observation':panel='<h3>Planear observación</h3><p class="muted">Observa la situación real y registra la fuente y sus límites.</p>'+explorationBtn('Planear observación','explorationMethod(\'observation\')','',true)+plan+explorationActivities(x,e,'anticipate','observation');break;
  case 'experiment':panel='<h3>Experimentar</h3><p class="muted">Define una intervención y una comparación apropiada para contrastar la hipótesis.</p><div class="hexp-methods">'+explorationBtn('Diseñar experimento ↗','explorationMethod(\'experiment\')','',true)+explorationBtn('Diseñar prueba con comparador ↗','explorationMethod(\'trial\')')+explorationBtn('Preparar intervención como borrador','explorationMode(\'action\')')+'</div>'+actionForm+explorationActivities(x,e,'anticipate','experiment')+explorationSelectBtn(e,'act','¿Qué podemos hacer? ↗');break;
  case 'modeled':panel='<h3>Resultados simulados</h3><p class="muted">No son evidencia observada ni validan por sí solos una hipótesis.</p>'+explorationActivities(x,e,'anticipate','simulation');break;
  case 'observed':panel='<h3>Evidencia observada</h3><p class="muted">Revisa observaciones y pruebas vinculadas. Los resultados descriptivos no prueban causalidad.</p>'+explorationActivities(x,e,'anticipate','observed')+explorationSelectBtn(e,'learn','Registrar o revisar resultados ↗');break;
  case 'learning':{const review=e.reviews?.at(-1);panel='<h3>Aprendizaje de la exploración</h3>'+(review?'<article class="hexp-item"><strong>'+safe(review.learning)+'</strong><p>'+safe(review.limit)+'</p><small>'+safe(HEXP.status(x,e))+'</small></article>':'<p class="muted">No se ha registrado una revisión de esta exploración.</p>')+explorationSelectBtn(e,'learn','¿Qué hemos aprendido? ↗');break;}
  default:panel='<h3>Origen y contexto</h3>'+explorationOrigin(e)+scopeForm+'<p class="muted">Selecciona el método de exploración que corresponda. Puedes combinar métodos sin un orden obligatorio.</p>';
 }
 return '<aside class="hexp-workbench" aria-label="Panel de trabajo de la exploración">'+panel+'</aside>';
}
function explorationPortfolio(x){
 const all=HEXP.all(x),s=explorationState(x);
 if(!HEXP.get(x,s.selected)&&all.length){s.selected=all[0].id;s.node='origin';}
 const e=explorationCurrent(x);
 const cards=all.map(v=>'<button type="button" class="hexp-case'+(e?.id===v.id?' is-active':'')+'" data-exploration="'+safe(v.id)+'" aria-pressed="'+(e?.id===v.id)+'" onclick="explorationSelect(this.dataset.exploration)"><span class="hexp-case-dot"></span><span><strong>'+safe(v.title)+'</strong><small>'+safe(HEXP.status(x,v))+'</small></span></button>').join('');
 const newForm=s.mode==='new'?'<form class="hexp-form" onsubmit="explorationNew(event)"><label>¿Qué quieres explorar?<input required maxlength="500" name="title" placeholder="Pregunta, situación o decisión"></label><label>Hipótesis o supuesto (opcional)<textarea name="hypothesis" maxlength="4000"></textarea></label>'+explorationScopeFields(x,null)+'<div class="flex"><button class="primary">Guardar exploración</button>'+explorationBtn('Cancelar','explorationMode(\'\')')+'</div></form>':'';
 const workspace=e?'<div class="hexp-lab-body"><div class="hexp-cases" aria-label="Exploraciones de la iniciativa">'+cards+'</div><div class="hexp-case-heading"><div><small>'+safe(e.origin.kind)+'</small><h3>'+safe(e.title)+'</h3></div><span class="hexp-case-status">'+safe(HEXP.status(x,e))+'</span></div><div class="hexp-lab-workspace">'+explorationCanvas(x,e,s)+explorationWorkbench(x,e,s)+'</div></div>':'<p class="hexp-lab-empty">Aún no hay exploraciones. Crea una o trae una hipótesis desde la interpretación.</p>';
 return '<section class="intel-guide-panel hexp hexp-lab'+(s.expanded?' is-expanded':'')+'" aria-label="Laboratorio de exploración" onkeydown="if(event.key===\'Escape\'&&this.classList.contains(\'is-expanded\')){event.stopPropagation();explorationExpand()}"><header class="hexp-head"><div><h2><span class="hexp-lab-symbol" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+HEXP_CANVAS_ICONS.flask+'</svg></span>Laboratorio de exploración</h2><p class="muted">Investiga hipótesis, escenarios y situaciones de la iniciativa.</p></div><div class="hexp-lab-actions">'+explorationBtn('+ Nueva exploración','explorationMode(\'new\')','',true)+(e?explorationBtn(s.expanded?'Salir de vista ampliada':'Ampliar lienzo','explorationExpand()','data-exploration-expand aria-expanded="'+s.expanded+'"'):'')+'</div></header>'+newForm+workspace+'</section>';
}
function explorationActPanel(x){
 const e=explorationCurrent(x);if(!e)return '';
 return '<section class="intel-guide-panel hexp">'+explorationHeader(e)+'<p class="muted">Revisa las actividades planificadas. Las intervenciones no se ejecutan automáticamente.</p>'+explorationActivities(x,e,'act')+'<div class="flex">'+explorationBtn('Abrir intervenciones ↗','go(\'Intervenciones\')')+explorationSelectBtn(e,'learn','Registrar y revisar resultados ↗')+explorationSelectBtn(e,'anticipate','Volver a exploración')+'</div></section>';
}
function explorationLearnPanel(x){
 const all=HEXP.all(x),e=explorationCurrent(x);
 if(!all.length)return '';
 let detail='';
 if(e){
  const review=e.reviews?.at(-1),a=HEXP.activity(x,e),hasObserved=HEXP.empirical(x,e).length,canReview=hasObserved||a.simulations.length;
  const outcomes={exploratory:'Lectura exploratoria',supported:'Respaldada en el contexto observado','not-supported':'No respaldada por los resultados',inconclusive:'Inconclusa'};
  detail='<section class="hexp-detail">'+explorationHeader(e)+explorationOrigin(e)+explorationActivities(x,e,'learn')+(review?'<article class="hexp-item"><small>Última revisión · '+safe(outcomes[review.assessment])+'</small><p>'+safe(review.learning)+'</p><small>Límite: '+safe(review.limit)+'</small></article>':'')+
   (canReview?'<details class="hcx-ai-result-extra"><summary>Registrar aprendizaje de esta exploración</summary><form onsubmit="explorationReview(event)"><label>Conclusión<select required name="assessment"><option value="exploratory">Lectura exploratoria</option>'+(hasObserved?'<option value="supported">Respaldada en el contexto observado</option><option value="not-supported">No respaldada por los resultados</option><option value="inconclusive">Inconclusa</option>':'')+'</select></label><label>Qué hemos aprendido<textarea required name="learning" maxlength="2000"></textarea></label><label>Límites y explicaciones alternativas<textarea required name="limit" maxlength="1000"></textarea></label><p class="muted">El logro de una meta no demuestra causalidad. La conclusión es tu lectura de la evidencia y no una validación automática.</p><button class="primary">Guardar aprendizaje</button></form></details>':'<p class="muted">Registra resultados antes de concluir.</p>')+explorationSelectBtn(e,'anticipate','Continuar exploración ↗')+'</section>';
 }
 return '<section class="intel-guide-panel hexp"><h2>Aprendizaje de las exploraciones</h2><div class="hexp-list">'+all.map(v=>'<article class="hexp-list-item '+(e?.id===v.id?'is-active':'')+'"><div><small>'+safe(HEXP.status(x,v))+'</small><strong>'+safe(v.title)+'</strong></div>'+explorationSelectBtn(v,'learn','Revisar ↗')+'</article>').join('')+'</div>'+detail+'</section>';
}

function explorationAIEvidenceRows(x){
 const rows=[];
 for(const e of HEXP.all(x)){
  const a=HEXP.activity(x,e),scope=e.scope||{};
  for(const p of a.observations)rows.push({id:p.id,explorationId:e.id,title:e.title,...scope,kind:'observación declarada',date:p.result.date,detail:p.result.result,source:p.result.source,limit:p.result.limits});
  for(const r of e.reviews||[])if(Array.isArray(r.evidenceIds)&&r.evidenceIds.length)rows.push({explorationId:e.id,title:e.title,...scope,kind:'interpretación humana de resultados',assessment:r.assessment,date:r.at,detail:r.learning,limit:r.limit,evidenceCount:r.evidenceIds.length});
 }
 return rows;
}
