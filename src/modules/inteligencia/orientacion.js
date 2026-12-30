/* HACERLO · Inteligencia integrada orientada a decisiones.
   Una lectura de las capacidades actuales; no escribe resultados ni ejecuta acciones. */
const INTEL_GUIDE_QUESTIONS=[
 {key:'interpretation',title:'Interpretación con IA',description:'Obtén una lectura integral de tu iniciativa.',icon:'spark'},
 {key:'understand',title:'¿Qué está pasando?',description:'Comprende las señales y barreras del cambio.',icon:'eye'},
 {key:'anticipate',title:'¿Qué podría pasar?',description:'Explora posibles escenarios y resultados.',icon:'anticipate'},
 {key:'act',title:'¿Qué podemos hacer?',description:'Identifica las intervenciones más pertinentes.',icon:'compass'},
 {key:'learn',title:'¿Qué hemos aprendido?',description:'Descubre qué ajustar a partir de los resultados.',icon:'learn'}
];
const intelGuideSessions=new WeakMap();
function intelGuideState(x){
 if(!intelGuideSessions.has(x))intelGuideSessions.set(x,{question:'interpretation',advanced:false});
 return intelGuideSessions.get(x);
}
function intelGuideIcon(key){
 const paths={
  spark:'<path d="M12 2v5m0 10v5M2 12h5m10 0h5M5 5l3 3m8 8 3 3m0-14-3 3M8 16l-3 3"/><circle cx="12" cy="12" r="3"/>',
  eye:'<path d="M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6S2 12 2 12Z"/><circle cx="12" cy="12" r="2.5"/>',
  anticipate:'<path d="M4 19V5m0 14h16M7 15l4-4 3 3 6-7m-5 0h5v5"/>',
  compass:'<circle cx="12" cy="12" r="9"/><path d="m16 8-2.5 5.5L8 16l2.5-5.5L16 8Z"/>',
  learn:'<path d="M20 11a8 8 0 0 0-14-5L3 9m0-5v5h5M4 13a8 8 0 0 0 14 5l3-3m0 5v-5h-5"/>',
  settings:'<path d="M4 6h16M4 12h16M4 18h16"/><circle cx="9" cy="6" r="2" fill="var(--hp-surface,#102d39)"/><circle cx="15" cy="12" r="2" fill="var(--hp-surface,#102d39)"/><circle cx="10" cy="18" r="2" fill="var(--hp-surface,#102d39)"/>'
 };
 return '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">'+(paths[key]||paths.spark)+'</svg>';
}
function intelGuideSnapshot(x){
 const c=BIA.catalog(x),m=BIA.memory(x),decisions=BIA.decisions(x),
   ex=BIA.arr(x.experiments).filter(e=>e.version==='bia1'),ev=BIA.evidence(x),adapt=BIA.adaptations(x);
 const ml=typeof BIA_ML!=='undefined'?BIA_ML.state(x):{};
 const models=BIA.arr(ml?.models).filter(v=>!v.synthetic);
 const pending=ex.filter(e=>!ev.some(o=>String(o.experimentId)===String(e.id)));
 const diagnosed=decisions.filter(d=>d.source==='Diagnóstico');
 return {c,m,decisions,ex,ev,adapt,pending,models,diagnosed};
}
function intelGuideSection(key,session,body){
 return '<section id="intel-guide-'+key+'" class="intel-guide-readout" role="tabpanel" tabindex="0" data-intel-view="'+key+'" aria-labelledby="intel-guide-button-'+key+'" '+(session.question===key?'':'hidden')+'>'+body+'</section>';
}
function intelGuideTab(q,session){
 const active=session.question===q.key;
 return '<button type="button" role="tab" id="intel-guide-button-'+q.key+'" class="intel-guide-question" data-intel-question="'+q.key+'" aria-selected="'+active+'" tabindex="'+(active?0:-1)+'" aria-controls="intel-guide-'+q.key+'" aria-labelledby="intel-guide-title-'+q.key+'" aria-describedby="intel-guide-description-'+q.key+'" onclick="intelGuideSelect(this.dataset.intelQuestion,this)" onkeydown="intelGuideTabKey(event,this)"><span class="intel-guide-question-icon">'+intelGuideIcon(q.icon)+'</span><span class="intel-guide-question-copy"><strong id="intel-guide-title-'+q.key+'">'+safe(q.title)+'</strong><small id="intel-guide-description-'+q.key+'">'+safe(q.description)+'</small></span></button>';
}
function intelGuideSelect(key,button,force=false){
 if(!INTEL_GUIDE_QUESTIONS.some(q=>q.key===key))return;
 const root=button?.closest('.intel-guide'),x=current();
 if(!root||!x)return;
 const session=intelGuideState(x);
 session.question=key;
 for(const control of root.querySelectorAll('[data-intel-question]')){
  const active=control.dataset.intelQuestion===key;
  control.setAttribute('aria-selected',String(active));
  control.tabIndex=active?0:-1;
 }
 for(const item of root.querySelectorAll('[data-intel-view]'))item.hidden=item.dataset.intelView!==key;
 if(key==='anticipate'&&typeof explorationFitInitial==='function')explorationFitInitial();
 if(force){
  const tab=root.querySelector('[data-intel-question="'+key+'"]');
  tab?.focus({preventScroll:true});
  root.querySelector('.intel-guide-questions')?.scrollIntoView?.({block:'nearest'});
 }
}
function intelGuideTabKey(event,button){
 const tabs=[...button.closest('[role="tablist"]').querySelectorAll('[role="tab"]')];
 const index=tabs.indexOf(button);
 let next;
 if(event.key==='ArrowRight')next=(index+1)%tabs.length;
 else if(event.key==='ArrowLeft')next=(index-1+tabs.length)%tabs.length;
 else if(event.key==='Home')next=0;
 else if(event.key==='End')next=tabs.length-1;
 else return;
 event.preventDefault();
 const tab=tabs[next];
 if(tab){intelGuideSelect(tab.dataset.intelQuestion,tab);tab.focus();}
}
function intelGuideAdvancedToggle(details){
 const x=current();
 if(x&&details?.isConnected&&details.closest('.intel-guide'))intelGuideState(x).advanced=details.open;
}
function intelGuideOpenAdvanced(section,button){
 const root=button?.closest('.intel-guide'),x=current(),advanced=root?.querySelector('[data-intel-advanced]');
 if(!x||!advanced)return;
 const folds=[...advanced.querySelectorAll('[data-bia-section]')],target=folds.find(f=>f.dataset.biaSection===section);
 if(!target)return;
 intelGuideState(x).advanced=true;
 advanced.open=true;
 for(const fold of folds)fold.open=fold===target;
 // Preserve the motor's own reopen-on-save behavior.
 biaOpen=section;
 target.querySelector('summary')?.focus({preventScroll:true});
 target.scrollIntoView?.({block:'start'});
}
function intelGuideAdvancedButton(section,label){
 return '<button type="button" class="secondary" data-intel-open="'+section+'" onclick="intelGuideOpenAdvanced(this.dataset.intelOpen,this)">'+safe(label)+' <span aria-hidden="true">↗</span></button>';
}
function intelGuideSourceButton(signal){
 if(signal?.target==='Inteligencia integrada'){
  if(signal.source==='Interpretación IA')return '<button type="button" class="secondary" onclick="intelGuideSelect(\'interpretation\',this,true)">Consultar interpretación ↗</button>';
  if(String(signal.key||'').startsWith('adapt:'))return intelGuideAdvancedButton('adaptation','Consultar resultado');
  if(String(signal.key||'').startsWith('ml-policy:'))return intelGuideAdvancedButton('optimization','Consultar evidencia');
  if(String(signal.key||'').startsWith('ml-trial:'))return intelGuideAdvancedButton('causal','Consultar prueba');
  return intelGuideAdvancedButton('decisions','Consultar evidencia');
 }
 return signal?.target?'<button type="button" class="secondary" data-intel-target="'+safe(signal.target)+'" onclick="go(this.dataset.intelTarget)">Consultar origen ↗</button>':'';
}
function intelGuideSignal(signal){
 return '<article class="intel-guide-signal"><div><small>'+safe(signal.source)+'</small><strong>'+safe(signal.title)+'</strong><p>'+safe(signal.detail)+'</p></div>'+'<div class="intel-guide-actions">'+intelGuideSourceButton(signal)+(typeof explorationFromSignal==='function'&&signal.key?'<button type="button" class="secondary" data-signal="'+safe(signal.key)+'" onclick="explorationFromSignal(this.dataset.signal)">Explorar ↗</button>':'')+'</div></article>';
}
function intelGuideMetric(value,label){
 return '<div class="intel-guide-metric"><strong>'+safe(value)+'</strong><span>'+safe(label)+'</span></div>';
}
function intelGuidePriority(summary){
 const item=summary.decisions[0];
 const label=!item?'Sin señales priorizadas todavía':item.rank<=1?'Requiere atención':item.rank===2?'Señal por revisar':'Hipótesis por explorar';
 return '<section class="intel-guide-priority"><div class="intel-guide-priority-head"><span class="intel-guide-priority-icon">'+intelGuideIcon('spark')+'</span><h2>¿Qué necesita tu iniciativa hoy?</h2><span class="intel-guide-priority-state '+(item&&item.rank<=1?'is-attention':'')+'">'+label+'</span></div>'+
 (item?'<div class="intel-guide-priority-content"><div><small>'+safe(item.source)+'</small><h3>'+safe(item.title)+'</h3><p>'+safe(item.detail)+'</p></div><div class="intel-guide-actions">'+intelGuideSourceButton(item)+'<button type="button" class="secondary" onclick="intelGuideSelect(\'act\',this,true)">Ver decisiones sugeridas</button></div></div>':
 '<div class="intel-guide-priority-content"><p>No hay suficientes señales registradas para priorizar una decisión. Revisa la información de la iniciativa o empieza a registrar resultados.</p><button type="button" class="secondary" onclick="intelGuideSelect(\'understand\',this,true)">Revisar información ↗</button></div>')+'</section>';
}
function intelGuideUnderstand(x,s){
 const info='<div class="intel-guide-metrics">'+intelGuideMetric(s.c.behavior.length,'Comportamientos definidos')+intelGuideMetric(s.c.audience.length,'Audiencias registradas')+intelGuideMetric(BIA.arr(x.diagnosisFindings).length,'Hallazgos registrados')+'</div>';
 const connections=s.m.missing||s.m.duplicates||s.m.unlinkedActions||s.m.unlinkedIndicators?
 '<p class="intel-guide-note">Hay registros pendientes de conectar o revisar. Completa sus vínculos para que el motor interprete mejor el contexto.</p>'+intelGuideAdvancedButton('memory','Revisar conexiones'):'';
 const diagnostic=s.diagnosed.length?'<div class="intel-guide-signals"><h3>Señales del diagnóstico</h3>'+s.diagnosed.slice(0,3).map(intelGuideSignal).join('')+'</div>':'<p class="intel-guide-note">Por ahora no hay señales priorizadas del diagnóstico. Esto no significa que no existan barreras.</p>';
 return '<div class="intel-guide-panel"><h2>Comprender la situación</h2>'+info+connections+diagnostic+'<div class="intel-guide-actions"><button class="secondary" type="button" onclick="go(\'Diagnóstico\')">Abrir diagnóstico ↗</button><button class="secondary" type="button" onclick="go(\'Gestión de audiencias\')">Consultar audiencias ↗</button></div></div>'+
 intelConnectedDetails(x,true);
}
function intelGuideAnticipate(s,x){
 const evaluated=s.models.filter(m=>m.status==='evaluated'&&m.mode==='shadow');
 const hint=evaluated.length?'Hay versiones que superaron la referencia inicial. Se conservan en evaluación; revisa su vigencia antes de estimar un caso.':
 s.models.length?'Los modelos registrados no han superado la evaluación requerida. No hay predicciones listas para utilizar.':
 'Aún no hay modelos reales entrenados. Se necesitan resultados comparables antes de estimar probabilidades.';
 const existing='<div class="intel-guide-panel"><h2>Explorar antes de intervenir</h2><p class="intel-guide-note">Compara hipótesis y escenarios antes de tomar una decisión. Las simulaciones son escenarios, no resultados observados.</p><div class="intel-guide-metrics">'+intelGuideMetric(s.ex.length,'Pruebas planificadas')+intelGuideMetric(s.pending.length,'Pendientes de revisar')+intelGuideMetric(evaluated.length,'Modelos en evaluación')+'</div><p class="intel-guide-note">'+hint+'</p><div class="intel-guide-actions"><button type="button" class="secondary" onclick="go(\'Simulación de agentes\')">Explorar escenarios ↗</button>'+intelGuideAdvancedButton('experiments','Planear una prueba')+intelGuideAdvancedButton('prediction','Revisar estimaciones')+intelGuideAdvancedButton('causal','Comparar alternativas')+'</div></div>';
 return typeof explorationPortfolio==='function'&&x?explorationPortfolio(x)+'<details class="hcx-fold"><summary><span class="hcx-fold-glyph">◇</span><span class="hcx-fold-titles"><strong>Herramientas y modelos existentes</strong></span></summary><div class="hcx-fold-content">'+existing+'</div></details>':existing;
}
function intelGuideAct(x,s){
 return (typeof explorationActPanel==='function'?explorationActPanel(x):'')+'<div class="intel-guide-panel"><h2>Decisiones sugeridas</h2><p class="intel-guide-note">Revisa las señales en el orden sugerido y consulta su evidencia. Ninguna intervención se ejecuta automáticamente.</p>'+
 (s.decisions.length?'<div class="intel-guide-signals">'+s.decisions.slice(0,5).map(intelGuideSignal).join('')+'</div>':'<p class="intel-guide-note">No hay recomendaciones priorizadas en los registros disponibles.</p>')+'<div class="intel-guide-actions">'+intelGuideAdvancedButton('decisions',s.decisions.length>5?'Ver todas las decisiones':'Revisar evidencias y señales')+'<button type="button" class="secondary" onclick="go(\'Intervenciones\')">Abrir intervenciones ↗</button></div></div>'+
 (typeof labBridgeIntegratedPanel==='function'?labBridgeIntegratedPanel(x):'');
}
function intelGuideLearn(s,x){
 const latest=s.adapt.slice().sort((a,b)=>String(b.latest?.end||'').localeCompare(String(a.latest?.end||'')))[0];
 const result=latest?'<article class="intel-guide-signal"><div><small>Resultado observado · '+safe(latest.latest.indicator)+'</small><strong>'+safe(latest.recommendation)+'</strong><p>'+safe(latest.confidence)+' · '+safe(latest.latest.learning)+'</p></div></article>':'<p class="intel-guide-note">Aún no hay resultados comparables para recomendar ajustes. Registra un contraste con una fuente verificable.</p>';
 return (typeof explorationLearnPanel==='function'&&x?explorationLearnPanel(x):'')+'<div class="intel-guide-panel"><h2>Aprender de los resultados</h2><div class="intel-guide-metrics">'+intelGuideMetric(s.ev.length,'Contrastes comparables')+intelGuideMetric(s.adapt.length,'Contextos con aprendizaje')+intelGuideMetric(s.ev.filter(o=>o.outcome==='target').length,'Metas alcanzadas en contrastes')+'</div>'+result+'<p class="intel-guide-note">Los resultados orientan las próximas decisiones, pero no demuestran por sí solos que la intervención causó el cambio.</p><div class="intel-guide-actions">'+intelGuideAdvancedButton('adaptation','Registrar y revisar resultados')+intelGuideAdvancedButton('optimization','Revisar prioridades')+intelGuideAdvancedButton('training','Revisar datos disponibles')+'<button type="button" class="secondary" onclick="go(\'Analítica\')">Consultar medición ↗</button></div></div>';
}
function intelGuidePage(x){
 const design=typeof explorationDesignWorkspace==='function'?explorationDesignWorkspace(x):'';if(design)return design;
 const session=intelGuideState(x),s=intelGuideSnapshot(x);
 return '<div class="hcx-intel intel-guide">'+hcxHero('Inteligencia integrada',x,'Comprende, anticipa y orienta el cambio de tu iniciativa.','RDAIM · ANÁLISIS','✦')+
 '<div class="intel-guide-layout" data-intel-layout>'+
 '<nav class="intel-guide-questions" role="tablist" aria-label="Explorar inteligencia integrada">'+INTEL_GUIDE_QUESTIONS.map(q=>intelGuideTab(q,session)).join('')+'</nav>'+
 '<div class="intel-guide-workspace" data-intel-workspace>'+
 intelGuideSection('interpretation',session,integratedAIBlock(x))+
 intelGuideSection('understand',session,intelGuideUnderstand(x,s))+intelGuideSection('anticipate',session,intelGuideAnticipate(s,x))+
 intelGuideSection('act',session,intelGuidePriority(s)+intelGuideAct(x,s))+intelGuideSection('learn',session,intelGuideLearn(s,x))+'</div></div>'+
 '<details class="hcx-fold intel-guide-advanced" data-intel-advanced '+(session.advanced?'open':'')+' ontoggle="intelGuideAdvancedToggle(this)"><summary><span class="hcx-fold-glyph">'+intelGuideIcon('settings')+'</span><span class="hcx-fold-titles"><strong>Capacidades avanzadas</strong></span><span class="hcx-fold-chevron" aria-hidden="true">⌄</span></summary><div class="hcx-fold-content">'+biaMotorPanel(x,s)+'</div></details></div>';
}
