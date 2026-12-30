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
function explorationState(x){if(!explorationSessions.has(x))explorationSessions.set(x,{selected:'',mode:'',draft:{},simulation:''});return explorationSessions.get(x);}
function explorationCurrent(x){return HEXP.get(x,explorationState(x).selected);}
function explorationDraft(x,method){return HEXP.get(x,explorationState(x).draft[method]);}
function explorationNavigate(x,question,id){const s=explorationState(x);if(id)s.selected=id;s.mode='';s.simulation='';intelGuideState(x).question=question;if(typeof page!=='undefined'&&page!=='Inteligencia integrada')go('Inteligencia integrada');else render();}
function explorationSave(x,question,e){save();explorationNavigate(x,question,e.id);}
function explorationFromAI(index){const x=current();try{const e=HEXP.fromAI(x,index);explorationSave(x,'anticipate',e);}catch(err){alert(err.message);}}
function explorationFromSignal(key){const x=current();try{const signal=BIA.decisions(x).find(s=>s.key===key);const e=HEXP.fromSignal(x,signal);explorationSave(x,'anticipate',e);}catch(err){alert(err.message);}}
function explorationSelect(id,question='anticipate'){const x=current();if(HEXP.get(x,id))explorationNavigate(x,question,id);}
function explorationMode(mode){const x=current();explorationState(x).mode=mode;render();}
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
function explorationMethod(method){
 const x=current(),e=explorationCurrent(x),s=explorationState(x);if(!e)return;
 if(method==='simulation'){
  const sc=e.scope||{};
  if(sc.behaviorId){
   const bi=BIA.arr(x.behaviors).findIndex(b=>String(b.id)===sc.behaviorId);
   if(bi<0)return alert('El comportamiento vinculado ya no está disponible.');
   x.abmSettings={...(x.abmSettings||{}),behaviorIndex:bi};
   if(sc.audienceId){const b=x.behaviors[bi];if(!BIA.audienceRefs(x,b,true).includes(sc.audienceId))return alert('La audiencia vinculada ya no está disponible.');
    (x.abmAudienceSelection||={})[abmV2BehaviorKey(b,bi)]=[sc.audienceId];}
  }
  s.simulation=e.id;go('Simulación de agentes');return;
 }
 if(method==='observation'){s.mode='observation';render();return;}
 if(method==='experiment'||method==='trial'){
  if(method==='trial'&&e.scope?.audienceId)return alert('Una prueba aleatorizada por audiencias requiere una exploración sin audiencia específica y audiencias independientes.');
  s.draft[method]=e.id;s.mode='';intelGuideState(x).advanced=true;biaOpen=method==='trial'?'causal':'experiments';render();
  const target=document.querySelector('[data-bia-section="'+biaOpen+'"]');target?.scrollIntoView?.({block:'start'});return;
 }
}
function explorationCancelDraft(method){const x=current();delete explorationState(x).draft[method];render();}
function explorationBeforeExperiment(x,v,method){return HEXP.check(x,v.explorationId,v,method);}
function explorationLinkedExperiment(x,e,record,method){if(!e)return;record.explorationId=e.id;delete explorationState(x).draft[method];explorationState(x).selected=e.id;intelGuideState(x).question='act';intelGuideState(x).advanced=false;}
function explorationExperimentPrefill(x,method){return explorationDraft(x,method);}
function explorationOpenContrast(id){
 const x=current(),e=explorationCurrent(x);if(!e||!HEXP.activity(x,e).experiments.some(v=>v.id===id))return;
 const s=explorationState(x);s.contrast=id;intelGuideState(x).question='learn';intelGuideState(x).advanced=true;biaOpen='adaptation';render();document.querySelector('[data-bia-section="adaptation"]')?.scrollIntoView?.({block:'start'});
}
function explorationContrastPrefill(x){return explorationState(x).contrast||'';}
function explorationSimulationContext(x){return HEXP.get(x,explorationState(x).simulation);}
function explorationDetachSimulation(){explorationState(current()).simulation='';render();}
function explorationSimulationBanner(x){
 const e=explorationSimulationContext(x);if(!e)return '';
 return '<section class="panel hexp-sim-banner"><div><small class="muted">Exploración vinculada · resultado simulado</small><h3>'+safe(e.title)+'</h3><p class="muted">'+safe(e.origin.validation||e.hypothesis||'Ajusta los supuestos del modelo; no se comprobará automáticamente la hipótesis.')+'</p></div><div class="flex"><button class="secondary" type="button" onclick="explorationSelect(this.dataset.exploration,\'anticipate\')" data-exploration="'+safe(e.id)+'">Volver a la exploración ↗</button><button class="secondary" type="button" onclick="explorationDetachSimulation()">Desvincular</button></div></section>';
}
function explorationSimulationBefore(x,behavior,selected){
 const e=explorationSimulationContext(x);if(!e)return null;
 return HEXP.check(x,e.id,{behaviorId:behavior?.id,audienceIds:selected.map(a=>a.id)},'simulation');
}
function explorationSimulationAttach(x,e,run){if(e)HEXP.attachRun(x,e,run);}
function explorationPrepareAction(event){event.preventDefault();const x=current(),e=explorationCurrent(x);try{HEXP.prepareAction(x,e,Object.fromEntries(new FormData(event.target)));explorationSave(x,'anticipate',e);}catch(err){alert(err.message);}}
function explorationPlanObservation(event){event.preventDefault();const x=current(),e=explorationCurrent(x);try{HEXP.planObservation(x,e,Object.fromEntries(new FormData(event.target)));explorationSave(x,'act',e);}catch(err){alert(err.message);}}
function explorationRecordObservation(event){event.preventDefault();const x=current(),e=explorationCurrent(x),v=Object.fromEntries(new FormData(event.target));try{HEXP.recordObservation(x,e,v.observationId,v);explorationSave(x,'learn',e);}catch(err){alert(err.message);}}
function explorationReview(event){event.preventDefault();const x=current(),e=explorationCurrent(x);try{HEXP.review(x,e,Object.fromEntries(new FormData(event.target)));explorationSave(x,'learn',e);}catch(err){alert(err.message);}}
function explorationBtn(label,handler,attrs='',primary=false){return '<button type="button" class="'+(primary?'primary':'secondary')+'" '+attrs+' onclick="'+handler+'">'+safe(label)+'</button>';}
function explorationSelectBtn(e,question,label){return explorationBtn(label,'explorationSelect(this.dataset.exploration,\''+question+'\')','data-exploration="'+safe(e.id)+'"');}
function explorationHeader(e){return '<small class="muted">'+safe(e.origin.kind)+'</small><h3>'+safe(e.title)+'</h3>';}
function explorationOrigin(e){return '<details class="hcx-ai-result-extra"><summary>Origen y evidencia de la exploración</summary><div class="hcx-result-body">'+(e.hypothesis?'<p><b>Hipótesis o supuesto:</b> '+safe(e.hypothesis)+'</p>':'')+(e.origin.rationale?'<p><b>Qué la sugiere:</b> '+safe(e.origin.rationale)+'</p>':'')+(e.origin.validation?'<p><b>Cómo contrastarla:</b> '+safe(e.origin.validation)+'</p>':'')+(e.origin.limit?'<p><b>Límite:</b> '+safe(e.origin.limit)+'</p>':'')+e.origin.evidence.map(v=>'<p><b>'+safe(v.source)+'</b> · '+safe(v.label)+'<br><small>'+safe(v.detail)+'</small></p>').join('')+'</div></details>';}
function explorationActivities(x,e,kind){
 const a=HEXP.activity(x,e);
 const simNames={friction:'Reducir fricciones',training:'Formación',incentives:'Incentivos',ambassadors:'Embajadores'};
 const rows=a.simulations.map(r=>'<article class="hexp-item"><small>Simulación · supuesto del modelo</small><strong>'+safe(simNames[r.scenario]||r.scenario)+'</strong><p>'+safe(r.behavior)+' · '+safe(r.periods)+' periodos'+(r.meanDifference!==null?' · Diferencia simulada: '+safe((r.meanDifference*100).toFixed(1))+' puntos porcentuales':'')+'</p><small>'+safe(String(r.at).slice(0,10))+' · No es evidencia observada.</small></article>');
 for(const d of a.actions)rows.push('<article class="hexp-item"><small>Intervención · '+safe(d.status||'Pendiente')+'</small><strong>'+safe(d.name)+'</strong>'+explorationBtn('Abrir intervenciones ↗','go(\'Intervenciones\')')+'</article>');
 for(const p of a.plans)rows.push('<article class="hexp-item"><small>Observación · '+(p.result?'Registrada':'Planificada')+'</small><strong>'+safe(p.question)+'</strong><p>'+safe(p.start)+' → '+safe(p.end)+' · '+safe(p.method)+'</p>'+(p.result?'<p>'+safe(p.result.result)+'</p><small>Fuente: '+safe(p.result.source)+' · Límite: '+safe(p.result.limits)+'</small>':kind==='learn'?'<form onsubmit="explorationRecordObservation(event)"><input type="hidden" name="observationId" value="'+safe(p.id)+'"><label>Fecha observada<input type="date" name="date" required min="'+safe(p.start)+'" max="'+safe(p.end)+'"></label><label>Qué ocurrió<textarea required maxlength="2000" name="result"></textarea></label><label>Fuente verificable<input required name="source" maxlength="500"></label><label>Límites o factores alternativos<textarea required name="limits" maxlength="1000"></textarea></label><button class="primary">Registrar observación</button></form>':'')+'</article>');
 for(const t of a.experiments){const result=a.contrasts.find(o=>o.experimentId===t.id);rows.push('<article class="hexp-item"><small>Prueba de intervención · '+(result?'Con contraste':'Planificada')+'</small><strong>'+safe(t.name)+'</strong><p>'+safe(t.intervention)+' · '+safe(t.audience)+' · '+safe(t.start)+' → '+safe(t.end)+'</p>'+(result?'<p>'+safe(result.baseline)+' → '+safe(result.observed)+' '+safe(result.unit)+' · '+safe(result.learning)+'</p><small>Fuente: '+safe(result.source)+' · Comparación descriptiva</small>':kind==='learn'?explorationBtn('Registrar resultado','explorationOpenContrast(this.dataset.test)','data-test="'+safe(t.id)+'"'):'')+'</article>');}
 for(const t of a.trials){const effect=BIA_ML.trialEffect(t);rows.push('<article class="hexp-item"><small>Prueba con comparador · '+(effect.status==='complete'?'Con resultados':'Planificada')+'</small><strong>'+safe(t.name)+'</strong><p>'+safe(t.start)+' → '+safe(t.end)+' · '+(effect.status==='complete'?'Diferencia de cambios: '+safe(effect.effect)+' '+safe(t.unit)+' · p: '+safe(effect.p):safe(effect.observed)+'/'+safe(effect.total)+' resultados')+'</p>'+intelGuideAdvancedButton('causal','Consultar prueba y resultados')+'</article>');}
 return rows.length?'<div class="hexp-activities">'+rows.join('')+'</div>':'<p class="muted">Todavía no hay simulaciones, observaciones o pruebas asociadas.</p>';
}
function explorationPortfolio(x){
 const all=HEXP.all(x),s=explorationState(x),e=explorationCurrent(x);
 const cards=all.map(v=>'<article class="hexp-list-item '+(e?.id===v.id?'is-active':'')+'"><div><small>'+safe(v.origin.kind)+' · '+safe(HEXP.status(x,v))+'</small><strong>'+safe(v.title)+'</strong></div>'+explorationSelectBtn(v,'anticipate',e?.id===v.id?'Seleccionada':'Abrir ↗')+'</article>').join('');
 const newForm=s.mode==='new'?'<form class="hexp-form" onsubmit="explorationNew(event)"><label>¿Qué quieres explorar?<input required maxlength="500" name="title" placeholder="Pregunta, situación o decisión"></label><label>Hipótesis o supuesto (opcional)<textarea name="hypothesis" maxlength="4000"></textarea></label>'+explorationScopeFields(x,null)+'<div class="flex"><button class="primary">Guardar exploración</button>'+explorationBtn('Cancelar','explorationMode(\'\')')+'</div></form>':'';
 let detail='';
 if(e){
  const a=HEXP.activity(x,e),locked=a.actions.length||a.simulations.length||a.plans.length||a.experiments.length||a.trials.length;
  const scopeForm=!locked?'<details class="hcx-ai-result-extra"><summary>Definir comportamiento, audiencia e indicador</summary><form onsubmit="explorationSetScope(event)">'+explorationScopeFields(x,e)+'<button class="secondary">Guardar ámbito</button></form></details>':'<p class="muted">Ámbito registrado: '+safe(BIA.find(x.behaviors,e.scope.behaviorId)?.name||'Por definir')+' · '+safe(BIA.find(x.audiences,e.scope.audienceId)?.name||'Sin audiencia específica')+' · '+safe(BIA.find(x.indicators,e.scope.indicatorId)?.name||'Sin indicador específico')+'</p>';
  const actionForm=s.mode==='action'?'<form class="hexp-form" onsubmit="explorationPrepareAction(event)"><h4>Preparar intervención como borrador</h4><label>Intervención que queremos probar<input name="name" required maxlength="180" placeholder="Ej. Crear guía de consulta"></label>'+explorationScopeFields(x,e)+'<p class="muted">Se guarda en Intervenciones sin ejecutar ni programar envíos.</p><div class="flex"><button class="primary">Guardar borrador</button>'+explorationBtn('Cancelar','explorationMode(\'\')')+'</div></form>':'';
  const plan=s.mode==='observation'?'<form class="hexp-form" onsubmit="explorationPlanObservation(event)"><h4>Planear observación</h4><label>Qué necesitamos observar<textarea name="question" required maxlength="1500">'+safe(e.origin.validation||e.hypothesis||e.title)+'</textarea></label><label>Cómo lo observaremos<input required name="method" maxlength="500" placeholder="Método y fuente prevista"></label><div class="grid"><label>Inicio<input required type="date" name="start" min="'+BIA.today()+'"></label><label>Fin<input required type="date" name="end" min="'+BIA.today()+'"></label></div><div class="flex"><button class="primary">Guardar observación planificada</button>'+explorationBtn('Cancelar','explorationMode(\'\')')+'</div></form>':'';
  detail='<section class="hexp-detail">'+explorationHeader(e)+explorationOrigin(e)+scopeForm+'<h4>¿Cómo quieres explorarla?</h4><div class="hexp-methods">'+
   explorationBtn('Simular escenario ↗','explorationMethod(\'simulation\')')+explorationBtn('Planear observación','explorationMethod(\'observation\')')+explorationBtn('Diseñar experimento ↗','explorationMethod(\'experiment\')')+explorationBtn('Diseñar prueba con comparador ↗','explorationMethod(\'trial\')')+'</div>'+plan+actionForm+'<div class="flex">'+explorationBtn('Preparar intervención como borrador','explorationMode(\'action\')')+'</div><h4>Actividades vinculadas</h4>'+explorationActivities(x,e,'anticipate')+'<div class="flex">'+explorationSelectBtn(e,'act','¿Qué podemos hacer? ↗')+explorationSelectBtn(e,'learn','¿Qué hemos aprendido? ↗')+'</div></section>';
 }
 return '<section class="intel-guide-panel hexp"><div class="hexp-head"><div><h2>Exploraciones</h2><p class="muted">Identifica qué necesitas comprender y decide cómo contrastarlo.</p></div>'+explorationBtn('+ Nueva exploración','explorationMode(\'new\')','',true)+'</div>'+newForm+'<div class="hexp-list">'+(cards||'<p class="muted">Aún no hay exploraciones. Puedes crear una o traer una hipótesis desde la interpretación.</p>')+'</div>'+detail+'</section>';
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
