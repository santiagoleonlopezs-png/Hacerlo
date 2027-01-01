/* HACERLO V2 · Experiencia guiada para usuarios no expertos.
   Capa de interacción separada del motor ABM, del grafo y de la calibración.
   No predice adopción real; visualiza escenarios condicionales a supuestos. */

const ABM_SCENARIO_CARDS=[
  {id:'training',icon:'book-open',symbol:'✧',step:'Aprendizaje',title:'Ayudar a aprender',intro:'¿Y si las personas supieran mejor cómo hacerlo?',detail:'Explora una mejora de capacidad.',color:'blue'},
  {id:'friction',icon:'unlock',symbol:'↗',step:'Entorno',title:'Quitar obstáculos',intro:'¿Y si hacer lo correcto fuera más fácil?',detail:'Explora la reducción de fricciones.',color:'mint'},
  {id:'incentives',icon:'target',symbol:'◎',step:'Motivación',title:'Cambiar incentivos',intro:'¿Y si hubiera más razones para actuar?',detail:'Explora una mejora de motivación.',color:'amber'},
  {id:'ambassadors',icon:'network',symbol:'◇',step:'Influencia',title:'Activar referentes',intro:'¿Y si otras personas ayudaran a difundir el cambio?',detail:'Explora influencia entre pares.',color:'violet'}
];

function abmMarkPreviewStale(){
  const output=document.getElementById('abm-output');
  if(output&&typeof output.querySelector==='function'&&output.querySelector('.abm-outcome-ready')){
    output.innerHTML='<div class="abm-result-placeholder"><h3>Tu próximo escenario está por descubrirse</h3><p>Cambiaste una decisión o un supuesto. Ejecuta otra simulación para comparar de nuevo.</p></div>';
  }
}
function abmScenarioSelect(value){
  const form=document.getElementById('abm-form');
  if(!form||!ABM_SCENARIO_CARDS.some(s=>s.id===value))return;
  form.elements.scenario.value=value;
  if(form.elements.interventionConfirmed)form.elements.interventionConfirmed.value='yes';
  form.querySelectorAll('[data-abm-scenario]').forEach(btn=>{
    const active=btn.dataset.abmScenario===value;
    btn.setAttribute('aria-pressed',String(active));
    btn.classList.toggle('is-active',active);
    const marker=btn.querySelector('.abm-scenario-check');
    if(marker)marker.textContent=active?'✓':'○';
  });
  const subtitle=document.getElementById('abm-choice-hint');
  if(subtitle)subtitle.textContent=ABM_SCENARIO_CARDS.find(s=>s.id===value).detail+' Se compara con no aplicar esa palanca.';
  abmMarkPreviewStale();
}

function abmSyncAdoptionPreview(value){
  const form=document.getElementById('abm-form');
  if(!form)return;
  const input=form.elements.initialPct;
  const num=Number(value);
  if(!Number.isFinite(num)||num<0||num>100)return;
  input.value=String(num);
  input.dataset.source='manual_hypothesis';
  const output=document.getElementById('abm-initial-value');
  if(output)output.textContent=Math.round(num)+'%';
  const track=document.getElementById('abm-initial-track');
  if(track)track.style.setProperty('--abm-pct',num+'%');
  abmMarkPreviewStale();
}
function abmUpdateObservedPreview(value){
  const output=document.getElementById('abm-initial-value');
  if(output)output.textContent=Math.round(Number(value))+'%';
  const track=document.getElementById('abm-initial-track');
  if(track)track.style.setProperty('--abm-pct',Number(value)+'%');
}

function abmReadablePct(fraction){
  const n=Number(fraction);
  return Number.isFinite(n)?(n*100).toFixed(1)+'%':'—';
}
function abmSafeStat(value){
  return Number.isFinite(Number(value)) ? Number(value).toFixed(1) : '—';
}

