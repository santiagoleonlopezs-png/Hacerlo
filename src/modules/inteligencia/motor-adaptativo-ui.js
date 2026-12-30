/* Motor adaptativo dentro de Inteligencia integrada, sin nueva navegación. */
let biaMessage='',biaOpen='memory',biaDiagnosisProject=null,biaDiagnosisFilter={};
function biaDiagnosisSet(k,v){biaDiagnosisFilter[k]=v;biaOpen='decisions';render();}
function biaDiagnosisClear(){biaDiagnosisFilter={};biaOpen='decisions';render();}
function biaDiagnosisFilters(x,decisions){
 if(typeof diagScopeFiltersHTML!=='function'||typeof diagScopeMatches!=='function')return {html:'',rows:decisions};
 const key=String(x._cloudId||x.id||'');if(biaDiagnosisProject!==key){biaDiagnosisProject=key;biaDiagnosisFilter={};}
 const active=Object.values(biaDiagnosisFilter).some(Boolean);
 return {html:diagScopeFiltersHTML(x,biaDiagnosisFilter).replaceAll('diagScopeSetFilter(','biaDiagnosisSet(').replaceAll('diagScopeClear()','biaDiagnosisClear()')+(active?'<p class="muted">Filtrando señales del diagnóstico; las decisiones generales se ocultan para no atribuirles un alcance no registrado.</p>':''),rows:active?decisions.filter(r=>r.source==='Diagnóstico'&&diagScopeMatches(x,r,biaDiagnosisFilter)):decisions};
}
const biaLabel={target:'Meta alcanzada',progress:'Avance parcial',regression:'Retroceso', 'no-change':'Sin avance'};
function biaFold(key,title,sub,body){
 return '<details class="hcx-fold" data-bia-section="'+safe(key)+'" '+(biaOpen===key?'open':'')+' ontoggle="if(this.open)biaOpen=\''+key+'\'"><summary><span class="hcx-fold-glyph">◇</span><span class="hcx-fold-titles"><strong>'+title+'</strong><small>'+sub+'</small></span><span class="hcx-fold-chevron">⌄</span></summary><div class="hcx-fold-content">'+body+'</div></details>';
}
function biaTable(headers,rows,empty='Sin registros todavía.'){
 return rows.length?'<div style="overflow:auto"><table><thead><tr>'+headers.map(v=>'<th>'+safe(v)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(v=>'<td>'+safe(v)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>':'<p class="muted">'+safe(empty)+'</p>';
}
function biaOptions(rows,label='Selecciona…',selected=''){
 return '<option value="">'+safe(label)+'</option>'+rows.filter(r=>BIA.find(rows,r.id)).map(r=>'<option value="'+safe(r.id)+'" '+(String(r.id)===String(selected)?'selected':'')+'>'+safe(BIA.name(r))+'</option>').join('');
}
function biaScopeChanged(form){
 const x=current(),c=BIA.catalog(x),b=BIA.find(c.behavior,form.elements.behaviorId.value),u=form.elements.audienceId,a=form.elements.actionId,k=form.elements.indicatorId;
 u.innerHTML=b?biaOptions(c.audience.filter(r=>BIA.audienceRefs(x,b,true).includes(String(r.id))), 'Selecciona audiencia',u.value):biaOptions([]);
 const audience=u.value;
 a.innerHTML=b&&audience?biaOptions(c.action.filter(r=>BIA.behaviorRefs(x,r).includes(String(b.id))&&BIA.audienceRefs(x,r).includes(audience)), 'Selecciona intervención',a.value):biaOptions([]);
 k.innerHTML=b?biaOptions(c.indicator.filter(r=>BIA.behaviorRefs(x,r,true).includes(String(b.id))), 'Selecciona indicador',k.value):biaOptions([]);
 const metric=BIA.find(c.indicator,k.value);
 form.querySelector('[data-bia-unit]').textContent=metric?'Unidad: '+(metric.unit||'por definir')+' · Meta registrada: '+(metric.target??'sin definir'):'Selecciona el indicador para ver su unidad.';
}
async function biaPersist(message,section){
 const x=current();biaOpen=section;biaMessage='Guardando…';save();render();
 try{
  const result=typeof confirmCloudSave==='function'?await confirmCloudSave(cloudSaveVersion):{ok:false};
  biaMessage=result.ok?message:(result.message||'Guardado local; falta confirmación de Supabase.');
 }catch(error){biaMessage='No se confirmó el guardado en Supabase.'}
 if(current()===x&&page==='Inteligencia integrada')render();
}
function biaConnect(){
 const x=current();if(!x||x.temporary)return;
 try{const n=BIA.assignIds(x);if(n)void biaPersist(n+' identificadores asignados a registros existentes.','memory');else{biaMessage='Los registros ya tienen identificadores.';render()}}catch(error){alert(error.message)}
}
function biaNewExperiment(event){
 event.preventDefault();const x=current();if(!x||x.temporary)return;
 try{const v=Object.fromEntries(new FormData(event.target)),e=typeof explorationBeforeExperiment==='function'?explorationBeforeExperiment(x,v,'experiment'):null,record=BIA.create(x,v);if(e)explorationLinkedExperiment(x,e,record,'experiment');void biaPersist('Experimento guardado.','experiments')}catch(error){alert(error.message)}
}
function biaAddObservation(event){
 event.preventDefault();const x=current();if(!x||x.temporary)return;
 try{BIA.observe(x,Object.fromEntries(new FormData(event.target)));void biaPersist('Contraste guardado; recomendaciones recalculadas.','adaptation')}catch(error){alert(error.message)}
}
function biaPrefillLegacy(button){
 const x=current(),e=x?.experiments?.[Number(button.dataset.index)],f=document.getElementById('bia-experiment-form');
 if(!e||e.version==='bia1'||!f)return;
 f.elements.name.value=e.name||'';f.elements.assumption.value=e.assumption||'';
 f.closest('details').open=true;f.scrollIntoView?.({block:'start'});f.elements.name.focus();
}
function biaExperimentHint(select){
 const e=BIA.find(current()?.experiments,select.value),node=select.form.querySelector('[data-bia-contrast]');
 node.textContent=e?e.behavior+' · '+e.audience+' · '+e.intervention+' · '+e.indicator+' ('+e.unit+') · '+e.start+' a '+e.end:'Selecciona el experimento para consultar su alcance y periodo.';
}
function biaImportReadings(button){
 const f=button.form,x=current(),e=BIA.find(x?.experiments,f.elements.experimentId.value),values=e?BIA.scopedReadings(x,e):null;
 if(!values)return alert('No hay un par de mediciones registradas con los mismos identificadores de comportamiento, audiencia e indicador, unidad, fuente y fechas válidas. Puedes registrar el contraste con una fuente verificada.');
 f.elements.baseline.value=values.baseline.value;f.elements.baselineDate.value=values.baseline.date;
 f.elements.observed.value=values.observed.value;f.elements.observedDate.value=values.observed.date;
 f.elements.source.value=('Base: '+values.baseline.source+' · Observación: '+values.observed.source).slice(0,500);
}
function biaExperimentForm(x,c){
 const exp=typeof explorationExperimentPrefill==='function'?explorationExperimentPrefill(x,'experiment'):null,sc=exp?.scope||{},b=BIA.find(c.behavior,sc.behaviorId),u=BIA.find(c.audience,sc.audienceId);
 const link=exp?'<div class="notice">Exploración: '+safe(exp.title)+' <button type="button" class="secondary" onclick="explorationCancelDraft(\'experiment\')">Desvincular</button></div><input type="hidden" name="explorationId" value="'+safe(exp.id)+'">':'';
 const audiences=b?c.audience.filter(r=>BIA.audienceRefs(x,b,true).includes(String(r.id))):[],actions=b&&u?c.action.filter(r=>BIA.behaviorRefs(x,r).includes(String(b.id))&&BIA.audienceRefs(x,r).includes(String(u.id))):[],indicators=b?c.indicator.filter(r=>BIA.behaviorRefs(x,r,true).includes(String(b.id))):[];
 return '<form id="bia-experiment-form" onsubmit="biaNewExperiment(event)">'+link+'<div class="grid"><label>Nombre<input name="name" required maxlength="180" value="'+safe((exp?.title||'').slice(0,180))+'"></label><label>Comportamiento<select name="behaviorId" required onchange="biaScopeChanged(this.form)">'+biaOptions(c.behavior,'Selecciona…',sc.behaviorId)+'</select></label><label>Audiencia<select name="audienceId" required onchange="biaScopeChanged(this.form)">'+biaOptions(audiences,'Selecciona audiencia',sc.audienceId)+'</select></label><label>Intervención<select name="actionId" required>'+biaOptions(actions,'Selecciona intervención',actions.filter(a=>exp&&a.explorationId===exp.id).length===1?actions.find(a=>a.explorationId===exp.id).id:'')+'</select></label><label>Indicador<select name="indicatorId" required onchange="biaScopeChanged(this.form)">'+biaOptions(indicators,'Selecciona indicador',sc.indicatorId)+'</select></label><label>Dirección esperada<select name="direction" required><option value="increase">Aumentar</option><option value="decrease">Reducir</option><option value="maintain">Mantener</option></select></label><label>Valor esperado<input name="expected" type="number" step="any" required></label><span data-bia-unit class="muted">Selecciona el indicador para ver su unidad.</span><label>Inicio del periodo<input name="start" type="date" required></label><label>Fin del periodo<input name="end" type="date" required></label></div><label>Hipótesis de cambio<textarea name="assumption" maxlength="2000" required>'+safe((exp?.hypothesis||exp?.title||'').slice(0,2000))+'</textarea></label><button class="primary" type="submit">Guardar experimento</button></form>';
}
function biaObservationForm(x,experiments){
 const pending=experiments.filter(e=>!BIA.arr(x.observations).some(o=>o.version==='bia1'&&String(o.experimentId)===String(e.id)));
 return pending.length?'<form onsubmit="biaAddObservation(event)"><label>Experimento<select required name="experimentId" onchange="biaExperimentHint(this)">'+biaOptions(pending,'Selecciona…',typeof explorationContrastPrefill==='function'?explorationContrastPrefill(x):'')+'</select></label><p class="muted" data-bia-contrast>Selecciona el experimento para consultar su alcance y periodo.</p><button class="secondary" type="button" onclick="biaImportReadings(this)">Recuperar mediciones vinculadas</button><div class="grid"><label>Valor de línea base<input required name="baseline" type="number" step="any"></label><label>Fecha de línea base<input required name="baselineDate" type="date"></label><label>Valor observado<input required name="observed" type="number" step="any"></label><label>Fecha de medición<input required name="observedDate" type="date"></label></div><label>Fuente verificable (misma audiencia, indicador y método)<input name="source" required maxlength="500" placeholder="Ej. informe de medición, encuesta o registro"></label><label>Aprendizaje y factores externos<textarea name="learning" required maxlength="2000"></textarea></label><p class="muted">Registra datos del periodo finalizado, comparables para la audiencia definida. Una medición global no representa automáticamente a una audiencia.</p><button class="primary">Registrar contraste</button></form>':'<p class="muted">No hay experimentos pendientes de contraste. Crea uno en Experimentación.</p>';
}
function biaComparison(x,evidence){
 const rows=[];
 function days(o){return (Date.parse(o.end)-Date.parse(o.start))/86400000}
 for(let i=0;i<evidence.length;i++)for(let j=i+1;j<evidence.length;j++){
  const a=evidence[i],b=evidence[j];
  if(rows.length>=20)break;
  if(['behaviorId','audienceId','indicatorId','metricSignature','direction'].every(k=>String(a[k])===String(b[k]))&&days(a)===days(b)){
   rows.push([a.scenario,b.scenario,a.start+' → '+a.end,b.start+' → '+b.end,a.delta+' '+a.unit,b.delta+' '+b.unit]);
  }
 }
 return biaTable(['Experimento A','Experimento B','Periodo A','Periodo B','Cambio A','Cambio B'],rows,'Aún no hay dos contrastes con el mismo comportamiento, audiencia, indicador, método, dirección y duración.');
}
function biaMotorPanel(x,summary){
 if(!x||x.temporary)return '';
 const {c,m,decisions,ex,ev,adapt}=summary||{c:BIA.catalog(x),m:BIA.memory(x),decisions:BIA.decisions(x),ex:BIA.arr(x.experiments).filter(e=>e.version==='bia1'),ev:BIA.evidence(x),adapt:BIA.adaptations(x)};
 const legacy=BIA.arr(x.experiments).map((e,index)=>({e,index})).filter(({e})=>e.version!=='bia1');
 const oldObs=BIA.arr(x.observations).filter(o=>o.version!=='bia1');
 const recordNames=(kind,ids)=>ids.map(v=>BIA.name(BIA.find(c[kind],v))).join(', ')||'Sin vínculo';
 const memory='<section class="panel"><h3>Conexiones por comportamiento</h3><p class="muted">Vínculos de los registros originales. No se duplican datos ni se deducen relaciones faltantes.</p>'+
 (m.missing?'<p class="notice">'+m.missing+' registros todavía no tienen identificador estable.</p><button class="secondary" onclick="biaConnect()">Asignar identificadores faltantes</button>':'')+
 (m.duplicates?'<p class="notice">'+m.duplicates+' registros tienen identificadores ambiguos; revisarlos en origen antes de vincularlos.</p>':'')+
 biaTable(['Comportamiento','Audiencias','Intervenciones','Indicadores','Mediciones vinculadas','Historial indicadores','Hallazgos vinculados','Factores segmentados','Simulaciones'],m.rows.map(r=>[r.name,recordNames('audience',r.audiences),recordNames('action',r.actions),recordNames('indicator',r.indicators),r.measurements,r.historyCount,r.findings.length,r.scopedFactors.length,r.runs]))+
 '<p class="muted">'+m.unlinkedActions+' intervenciones sin comportamiento o audiencia; '+m.unlinkedIndicators+' indicadores sin comportamiento; '+m.legacyFindings+' hallazgos con referencias históricas no estables.</p><div class="flex"><button class="secondary" onclick="go(\'Diseño de comportamientos\')">Comportamientos</button><button class="secondary" onclick="go(\'Gestión de audiencias\')">Audiencias</button><button class="secondary" onclick="go(\'Intervenciones\')">Intervenciones</button><button class="secondary" onclick="go(\'Indicadores\')">Indicadores</button></div></section>';
 const scoped=biaDiagnosisFilters(x,decisions),visibleDecisions=scoped.rows;
 const decision='<section class="panel"><h3>Decisiones priorizadas</h3><p class="muted">Primero vacíos y vencimientos, luego evidencia observada y señales, finalmente hipótesis. No hay ejecución automática.</p>'+scoped.html+
 (visibleDecisions.length?'<div class="hcx-ai-choices">'+visibleDecisions.slice(0,8).map(biaDecisionCard).join('')+'</div>'+(visibleDecisions.length>8?'<details><summary>Ver '+(visibleDecisions.length-8)+' decisiones adicionales</summary>'+visibleDecisions.slice(8).map(biaDecisionCard).join('')+'</details>':''):'<p class="muted">No hay señales suficientes en los registros disponibles.</p>')+'</section>';
 const experimentation='<section class="panel"><h3>Diseñar experimento</h3><p class="muted">Define de antemano qué se medirá, en qué audiencia, mediante qué intervención y en qué periodo.</p>'+biaExperimentForm(x,c)+'</section><section class="panel"><h3>Experimentos registrados</h3>'+
 biaTable(['Experimento','Comportamiento','Audiencia','Intervención','Indicador','Periodo','Meta','Diseño','Estado'],ex.map(e=>[e.name,e.behavior,e.audience,e.intervention,e.indicator,e.start+' → '+e.end,e.expected+' '+e.unit,e.designTiming==='prospective'?'Prospectivo':'Retrospectivo',ev.some(o=>o.experimentId===e.id)?'Contrastado':BIA.arr(x.observations).some(o=>o.experimentId===e.id)?'Contraste no comparable':'Por contrastar']))+
 (legacy.length?'<details><summary>Escenarios anteriores ('+legacy.length+')</summary><p class="muted">Se conservan los registros históricos. Puedes convertirlos en experimentos vinculados sin sobrescribirlos.</p>'+legacy.map(({e,index})=>'<article class="dash-card"><strong>'+safe(e.name)+'</strong><p>'+safe(e.assumption)+'</p><small>'+safe(e.audience)+' · '+safe(e.intervention)+'</small><p><button class="secondary" data-index="'+index+'" onclick="biaPrefillLegacy(this)">Usar como hipótesis</button></p></article>').join('')+'</details>':'')+'</section>';
 const adaptation='<section class="panel"><h3>Contrastar resultados reales</h3>'+biaObservationForm(x,ex)+'</section><section class="panel"><h3>Comparaciones descriptivas</h3>'+biaTable(['Experimento','Línea base','Esperado','Observado','Cambio','Resultado','Fuente'],ev.map(o=>[o.scenario,o.baseline+' '+o.unit,o.expected+' '+o.unit,o.observed+' '+o.unit,o.delta+' '+o.unit,biaLabel[o.outcome],o.source]))+
 biaComparison(x,ev)+'<p class="muted">No son estimaciones causales: diferencias en exposición, estacionalidad, medición o condiciones externas pueden explicar los cambios.</p></section>'+
 '<section class="panel"><h3>Aprendizaje acumulado</h3>'+ (adapt.length?adapt.map(v=>'<article class="dash-card"><strong>'+safe(BIA.name(BIA.find(c.action,v.latest.actionId)))+' · '+safe(BIA.name(BIA.find(c.audience,v.latest.audienceId)))+'</strong><p>'+safe(v.recommendation)+'</p><p class="muted">'+safe(v.confidence)+' · '+v.positive+' con avance/meta y '+v.negative+' sin avance/retroceso. Último: '+safe(biaLabel[v.latest.outcome])+'.</p><small>'+safe(v.latest.learning)+'</small></article>').join(''):'<p class="muted">El motor ajustará sus recomendaciones cuando registres contrastes comparables. No se presupone eficacia.</p>')+
 (oldObs.length?'<details><summary>Aprendizajes históricos ('+oldObs.length+')</summary>'+biaTable(['Fecha','Escenario','Indicador','Esperado','Observado','Aprendizaje'],oldObs.map(o=>[o.date,o.scenario,o.indicator,o.expected,o.observed,o.learning]))+'</details>':'')+'</section>';
 return '<section class="panel hcx-main-panel"><h2>Motor de inteligencia comportamental adaptativa</h2><p class="muted">Conecta la evidencia, prioriza decisiones, contrasta experimentos y retroalimenta las recomendaciones de esta iniciativa.</p>'+
 '<div class="triple"><div><strong>'+m.rows.length+'</strong><p class="muted">Comportamientos conectables</p></div><div><strong>'+decisions.length+'</strong><p class="muted">Decisiones y señales</p></div><div><strong>'+ev.length+'/'+ex.length+'</strong><p class="muted">Experimentos contrastados</p></div></div>'+
 '<p role="status" class="muted">'+safe(biaMessage)+'</p></section>'+
 biaFold('memory','Memoria comportamental','Vínculos y cobertura de los registros',memory)+biaFold('decisions','Decisión','Señales y recomendaciones en una lectura',decision)+
 biaFold('experiments','Experimentación','Hipótesis, indicadores y periodos comparables',experimentation)+biaFold('adaptation','Adaptación','Contrastes observados y aprendizaje acumulado',adaptation)+(typeof biaAdvancedPanel==='function'?biaAdvancedPanel(x):'');
}
function biaDecisionCard(s){
 return '<article class="hcx-ai-choice"><small class="muted">'+safe(s.source)+'</small><h4>'+safe(s.title)+'</h4><p>'+safe(s.detail)+'</p>'+
 (s.target!=='Inteligencia integrada'?'<button type="button" class="secondary" data-target="'+safe(s.target)+'" onclick="go(this.dataset.target)">Consultar origen ↗</button>':'')+'</article>';
}
function biaHomePanel(x){
 if(!x||x.temporary)return '';
 const counts=BIA.memory(x),decisions=BIA.decisions(x),contrasts=BIA.evidence(x);
 return '<section class="ci-panel"><div class="ci-panel-head"><div><h3>Inteligencia comportamental adaptativa</h3><p class="muted">'+safe(x.name)+'</p></div><button type="button" class="secondary" onclick="go(\'Inteligencia integrada\')">Abrir inteligencia integrada ↗</button></div><p>'+counts.rows.length+' comportamientos · '+decisions.length+' señales y decisiones · '+contrasts.length+' contrastes válidos</p></section>';
}

