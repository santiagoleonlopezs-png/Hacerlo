/* HACERLO · Plan de cambio ejecutivo
   Vista de lectura: transforma datos existentes en un relato para líderes.
   No guarda otro plan ni sustituye la fuente de verdad de RDAIM. */
let planExecSlideIndex=0;
let planExecPresentationOpen=false;
let planExecKeyboardBound=false;
function planExecEsc(value){
 return String(value??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
}
function planExecText(value,fallback='Por definir'){
 const text=String(value??'').trim();
 return text?planExecEsc(text):'<span class="plan-pending">'+planExecEsc(fallback)+'</span>';
}
function planExecDate(s){
 const value=String(s||'');
 if(!/^\d{4}-\d{2}-\d{2}$/.test(value))return 'Sin fecha';
 const [y,m,d]=value.split('-');
 return d+'/'+m+'/'+y;
}
function planExecNumber(value){
 const n=Number(value);
 return value!==null&&value!==undefined&&String(value).trim()!==''&&Number.isFinite(n)?
  n.toLocaleString('es-CO',{maximumFractionDigits:2}):'—';
}
function planExecResult(x){
 const r=x?.globalResult||{};
 const title=[r.verb,r.complement].filter(Boolean).join(' ').trim()||String(x?.expected||'');
 return {title,baseline:r.baseline,target:r.target,unit:r.unit,measureType:r.measureType,dueDate:r.dueDate};
}
function planExecObjective(x){
 const b=x?.objectiveBehavior||{};
 const bits=[b.actor,b.action,b.context?('en '+b.context):'',b.frequency?('· '+b.frequency.toLowerCase()):''].filter(Boolean);
 return bits.join(' ').trim()||String(x?.objective||'');
}
function planExecDiagnosis(x){
 const findings=(x?.diagnosisFindings||[]).filter(f=>f&&String(f.text||f.title||'').trim());
 const factorRows=Object.entries(x?.behaviorDiagnosis||{}).filter(([,v])=>v);
 const barriers=factorRows.filter(([,v])=>v.role==='Barrera').map(([key,v])=>({key,label:v.factor||key.split('::').at(-1),dimension:v.dimension||''}));
 const facilitators=factorRows.filter(([,v])=>v.role==='Facilitador').map(([key,v])=>({key,label:v.factor||key.split('::').at(-1),dimension:v.dimension||''}));
 const evidence=findings.slice(0,4).map(f=>({text:String(f.text||f.title||''),source:String(f.source||f.evidenceType||'')}));
 return {barriers,facilitators,evidence,findingsCount:findings.length};
}
function planExecActivities(x){
 const actions=x?.actions||[];
 return actions.map((a,index)=>{
  const mechs=typeof actionMechanisms==='function'?actionMechanisms(a):
   (Array.isArray(a.mechanisms)?a.mechanisms:['ninguno']);
  const mechLabels={comunicacion:'Comunicaciones',reconocimiento:'Reconocimiento',laboratorio:'Arena de práctica',otro:'Otro mecanismo',ninguno:'Sin mecanismo específico'};
  const counts={prepared:0,declared:0};
  for(const k of ['comunicacion','reconocimiento']){
   const rows=Array.isArray(a.mechanismRecords?.[k])?a.mechanismRecords[k]:[];
   counts.prepared+=rows.length;
   counts.declared+=rows.filter(p=>p.status==='realizada').length;
  }
  return {index,name:String(a.name||'Acción'),owner:String(a.owner||''),status:String(a.status||'Pendiente'),
   start:String(a.start||''),end:String(a.end||''),mechanisms:mechs.filter(v=>v!=='ninguno').map(v=>mechLabels[v]||v),
   lab:!!a.learningLabExperience,prepared:counts.prepared,declared:counts.declared};
 });
}
function planExecIndicators(x){
 return (x?.indicators||[]).map(r=>({
  name:String(r.name||'Indicador'),
  type:String(r.type||''),
  baseline:r.baseline,target:r.target,current:r.value,
  unit:String(r.unit||''),date:String(r.dueDate||r.targetDate||'')
 }));
}
function planExecEmpty(label){
 return '<div class="plan-empty"><span class="plan-empty-symbol">◇</span><span>'+planExecEsc(label)+'</span></div>';
}
function planExecPill(value,cls=''){
 return '<span class="plan-chip '+cls+'">'+planExecEsc(value)+'</span>';
}
function planExecList(items,limit=5){
 return items.length?
 '<div class="plan-signal-list">'+items.slice(0,limit).map(s=>'<div class="plan-signal"><span class="plan-signal-dot"></span><span>'+planExecEsc(s)+'</span></div>').join('')+
 (items.length>limit?'<small class="plan-more">+'+(items.length-limit)+' adicionales en HACERLO</small>':'')+'</div>':
 planExecEmpty('Sin registros disponibles');
}
function planExecKpi(value,label){
 return '<div class="plan-kpi"><strong>'+planExecEsc(value)+'</strong><span>'+planExecEsc(label)+'</span></div>';
}
function planExecMetricCell(label,value){
 return '<div class="plan-result-metric"><span>'+planExecEsc(label)+'</span><strong>'+planExecEsc(value)+'</strong></div>';
}
function planExecStatus(status){
 const norm=status==='Completada'?'done':status==='En ejecución'?'progress':'pending';
 return '<span class="plan-status plan-status-'+norm+'">'+planExecEsc(status)+'</span>';
}
function planExecAgenda(activities){
 const dated=activities.filter(a=>a.start||a.end).slice().sort((a,b)=>String(a.start||a.end).localeCompare(String(b.start||b.end)));
 return dated.length?
 '<div class="plan-steps">'+dated.slice(0,5).map(a=>'<article class="plan-step"><div class="plan-step-date">'+planExecEsc(planExecDate(a.start||a.end))+'</div>'+
 '<div class="plan-step-content"><strong>'+planExecEsc(a.name)+'</strong><small>'+
 planExecEsc((a.owner?('Responsable: '+a.owner+' · '):'')+(a.end?'Hasta '+planExecDate(a.end):'Sin cierre definido'))+
 '</small></div>'+planExecStatus(a.status)+'</article>').join('')+
 (dated.length>5?'<small class="plan-more">+'+(dated.length-5)+' acciones con fechas adicionales</small>':'')+'</div>':
 planExecEmpty('No hay acciones programadas con fechas');
}
function planExecDecisions(x,result,diagnosis,activities,indicators){
 const points=[];
 if(!result.title)points.push('Acordar el resultado global que se espera lograr.');
 if(!planExecObjective(x))points.push('Validar el comportamiento observable que se quiere movilizar.');
 if(!diagnosis.barriers.length&&!diagnosis.evidence.length)points.push('Contrastar las barreras y los hallazgos antes de intervenir.');
 if(!(x?.audiences||[]).length)points.push('Definir las audiencias que requieren acompañamiento.');
 if(!activities.length)points.push('Priorizar las acciones que permitirán activar el cambio.');
 const ownership=activities.filter(a=>!a.owner).length;
 if(ownership)points.push('Asignar responsables a '+ownership+' acción'+(ownership===1?'':'es')+' pendiente'+(ownership===1?'':'s')+'.');
 const dates=activities.filter(a=>!a.start||!a.end).length;
 if(dates)points.push('Completar fechas de inicio o cierre en '+dates+' acción'+(dates===1?'':'es')+'.');
 if(!indicators.length)points.push('Definir indicadores para contrastar los resultados del cambio.');
 if(activities.some(a=>a.status==='Pendiente'))points.push('Acordar las condiciones para iniciar las acciones pendientes.');
 if(!points.length){
  points.push('Confirmar que el plan y sus responsables siguen alineados con el resultado esperado.');
  points.push('Definir el próximo momento de revisión de indicadores y barreras.');
 }
 return points.slice(0,5);
}
// Resumen de lectura: no cambia ni vuelve a guardar los datos de la iniciativa.
function planExecBrief(value,max=150){
 const s=String(value??'').replace(/\s+/g,' ').trim();
 if(s.length<=max)return s;
 const cut=s.slice(0,max-1),space=cut.lastIndexOf(' ');
 return (space>max*.65?cut.slice(0,space):cut).trimEnd()+'…';
}
function planExecBriefText(value,max=150,fallback='Por definir'){
 return planExecText(planExecBrief(value,max),fallback);
}
function planExecSelectionNote(total,shown,label){
 return total>shown?'<p class="plan-exec-detail">'+(total-shown)+' '+planExecEsc(label)+' adicionales en la iniciativa.</p>':'';
}
function planExecFocusCards(rows){
 return '<div class="plan-focus-grid">'+rows.map(r=>'<article class="plan-focus-card"><span class="plan-section-caption">'+planExecEsc(r.label)+'</span><strong>'+planExecBriefText(r.title,145,r.empty||'Sin registro')+'</strong>'+(r.detail?'<small>'+planExecEsc(planExecBrief(r.detail,110))+'</small>':'')+'</article>').join('')+'</div>';
}
function planExecPrioritizeIndicators(rows){
 const normalize=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 const picked=[];
 for(const type of ['resultado','predictiv','gestion']){
  const row=rows.find(r=>normalize(r.type).includes(type));
  if(row&&!picked.includes(row))picked.push(row);
 }
 for(const row of rows){if(picked.length>=3)break;if(!picked.includes(row))picked.push(row);}
 return picked.slice(0,3);
}
function planExecAnalysis(x){
 const nodes=Array.isArray(x.nodes)?x.nodes:[],edges=Array.isArray(x.edges)?x.edges:[];
 const models=Object.values(x.systemDynamicsV1?.models||{}).filter(m=>m&&Array.isArray(m.variables)&&m.variables.length);
 let loopCount=0,loopNames=[],loopTruncated=false;
 for(const m of models){
  if(typeof sdxCycles==='function'){
   try{const found=sdxCycles(m,30);loopTruncated=loopTruncated||!!found.truncated;for(const loop of found.cycles||[]){
    loopCount++;const name=m.loopNames?.[loop.id]?.name;
    if(name)loopNames.push(name);
   }}catch(e){/* Un modelo anterior puede no tener el formato actual. */}
  }
 }
 const run=(x.modelRuns||[]).filter(r=>r.engine==='abm-v1'&&r.result?.final).slice(-1)[0];
 const f=run?.result?.final||{},p=v=>v!==null&&v!==undefined&&String(v).trim()!==''&&Number.isFinite(Number(v))?planExecNumber(Number(v)*100)+'%':'—';
 const comparison=run?'Sin intervención: '+p(f.baseline?.mean)+' · Con intervención: '+p(f.intervention?.mean):'';
 return planExecFocusCards([
  {label:'Grafo de adopción',title:nodes.length?nodes.length+' nodos · '+edges.length+' conexiones':'Sin grafo registrado',detail:nodes.length?'Relaciones registradas, no efectos demostrados':''},
  {label:'Pensamiento sistémico',title:models.length?(typeof sdxCycles==='function'?(loopTruncated?'Al menos ':'')+loopCount+' bucles identificados':models.length+' modelos registrados'):'Sin modelo sistémico registrado',detail:loopNames[0]|| (models.length?'Revisar relaciones y palancas en el modelo':'')},
  {label:'Simulación de agentes',title:run?(run.behavior||'Último experimento'):'Sin simulación registrada',detail:comparison}
 ])+'<p class="plan-exec-detail">Las conexiones, los bucles y las simulaciones orientan decisiones; no son evidencia de impacto real.</p>';
}
function planExecMakeSlides(x){
 if(!x)return [];
 const result=planExecResult(x),objective=planExecObjective(x),diagnosis=planExecDiagnosis(x);
 const audiences=x.audiences||[],behaviors=x.behaviors||[],activities=planExecActivities(x),indicators=planExecIndicators(x);
 const completed=activities.filter(a=>a.status==='Completada').length;
 const active=activities.filter(a=>a.status==='En ejecución').length;
 const ordered=activities.slice().sort((a,b)=>String(a.start||a.end||'9999').localeCompare(String(b.start||b.end||'9999')));
 const cover='<div class="plan-cover-layout">'+
  '<h2>'+planExecEsc(x.name||'Iniciativa de cambio')+'</h2>'+
  '<p class="plan-cover-sub">Plan de cambio</p></div>';
 const direction='<div class="plan-exec-direction"><div class="plan-section-caption">RESULTADO GLOBAL</div>'+
  '<div class="plan-exec-hero-text">'+planExecBriefText(result.title,240,'Resultado global no registrado')+'</div>'+
  '<div class="plan-metric-row">'+planExecMetricCell('Línea base',planExecNumber(result.baseline))+
  planExecMetricCell('Meta',planExecNumber(result.target))+planExecMetricCell('Fecha objetivo',result.dueDate?planExecDate(result.dueDate):'—')+'</div>'+
  (result.unit?'<small class="plan-exec-detail">'+planExecEsc(result.unit)+'</small>':'')+
  '<div class="plan-exec-behavior"><span class="plan-section-caption">COMPORTAMIENTO OBJETIVO</span><strong>'+planExecBriefText(objective,220,'Comportamiento objetivo no registrado')+'</strong></div></div>';
 const diagnosticRows=[
  ...diagnosis.barriers.map(z=>({label:'Barrera'+(z.dimension?' · '+z.dimension:''),title:z.label})),
  ...diagnosis.facilitators.map(z=>({label:'Facilitador'+(z.dimension?' · '+z.dimension:''),title:z.label})),
  ...diagnosis.evidence.map(z=>({label:'Hallazgo registrado',title:z.text,detail:z.source}))
 ];
 const chosen=[];
 for(const prefix of ['Barrera','Facilitador','Hallazgo']){const row=diagnosticRows.find(z=>z.label.startsWith(prefix));if(row)chosen.push(row);}
 for(const row of diagnosticRows){if(chosen.length>=3)break;if(!chosen.includes(row))chosen.push(row);}
 const diagnosisBody=(chosen.length?planExecFocusCards(chosen):planExecEmpty('No se han registrado barreras, facilitadores o hallazgos'))+
  '<p class="plan-exec-detail">Selección de registros por tipo. Las causas aún deben contrastarse.</p>'+
  planExecSelectionNote(diagnosis.barriers.length+diagnosis.facilitators.length+diagnosis.findingsCount,chosen.length,'registros');
 const audienceOrder=audiences.slice().sort((a,b)=>Number(b.kind==='Grupo')-Number(a.kind==='Grupo'));
 const selectedBehaviors=behaviors.slice(0,2).map(b=>String(b.name||b.behavior||'').trim()).filter(Boolean);
 const audienceBody='<div class="plan-design-grid"><div class="plan-focus-card"><span class="plan-section-caption">AUDIENCIAS · '+audiences.length+'</span>'+
  (audiences.length?'<div class="plan-exec-list">'+audienceOrder.slice(0,4).map(z=>'<div><strong>'+planExecBriefText(z.name,82,'Audiencia')+'</strong>'+
  (z.kind==='Grupo'&&z.population?'<small>'+planExecEsc(z.population)+' personas</small>':'')+'</div>').join('')+'</div>':planExecEmpty('Registra audiencias en Diseño'))+
  planExecSelectionNote(audiences.length,4,'audiencias')+'</div><div class="plan-focus-card"><span class="plan-section-caption">COMPORTAMIENTOS DISEÑADOS</span>'+
  (selectedBehaviors.length?'<div class="plan-exec-list">'+selectedBehaviors.map(v=>'<div><strong>'+planExecBriefText(v,140)+'</strong></div>').join('')+'</div>':'<strong>'+planExecBriefText(objective,180,'Sin comportamiento definido')+'</strong>')+
  planExecSelectionNote(behaviors.length,selectedBehaviors.length,'comportamientos')+'</div></div>';
 const actions=ordered.slice(0,4);
 const actionBody='<div class="plan-exec-stat-strip">'+planExecKpi(activities.length,'Acciones')+planExecKpi(active,'En ejecución')+planExecKpi(completed,'Completadas')+'</div>'+
  (actions.length?'<div class="plan-exec-action-grid">'+actions.map(v=>'<article class="plan-exec-action-card"><div class="plan-exec-action-top"><span class="plan-section-caption">'+planExecEsc(planExecBrief(x.actions[v.index]?.dimension||'Acción',38))+'</span>'+planExecStatus(v.status)+'</div>'+
  '<strong>'+planExecBriefText(v.name,105)+'</strong><small>'+planExecBriefText(v.owner,65,'Responsable por definir')+'</small></article>').join('')+'</div>':planExecEmpty('Aún no se han registrado acciones en el Plan de cambio'))+
  planExecSelectionNote(activities.length,actions.length,'acciones');
 const prepared=activities.reduce((sum,v)=>sum+v.prepared,0),activated=activities.reduce((sum,v)=>sum+v.declared,0),laboratory=activities.filter(v=>v.lab).length;
 const dated=ordered.filter(v=>v.start||v.end);
 const routeBody='<div class="plan-design-grid"><div class="plan-focus-card"><span class="plan-section-caption">PRÓXIMAS FECHAS REGISTRADAS</span>'+
  (dated.length?'<div class="plan-exec-list">'+dated.slice(0,3).map(v=>'<div><small>'+planExecEsc(planExecDate(v.start||v.end))+'</small><strong>'+planExecBriefText(v.name,90)+'</strong></div>').join('')+'</div>':planExecEmpty('No hay acciones programadas con fechas'))+
  planExecSelectionNote(dated.length,3,'acciones con fecha')+'</div><div class="plan-focus-card"><span class="plan-section-caption">ACTIVACIÓN</span><div class="plan-exec-list">'+
  '<div><strong>'+prepared+'</strong><small>Piezas preparadas</small></div><div><strong>'+activated+'</strong><small>Ejecuciones declaradas</small></div><div><strong>'+laboratory+'</strong><small>Experiencias de la Arena de práctica asignadas</small></div></div></div></div>'+
  '<p class="plan-exec-detail">Actividad registrada; no equivale a adopción del cambio.</p>';
 const selectedIndicators=planExecPrioritizeIndicators(indicators);
 const metricBody=(selectedIndicators.length?'<div class="plan-focus-grid plan-indicator-grid">'+selectedIndicators.map(v=>'<article class="plan-focus-card"><span class="plan-section-caption">'+planExecEsc(v.type||'Indicador')+'</span>'+
  '<strong>'+planExecBriefText(v.name,105)+'</strong><div class="plan-indicator-current"><span>Actual</span><b>'+planExecNumber(v.current)+'</b></div>'+
  '<div class="plan-indicator-compare"><span>Base <b>'+planExecNumber(v.baseline)+'</b></span><span>Meta <b>'+planExecNumber(v.target)+'</b></span></div>'+
  (v.unit?'<small>'+planExecEsc(planExecBrief(v.unit,60))+'</small>':'')+'</article>').join('')+'</div>':planExecEmpty('No hay indicadores registrados'))+
  planExecSelectionNote(indicators.length,selectedIndicators.length,'indicadores');
 const decisions=planExecDecisions(x,result,diagnosis,activities,indicators).slice(0,3);
 const decisionBody='<div class="plan-decision-list plan-exec-decisions">'+decisions.map((v,i)=>'<div class="plan-decision"><span>'+String(i+1).padStart(2,'0')+'</span><p>'+planExecBriefText(v,170)+'</p></div>').join('')+'</div><p class="plan-exec-detail">Puntos para validar con el equipo; no acuerdos aprobados.</p>';
 return planNarrativeApply(x,[
  {id:'portada',label:'Portada',eyebrow:'PROPÓSITO',title:'Plan de cambio',html:cover,mode:'cover'},
  {id:'norte',label:'Norte del cambio',eyebrow:'RESULTADOS',title:'Qué queremos lograr',html:direction},
  {id:'diagnostico',label:'Diagnóstico',eyebrow:'RESULTADOS · DIAGNÓSTICO',title:'Qué está influyendo',html:diagnosisBody},
  {id:'audiencias',label:'Audiencias y comportamientos',eyebrow:'DISEÑO',title:'A quiénes movilizamos',html:audienceBody},
  {id:'analisis',label:'Análisis',eyebrow:'ANÁLISIS',title:'Qué nos ayuda a decidir',html:planExecAnalysis(x)},
  {id:'acciones',label:'Intervenciones',eyebrow:'IMPLEMENTACIÓN',title:'Qué vamos a hacer',html:actionBody},
  {id:'ruta',label:'Ruta de ejecución',eyebrow:'IMPLEMENTACIÓN',title:'Cómo activaremos el cambio',html:routeBody},
  {id:'medicion',label:'Medición',eyebrow:'MEDICIÓN',title:'Cómo conoceremos el avance',html:metricBody},
  {id:'decisiones',label:'Decisiones',eyebrow:'PRÓXIMOS PASOS',title:'Qué debemos acordar',html:decisionBody}
 ]);
}
function planExecSlideHTML(slide,index,total,options={}){
 return '<article class="plan-slide '+(slide.mode==='cover'?'plan-slide-cover':slide.mode==='concept'?'plan-slide-concept':'plan-slide-summary')+' plan-theme-'+planExecEsc(slide.planTheme||'oceano')+
  '" data-plan-slide="'+index+'" aria-label="Diapositiva '+(index+1)+' de '+total+'">'+
  (slide.mode==='cover'?'':'<div class="plan-slide-top"><span class="plan-slide-kicker">'+planExecEsc(slide.eyebrow)+'</span>'+
  '<span class="plan-slide-index">'+String(index+1).padStart(2,'0')+' / '+String(total).padStart(2,'0')+'</span></div>')+
  (typeof planNarrativeSlideBackground==='function'?planNarrativeSlideBackground(slide):'')+
  (slide.mode==='cover'?'':'<h2 class="plan-slide-title">'+planExecEsc(slide.title)+'</h2>')+
  '<div class="plan-slide-body">'+slide.html+'</div>'+
  (slide.mode==='cover'?'':'<footer class="plan-slide-foot"><span>Plan de cambio · '+planExecEsc(slide.label)+'</span></footer>')+'</article>';
}
function planExecPreviewPage(x,embedded=false){
 const slides=planExecMakeSlides(x);
 if(!slides.length)return '<section class="panel">Selecciona una iniciativa para construir su plan de cambio.</section>';
 planExecSlideIndex=Math.min(planExecSlideIndex,slides.length-1);
 const ready=[!!planExecResult(x).title,!!planExecObjective(x),(x.diagnosisFindings||[]).length>0||(Object.keys(x.behaviorDiagnosis||{}).length>0),(x.audiences||[]).length>0,(x.actions||[]).length>0,(x.indicators||[]).length>0].filter(Boolean).length;
 return '<div class="plan-exec-page">'+
  (embedded?'':hcxHero('Plan de cambio',x,'Una presentación ejecutiva construida con la información registrada en tu iniciativa.','RDAIM · IMPLEMENTACIÓN','◈'))+
  '<section class="plan-exec-intro"><div><span class="plan-overline">PLAN EJECUTIVO · ACTUALIZACIÓN EN TIEMPO REAL</span>'+
  '<h2>Tu estrategia, lista para presentar</h2><p>Del resultado esperado a las intervenciones y las decisiones para líderes. Sin volver a diligenciar información.</p>'+
  '<div class="plan-progress"><span>'+ready+'/6 fuentes principales con información</span>'+
  '<div class="plan-progress-track"><span style="width:'+(ready/6*100)+'%"></span></div></div></div>'+
  '<div class="plan-exec-actions"><button type="button" class="primary" onclick="planExecOpenPresentation()">▶ Presentar</button>'+
  '<button type="button" class="secondary" onclick="planExecPrint()">Imprimir / Guardar PDF</button></div></section>'+
  planNarrativeEditorUI(x,'slides')+
  '<div class="plan-overview-heading"><div><span class="plan-overline">HISTORIA DEL CAMBIO</span><h3>Vista previa de las '+slides.length+' diapositivas</h3></div>'+
  '<span>La presentación refleja los últimos datos guardados</span></div>'+
  '<div class="plan-slide-grid">'+slides.map((slide,index)=>'<button type="button" class="plan-thumb" onclick="planExecOpenPresentation('+index+')" aria-label="Presentar '+planExecEsc(slide.label)+'">'+
  '<div class="plan-thumb-head"><span>'+String(index+1).padStart(2,'0')+'</span><span>↗</span></div>'+
  '<div class="plan-thumb-content"><span>'+planExecEsc(slide.eyebrow)+'</span><strong>'+
  planExecEsc(index===0?(x.name||slide.title):slide.title)+'</strong><small>'+planExecEsc(slide.label)+'</small></div>'+
  '</button>').join('')+'</div>'+
  '<p class="plan-exec-note">Este plan es una vista de lectura: no modifica resultados, diagnósticos, acciones ni indicadores. Los campos pendientes se señalan sin inventar datos. Las pantallas contienen información organizacional; preséntalas solo ante audiencias autorizadas.</p></div>';
}
/* Presentación al final del Plan de cambio: mismo modelo y configuración, sin duplicar acciones.
   El estado del desplegable es local y separado por usuario, organización e iniciativa. */
let planExecPanelState=null;
function planExecPanelKey(x){return JSON.stringify([typeof cloudUserId==='undefined'?'':cloudUserId,typeof cloudOrgId==='undefined'?'':cloudOrgId,x?._cloudId||x?.id||'']);}
function planExecPanelIsOpen(x){return !!x&&planExecPanelState?.key===planExecPanelKey(x)&&planExecPanelState.open===true;}
function planExecSetPanelOpen(x,open){if(x)planExecPanelState={key:planExecPanelKey(x),open:!!open};}
function planExecPanelToggle(el){
 if(!el?.isConnected)return;
 const x=typeof current==='function'?current():null;if(!x)return;
 planExecSetPanelOpen(x,el.open);
 if(el.open)planExecPopulatePanel(el,x);
 if(typeof rememberWorkspacePosition==='function')rememberWorkspacePosition();
}
function planExecSafePreview(x){
 try{return planExecPreviewPage(x,true);}
 catch(error){return '<p class="at-empty" role="status">No pudimos preparar la presentación. Tu plan de cambio y sus acciones siguen disponibles.</p><button type="button" class="secondary" onclick="planExecRetryPanel()">Reintentar presentación</button>';}
}
function planExecPopulatePanel(el,x,force=false){
 const body=el?.querySelector?.('[data-plan-preview]');if(!body||(!force&&body.dataset.loaded==='true'))return;
 body.innerHTML=planExecSafePreview(x);body.dataset.loaded='true';
}
function planExecRetryPanel(){
 const x=typeof current==='function'?current():null,el=document.getElementById('plan-presentation-panel');
 if(x&&el?.open)planExecPopulatePanel(el,x,true);
}
function planExecPanel(x){
 if(!x)return '';
 const open=planExecPanelIsOpen(x);
 return '<details class="at-panel plan-presentation-panel" id="plan-presentation-panel"'+(open?' open':'')+' ontoggle="planExecPanelToggle(this)"><summary><span class="at-icon" aria-hidden="true">▤</span><span><strong>Presentación del plan</strong><small>Vista ejecutiva, diapositivas y PDF</small></span><span class="at-chevron" aria-hidden="true">⌄</span></summary><div class="at-body" data-plan-preview data-loaded="'+open+'">'+(open?planExecSafePreview(x):'')+'</div></details>';
}
function planExecEnsureOverlay(){
 let root=document.getElementById('plan-exec-overlay');
 if(!root){root=document.createElement('div');root.id='plan-exec-overlay';root.className='plan-exec-overlay';root.setAttribute('role','dialog');
 root.setAttribute('aria-modal','true');root.setAttribute('aria-label','Presentación del plan de cambio');document.body.appendChild(root);}
 return root;
}
function planExecOpenPresentation(index=0){
 const x=typeof current==='function'?current():null;
 if(!x)return;
 const slides=planExecMakeSlides(x);
 if(!slides.length)return;
 planExecSlideIndex=Number.isInteger(index)?Math.max(0,Math.min(index,slides.length-1)):0;
 planExecPresentationOpen=true;
 planExecRenderOverlay();
 if(!planExecKeyboardBound){document.addEventListener('keydown',planExecKeydown);planExecKeyboardBound=true;}
 const root=document.getElementById('plan-exec-overlay');
 root?.querySelector('.plan-control-close')?.focus();
 const body=document.body;if(body)body.classList.add('plan-exec-active');
}
function planExecRenderOverlay(){
 if(!planExecPresentationOpen)return;
 const x=typeof current==='function'?current():null,root=planExecEnsureOverlay(),slides=planExecMakeSlides(x);
 if(!slides.length)return planExecClosePresentation();
 planExecSlideIndex=Math.max(0,Math.min(planExecSlideIndex,slides.length-1));
 root.innerHTML='<div class="plan-present-head"><div><span>HACERLO</span><strong>'+
  planExecEsc(x.name||'Plan de cambio')+'</strong></div><div class="plan-controls">'+
  '<button type="button" onclick="planExecPrint()">Guardar PDF</button>'+
  '<button type="button" onclick="planExecFullscreen()">Pantalla completa</button>'+
  '<button class="plan-control-close" type="button" onclick="planExecClosePresentation()">Cerrar ×</button></div></div>'+
  '<div class="plan-stage">'+planExecSlideHTML(slides[planExecSlideIndex],planExecSlideIndex,slides.length)+'</div>'+
  '<div class="plan-present-foot"><div class="plan-present-dots">'+slides.map((s,i)=>
  '<button type="button" title="'+planExecEsc(s.label)+'" class="'+(i===planExecSlideIndex?'active':'')+
  '" onclick="planExecShowSlide('+i+')" aria-label="Ir a diapositiva '+(i+1)+'"></button>').join('')+'</div>'+
  '<div class="plan-present-navigation"><button type="button" onclick="planExecShowSlide('+(planExecSlideIndex-1)+')"'+
  (planExecSlideIndex===0?' disabled':'')+'>← Anterior</button>'+
  '<span>'+String(planExecSlideIndex+1)+' de '+String(slides.length)+'</span>'+
  '<button type="button" onclick="planExecShowSlide('+(planExecSlideIndex+1)+')"'+
  (planExecSlideIndex===slides.length-1?' disabled':'')+'>Siguiente →</button></div></div>';
}
function planExecShowSlide(index){
 if(!planExecPresentationOpen)return;
 const count=planExecMakeSlides(current()).length;
 if(!Number.isInteger(index)||index<0||index>=count)return;
 planExecSlideIndex=index;planExecRenderOverlay();
}
function planExecClosePresentation(){
 planExecPresentationOpen=false;
 const overlay=document.getElementById('plan-exec-overlay');
 if(document.fullscreenElement===overlay&&document.exitFullscreen)void document.exitFullscreen();
 overlay?.remove();document.body?.classList.remove('plan-exec-active');
 if(planExecKeyboardBound){document.removeEventListener('keydown',planExecKeydown);planExecKeyboardBound=false;}
 document.querySelector('.plan-exec-actions .primary')?.focus();
}
function planExecFullscreen(){
 const root=document.getElementById('plan-exec-overlay');
 if(!root)return;
 if(document.fullscreenElement===root){if(document.exitFullscreen)void document.exitFullscreen();}
 else if(root.requestFullscreen){void root.requestFullscreen().catch(()=>{});}
}
function planExecKeydown(event){
 if(!planExecPresentationOpen)return;
 const name=String(event?.target?.tagName||'').toLowerCase();
 if(['input','textarea','select'].includes(name))return;
 if(event.key==='Escape'){event.preventDefault();planExecClosePresentation();}
 else if(['ArrowRight','PageDown',' '].includes(event.key)){event.preventDefault();planExecShowSlide(planExecSlideIndex+1);}
 else if(['ArrowLeft','PageUp'].includes(event.key)){event.preventDefault();planExecShowSlide(planExecSlideIndex-1);}
 else if(event.key==='Home'){event.preventDefault();planExecShowSlide(0);}
 else if(event.key==='End'){event.preventDefault();planExecShowSlide(planExecMakeSlides(current()).length-1);}
}
function planExecPrint(){
 const x=typeof current==='function'?current():null;
 if(!x)return;
 document.getElementById('plan-exec-print')?.remove();
 const slides=planExecMakeSlides(x);
 const root=document.createElement('div');
 root.id='plan-exec-print';root.className='plan-exec-print';
 root.innerHTML=slides.map((s,i)=>planExecSlideHTML(s,i,slides.length)).join('');
 document.body.appendChild(root);
 const cleanup=()=>{root.remove();window.removeEventListener('afterprint',cleanup)};
 window.addEventListener('afterprint',cleanup,{once:true});
 window.print();
}