function renderABMVisualResult(r){
  if(!r||!Array.isArray(r.series)||!r.series.length||!r.final)return '<div class="abm-no-result">El experimento no devolvió una trayectoria válida.</div>';
  const b=Number(r.final.baseline?.mean), t=Number(r.final.intervention?.mean), d=100*Number(r.final.difference?.mean);
  const hasDelta=Number.isFinite(d),effect=Math.abs(d);
  const status=hasDelta?(d>0.05?'La palanca mejora la adopción en este modelo':d<-.05?'La palanca reduce la adopción en este modelo':'Diferencia casi nula en este modelo'):'Resultado sin diferencia calculable';
  const risk=r.parameter_origin==='provided_unvalidated'?'Parámetros proporcionados o ajustados retrospectivamente; aún sin validación prospectiva.':'Parámetros hipotéticos: es una exploración, no un pronóstico.';
  const points=(key)=>r.series.map((v,i)=>{
    const x=45+(i*574/Math.max(1,r.series.length-1));
    const y=158-Math.max(0,Math.min(1,Number(v[key]?.mean)||0))*125;
    return x.toFixed(1)+','+y.toFixed(1);
  }).join(' ');
  const names=Object.fromEntries(ABM_SCENARIO_CARDS.map(s=>[s.id,s.title]));
  return '<div class="abm-outcome-ready" aria-live="polite">'+
    '<div class="abm-outcome-top"><span class="abm-pill">✓ Escenarios comparados</span>'+
      '<span class="abm-science-mark">Simulación · no predicción</span></div>'+
    '<div class="abm-impact-number '+(d>0.05?'is-positive':d<-.05?'is-negative':'')+'">'+
      (hasDelta?(d>0?'+':'')+d.toFixed(1):'—')+
      '<span> puntos porcentuales</span></div>'+
    '<h3>'+safe(status)+'</h3>'+
    '<p class="abm-result-caption">Si probáramos <strong>'+safe(r.plannedIntervention?.name||names[r.scenario]||'esta intervención')+
      '</strong>, el modelo produciría esta comparación bajo los supuestos elegidos.</p>'+
    '<div class="abm-comparison"><div class="abm-compare-row"><div><small>Sin cambiar nada</small><strong>'+abmReadablePct(b)+'</strong></div>'+
      '<div class="abm-compare-track"><span class="abm-bar-base" style="width:'+Math.max(0,Math.min(100,b*100))+'%"></span></div></div>'+
    '<div class="abm-compare-row"><div><small>Probando la decisión</small><strong>'+abmReadablePct(t)+'</strong></div>'+
      '<div class="abm-compare-track"><span class="abm-bar-scenario" style="width:'+Math.max(0,Math.min(100,t*100))+'%"></span></div></div></div>'+
    '<div class="abm-curve-wrap"><div class="abm-curve-header"><b>Cómo podría evolucionar</b><span>'+Number(r.periods||0)+' periodos</span></div>'+
      '<svg viewBox="0 0 650 185" role="img" aria-label="Dos trayectorias de adopción simulada: sin cambio y con la intervención">' +
       [0,.5,1].map(v=>'<line x1="45" x2="619" y1="'+(158-v*125)+'" y2="'+(158-v*125)+'" stroke="currentColor" opacity=".12" stroke-dasharray="3 5"/><text x="4" y="'+(162-v*125)+'" fill="currentColor" opacity=".6" font-size="11">'+(v*100)+'%</text>').join('')+
       '<polyline points="'+points('baseline')+'" fill="none" stroke="#8cacc3" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>'+
       '<polyline points="'+points('intervention')+'" fill="none" stroke="#42ddbc" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/>'+
       '<text x="45" y="179" fill="currentColor" opacity=".65" font-size="12">Inicio</text>'+
       '<text x="575" y="179" fill="currentColor" opacity=".65" font-size="12">Final</text></svg>'+
      '<div class="abm-legend"><span><i class="abm-key-base"></i> Sin cambios</span><span><i class="abm-key-scenario"></i> Con decisión</span></div></div>'+
    renderABMTrace3D(r)+
    '<p class="abm-caveat">'+safe(risk)+' Las curvas muestran resultados posibles del mecanismo simulado, no certeza sobre personas reales.</p>'+
    '<details class="abm-result-deep"><summary>Ver resultados por audiencia y detalle científico</summary>'+renderABMResult(r)+'</details>'+
    '</div>';
}


/* Identificador corto de comparabilidad, sin datos personales.
   Incluye red, audiencias, horizonte, parámetros e inicio, salvo palanca.
   No se utiliza como mecanismo de seguridad. */
function abmScenarioFingerprint(payload){
  const obj={
    model_version:HACERLO_ABM_MODEL_VERSION,
    behavior:payload.behavior,mode:payload.mode,
    initial_adoption:payload.initial_adoption,periods:payload.periods,
    runs:payload.runs,sample_size:payload.sample_size,seed:payload.seed,
    audiences:payload.audiences,agents:payload.agents,edges:payload.edges,
    parameters:payload.parameters||null
  };
  const encoded=JSON.stringify(obj);
  let hash=2166136261;
  for(let i=0;i<encoded.length;i++){
    hash^=encoded.charCodeAt(i);
    hash=Math.imul(hash,16777619);
  }
  return 'abm-'+(hash>>>0).toString(16)+'-'+encoded.length;
}
function renderABMScenarioComparison(x,active){
  if(!active?.modelFingerprint)return '';
  const scenarios=new Map();
  for(const run of (x.modelRuns||[])){
    if(run.engine!=='abm-v1'||(active.explorationId&&run.explorationId!==active.explorationId)||run.behaviorId!==active.behaviorId||
       run.modelFingerprint!==active.modelFingerprint||!run.result?.final)continue;
    scenarios.set((run.settings?.intervention?.ref||'example')+'|'+(run.settings?.intervention?.name||'')+'|'+run.scenario,run);
  }
  const unique=[...scenarios.values()];
  if(unique.length<2)return '<p class="abm-repeat-hint">¿Quieres comparar distintas decisiones? Elige otra tarjeta y vuelve a simular manteniendo los demás supuestos.</p>';
  const labels=Object.fromEntries(ABM_SCENARIO_CARDS.map(s=>[s.id,s.title]));
  const cards=unique.map(run=>{
    const d=100*Number(run.result.final.difference?.mean||0);
    const final=100*Number(run.result.final.intervention?.mean||0);
    return '<div class="abm-past-scenario'+(run===active?' is-current':'')+'">'+
      '<small>'+safe(run.settings?.intervention?.name||labels[run.scenario]||run.scenario)+'</small>'+
      '<strong>'+(d>0?'+':'')+d.toFixed(1)+' pp</strong>'+
      '<div class="abm-past-track"><i style="width:'+Math.max(0,Math.min(100,final))+'%"></i></div>'+
      '<span>Adopción simulada: '+final.toFixed(1)+'%</span></div>';
  }).join('');
  return '<div class="abm-multi-comparison"><h3>Comparación de tus decisiones</h3>'+
    '<p>Resultados de las palancas probadas con el mismo punto de partida, red y parámetros.</p>'+
    '<div class="abm-past-grid">'+cards+'</div>'+
    '<small>La comparación corresponde únicamente al modelo ejecutado. No determina qué intervención será más efectiva en la realidad.</small></div>';
}


/* Segmentación voluntaria sobre audiencias que ya pertenecen al comportamiento.
   Si no se ha seleccionado un subconjunto, se conservan TODAS por defecto. */
function abmApplicableAudiences(x,behavior){
  if(!behavior)return [];
  const allowed=(behavior.audienceIds||[]).map(String);
  return (x.audiences||[]).filter(a=>behavior.scope!=='specific'||allowed.includes(String(a.id)));
}
function abmSelectedAudiences(x,behavior,index){
  const applicable=abmApplicableAudiences(x,behavior);
  const key=abmV2BehaviorKey(behavior,index);
  const saved=x.abmAudienceSelection?.[key];
  if(!Array.isArray(saved))return applicable;
  const ids=new Set(saved.map(String));
  return applicable.filter(a=>ids.has(String(a.id)));
}
function abmToggleAudience(audienceId,checked){
  const x=current(),form=document.getElementById('abm-form');
  if(!x||!form)return;
  const index=Number(form.elements.behaviorIndex.value),behavior=(x.behaviors||[])[index];
  const eligible=abmApplicableAudiences(x,behavior);
  if(!eligible.some(a=>String(a.id)===String(audienceId)))return;
  const before=abmSelectedAudiences(x,behavior,index);
  const chosen=new Set(before.map(a=>String(a.id)));
  if(checked)chosen.add(String(audienceId));else chosen.delete(String(audienceId));
  x.abmAudienceSelection ||= {};
  x.abmAudienceSelection[abmV2BehaviorKey(behavior,index)]=eligible.filter(a=>chosen.has(String(a.id))).map(a=>String(a.id));
  save();
  abmRefreshAudienceChoice(x,behavior,index);
}
function abmSelectAllAudiences(){
  const x=current(),form=document.getElementById('abm-form');
  if(!x||!form)return;
  const index=Number(form.elements.behaviorIndex.value),behavior=(x.behaviors||[])[index];
  if(!behavior)return;
  x.abmAudienceSelection ||= {};
  delete x.abmAudienceSelection[abmV2BehaviorKey(behavior,index)];
  save();
  abmRefreshAudienceChoice(x,behavior,index);
}
function abmRefreshAudienceChoice(x,behavior,index){
  const selected=abmSelectedAudiences(x,behavior,index),ids=new Set(selected.map(a=>String(a.id)));
  document.querySelectorAll('[data-abm-audience]').forEach(box=>{
    box.checked=ids.has(String(box.value));
  });
  const label=document.getElementById('abm-audience-summary');
  if(label)label.textContent=selected.length+' seleccionada'+(selected.length===1?'':'s')+
    (selected.length?' · '+selected.slice(0,3).map(a=>a.name).join(', ')+(selected.length>3?'…':''):' · selecciona al menos una');
  const button=document.getElementById('abm-start');
  if(button)button.disabled=!selected.length;
  const info=document.getElementById('abm-starting-info');
  if(info)info.textContent='ⓘ '+abmV2StartingInfo(x,behavior,selected);
  if(typeof abmMarkPreviewStale==='function')abmMarkPreviewStale();
}

function renderABMExperiencePage(x){
  if(!x)return '<section class="panel">Primero selecciona una iniciativa.</section>';
  const behaviors=x.behaviors||[], audiences=x.audiences||[], settings=x.abmSettings||{};
  const index=Number(settings.behaviorIndex??0);
  const bi=index>=0&&index<behaviors.length?index:0;
  const behavior=behaviors[bi];
  const eligible=abmApplicableAudiences(x,behavior);
  const target=abmSelectedAudiences(x,behavior,bi);
  const selectedIds=new Set(target.map(a=>String(a.id)));
  const linked=typeof explorationSimulationContext==='function'?explorationSimulationContext(x):null;
  const last=(x.modelRuns||[]).filter(r=>r.engine==='abm-v1'&&(!linked||r.explorationId===linked.id)&&behavior&&
    (r.behaviorId===abmV2BehaviorKey(behavior,bi)||(!r.behaviorId&&r.behavior===behavior.name))&&
    JSON.stringify((r.settings?.selectedAudienceIds||eligible.map(a=>String(a.id))).slice().sort())===
    JSON.stringify(target.map(a=>String(a.id)).slice().sort())).at(-1);
  const scenario=ABM_SCENARIO_CARDS.some(s=>s.id===settings.scenario)?settings.scenario:'friction';
  const value=(v,d)=>v===undefined||v===null?d:v;
  const initial=value(settings.initialPct,10);
  const personNodes=(x.nodes||[]).map((n,i)=>({...n,idx:i})).filter(n=>n.type==='Persona');
  const dimensions=audiences.map((a,i)=>{
    const row=(settings.dimensions||{})[String(a.id)]||{};
    return '<tr><td>'+safe(a.name||'Audiencia')+'</td>'+
      ['capability','opportunity','motivation'].map(k=>
        '<td><input aria-label="'+safe(k+' de '+a.name)+'" name="'+k+'_'+i+'" type="number" min="0" max="1" step="0.05" value="'+
          safe(value(row[k],0.5))+'"></td>').join('')+'</tr>';
  }).join('');
  const mappings=personNodes.map(n=>'<label class="abm-person-row"><span>'+safe(n.name||'Persona')+'</span>'+
      '<select aria-label="Audiencia de '+safe(n.name||'persona')+'" onchange="setABMAudienceMapping('+n.idx+',this.value)">'+
      '<option value="">Sin asignar</option>'+audiences.map(a=>'<option value="'+safe(a.id)+'"'+(abmV2AudienceId(x,n,n.idx)===String(a.id)?' selected':'')+'>'+safe(a.name)+'</option>').join('')+
      '</select></label>').join('');
  const behaviorsOptions=behaviors.map((b,i)=>'<option value="'+i+'"'+(i===bi?' selected':'')+'>'+safe(b.name||'Sin nombre')+'</option>').join('');
  const currentCard=ABM_SCENARIO_CARDS.find(s=>s.id===scenario);
  const scenarioCards=ABM_SCENARIO_CARDS.map(s=>
    '<button type="button" data-abm-scenario="'+s.id+'" aria-pressed="'+(s.id===scenario)+'" class="abm-scenario '+(s.id===scenario?'is-active ':'')+'is-'+s.color+'" onclick="abmScenarioSelect(&quot;'+s.id+'&quot;)">'+
      '<span class="abm-scenario-icon" aria-hidden="true">'+s.symbol+'</span>'+
      '<span class="abm-scenario-content"><span class="abm-scenario-label">'+s.step+'</span><strong>'+s.title+'</strong><small>'+s.intro+'</small></span>'+
      '<span class="abm-scenario-check" aria-hidden="true">'+(s.id===scenario?'✓':'○')+'</span></button>').join('');
  const info=abmV2StartingInfo(x,behavior,target);
  const research=behaviors.length&&audiences.length?renderABMResearchPanel(x,bi):'';
  return '<div class="abm-ux">'+
    '<header class="abm-hero hcx-module-heading">'+(typeof hcxModuleMark==='function'?hcxModuleMark('Simulación de agentes'):'')+'<div class="hcx-module-copy"><span class="abm-eyebrow">HACERLO · LABORATORIO DE DECISIONES · '+safe(x.name||'Iniciativa')+'</span>'+
      '<h1>¿Qué pasaría si…?</h1>'+
      '<span class="abm-hero-tag">Resultados exploratorios · Simulación de agentes</span></div>'+
      '</header>'+
    (typeof explorationSimulationBanner==='function'?explorationSimulationBanner(x):'')+
    (!behaviors.length||!audiences.length?
      '<section class="abm-empty-setup"><h2>Preparemos tu primer experimento</h2><p>Solo necesitas definir al menos un comportamiento y una audiencia en Diseño. No tienes que programar ningún modelo.</p>'+
      '<button class="primary" onclick="go(&quot;Diseño de comportamientos&quot;)">Ir a Diseño</button> <button class="secondary" onclick="go(&quot;Gestión de audiencias&quot;)">Gestionar audiencias</button></section>':
      '<div class="abm-workspace"><form id="abm-form" class="abm-form" onsubmit="runAgentSimulation(event)">'+
       '<section class="abm-block"><div class="abm-step-title"><span>01</span><div><h2>¿Qué quieres que cambie?</h2></div></div>'+
       '<label class="abm-field">Comportamiento<select name="behaviorIndex" onchange="setABMBehavior(this.value)">'+behaviorsOptions+'</select></label>'+
       '<div class="abm-audience-picker"><div class="abm-audience-heading"><strong>¿En cuáles audiencias quieres probar esta decisión?</strong><button class="secondary" type="button" onclick="abmSelectAllAudiences()">Seleccionar todas</button></div>'+'<p class="muted">Solo puedes elegir audiencias asociadas a este comportamiento en Diseño.</p><div class="abm-audience-options" role="group" aria-label="Audiencias para simular">'+eligible.map(a=>'<label class="abm-audience-option"><input type="checkbox" data-abm-audience value="'+safe(a.id)+'" '+(selectedIds.has(String(a.id))?'checked ':'')+'onchange="abmToggleAudience(this.value,this.checked)"><span>'+safe(a.name)+'</span></label>').join('')+'</div>'+'<p id="abm-audience-summary" class="abm-audience-summary" role="status">'+target.length+' seleccionada'+(target.length===1?'':'s')+(target.length?' · '+safe(target.slice(0,3).map(a=>a.name).join(', ')):' · selecciona al menos una')+'</p></div></section>'+
       '<section class="abm-block"><div class="abm-step-title"><span>02</span><div><h2>Elige una acción</h2></div></div>'+
       renderABMPlannedIntervention(x,settings)+'<div class="abm-scenario-grid" role="group" aria-label="Decisiones para simular">'+scenarioCards+'</div>'+
       '<select name="scenario" class="abm-visually-hidden" aria-label="Escenario seleccionado">'+ABM_SCENARIO_CARDS.map(s=>'<option value="'+s.id+'"'+(s.id===scenario?' selected':'')+'>'+s.title+'</option>').join('')+'</select>'+
       '<p class="abm-choice-hint" id="abm-choice-hint">'+safe(currentCard.detail)+' Se compara con no aplicar esa palanca.</p></section>'+
       '<section class="abm-block"><div class="abm-step-title"><span>03</span><div><h2>¿Desde dónde empezamos?</h2></div></div>'+
       '<div class="abm-initial-header"><div><span>Adopción inicial</span><small>Tu mejor estimación actual</small></div><output id="abm-initial-value" for="abm-initial-track">'+Math.round(Number(initial))+'%</output></div>'+
       '<input id="abm-initial-track" class="abm-range" name="initialPct" type="range" min="0" max="100" step="1" value="'+safe(initial)+'" style="--abm-pct:'+safe(initial)+'%" oninput="abmSyncAdoptionPreview(this.value)" aria-label="Porcentaje de adopción inicial">'+
       '<div class="abm-range-scale"><span>Nadie aún</span><span>Toda la población</span></div>'+
       '<p class="abm-reality-note" id="abm-starting-info">ⓘ '+safe(info)+'</p>'+
       (target.length===0?'<p class="notice">Asigna este comportamiento a una audiencia antes de simular.</p>':'')+
       '<div class="abm-run-row"><button class="abm-run" id="abm-start" type="submit"'+(!target.length?' disabled':'')+'><span>▶</span> Simular esta decisión</button><p id="abm-status" role="status" aria-live="polite">Explora escenarios con supuestos ajustables.</p></div></section>'+
       '<details class="abm-tech-settings"><summary><span>⚙</span><span><strong>Ajustar el modelo</strong><small>Red, tiempo, población y supuestos · opcional</small></span><span class="abm-chevron">⌄</span></summary>'+
       '<div class="abm-advanced-inner" oninput="abmMarkPreviewStale()" onchange="abmMarkPreviewStale()"><p class="abm-caveat">Puedes simular sin tocar nada aquí. Los valores iniciales son hipótesis, no datos estimados del diagnóstico.</p>'+
       '<div class="abm-input-grid"><label>Origen de las conexiones<select name="mode" onchange="switchABMMode(this.value)"><option value="synthetic"'+(settings.mode!=='observed'?' selected':'')+'>Red ilustrativa (recomendada al empezar)</option><option value="observed"'+(settings.mode==='observed'?' selected':'')+'>Usar vínculos registrados en el Grafo</option></select></label>'+
       '<label>Periodos de simulación<input name="periods" type="number" min="1" max="24" value="'+safe(value(settings.periods,12))+'"></label>'+
       '<label>Repeticiones del modelo<input name="runs" type="number" min="5" max="80" value="'+safe(value(settings.runs,40))+'"></label>'+
       '<label>Población simulada (red ilustrativa)<input name="sampleSize" type="number" min="2" max="500" value="'+safe(value(settings.sampleSize,150))+'"></label>'+
       '<label>Semilla de reproducción<input name="seed" type="number" min="0" max="2147483647" value="'+safe(value(settings.seed,2026))+'"></label></div>'+
       '<details id="abm-mapping" '+(settings.mode==='observed'?'':'hidden')+'><summary>Asociar nodos del grafo con audiencias</summary><p class="muted">Se usan solo personas y vínculos de influencia observados o registrados.</p><div class="abm-person-mapping">'+(mappings||'<p>No hay nodos Persona. Selecciona una red ilustrativa.</p>')+'</div></details>'+
       '<details class="abm-comb"><summary>Condiciones de capacidad, oportunidad y motivación</summary><p class="muted">COM-B. 0 = desfavorable, 1 = favorable. El 0,5 inicial es una hipótesis neutral.</p><div style="overflow:auto"><table><thead><tr><th>Audiencia</th><th>Capacidad</th><th>Oportunidad</th><th>Motivación</th></tr></thead><tbody>'+dimensions+'</tbody></table></div></details>'+
       '<label class="abm-parameter-choice"><input type="checkbox" name="useCalibrated" '+(x.abmCalibration?.behaviorKey===String(bi)?(settings.useCalibrated?'checked':''):'disabled')+'> Usar parámetros de un ajuste retrospectivo existente (no significa validación prospectiva)</label>'+
       '</div></details></form>'+
       '<aside class="abm-results" id="abm-results"><div class="abm-results-heading"><div><span class="abm-eyebrow">TU EXPERIMENTO</span><h2>¿Qué cambia con tu decisión?</h2></div><span class="abm-results-icon">↗</span></div>'+
       '<div id="abm-output">'+(last?renderABMVisualResult(last.result)+renderABMScenarioComparison(x,last):
       '<div class="abm-result-placeholder"><div class="abm-placeholder-paths"><span><i></i><i></i><i></i><i></i></span><span><i></i><i></i><i></i><i></i></span></div>'+
       '<h3>Dos caminos. Una decisión.</h3><p>Cuando simules, verás qué pasa si mantienes las condiciones actuales y qué cambia al probar tu intervención.</p><div class="abm-placeholder-legend"><span>○ Sin intervenir</span><span>✧ Con tu decisión</span></div></div>')+'</div>'+
       '</aside></div>')+
     (behavior?'<details class="abm-evidence-drawer"><summary><span>◉</span><span><strong>¿Con qué evidencia contamos?</strong><small>Registros de adopción, diagnóstico y condiciones del sistema</small></span><span>⌄</span></summary>'+
       renderABMV2Evidence(x,behavior)+renderABMV2Hypotheses(x,behavior)+'</details>':'')+
     (research?'<details class="abm-science-drawer"><summary><span>⚗</span><span><strong>Profundizar con datos y ciencia</strong><small>Calibración retrospectiva, sensibilidad y límites del modelo</small></span><span>⌄</span></summary>'+research+'</details>':'')+
     '<p class="abm-footnote">HACERLO utiliza mecanismos de capacidad, oportunidad, motivación, umbrales de adopción e influencia social. Los escenarios son exploratorios; una decisión real necesita medición y contraste posterior.</p>'+
  '</div>';
}


function abmInterventionCatalog(x){
 const key=(prefix,item)=>prefix+':'+String(item.id||JSON.stringify([item.name||item.title||'',item.createdAt||'']));
 return [
  ...(x.actions||[]).map(a=>({ref:key('action',a),name:String(a.name||'Acción sin nombre'),kind:'Acción de la iniciativa',detail:String(a.hypothesis||a.description||''),status:String(a.status||'Pendiente')})),
  ...(x.integratedAIAnalysis?.interventions||[]).map(a=>({ref:'ai:'+String(x.integratedAIAnalysis.generatedAt||'')+':'+key('',a),name:String(a.name||'Propuesta de HACERLO'),kind:'Recomendación de Inteligencia HACERLO',detail:String(a.why||''),status:'Por contrastar'})),
  ...(x.actionExplorationsV1||[]).filter(p=>p.status!=='discarded'&&!(x.actions||[]).some(a=>a.explorationId===p.id)).map(p=>({ref:'exploration:'+p.id,name:p.name,kind:p.origin==='graph'?'Propuesta del grafo':'Propuesta del sistema',detail:p.expected,status:'Por contrastar'})),
  ...(x.networkAnalysis?.intervention_hypotheses||[]).filter(h=>h.action).map(h=>({ref:key('network',h),name:String(h.action),kind:'Oportunidad del grafo',detail:String(h.rationale||''),status:'Por contrastar'}))
 ].filter((a,i,all)=>all.findIndex(v=>v.ref===a.ref)===i);
}
function renderABMPlannedIntervention(x,settings){
 const list=abmInterventionCatalog(x),choice=settings.intervention||{},found=list.find(a=>a.ref===choice.ref),ref=found?.ref||(choice.ref==='custom'?'custom':'');
 return '<div class="abm-planned-choice"><label>¿Qué acción quieres probar?<select name="interventionRef" onchange="abmPlannedChoice(this)"><option value="">Explorar una palanca libremente</option>'+['Acción de la iniciativa','Recomendación de Inteligencia HACERLO','Oportunidad del grafo','Propuesta del grafo','Propuesta del sistema'].map(kind=>{const items=list.filter(a=>a.kind===kind);return items.length?'<optgroup label="'+safe(kind)+'">'+items.map(a=>'<option value="'+safe(a.ref)+'"'+(a.ref===ref?' selected':'')+'>'+safe(a.name)+' · '+safe(a.status)+'</option>').join('')+'</optgroup>':'';}).join('')+'<option value="custom"'+(ref==='custom'?' selected':'')+'>Escribir una acción para este experimento</option></select></label>'+
 '<label class="abm-custom-intervention" '+(ref==='custom'?'':'hidden')+'>Acción que estás planeando<input name="interventionName" maxlength="160" value="'+safe(ref==='custom'?choice.name||'':'')+'" oninput="abmMarkPreviewStale()" placeholder="Ej. Simplificar el formulario de solicitudes"></label>'+
 '<p id="abm-planned-detail" class="abm-choice-hint">'+safe(found?found.kind+' · '+found.detail:'Selecciona una acción o explora libremente. No se modifica ni ejecuta ninguna acción real.')+'</p>'+
 '<input type="hidden" name="interventionConfirmed" value="'+(ref&&choice.scenario&&choice.scenario===settings.scenario?'yes':'')+'"><p class="abm-choice-hint">Elige abajo cómo esperas que actúe esta acción.</p><details class="abm-caveat"><summary>Cómo representa el modelo tu acción</summary><p>El modelo prueba la palanca seleccionada: capacidad, oportunidad o motivación +0,18; referentes activa al 10 % más conectado. Dos acciones con la misma palanca y configuración producen el mismo escenario; su nombre no estima un efecto propio.</p></details></div>';
}
function abmPlannedChoice(select){
 const form=select.form,choice=abmInterventionCatalog(current()).find(a=>a.ref===select.value),custom=form.querySelector('.abm-custom-intervention');
 if(custom)custom.hidden=select.value!=='custom';
 if(form.elements.interventionConfirmed)form.elements.interventionConfirmed.value='';
 const hint=document.getElementById('abm-planned-detail');if(hint)hint.textContent=choice?choice.kind+' · '+choice.detail:select.value==='custom'?'Escribe la acción. Solo se guardará como parte del experimento.':'Explora libremente con las palancas del modelo.';
 abmMarkPreviewStale();
}
function abmReadPlannedIntervention(x,form){
 const ref=form.elements.interventionRef?.value||'';if(!ref)return {value:null};
 const item=abmInterventionCatalog(x).find(a=>a.ref===ref);
 if(ref!=='custom'&&!item)return {error:'La acción de origen ya no está disponible. Vuelve a seleccionarla.'};
 const name=ref==='custom'?String(form.elements.interventionName?.value||'').trim():item.name;
 if(!name)return {error:'Escribe la acción que quieres simular.'};
 if(form.elements.interventionConfirmed?.value!=='yes')return {error:'Elige una palanca para indicar cómo esperas que actúe esta acción.'};
 return {value:{ref,name:name.slice(0,160),kind:item?.kind||'Acción propuesta para el experimento',detail:item?.detail||'',scenario:form.elements.scenario.value}};
}


/* Replay of one paired ABM repetition. Coordinates are a presentation layout,
   never estimated physical positions or invented links. */
function abmTrace3DData(r){
  const t=r?.trace,n=r?.agent_count,p=r?.periods;
  if(t?.version!==1||t.repetition!==1||!Number.isInteger(n)||n<2||n>500||!Number.isInteger(p)||p<1||p>24)return null;
  if(!Array.isArray(t.audience_ids)||t.audience_ids.length!==n||t.audience_ids.some(a=>typeof a!=='string'))return null;
  const valid=a=>Array.isArray(a)&&a.length===n&&a.every(v=>v===null||(Number.isInteger(v)&&v>=0&&v<=p));
  if(!valid(t.baseline)||!valid(t.intervention)||!Array.isArray(t.edges)||t.edges.length>5000||
    !t.edges.every(e=>Array.isArray(e)&&e.length===2&&e.every(i=>Number.isInteger(i)&&i>=0&&i<n)&&e[0]!==e[1]))return null;
  return {periods:p,mode:r.mode,trace:t,groups:(r.audiences||[]).map(a=>({id:String(a.id),name:String(a.name||'Audiencia')}))};
}
function renderABMTrace3D(r){
  const d=abmTrace3DData(r);
  if(!d)return '<div class="abm-trace-unavailable"><b>Visualización 3D</b><p>Esta corrida no contiene trayectorias individuales. Ejecuta una nueva simulación cuando el motor actualizado esté disponible.</p></div>';
  const encoded=encodeURIComponent(JSON.stringify(d));
  return '<details class="abm-trace" data-trace="'+encoded+'" ontoggle="abmTraceToggle(this)">'+
    '<summary>Visualización 3D <span>Explorar red y adopción</span></summary>'+
    '<div class="abm-trace-body"><p class="abm-trace-note">Una repetición apareada, no el promedio de las curvas. Estados hipotéticos de adopción; '+(d.mode==='observed'?'vínculos registrados, sin nombres personales.':'red ilustrativa generada por el modelo.')+'</p>'+
    '<div class="abm-trace-controls"><label>Escenario<select data-trace-control="scenario"><option value="intervention">Con decisión</option><option value="baseline">Sin cambios</option></select></label>'+
    '<label>Audiencia<select data-trace-control="audience"><option value="">Todas</option></select></label>'+
    '<button type="button" data-trace-control="expand" aria-expanded="false">Ampliar</button></div>'+
    '<canvas tabindex="0" role="img" aria-label="Red 3D simulada. Arrastra o usa las flechas para rotar, más y menos para acercar."></canvas>'+
    '<div class="abm-trace-legend"><span><i></i> Adopta</span><span><i></i> Aún no adopta</span><span data-trace-control="count"></span></div>'+
    '<div class="abm-trace-controls abm-trace-playback"><button type="button" data-trace-control="play">Reproducir</button>'+
    '<button type="button" data-trace-control="reset">Reiniciar</button><label>Periodo <output data-trace-control="period">0 / '+d.periods+'</output><input type="range" min="0" max="'+d.periods+'" value="0" aria-label="Periodo de simulación" data-trace-control="time"></label>'+
    '<label>Velocidad<select data-trace-control="speed"><option value="0.5">0,5×</option><option value="1" selected>1×</option><option value="2">2×</option></select></label></div>'+
    '<div class="abm-trace-controls"><button type="button" data-trace-control="minus" aria-label="Alejar">−</button><button type="button" data-trace-control="plus" aria-label="Acercar">+</button><button type="button" data-trace-control="home">Restablecer vista</button><span class="abm-trace-note">Arrastra para rotar · distribución espacial ilustrativa</span></div></div></details>';
}
function abmTraceToggle(root){
  if(!root.open){root._tracePause?.();root._traceResize?.disconnect();return;}
  if(root._traceDraw){root._traceResize?.observe(root.querySelector('canvas'));root._traceDraw();return;}
  const d=JSON.parse(decodeURIComponent(root.dataset.trace)), t=d.trace;
  const canvas=root.querySelector('canvas'), ctx=canvas.getContext('2d');
  if(!ctx)return;
  const ctl=k=>root.querySelector('[data-trace-control="'+k+'"]');
  let yaw=.5,pitch=.2,zoom=1,period=0,playing=false,frame=0,last=0,drag=null;
  const ids=[...new Set(t.audience_ids)],groups=new Map(d.groups.map(g=>[g.id,g.name]));
  ids.forEach(id=>{const o=document.createElement('option');o.value=id;o.textContent=groups.get(id)||'Audiencia';ctl('audience').append(o);});
  // Deterministic clusters on a sphere; each individual has stable coordinates.
  const totals=new Map(), seen=new Map();
  t.audience_ids.forEach(id=>totals.set(id,(totals.get(id)||0)+1));
  const golden=Math.PI*(3-Math.sqrt(5));
  const sphere=(i,n,r)=>{const y=1-2*(i+.5)/n,s=Math.sqrt(Math.max(0,1-y*y)),a=i*golden;return [r*s*Math.cos(a),r*y,r*s*Math.sin(a)];};
  const nodes=t.audience_ids.map(id=>{
    const g=ids.indexOf(id),i=seen.get(id)||0;seen.set(id,i+1);
    const c=ids.length===1?[0,0,0]:sphere(g,ids.length,.61);
    const v=sphere(i,totals.get(id),ids.length===1?.66:.29);
    return c.map((x,k)=>x+v[k]);
  });
  const draw=()=>{
    if(!root.isConnected||!root.open)return;
    const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
    const ratio=Math.min(window.devicePixelRatio||1,2);
    if(canvas.width!==Math.round(w*ratio)||canvas.height!==Math.round(h*ratio)){canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);}
    ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,w,h);
    const scale=Math.min(w,h)*.48*zoom;
    const points=nodes.map(([x,y,z])=>{
      const a=x*Math.cos(yaw)-z*Math.sin(yaw),b=x*Math.sin(yaw)+z*Math.cos(yaw);
      const v=y*Math.cos(pitch)-b*Math.sin(pitch),depth=y*Math.sin(pitch)+b*Math.cos(pitch);
      const perspective=2.8/(2.8-depth);
      return {x:w/2+a*scale*perspective,y:h/2+v*scale*perspective,z:depth,r:Math.max(2,Math.min(8,4.7*perspective*Math.sqrt(150/nodes.length)))};
    });
    const selected=ctl('audience').value, visible=i=>!selected||t.audience_ids[i]===selected;
    const trace=t[ctl('scenario').value],adopted=i=>trace[i]!==null&&trace[i]<=period;
    ctx.lineWidth=.65;
    for(const [i,j] of t.edges){
      if(!visible(i)||!visible(j))continue;
      const a=points[i],b=points[j];
      ctx.strokeStyle='rgba(149,182,212,.20)';ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();
    }
    const ordered=points.map((v,i)=>({v,i})).sort((a,b)=>a.v.z-b.v.z);
    for(const {v,i} of ordered){
      if(!visible(i))continue;
      const active=adopted(i),r=v.r;
      const gradient=ctx.createRadialGradient(v.x-r*.3,v.y-r*.45,0,v.x,v.y,r);
      gradient.addColorStop(0,active?'#d9fff5':'#d3e2f1');gradient.addColorStop(1,active?'#20a991':'#516e91');
      ctx.fillStyle=gradient;ctx.beginPath();ctx.arc(v.x,v.y,r,0,Math.PI*2);ctx.fill();
      if(active&&trace[i]===period){ctx.strokeStyle='#7de5cc';ctx.lineWidth=1;ctx.beginPath();ctx.arc(v.x,v.y,r+3,0,Math.PI*2);ctx.stroke();ctx.lineWidth=.65;}
    }
    const count=nodes.reduce((n,_,i)=>n+(visible(i)&&adopted(i)?1:0),0),total=nodes.reduce((n,_,i)=>n+(visible(i)?1:0),0);
    ctl('count').textContent=count+' / '+total+' adoptan ('+(total?Math.round(100*count/total):0)+'%)';
    ctl('period').textContent=period+' / '+d.periods;ctl('time').value=period;
  };
  const pause=()=>{playing=false;cancelAnimationFrame(frame);ctl('play').textContent='Reproducir';};
  const tick=now=>{
    if(!playing||!root.isConnected||!root.open){pause();return;}
    if(!last)last=now;
    if(now-last>=750/Number(ctl('speed').value)){last=now;period++;draw();}
    if(period>=d.periods){pause();return;}
    frame=requestAnimationFrame(tick);
  };
  const adjustZoom=f=>{zoom=Math.max(.6,Math.min(2.6,zoom*f));draw();};
  ctl('play').onclick=()=>{if(playing){pause();return;}if(period>=d.periods)period=0;draw();playing=true;last=0;ctl('play').textContent='Pausar';frame=requestAnimationFrame(tick);};
  ctl('reset').onclick=()=>{pause();period=0;draw();};
  ctl('time').oninput=e=>{pause();period=Number(e.target.value);draw();};
  ctl('scenario').onchange=draw;ctl('audience').onchange=draw;
  ctl('minus').onclick=()=>adjustZoom(1/1.2);ctl('plus').onclick=()=>adjustZoom(1.2);
  ctl('home').onclick=()=>{yaw=.5;pitch=.2;zoom=1;draw();};
  const expandedState=expanded=>{root.classList.toggle('abm-trace-expanded',expanded);ctl('expand').textContent=expanded?'Reducir':'Ampliar';ctl('expand').setAttribute('aria-expanded',String(expanded));draw();};
  root.onfullscreenchange=()=>expandedState(document.fullscreenElement===root);
  ctl('expand').onclick=async()=>{
    if(document.fullscreenElement===root){await document.exitFullscreen();return;}
    if(root.classList.contains('abm-trace-expanded')){expandedState(false);return;}
    if(root.requestFullscreen){try{await root.requestFullscreen();return;}catch(_){}}
    expandedState(true);
  };
  canvas.onpointerdown=e=>{drag=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId);};
  canvas.onpointermove=e=>{if(!drag)return;yaw+=(e.clientX-drag[0])*.012;pitch=Math.max(-1.55,Math.min(1.55,pitch+(e.clientY-drag[1])*.012));drag=[e.clientX,e.clientY];draw();};
  canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=()=>{drag=null;};
  canvas.onkeydown=e=>{if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','-','='].includes(e.key))return;e.preventDefault();if(e.key==='+'||e.key==='=')adjustZoom(1.2);else if(e.key==='-')adjustZoom(1/1.2);else{yaw+=(e.key==='ArrowRight'?.15:e.key==='ArrowLeft'?-.15:0);pitch=Math.max(-1.55,Math.min(1.55,pitch+(e.key==='ArrowDown'?.15:e.key==='ArrowUp'?-.15:0)));draw();}};
  root._tracePause=pause;root._traceDraw=draw;
  // Observe only the canvas itself; disconnect when the results are removed.
  const observer=new ResizeObserver(()=>{if(!root.isConnected){observer.disconnect();return;}draw();});
  observer.observe(canvas);root._traceResize=observer;
  draw();
}
