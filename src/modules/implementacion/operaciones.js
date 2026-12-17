/* Seguimiento del portafolio: fuente única de mediciones dentro de Medición. */
function openPortfolioMetric(button){
 const row=button.closest('[data-portfolio-metric-id]');
 const item=db.initiatives.find(i=>String(i.id)===row?.getAttribute('data-portfolio-metric-id'));
 if(!item)return;
 db.selected=item.id;save();go('Analítica');
}
function portfolioMetricSummary(){
 const all=db.initiatives||[];
 if(!all.length)return '<section class="panel hcx-portfolio-metrics"><h2>Seguimiento de indicadores · Portafolio</h2><p class="muted">Aún no hay iniciativas con mediciones.</p><button class="secondary" type="button" onclick="go(\'Iniciativas\')">Ir a iniciativas</button></section>';
 const labels=[['ins_personas','INS personas'],['ins_proceso','INS proceso'],['cnps','CNPS']];
 const value=(i,k)=>{
   const h=((i.metricHistory||{})[k]||[]);
   let v=typeof eeHomeMetric==='function'?eeHomeMetric(i,k):null;
   v=v||(h.length?h[h.length-1]:null);
   if(!v||v.value===null||v.value===undefined||v.value==='')return '<span class="hcx-metric-missing">Sin registro</span>';
   return '<strong>'+safe(v.value)+'</strong>'+(v.note||v.date?'<small>'+safe(v.note||v.date)+'</small>':'');
 };
 return '<section class="panel hcx-portfolio-metrics"><div class="hcx-portfolio-metric-head"><div><span class="ci-eyebrow">MEDICIÓN · PORTAFOLIO</span>'+
  '<h2>Seguimiento de indicadores</h2><p class="muted">Última medición disponible por iniciativa. Abre una iniciativa para ver su historial y tendencias.</p></div></div>'+
  '<div class="hcx-portfolio-metric-table"><table><thead><tr><th scope="col">Iniciativa</th>'+
   labels.map(([,label])=>'<th scope="col">'+label+'</th>').join('')+'<th scope="col">Acción</th></tr></thead><tbody>'+
  all.map(i=>'<tr data-portfolio-metric-id="'+safe(String(i.id))+'"><th scope="row">'+safe(i.name)+'</th>'+
   labels.map(([k])=>'<td>'+value(i,k)+'</td>').join('')+
   '<td><button type="button" class="secondary" onclick="openPortfolioMetric(this)">Ver detalle ↗</button></td></tr>').join('')+
  '</tbody></table></div><p class="notice">Los valores mantienen sus escalas originales; no se calcula un promedio entre INS y CNPS.</p></section>';
}
const coreMetricNames={ins_personas:'INS personas',ins_proceso:'INS proceso',cnps:'CNPS'};
function metricCard(x,label,key){return medCoreCard(x,label,key);}
let metricEntryReturnFocus=null;
function openMetricEntry(key){
 const x=current();if(!x)return;
 metricEntryReturnFocus=document.activeElement;
 let root=$('metric-entry');
 if(!root){
  document.body.insertAdjacentHTML('beforeend',`<div id="metric-entry" class="metric-overlay"><form class="metric-dialog" role="dialog" aria-modal="true" aria-labelledby="metric-title" onsubmit="recordCoreMetric(event)"><div class="flex" style="justify-content:space-between"><h2 id="metric-title">Registrar medición</h2><button type="button" class="secondary" onclick="closeMetricEntry()">Cerrar ×</button></div><input name="key" type="hidden"><label>Fecha<input name="date" type="date" required></label><label>Valor<input name="value" type="number" step="any" required></label><label>Período (opcional)<input name="period" placeholder="Ej. Octubre 2026"></label><label>Definición y escala<input name="definition" placeholder="Ej. Porcentaje, escala de -100 a 100"></label><label>Observaciones<textarea name="notes" placeholder="Contexto de esta medición"></textarea></label><button class="primary" type="submit">Guardar medición</button></form></div>`);
  root=$('metric-entry');
  root.addEventListener('keydown',event=>{
   if(event.key==='Escape'){event.preventDefault();event.stopPropagation();closeMetricEntry();return;}
   if(event.key!=='Tab')return;
   const focusable=Array.from(root.querySelectorAll('button:not(:disabled),input:not([type="hidden"]):not(:disabled),textarea:not(:disabled),select:not(:disabled)'));
   const first=focusable[0],last=focusable.at(-1);
   if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus();}
   else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus();}
  });
 }
 const form=root.querySelector('form'),now=new Date();
 form.elements.key.value=key;
 form.elements.date.value=now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0')+'-'+String(now.getDate()).padStart(2,'0');
 for(const field of ['value','period','notes'])form.elements[field].value='';
 form.elements.definition.value=x.metrics[key+'_definition']||'';
 $('metric-title').textContent='Registrar · '+coreMetricNames[key];root.style.display='flex';
 if(typeof hcxRememberForm==='function')hcxRememberForm(form);
 form.elements.value.focus();
}
function closeMetricEntry(){
 const root=$('metric-entry');if(!root||root.style.display==='none')return;
 const form=root.querySelector('form');
 if(typeof hcxFormChanged==='function'&&hcxFormChanged(form)&&!confirm('Tienes una medición sin guardar. ¿Quieres descartarla?'))return;
 root.style.display='none';
 const trigger=metricEntryReturnFocus?.isConnected?metricEntryReturnFocus:document.querySelector('[data-metric-entry="'+form.elements.key.value+'"]');
 trigger?.focus();
}
function recordCoreMetric(e){e.preventDefault();let f=e.target,x=current(),k=f.elements.key.value,v=Number(f.elements.value.value);if(!String(f.elements.value.value).trim()||!Number.isFinite(v))return alert('Ingresa un valor válido');x.metricHistory=x.metricHistory||{};x.metricHistory[k]=x.metricHistory[k]||[];x.metricHistory[k].push({date:f.elements.date.value,value:v,period:f.elements.period.value,notes:f.elements.notes.value,definition:f.elements.definition.value,source:'Registro manual'});x.metricHistory[k].sort((a,b)=>a.date.localeCompare(b.date));x.metrics[k]=x.metricHistory[k].at(-1).value;x.metrics[k+'_definition']=f.elements.definition.value;save();if(typeof hcxRememberForm==='function')hcxRememberForm(f);render();closeMetricEntry()}
function toggleMetricHistory(k){let el=$('metric-history-'+k);if(el)el.classList.toggle('hide')}
function metricHistoryView(x,key){const source=medCoreSeries(x,key);return '<p class="muted">'+safe(source.label)+'</p>'+medSeriesChart(source.rows,{label:coreMetricNames[key]});}
function setObjective(v){current().objective=v;save()}function setField(k,v){current()[k]=v;save()}function setMetric(k,v){current().metrics[k]=v;save()}
function addBehavior(e){
 e.preventDefault();
 const x=current(),fd=new FormData(e.target),z=Object.fromEntries(fd);
 const name=String(fd.get('name')||'').trim(),selected=fd.getAll('existingIndicators');
 if(!name)return alert('Indica el comportamiento observable.');
 z.name=name;
 z.audienceIds=fd.getAll('audienceIds');
 z.observableReviewed=fd.get('observableReviewed')==='on';
 z.developmentLevel=behaviorDevelopmentValue(fd.get('developmentLevel'));
 if(z.scope==='specific'&&!z.audienceIds.length)return alert('Selecciona al menos una audiencia o utiliza Todas las audiencias.');
 const panel=e.target.querySelector('.behavior-create-indicator-new');
 const indicator=panel?behaviorIndicatorFromFields(panel,true):null;
 if(indicator?.name){
  if(!indicator.measureType||!indicator.unit)return alert('Selecciona cómo vamos a medirlo y la unidad del indicador.');
  const error=behaviorIndicatorValidation(indicator);if(error)return alert(error);
 }
 for(const key of ['existingIndicators','kind','indicator','target','newIndicatorDefinition','newIndicatorMeasureType','newIndicatorUnit','newIndicatorScale','newIndicatorScaleMin','newIndicatorScaleMax','newIndicatorBaseline','newIndicatorValue'])delete z[key];
 z.id='beh-'+Date.now()+'-'+Math.random().toString(36).slice(2,7);
 x.behaviors.push(z);
 linkBehaviorIndicators(x,z,selected);
 if(indicator?.name){
  const now=new Date().toISOString();
  Object.assign(indicator,{id:typeof crypto!=='undefined'&&crypto.randomUUID?crypto.randomUUID():'ind-'+Date.now(),behavior:z.name,behaviorIds:[String(z.id)],history:indicator.value!==''?[{date:now,value:Number(indicator.value)}]:[],revisionHistory:[]});
  x.indicators.push(indicator);
 }
 behaviorDesignFormOpen=false;save();render();
}
function removeBehavior(i){if(confirm('¿Eliminar este comportamiento? Los indicadores ya creados se conservarán.')){let x=current(),b=x.behaviors[i];linkBehaviorIndicators(x,b,[]);for(const a of x.actions||[]){if(Array.isArray(a.behaviorIds))a.behaviorIds=a.behaviorIds.filter(id=>String(id)!==String(b.id));}x.behaviors.splice(i,1);save();render()}}
function addSystemVariable(e){e.preventDefault();current().systemVariables.push(Object.fromEntries(new FormData(e.target)));save();render()}
function addSystemLink(e){e.preventDefault();let z=Object.fromEntries(new FormData(e.target));if(z.from===z.to)return alert('Elige dos variables diferentes');current().systemLinks.push({from:Number(z.from),to:Number(z.to),sign:Number(z.sign),delay:!!z.delay,evidence:z.evidence});save();render()}
function setNote(v){let x=current();x.notes=x.notes||{};x.notes[phase]=v;save()}function xPhase(){current().phase=phase;save();render()}function setDim(d,v){current().dimensions[d]=Number(v);save();render()}
function addIndicator(e){e.preventDefault();let z=Object.fromEntries(new FormData(e.target));z.history=z.value!==''?[{date:new Date().toISOString(),value:Number(z.value)}]:[];current().indicators.push(z);save();render()}function updateIndicator(i,v){let z=current().indicators[i];z.value=v;z.history=z.history||[];if(v!=='')z.history.push({date:new Date().toISOString(),value:Number(v)});save();render()}
// Vínculos opcionales de una acción: solo registros de la iniciativa activa.
function behaviorScopeToggle(input){
 if(!input.checked||!['behaviorIds','behavior','audienceIds','audienceGroupIds'].includes(input.name))return;
 if(['audienceIds','audienceGroupIds'].includes(input.name)){const otherName=input.name==='audienceIds'?'audienceGroupIds':'audienceIds';input.form.querySelectorAll('input[name="'+otherName+'"]').forEach(other=>other.checked=false);}
 for(const other of input.form.querySelectorAll('input[type="checkbox"][name="'+input.name+'"]')){
  if(other!==input&&(input.value==='__transversal__'||other.value==='__transversal__'))other.checked=false;
 }
}
function actionLinkRecords(x,key){
 if(key==='behaviorIds')ensureBehaviorIds(x);
 if(key==='audienceGroupIds')return typeof audGroups==='function'?audGroups(x).map(g=>({...g,name:audGroupLabel(x,g)})):[];
 return (key==='audienceIds'?[{id:'__transversal__',name:'Audiencias transversales'},...(x.audiences||[])]:[{id:'__transversal__',name:'Transversal'},...(x.behaviors||[])]).filter(r=>r.id!=null&&String(r.id)!=='');
}
function actionLinkIds(x,key,ids){
 if(Array.isArray(ids)&&ids.includes('__transversal__'))return ['__transversal__'];
 const valid=new Set(actionLinkRecords(x,key).map(r=>String(r.id)));
 return [...new Set((Array.isArray(ids)?ids:[]).map(String))].filter(id=>valid.has(id));
}
function actionLinksEditor(x){
 const group=(key,label,empty)=>'<div><p><strong>'+label+'</strong></p><div class="association-options">'+(actionLinkRecords(x,key).map(r=>'<label><input type="checkbox" name="'+key+'" value="'+safe(r.id)+'" onchange="behaviorScopeToggle(this);actionLinksRefresh(this.form)"><span>'+safe(r.name||'Sin nombre')+'</span></label>').join('')||'<p class="muted">'+empty+'</p>')+'</div></div>';
 return '<details class="association-picker" data-action-links><summary>Audiencias y comportamientos vinculados (opcional)</summary><div class="grid">'+group('audienceIds','Audiencias','Aún no hay audiencias registradas.')+(actionLinkRecords(x,'audienceGroupIds').length?group('audienceGroupIds','O grupos de audiencia',''):'')+group('behaviorIds','Comportamientos','Aún no hay comportamientos diseñados.')+'</div><p class="muted">Selecciona uno o varios de cada tipo, o deja ambos sin selección.</p></details>';
}
function actionLinksRefresh(form){
 const panel=form?.querySelector('[data-action-links]');if(!panel)return;
 const audiences=panel.querySelectorAll('input[name="audienceIds"]:checked').length,groups=panel.querySelectorAll('input[name="audienceGroupIds"]:checked').length,behaviors=panel.querySelectorAll('input[name="behaviorIds"]:checked').length;
 panel.querySelector('summary').textContent='Audiencias y comportamientos vinculados (opcional)'+(audiences||groups||behaviors?' · '+(groups?groups+' grupos':audiences+' audiencias')+' / '+behaviors+' comportamientos':'');
}
function actionLinksSet(form,action){
 const panel=form?.querySelector?.('[data-action-links]');if(!panel)return;
 for(const key of ['audienceIds','audienceGroupIds','behaviorIds']){
  const ids=new Set(key==='audienceIds'&&action?.audienceGroupIds?.length?[]:actionLinkIds(current(),key,action?.[key]));
  panel.querySelectorAll('input[name="'+key+'"]').forEach(input=>{input.checked=ids.has(String(input.value));});
 }
 panel.open=false;
 actionLinksRefresh(form);
}

// Una acción de aprendizaje conserva su diseño instruccional en el mismo
// registro, tanto si se edita desde Diseño como desde Implementación.
function actionLearningApplies(form,action){
 const dimension=String(form?.elements?.namedItem('dimension')?.value??action?.dimension??'').trim().toLocaleLowerCase('es');
 return dimension==='aprendizaje'||action?.designOrigin?.kind==='learning'||!!action?.learningDesign;
}
function actionLearningFields(x,action){
 if(typeof ddInstructionFields!=='function')return '';
 const old=action?.learningDesign||{},r=action?.designOrigin?.kind==='learning'&&typeof ddRecords==='function'?ddRecords(x,'learning').find(v=>String(v.id)===String(action.designOrigin.id)):null;
 const guide=r&&typeof ddLearningGuide==='function'?ddLearningGuide(x,r,old.topic):{},plan=old.instructionalDesignV1??guide.instructionalDesignV1??{};
 return '<details class="dd-learning-action-optional" open><summary><span>Diseño instruccional (opcional)</span></summary><div class="dd-learning-action-body"><label>Metodología o formato (opcional)<input name="learningFormat" maxlength="150" value="'+safe(old.format??guide.method??'')+'" placeholder="Tu propia metodología"></label>'+ddInstructionFields(plan)+'<label>Evidencia de aprendizaje (opcional)<input name="learningMeasurement" maxlength="250" value="'+safe(action?.measurement??guide.evidence??'')+'" placeholder="¿Cómo sabrás que se aprendió?"></label></div></details>';
}
function actionLearningSet(form,action=null){
 const panel=form?.querySelector?.('[data-action-learning]');if(!panel)return;
 panel.hidden=!actionLearningApplies(form,action);panel.innerHTML=panel.hidden?'':actionLearningFields(current(),action);
}
function actionLearningRefresh(form){
 const panel=form?.querySelector?.('[data-action-learning]');if(!panel)return;
 const index=String(form.elements.namedItem('editIndex')?.value??'').trim(),action=index!==''?current()?.actions?.[Number(index)]:null;
 const applies=actionLearningApplies(form,action);
 if(applies&&!panel.firstElementChild)panel.innerHTML=actionLearningFields(current(),action);
 panel.hidden=!applies;
}
function actionLearningRead(form,fd,existing,z){
 const panel=form?.querySelector?.('[data-action-learning]');
 if(panel&&!panel.hidden&&panel.querySelector('[data-dd-steps]')&&typeof ddInstructionRead==='function'){
  const old=existing?.learningDesign||{};
  z.learningDesign={...old,format:String(fd.get('learningFormat')??old.format??'').trim().slice(0,150),instructionalDesignV1:ddInstructionRead(form)};
  z.measurement=String(fd.get('learningMeasurement')??existing?.measurement??'').trim().slice(0,250);
 }
 for(const key of ['learningFormat','learningMeasurement','instructionObjective','instructionTitle','instructionActivity','instructionMinutes','instructionResources'])delete z[key];
}
function addAction(e){
 e.preventDefault();
 const x=current(),f=e.target;
 if(!x||!f)return;
 const fd=new FormData(f),z=Object.fromEntries(fd);
 const rawIndex=String(z.editIndex??'').trim();
 delete z.editIndex; // El índice de edición es estado de UI, no un dato de la acción.
 // Un registro de acción, múltiples mecanismos vinculados.
 const existing=rawIndex!==''?x.actions?.[Number(rawIndex)]:null;
 try{actionLearningRead(f,fd,existing,z);}catch(err){return alert(err.message||'Revisa el diseño instruccional.');}
 if(f.querySelector?.('[data-action-links]')){
  z.audienceGroupIds=actionLinkIds(x,'audienceGroupIds',fd.getAll('audienceGroupIds'));
  if(z.audienceGroupIds.length&&!audGroupValid(x,z.audienceGroupIds))return alert('Revisa los grupos seleccionados y sus integrantes.');
  z.audienceIds=z.audienceGroupIds.length?audGroupScope(x,z.audienceGroupIds):actionLinkIds(x,'audienceIds',fd.getAll('audienceIds'));
  z.behaviorIds=actionLinkIds(x,'behaviorIds',fd.getAll('behaviorIds'));
 }
 delete z.mechanisms;
 z.mechanisms=typeof actionMechanismsRead==='function'?actionMechanismsRead(f,existing):Array.isArray(existing?.mechanisms)?existing.mechanisms:['ninguno'];
 z.name=String(z.name||'').trim();
 if(!z.name)return alert('Escribe el nombre de la acción.');
 if(z.start&&z.end&&z.end<z.start)return alert('La fecha final debe ser igual o posterior a la inicial');
 if(rawIndex!==''){
   const i=Number(rawIndex);
   if(!Number.isSafeInteger(i)||i<0||!x.actions?.[i])
     return alert('Esta acción ya no está disponible. Vuelve a seleccionarla.');
   // Actualiza en el mismo registro y conserva estado, origen, medición, ID,
   // fechas de creación y vínculos utilizados por el análisis sistémico o la IA.
   if(x.actions[i].activationSequence?.length&&JSON.stringify((x.actions[i].audienceGroupIds||[]).slice().sort())!==JSON.stringify((z.audienceGroupIds||[]).slice().sort()))return alert('Esta acción tiene activaciones vinculadas. Crea otra acción para modificar su alcance de grupos.');
   Object.assign(x.actions[i],z,{updatedAt:new Date().toISOString()});
 }else{
   x.actions.push({...z,status:'Pendiente'});
 }
 save();render();
}
function editAction(i){
 const x=current(),action=x?.actions?.[i],f=document.getElementById('action-form');
 if(!action||!f)return;
 const editor=document.getElementById('action-editor');
 if(editor)editor.open=true; // El formulario está plegado hasta que se crea o edita una acción.
 f.elements.namedItem('editIndex').value=String(i);
 for(const field of ['name','dimension','owner','start','end','source','hypothesis']){
   const control=f.elements.namedItem(field);
   if(control)control.value=String(action[field]??'');
 }
 if(typeof actionMechanismsSet==='function')actionMechanismsSet(f,action);
 actionLinksSet(f,action);actionLearningSet(f,action);
 const title=document.getElementById('action-form-title');
 if(title)title.textContent='Editar acción';
 const submit=document.getElementById('action-submit');
 if(submit)submit.textContent='Guardar cambios';
 document.getElementById('action-cancel')?.classList.remove('hide');
 (editor||f.closest('.panel'))?.scrollIntoView({behavior:'smooth',block:'start'});
 if(typeof hcxRememberForm==='function')hcxRememberForm(f);
 f.elements.namedItem('name')?.focus({preventScroll:true});
}
function cancelActionEdit(){
 const f=document.getElementById('action-form');
 if(!f)return;
 f.reset();
 if(typeof actionMechanismsSet==='function')actionMechanismsSet(f,null);
 actionLinksSet(f,null);
 f.elements.namedItem('editIndex').value='';actionLearningSet(f,null);
 const title=document.getElementById('action-form-title');
 if(title)title.textContent='Nueva acción';
 const submit=document.getElementById('action-submit');
 if(submit)submit.textContent='+ Crear acción';
 document.getElementById('action-cancel')?.classList.add('hide');
 const editor=document.getElementById('action-editor');
 if(editor)editor.open=false;
}
function setAction(i,v){current().actions[i].status=v;save();render()}
function toggleReverse(sel){let form=sel.form,group=form.querySelector('.reverse-fields'),on=sel.value==='bidirectional';group.hidden=!on;group.querySelectorAll('input,select').forEach(el=>el.disabled=!on)}
function addNode(e){e.preventDefault();let x=current(),n=Object.fromEntries(new FormData(e.target));n.name=String(n.name||'').trim();if(!n.name)return alert('Indica un nombre');if((n.type==='Persona'||n.type==='Equipo')&&typeof graphAudienceKey==='function'){let match=(x.nodes||[]).find(v=>(v.type==='Persona'||v.type==='Equipo')&&graphAudienceKey(v.name)===graphAudienceKey(n.name));if(match)return alert('Este nombre ya existe en el grafo. Puedes editar o vincular el registro existente.')}x.nodes.push(n);if(typeof graphSyncAudiences==='function')graphSyncAudiences(x);x.graphSelectedNode=x.nodes.length-1;x.graphSelectedEdge=null;x.networkAnalysis=null;save();render()}
function addEdge(e){e.preventDefault();let z=Object.fromEntries(new FormData(e.target));if(z.source===z.target)return alert('Selecciona dos nodos diferentes');let relation=z.relation==='Otra'?(z.customRelation||'Otra').trim():z.relation;let edge={s:Number(z.source),t:Number(z.target),relation,relationKey:normalizeRelation(relation),evidence:z.evidence||'Declarada'};if(z.measureType&&z.measureValue!==''){edge.measureType=z.measureType;edge.measureValue=Number(z.measureValue);if(z.measureUnit)edge.measureUnit=z.measureUnit}current().edges.push(edge);save();render()}
function addCausal(e){e.preventDefault();current().causal.push(Object.fromEntries(new FormData(e.target)));save();render()}
function exportData(){let b=new Blob([JSON.stringify(db,null,2)],{type:'application/json'}),u=URL.createObjectURL(b),a=document.createElement('a');a.href=u;a.download='HACERLO_respaldo.json';a.click();URL.revokeObjectURL(u)}
function importData(e){let f=e.target.files[0];if(!f)return;let r=new FileReader();r.onload=()=>{try{let d=JSON.parse(r.result);if(!Array.isArray(d.initiatives))throw Error();if(confirm('¿Reemplazar los datos locales por el archivo importado?')){db=d;save();go('Inicio')}}catch(e){alert('Archivo de respaldo no válido')}};r.readAsText(f)}

// Relaciones múltiples por ID; lectura compatible con asociaciones antiguas por nombre.
function ensureBehaviorIds(x){(x.behaviors||[]).forEach(b=>{if(!b.id)b.id='beh-'+Date.now()+'-'+Math.random().toString(36).slice(2,10);});}
function indicatorBehaviorIds(x,r){ensureBehaviorIds(x);return Array.isArray(r.behaviorIds)?r.behaviorIds.map(String):(x.behaviors||[]).filter(b=>r.behavior&&b.name===r.behavior).map(b=>String(b.id));}
function indicatorHasBehavior(x,r,b){return indicatorBehaviorIds(x,r).some(id=>id==='__transversal__'||id===String(b.id));}
function indicatorBehaviorLabel(x,r){const ids=indicatorBehaviorIds(x,r);if(ids.includes('__transversal__'))return 'Transversal';return (x.behaviors||[]).filter(b=>ids.includes(String(b.id))).map(b=>b.name).join(', ')||(!Array.isArray(r.behaviorIds)?r.behavior||'':'');}
function writeIndicatorBehaviorIds(x,r,ids){if(ids.includes('__transversal__')){r.behaviorIds=['__transversal__'];r.behavior='Transversal';return;}const valid=new Set((x.behaviors||[]).map(b=>String(b.id)));r.behaviorIds=[...new Set(ids.map(String))].filter(id=>valid.has(id));r.behavior=(x.behaviors||[]).find(b=>r.behaviorIds.includes(String(b.id)))?.name||'';}
function behaviorIndicatorOptions(items,value){
 const list=[...items];if(value&&!list.includes(value))list.push(value);
 return list.map(item=>'<option value="'+safe(item)+'"'+(String(value||'')===String(item)?' selected':'')+'>'+safe(item)+'</option>').join('');
}
function behaviorIndicatorTypes(){
 return typeof indicatorMeasureTypes==='function'?indicatorMeasureTypes():typeof RESULT_TYPES!=='undefined'?RESULT_TYPES:['Conteo de eventos o casos','Porcentaje de cumplimiento','Impacto en resultados'];
}
function behaviorIndicatorUnits(){
 return typeof indicatorMeasureUnits==='function'?indicatorMeasureUnits():typeof RESULT_UNITS!=='undefined'?RESULT_UNITS:['Cantidad','Porcentaje (%)','Puntos / índice','Escala'];
}
function behaviorIndicatorFields(record={},newRecord=false){
 const data=record||{},field=(k)=>newRecord?{name:({name:'indicator',type:'kind',definition:'newIndicatorDefinition',measureType:'newIndicatorMeasureType',unit:'newIndicatorUnit',scale:'newIndicatorScale',scaleMin:'newIndicatorScaleMin',scaleMax:'newIndicatorScaleMax',baseline:'newIndicatorBaseline',target:'target',value:'newIndicatorValue'})[k]}:{dataIndField:k};
 const attr=k=>newRecord?'name="'+field(k).name+'"':'data-indicator-field="'+k+'"';
 const text=k=>safe(data[k]??'');
 const selectedType=data.type||(newRecord?'Gestión':'');
 const optionsType=behaviorIndicatorOptions(['Gestión','Predictivos','Resultados'],selectedType);
 const hasScale=data.unit==='Escala';
 return '<div class="behavior-indicator-fields'+(newRecord?' behavior-indicator-fields-new':'')+'">'+
  '<div class="behavior-indicator-form-grid"><label>Nombre del indicador<input '+attr('name')+' value="'+(newRecord?'':text('name'))+'" placeholder="Ej. Número de eventos de riesgo"></label>'+
  '<label>Tipo de indicador<select '+attr('type')+'>'+optionsType+'</select></label></div>'+
  '<label>Definición / fórmula<input '+attr('definition')+' value="'+text('definition')+'" placeholder="Qué se registra y cómo se calcula"></label>'+
  '<div class="behavior-indicator-form-grid"><label>¿Cómo vamos a medirlo?<select '+attr('measureType')+'><option value="">Seleccionar medición</option>'+behaviorIndicatorOptions(behaviorIndicatorTypes(),data.measureType)+'</select></label>'+
  '<label>Unidad de medición<select '+attr('unit')+' onchange="behaviorIndicatorToggleScale(this.closest(\'.behavior-indicator-fields\'))"><option value="">Seleccionar unidad</option>'+behaviorIndicatorOptions(behaviorIndicatorUnits(),data.unit)+'</select></label></div>'+
  '<div class="behavior-indicator-scale" data-indicator-scale'+(hasScale?'':' hidden')+'><label>Rango de escala<select '+attr('scale')+' onchange="behaviorIndicatorToggleScale(this.closest(\'.behavior-indicator-fields\'))">'+behaviorIndicatorOptions(['1-5','1-10','1-100','Personalizada'],data.scale||'1-5')+'</select></label>'+
  '<div class="behavior-indicator-form-grid" data-indicator-custom-scale'+(hasScale&&data.scale==='Personalizada'?'':' hidden')+'><label>Desde<input type="number" step="any" '+attr('scaleMin')+' value="'+text('scaleMin')+'"></label><label>Hasta<input type="number" step="any" '+attr('scaleMax')+' value="'+text('scaleMax')+'"></label></div></div>'+
  '<div class="behavior-indicator-form-grid behavior-indicator-values"><label>Línea base<input type="number" step="any" '+attr('baseline')+' value="'+text('baseline')+'"></label><label>Meta<input type="number" step="any" '+attr('target')+' value="'+text('target')+'"></label><label>Actual<input type="number" step="any" '+attr('value')+' value="'+text('value')+'"></label></div></div>';
}
function behaviorIndicatorToggleScale(fields){
 if(!fields)return;
 const unit=fields.querySelector('[data-indicator-field="unit"],[name="newIndicatorUnit"]')?.value||'';
 const scale=fields.querySelector('[data-indicator-field="scale"],[name="newIndicatorScale"]')?.value||'1-5';
 const box=fields.querySelector('[data-indicator-scale]'),custom=fields.querySelector('[data-indicator-custom-scale]');
 if(box)box.hidden=unit!=='Escala';
 if(custom)custom.hidden=unit!=='Escala'||scale!=='Personalizada';
}
function behaviorIndicatorValidation(data){
 if(typeof indicatorValidateMeasurement==='function')return indicatorValidateMeasurement(data);
 const vals=[data.baseline,data.target,data.value].filter(v=>String(v??'').trim()!=='');
 if(vals.some(v=>!Number.isFinite(Number(v))))return 'Los valores deben ser numéricos.';
 if(data.unit==='Porcentaje (%)'&&vals.some(v=>Number(v)<0||Number(v)>100))return 'El porcentaje debe estar entre 0 y 100.';
 if(data.unit==='Escala'){
  const range=data.scale==='Personalizada'?[Number(data.scaleMin),Number(data.scaleMax)]:String(data.scale||'1-5').split('-').map(Number);
  if(!Number.isFinite(range[0])||!Number.isFinite(range[1])||range[0]>=range[1]||vals.some(v=>Number(v)<range[0]||Number(v)>range[1]))return 'Revisa los límites de la escala.';
 }
 return '';
}
function behaviorIndicatorFromFields(container,newRecord){
 const pairs=newRecord?[
  ['name','indicator'],['type','kind'],['definition','newIndicatorDefinition'],['measureType','newIndicatorMeasureType'],['unit','newIndicatorUnit'],['scale','newIndicatorScale'],['scaleMin','newIndicatorScaleMin'],['scaleMax','newIndicatorScaleMax'],['baseline','newIndicatorBaseline'],['target','target'],['value','newIndicatorValue']
 ]:['name','type','definition','measureType','unit','scale','scaleMin','scaleMax','baseline','target','value'].map(k=>[k,k]);
 return Object.fromEntries(pairs.map(([k,name])=>[k,String(container.querySelector(newRecord?'[name="'+name+'"]':'[data-indicator-field="'+name+'"]')?.value??'').trim()]));
}
function behaviorSaveInlineIndicator(button,index){
 const x=current(),indicator=x?.indicators?.[index],panel=button.closest('.behavior-indicator-option');
 if(!indicator||!panel)return;
 const data=behaviorIndicatorFromFields(panel,false);
 if(!data.name)return alert('Indica el nombre del indicador.');
 if(!data.measureType||!data.unit)return alert('Selecciona cómo vamos a medirlo y la unidad.');
 const error=behaviorIndicatorValidation(data);if(error)return alert(error);
 const changes=Object.keys(data).filter(k=>String(indicator[k]??'')!==String(data[k]??''));
 if(changes.length){
  const date=new Date().toISOString();
  indicator.revisionHistory ||= [];
  indicator.revisionHistory.push({date,changes:changes.map(k=>({field:k,previous:indicator[k]??'',current:data[k]}))});
  if(changes.includes('value')&&data.value!==''){indicator.history ||= [];indicator.history.push({date,value:Number(data.value)});}
  Object.assign(indicator,data);
  save();
 }
 const label=panel.querySelector('.behavior-indicator-option-name');
 if(label)label.textContent=data.name;
 const meta=panel.querySelector('.behavior-indicator-option-meta');
 if(meta)meta.textContent=' · '+data.type+' · '+data.measureType+' · '+data.unit;
 const status=panel.querySelector('[data-indicator-status]');
 if(status){status.textContent=changes.length?'Indicador actualizado. Se refleja en todos los comportamientos vinculados.':'Sin cambios pendientes.';status.hidden=false;}
}
function behaviorNewIndicatorDetails(behaviorIndex=null){
 const saveButton=Number.isInteger(behaviorIndex)?'<button class="secondary" type="button" onclick="behaviorCreateIndicatorForBehavior(this,'+behaviorIndex+')">Crear y vincular indicador</button>':'';
 return '<details class="behavior-create-optional behavior-create-indicator-new"><summary>Crear un indicador nuevo <small>Opcional</small></summary>'+
  '<p class="behavior-indicator-help">Se guardará como un único indicador de la iniciativa, vinculado a este comportamiento.</p>'+
  behaviorIndicatorFields({},true)+saveButton+'</details>';
}
function behaviorIndicatorChoices(x,b){
 ensureBehaviorIds(x);
 const selected=(x.indicators||[]).filter(r=>b&&indicatorHasBehavior(x,r,b));
 if(!x.indicators.length)return '<div data-behavior-indicator-holder><p class="muted">Aún no hay indicadores. Puedes crear uno aquí o en Resultados → Indicadores.</p></div>';
 return '<div data-behavior-indicator-holder><details class="association-picker behavior-indicator-picker"><summary>Seleccionar indicadores · '+selected.length+' seleccionados</summary><div class="association-options behavior-indicator-options">'+
  x.indicators.map((r,i)=>{
   const linked=(x.behaviors||[]).filter(behavior=>indicatorHasBehavior(x,r,behavior)).length;
   return '<div class="behavior-indicator-option"><div class="behavior-indicator-option-head"><label><input type="checkbox" name="existingIndicators" value="'+i+'"'+(indicatorBehaviorIds(x,r).includes('__transversal__')?' checked disabled':b&&indicatorHasBehavior(x,r,b)?' checked':'')+' onchange="updateAssociationCount(this)"><span><b class="behavior-indicator-option-name">'+safe(r.name)+'</b><small class="muted behavior-indicator-option-meta"> · '+safe(r.type||'Sin tipo')+' · '+safe(r.measureType||'Sin medición')+' · '+safe(r.unit||'Sin unidad')+'</small></span></label><button type="button" class="secondary behavior-indicator-edit-button" onclick="const d=this.closest(\'.behavior-indicator-option\').querySelector(\'.behavior-indicator-edit\');d.hidden=!d.hidden;this.setAttribute(\'aria-expanded\',String(!d.hidden));" aria-expanded="false">Editar indicador</button></div>'+
   '<div class="behavior-indicator-edit" hidden><small class="behavior-indicator-help">'+(linked>1?'Compartido por '+linked+' comportamientos. Los cambios se reflejarán en todos.':'Puedes modificar el indicador sin salir del comportamiento.')+'</small>'+
   behaviorIndicatorFields(r,false)+
   '<div class="behavior-indicator-inline-actions"><button type="button" class="primary" onclick="behaviorSaveInlineIndicator(this,'+i+')">Guardar indicador</button><small data-indicator-status hidden role="status"></small></div></div></div>';
  }).join('')+'</div><p class="muted">Selecciona los indicadores que correspondan. «Editar indicador» modifica su ficha original; no genera duplicados.</p></details></div>';
}
function behaviorRefreshIndicatorChoices(form,b){
 const holder=form?.querySelector('[data-behavior-indicator-holder]');if(!holder)return;
 const priorSelection=new Map([...holder.querySelectorAll('input[name="existingIndicators"]')].map(el=>[el.value,el.checked]));
 const wrapper=document.createElement('div');wrapper.innerHTML=behaviorIndicatorChoices(current(),b);
 const replacement=wrapper.firstElementChild;
 holder.replaceWith(replacement);
 const picker=replacement.querySelector('.behavior-indicator-picker');
 if(picker)picker.open=true;
 replacement.querySelectorAll('input[name="existingIndicators"]').forEach(input=>{
  if(priorSelection.has(input.value))input.checked=priorSelection.get(input.value);
 });
 const input=replacement.querySelector('input[name="existingIndicators"]');
 if(input)updateAssociationCount(input);
}
function behaviorCreateIndicatorForBehavior(button,behaviorIndex){
 const x=current(),b=x?.behaviors?.[behaviorIndex];
 if(!b)return;
 const panel=button.closest('.behavior-create-indicator-new'),form=button.closest('form');
 const data=behaviorIndicatorFromFields(panel,true);
 if(!data.name)return alert('Indica el nombre del nuevo indicador.');
 if(!data.measureType||!data.unit)return alert('Selecciona cómo vamos a medirlo y la unidad.');
 const error=behaviorIndicatorValidation(data);if(error)return alert(error);
 ensureBehaviorIds(x);
 data.id=typeof crypto!=='undefined'&&crypto.randomUUID?crypto.randomUUID():'ind-'+Date.now();
 data.behaviorIds=[String(b.id)];data.behavior=b.name;
 const now=new Date().toISOString();
 data.history=data.value!==''?[{date:now,value:Number(data.value)}]:[];
 data.revisionHistory=[];
 x.indicators.push(data);save();
 behaviorRefreshIndicatorChoices(form,b);
 panel.open=false;
 panel.querySelector('[name="indicator"]').value='';
 const hint=document.createElement('p');hint.className='behavior-indicator-help';hint.textContent='Indicador creado y vinculado. Puedes modificarlo desde la lista de indicadores asociados.';
 panel.appendChild(hint);
}

function updateAssociationCount(input){behaviorScopeToggle(input);const picker=input.closest('.association-picker');picker.querySelector('summary').textContent='Seleccionar '+(input.name==='behaviorIds'?'comportamientos':'indicadores')+' · '+picker.querySelectorAll('input:checked').length+' seleccionados';}
function linkBehaviorIndicators(x,b,selected){ensureBehaviorIds(x);const indexes=new Set(selected.map(String));x.indicators.forEach((r,i)=>{const ids=indicatorBehaviorIds(x,r).filter(id=>id!==String(b.id));if(indexes.has(String(i)))ids.push(String(b.id));writeIndicatorBehaviorIds(x,r,ids);});}
function saveBehaviorIndicators(e,i){e.preventDefault();const x=current(),b=x.behaviors[i];if(!b)return;linkBehaviorIndicators(x,b,new FormData(e.target).getAll('existingIndicators'));save();render();}
function indicatorBehaviorChoices(x,r){ensureBehaviorIds(x);const ids=indicatorBehaviorIds(x,r);return `<details class="association-picker"><summary>Seleccionar comportamientos · ${ids.length} seleccionados</summary><div class="association-options">${actionLinkRecords(x,'behaviorIds').map(b=>`<label><input type="checkbox" name="behaviorIds" value="${safe(b.id)}"${ids.includes(String(b.id))?' checked':''} onchange="updateAssociationCount(this)"><span>${safe(b.name)}</span></label>`).join('')||'<p class="muted">Aún no hay comportamientos.</p>'}</div><p class="muted">Transversal incluye todos los comportamientos actuales y futuros. Sin selección: indicador general de la iniciativa.</p></details>`;}

function behaviorDevelopmentValue(value){
 if(typeof value!=='number'&&typeof value!=='string')return null;
 if(String(value).trim()==='')return null;
 const n=Number(value);
 return Number.isInteger(n)&&n>=1&&n<=10?n:null;
}
function behaviorDevelopmentField(b={}){
 const level=behaviorDevelopmentValue(b.developmentLevel);
 return `<label>Nivel de desarrollo (opcional)<select name="developmentLevel"><option value=""${level===null?' selected':''}>Sin valorar</option>${Array.from({length:10},(_,i)=>i+1).map(n=>`<option value="${n}"${level===n?' selected':''}>${n}/10${n===1?' · Inicial':n===10?' · Consolidado':''}</option>`).join('')}</select><small class="muted">Valoración manual del desarrollo conductual. No es una medición automática de adopción.</small></label>`;
}
function behaviorEditForm(x,b,i){return `<details id="behavior-edit-${i}" class="behavior-edit"><summary>Editar comportamiento</summary><form onsubmit="saveBehaviorEdit(event,${i})"><label>Comportamiento observable<input name="name" required value="${safe(b.name)}"></label><label>Descripción y contexto<textarea name="description">${safe(b.description||'')}</textarea></label>${behaviorDevelopmentField(b)}<label class="behavior-observable-review"><input name="observableReviewed" type="checkbox" ${b.observableReviewed===true?'checked':''}><span>Revisé que describe una acción observable y verificable.</span></label><label>Alcance<select name="scope" onchange="this.form.querySelector('[data-edit-audiences]').hidden=this.value!=='specific'"><option value="all"${b.scope!=='specific'?' selected':''}>Todas las audiencias (incluidas las futuras)</option><option value="specific"${b.scope==='specific'?' selected':''}>Audiencias específicas</option></select></label><div data-edit-audiences${b.scope!=='specific'?' hidden':''}>${x.audiences.map(a=>`<label class="behavior-audience-option"><input type="checkbox" name="audienceIds" value="${safe(a.id)}"${(b.audienceIds||[]).includes(a.id)?' checked':''}><span>${safe(a.name)}</span></label>`).join('')||'<p class="muted">Crea primero una audiencia.</p>'}</div><h3>Indicadores asociados</h3>${behaviorIndicatorChoices(x,b)}${behaviorNewIndicatorDetails(i)}<div class="flex"><button class="primary" type="submit">Guardar cambios</button><button class="secondary" type="button" onclick="cancelBehaviorEdit(${i})">Cancelar</button></div></form></details>`;}
function editBehavior(i){const el=document.getElementById('behavior-edit-'+i);if(!el)return;const card=el.closest('.behavior-registered');if(card)card.open=true;el.open=true;el.querySelector('input[name="name"]').focus();}
function cancelBehaviorEdit(i){const el=document.getElementById('behavior-edit-'+i);if(el){el.querySelector('form').reset();el.open=false;}render();}
function saveBehaviorEdit(e,i){e.preventDefault();const x=current(),b=x.behaviors[i];if(!b)return;const fd=new FormData(e.target),name=String(fd.get('name')||'').trim(),scope=fd.get('scope'),audiences=fd.getAll('audienceIds');if(!name)return alert('Indica el comportamiento observable');if(scope==='specific'&&!audiences.length)return alert('Selecciona al menos una audiencia o utiliza Todas las audiencias');ensureBehaviorIds(x);x.indicators.forEach(r=>writeIndicatorBehaviorIds(x,r,indicatorBehaviorIds(x,r)));b.name=name;b.description=String(fd.get('description')||'');b.developmentLevel=behaviorDevelopmentValue(fd.get('developmentLevel'));b.observableReviewed=fd.get('observableReviewed')==='on';b.scope=scope;b.audienceIds=audiences;b.updatedAt=new Date().toISOString();linkBehaviorIndicators(x,b,fd.getAll('existingIndicators'));save();render();}

// Detalle de comportamiento cerrado inicialmente; conserva edición y eliminación.
function behaviorRegisteredCard(x,b,i){
 const indicators=(x.indicators||[]).filter(r=>indicatorHasBehavior(x,r,b));
 const number=indicators.length, plural=number===1?'indicador':'indicadores';
 return `<details class="behavior-registered behavior-design-row"><summary class="behavior-design-row-summary"><span class="behavior-design-row-copy"><strong>${safe(b.name)}</strong><small>${behaviorAudienceLabel(x,b)} · ${number} ${plural}</small></span><span class="behavior-design-chevron" aria-hidden="true">⌄</span></summary><div class="behavior-design-row-details">${b.description?`<p class="muted">${safe(b.description)}</p>`:''}<p class="behavior-design-linked"><strong>Indicadores:</strong> ${safe(indicators.map(r=>r.name).join(', ')||'Sin asociar')}</p>${behaviorEditForm(x,b,i)}<div class="behavior-design-row-actions"><button class="secondary" type="button" onclick="editBehavior(${i})">Editar comportamiento</button><button class="secondary" type="button" onclick="removeBehavior(${i})">Eliminar</button></div></div></details>`;
}
let behaviorDesignFormOpen=false,behaviorDesignFormInitiative=null;
function behaviorDesignFormState(x){
 const currentId=String(x.id);
 if(behaviorDesignFormInitiative!==currentId){
  behaviorDesignFormInitiative=currentId;
  behaviorDesignFormOpen=!(x.behaviors||[]).length;
 }
 return behaviorDesignFormOpen;
}
function behaviorDesignFormToggle(el){behaviorDesignFormOpen=!el.open}
function behaviorDesignFormShow(){
 behaviorDesignFormOpen=true;
 const el=document.getElementById('behavior-design-creator');
 if(el){el.open=true;el.scrollIntoView({behavior:'smooth',block:'start'});el.querySelector('input[name="name"]')?.focus()}
}
let behaviorExploreInitiative=null,behaviorExploreAudience='__all__',behaviorExploreSearch='',behaviorExploreSelected=null,behaviorExploreMatrixOpen=false,behaviorExploreDetailOpen=false,behaviorExploreView='mapa';

function behaviorExploreRef(b,i){return String(b.id||"index:"+i)}

function behaviorExploreEnsure(x){
 ensureBehaviorIds(x);
 if(behaviorExploreInitiative!==String(x.id)){
  behaviorExploreInitiative=String(x.id);
  behaviorExploreAudience="__all__";
  behaviorExploreSearch="";
  behaviorExploreSelected=null;
  behaviorExploreMatrixOpen=false;
  behaviorExploreDetailOpen=false;
  behaviorExploreView='mapa';
  behaviorRadarTouchRef=null;
 }
 if(behaviorExploreAudience!=="__all__"&&!(x.audiences||[]).some(a=>String(a.id)===String(behaviorExploreAudience)))behaviorExploreAudience="__all__";
}

function behaviorExploreMatchesAudience(b,audience){
 return audience==="__all__"||b.scope!=="specific"||(b.audienceIds||[]).some(id=>String(id)===String(audience));
}

function behaviorExploreVisible(x){
 behaviorExploreEnsure(x);
 const term=behaviorExploreSearch.trim().toLocaleLowerCase("es");
 return (x.behaviors||[]).map((b,i)=>({b,i,ref:behaviorExploreRef(b,i)})).filter(({b})=>
  behaviorExploreMatchesAudience(b,behaviorExploreAudience)&&
  (!term||[b.name,b.description].some(v=>String(v||"").toLocaleLowerCase("es").includes(term)))
 );
}

function behaviorExploreSelectedRecord(x,visible){
 if(!visible.length){behaviorExploreSelected=null;return null}
 const selection=visible.find(row=>row.ref===behaviorExploreSelected)||visible[0];
 behaviorExploreSelected=selection.ref;
 return selection;
}


/* Completitud orientativa del diseño: comprueba registros, no garantiza calidad científica.
   La observabilidad requiere confirmación explícita, nunca inferida por el título. */
function behaviorDesignQuality(x,b){
 const audienceValid=b.scope!=='specific'||(b.audienceIds||[]).some(id=>(x.audiences||[]).some(a=>String(a.id)===String(id)));
 const indicators=(x.indicators||[]).filter(ind=>indicatorHasBehavior(x,ind,b));
 const steps=[
  {name:'Acción observable',done:!!String(b.name||'').trim()&&b.observableReviewed===true,
    hint:'Confirmar que el título describe una acción que puede observarse y verificarse.'},
  {name:'Descripción y contexto',done:!!String(b.description||'').trim(),
    hint:'Precisar en qué actividad o situación debe ocurrir el comportamiento.'},
  {name:'Audiencia definida',done:audienceValid,
    hint:'Seleccionar audiencias existentes o usar el alcance general.'},
  {name:'Indicador asociado',done:indicators.length>0,
    hint:'Asociar al menos un indicador para observar la ejecución.'}
 ];
 const completed=steps.filter(step=>step.done).length;
 const started=!!String(b.description||'').trim()||indicators.length>0||b.observableReviewed===true||
   (b.scope==='specific'&&(b.audienceIds||[]).length>0);
 const status=completed===steps.length?'Diseño completo':started?'Por completar':'Borrador';
 return {status,completed,total:steps.length,steps,css:status==='Diseño completo'?'complete':status==='Por completar'?'partial':'draft'};
}
function behaviorDesignQualityBadge(quality){
 return '<span class="behavior-quality-tag is-'+quality.css+'">'+safe(quality.status)+'</span>';
}
function behaviorDesignQualityPanel(quality){
 return '<details class="behavior-quality-review"><summary>'+
   behaviorDesignQualityBadge(quality)+
   '<span class="behavior-quality-review-progress">'+quality.completed+' de '+quality.total+' criterios</span>'+
   '<span class="behavior-quality-review-more">Revisar diseño <span aria-hidden="true">⌄</span></span></summary>'+
   '<div class="behavior-quality-review-body">'+quality.steps.map(step=>
    '<div class="behavior-quality-step '+(step.done?'is-done':'is-pending')+'"><span aria-hidden="true">'+(step.done?'✓':'○')+'</span><div><strong>'+safe(step.name)+'</strong>'+
    (!step.done?'<small>'+safe(step.hint)+'</small>':'')+'</div></div>'
   ).join('')+
   '<p>El estado indica que se registraron los elementos del diseño; no certifica que el comportamiento o sus indicadores sean científicamente válidos.</p></div></details>';
}

// Arrastrar y soltar directamente la tarjeta. El clic normal sigue abriendo la ficha.
let behaviorDragFrom=null,behaviorTouchDrag=null,behaviorDragSuppressClickUntil=0;
function behaviorOrderAllowed(){
 return behaviorExploreAudience==="__all__"&&!behaviorExploreSearch.trim();
}
function behaviorReorder(from,to){
 const x=current(),list=x?.behaviors;
 if(!behaviorOrderAllowed()||!Array.isArray(list)||
   !Number.isSafeInteger(from)||!Number.isSafeInteger(to)||
   from<0||to<0||from>=list.length||to>=list.length||from===to)return false;
 const old=list.slice(),selected=list[from];
 list.splice(from,1);
 list.splice(to,0,selected);
 // Compatibilidad con hallazgos antiguos que guardaron posiciones numéricas
 // en lugar del ID estable de un comportamiento.
 const indexMap=old.map(b=>list.indexOf(b));
 (x.diagnosisFindings||[]).forEach(f=>{
  if(!Array.isArray(f.behaviors))return;
  f.behaviors=f.behaviors.map(ref=>{
   const value=String(ref);
   if(!/^\d+$/.test(value))return ref;
   const prev=Number(value);
   return prev<indexMap.length?String(indexMap[prev]):ref;
  });
 });
 behaviorExploreSelected=behaviorExploreRef(selected,to);
 const scroll=document.getElementById?.('behavior-explore-entries')?.scrollTop||0;
 save();render();
 const entries=document.getElementById?.('behavior-explore-entries');
 if(entries)entries.scrollTop=scroll;
 return true;
}
function behaviorDragClean(){
 document.querySelectorAll?.('.behavior-explore-entry.is-dragging,.behavior-explore-entry.is-drop-before,.behavior-explore-entry.is-drop-after')
  .forEach(el=>el.classList.remove('is-dragging','is-drop-before','is-drop-after'));
 behaviorDragFrom=null;
}
function behaviorDropLocation(el,clientY){
 const rect=el?.getBoundingClientRect?.();
 return rect&&clientY>=rect.top+rect.height/2?'after':'before';
}
function behaviorDragMark(el,clientY){
 document.querySelectorAll?.('.behavior-explore-entry.is-drop-before,.behavior-explore-entry.is-drop-after')
  .forEach(node=>node.classList.remove('is-drop-before','is-drop-after'));
 if(!el||!Number.isInteger(behaviorDragFrom))return;
 const target=Number(el.dataset.index);
 if(!Number.isSafeInteger(target)||target===behaviorDragFrom)return;
 el.classList.add(behaviorDropLocation(el,clientY)==='after'?'is-drop-after':'is-drop-before');
}
function behaviorDragStart(event,el){
 if(!behaviorOrderAllowed()){event.preventDefault();return;}
 const index=Number(el.dataset.index);
 if(!Number.isSafeInteger(index))return;
 behaviorDragFrom=index;
 el.classList.add('is-dragging');
 if(event.dataTransfer){
  event.dataTransfer.effectAllowed='move';
  event.dataTransfer.setData('text/plain',String(index));
 }
}
function behaviorDragOver(event,el){
 if(!Number.isInteger(behaviorDragFrom))return;
 event.preventDefault();
 if(event.dataTransfer)event.dataTransfer.dropEffect='move';
 behaviorDragMark(el,event.clientY);
 const list=document.getElementById('behavior-explore-entries');
 if(!list)return;
 const rect=list.getBoundingClientRect();
 if(event.clientY>rect.bottom-25)list.scrollTop+=16;
 else if(event.clientY<rect.top+25)list.scrollTop-=16;
}
function behaviorDragDrop(event,el){
 if(!Number.isInteger(behaviorDragFrom))return;
 event.preventDefault();event.stopPropagation();
 const from=behaviorDragFrom,target=Number(el.dataset.index);
 const location=behaviorDropLocation(el,event.clientY);
 behaviorDragClean();
 if(!Number.isSafeInteger(target))return;
 const insert=target+(location==='after'?1:0);
 const to=insert>from?insert-1:insert;
 behaviorDragSuppressClickUntil=Date.now()+300;
 behaviorReorder(from,to);
}
// En pantallas táctiles se arrastra desde la pequeña marca lateral (no es botón).
// El resto de la tarjeta conserva el desplazamiento vertical de la lista.
function behaviorTouchStart(event,el){
 if(event.pointerType==='mouse'||!behaviorOrderAllowed())return;
 const card=el.closest?.('.behavior-explore-entry[data-index]');
 const index=Number(card?.dataset.index);
 if(!Number.isSafeInteger(index))return;
 behaviorTouchDrag={id:event.pointerId,from:index,startY:event.clientY,active:false};
 el.setPointerCapture?.(event.pointerId);
 event.preventDefault();
}
function behaviorTouchMove(event){
 const state=behaviorTouchDrag;
 if(!state||event.pointerId!==state.id)return;
 if(!state.active&&Math.abs(event.clientY-state.startY)<7)return;
 if(!state.active){state.active=true;behaviorDragFrom=state.from;}
 event.preventDefault();
 const target=document.elementFromPoint?.(event.clientX,event.clientY)?.closest?.('.behavior-explore-entry[data-index]');
 behaviorDragMark(target,event.clientY);
 const list=document.getElementById('behavior-explore-entries');
 if(list){
  const r=list.getBoundingClientRect();
  if(event.clientY>r.bottom-28)list.scrollTop+=17;
  else if(event.clientY<r.top+28)list.scrollTop-=17;
 }
}
function behaviorTouchEnd(event){
 const state=behaviorTouchDrag;
 if(!state||event.pointerId!==state.id)return;
 behaviorTouchDrag=null;
 if(event.type==='pointercancel'){behaviorDragClean();return;}
 const active=state.active;
 if(active){
  const target=document.elementFromPoint?.(event.clientX,event.clientY)?.closest?.('.behavior-explore-entry[data-index]');
  if(target)behaviorDragDrop(event,target);
  else behaviorDragClean();
  behaviorDragSuppressClickUntil=Date.now()+350;
 }
}
function behaviorDragKeyboard(event,el){
 if(!event.altKey||!['ArrowUp','ArrowDown'].includes(event.key)||!behaviorOrderAllowed())return;
 event.preventDefault();
 const from=Number(el.dataset.index);
 if(!Number.isSafeInteger(from))return;
 behaviorReorder(from,from+(event.key==='ArrowUp'?-1:1));
 document.querySelector?.('.behavior-explore-entry[data-index="'+
  (from+(event.key==='ArrowUp'?-1:1))+'"]')?.focus?.({preventScroll:true});
}
function behaviorExploreEntries(x,visible,selected){
 const reorder=behaviorOrderAllowed();
 if(!visible.length)return '<div class="behavior-explore-no-results">No se encontraron comportamientos. Prueba otra audiencia o búsqueda.</div>';
 const hint='<p class="behavior-explore-order-note">'+
  (reorder?'Arrastra la tarjeta para cambiar su posición. También puedes usar Alt + ↑ / ↓.':'Muestra todas las audiencias y borra la búsqueda para cambiar el orden.')+'</p>';
 return hint+visible.map(({b,i,ref})=>{
  const n=(x.indicators||[]).filter(ind=>indicatorHasBehavior(x,ind,b)).length;
  const quality=behaviorDesignQuality(x,b);
  return '<div class="behavior-explore-entry-row">'+
   '<button type="button" class="behavior-explore-entry '+(selected&&selected.ref===ref?'is-active':'')+'"'+
   ' data-index="'+i+'" data-ref="'+safe(ref)+'"'+
   ' aria-pressed="'+(!!selected&&selected.ref===ref)+'"'+
   (reorder?' draggable="true" title="Haz clic y arrastra para cambiar el orden; clic para ver la ficha"'+
    ' ondragstart="behaviorDragStart(event,this)" ondragover="behaviorDragOver(event,this)"'+
    ' ondrop="behaviorDragDrop(event,this)" ondragend="behaviorDragClean()"'+
    ' onkeydown="behaviorDragKeyboard(event,this)"':'')+
   ' onclick="behaviorExploreSelect(this.dataset.ref)">'+
   '<span class="behavior-explore-entry-content">'+
   '<span class="behavior-explore-entry-title">'+safe(b.name||"Sin título")+'</span>'+
   '<span class="behavior-explore-entry-foot">'+behaviorAudienceLabel(x,b)+'<span aria-hidden="true">·</span>'+n+' '+(n===1?'indicador':'indicadores')+behaviorDesignQualityBadge(quality)+'</span></span>'+
   (reorder?'<span class="behavior-explore-drag-grip" aria-hidden="true"'+
    ' onpointerdown="behaviorTouchStart(event,this)"'+
    ' onpointermove="behaviorTouchMove(event)" onpointerup="behaviorTouchEnd(event)"'+
    ' onpointercancel="behaviorTouchEnd(event)">⠿</span>':'')+
   '</button></div>';
 }).join("");
}

// Radar dinámico: un eje por comportamiento visible. Las valoraciones faltantes
// se dibujan fuera de escala y nunca se imputan como cero o como diez.
let behaviorRadarHideTimer=null,behaviorRadarTouchRef=null;
function behaviorRadarColor(ref){
 let hash=2166136261;
 for(const ch of String(ref)){hash^=ch.codePointAt(0);hash=Math.imul(hash,16777619);}
 return 'hsl('+((hash>>>0)%360)+' 72% 68%)';
}
function behaviorRadarLayout(visible){
 const center=210,radius=176,outer=192,n=visible.length;
 return visible.map((row,i)=>{
  const angle=-Math.PI/2+i*2*Math.PI/n,level=behaviorDevelopmentValue(row.b.developmentLevel);
  const r=level===null?outer:radius*level/10;
  return {...row,level,color:behaviorRadarColor(row.ref),x:center+r*Math.cos(angle),y:center+r*Math.sin(angle),
    axisX:center+radius*Math.cos(angle),axisY:center+radius*Math.sin(angle)};
 });
}
function behaviorRadarShape(rows){
 const point=r=>r.x.toFixed(2)+','+r.y.toFixed(2);
 if(rows.length>=3&&rows.every(r=>r.level!==null))
  return '<polygon class="behavior-radar-shape" points="'+rows.map(point).join(' ')+'"/>';
 if(rows.length===2&&rows.every(r=>r.level!==null))
  return '<polyline class="behavior-radar-segment" points="'+rows.map(point).join(' ')+'"/>';
 if(rows.length<3)return '';
 // Conectar únicamente pares consecutivos valorados; los vacíos son visibles.
 return rows.map((row,i)=>{
  const next=rows[(i+1)%rows.length];
  return row.level!==null&&next.level!==null?'<polyline class="behavior-radar-segment" points="'+point(row)+' '+point(next)+'"/>':'';
 }).join('');
}
// Etiquetas breves: dos palabras principales y una de enlace si hace falta.
// La ficha y la previsualización siguen mostrando el texto original completo.
function behaviorRadarShortLabel(name){
 const words=String(name||'').trim().split(/\s+/).filter(Boolean);
 if(!words.length)return 'Sin título';
 const connector=w=>/^(?:de|del|la|el|las|los|un|una|al|y|e|o|u|a|en|con|por|para|sin|sobre)$/i.test(w);
 if(words.length<=2)return words.join(' ');
 if(connector(words[0])&&!connector(words[1])&&connector(words[2]))words.shift();
 if(connector(words[1])){
  const next=words.slice(2).find(w=>!connector(w));
  return next?[words[0],words[1],next].join(' '):words.slice(0,2).join(' ');
 }
 return words.slice(0,connector(words[0])?3:2).join(' ');
}
function behaviorRadarLabelLayout(rows){
 // Medir con la misma fuente del SVG; aproximación conservadora en entornos de prueba.
 const measureContext=typeof document!=='undefined'?document.createElement?.('canvas')?.getContext?.('2d'):null;
 if(measureContext)measureContext.font='500 10.5px system-ui, Arial, sans-serif';
 const measure=text=>measureContext?measureContext.measureText(text).width:Array.from(text).reduce((sum,ch)=>sum+(/[ilíjt., ]/.test(ch)?3.2:/[MWÁÉÓ]/.test(ch)?9:6.5),0);
 const maxTextWidth=rows.length>24?110:rows.length>15?132:158;
 const size=label=>{
  let text=label;
  if(measure(text)>maxTextWidth){
   const chars=Array.from(text);
   while(chars.length>1&&measure(chars.join('').trimEnd()+'…')>maxTextWidth)chars.pop();
   text=chars.join('').trimEnd()+'…';
  }
  return {text,width:Math.ceil(measure(text))+8,height:16};
 };
 const occupied=rows.map(r=>({x:r.x-7,y:r.y-7,width:14,height:14}));
 // Evitar que las etiquetas tapen la escala, además de los otros puntos.
 for(const n of [2,4,6,8,10])occupied.push({x:216,y:210-n*17.6+3,width:19,height:13});
 const intersects=(a,b)=>a.x<b.x+b.width+2&&a.x+a.width+2>b.x&&a.y<b.y+b.height+2&&a.y+a.height+2>b.y;
 const fits=b=>b.x>=4&&b.y>=4&&b.x+b.width<=416&&b.y+b.height<=416&&!occupied.some(o=>intersects(b,o));
 const items=rows.map((row,index)=>({row,index,...size(behaviorRadarShortLabel(row.b.name))}));
 // Colocar antes las etiquetas de los puntos más próximos a sus vecinos.
 const nearest=row=>rows.reduce((min,r)=>r===row?min:Math.min(min,Math.hypot(row.x-r.x,row.y-r.y)),420);
 items.sort((a,b)=>nearest(a.row)-nearest(b.row)||b.width-a.width);
 const placed=[];
 const directions=[[1,0],[-1,0],[0,-1],[0,1],[1,-1],[-1,-1],[1,1],[-1,1]];
 for(const item of items){
  const {row,width,height}=item,outX=row.axisX-210,outY=row.axisY-210;
  const candidates=[];
  const add=(x,y)=>{
   x=Math.max(4,Math.min(416-width,x));
   y=Math.max(4,Math.min(416-height,y));
   const box={x,y,width,height};
   if(!fits(box))return;
   const nx=Math.max(x,Math.min(x+width,row.x)),ny=Math.max(y,Math.min(y+height,row.y));
   const distance=Math.hypot(nx-row.x,ny-row.y);
   const alignment=((x+width/2-row.x)*outX+(y+height/2-row.y)*outY)/(Math.hypot(x+width/2-row.x,y+height/2-row.y)*176||1);
   candidates.push({box,nx,ny,score:distance+5*(1-alignment)});
  };
  for(const gap of [10,18,28,40,55,75,100]){
   for(const [dx,dy] of directions){
    const x=dx<0?row.x-width-gap:dx>0?row.x+gap:row.x-width/2;
    const y=dy<0?row.y-height-gap:dy>0?row.y+gap:row.y-height/2;
    add(x,y);
    if(dx===0)for(const shift of [-.5,-.25,.25,.5])add(x+width*shift,y);
    if(dy===0)for(const shift of [-20,-10,10,20])add(x,y+shift);
   }
  }
  // Si hay muchos puntos cerca del centro, buscar una posición libre en el lienzo.
  if(!candidates.length)for(let y=5;y+height<=415;y+=8)for(let x=5;x+width<=415;x+=8)add(x,y);
  if(!candidates.length)continue;
  candidates.sort((a,b)=>a.score-b.score);
  const best=candidates[0];
  occupied.push(best.box);
  placed.push({...item,...best});
 }
 return placed.sort((a,b)=>a.index-b.index);
}
function behaviorRadarLabelsHTML(rows){
 return behaviorRadarLabelLayout(rows).map(({row,text,box,nx,ny})=>{
  const coords=v=>v.toFixed(2);
  return `<g class="behavior-radar-label" data-ref="${safe(row.ref)}" onpointerenter="behaviorRadarLabelEvent(event,this,'preview')" onpointerleave="if(event.pointerType!=='touch')behaviorRadarScheduleHide()" onpointerdown="behaviorRadarLabelEvent(event,this,'pointer')" onclick="behaviorRadarLabelEvent(event,this,'activate')"><line class="behavior-radar-label-link" x1="${coords(row.x)}" y1="${coords(row.y)}" x2="${coords(nx)}" y2="${coords(ny)}" stroke="${row.color}"/><rect class="behavior-radar-label-hit" x="${coords(box.x)}" y="${coords(box.y)}" width="${box.width}" height="${box.height}" rx="3"/><text x="${coords(box.x+4)}" y="${coords(box.y+11.5)}">${safe(text)}</text></g>`;
 }).join('');
}
function behaviorRadarLabelEvent(event,label,kind){
 const stage=label.closest('.behavior-radar-stage');
 const dot=stage&&[...stage.querySelectorAll('.behavior-radar-point')].find(el=>el.dataset.ref===label.dataset.ref);
 if(!dot)return;
 if(kind==='pointer')dot.dataset.pointer=event.pointerType;
 else if(kind==='preview'){if(event.pointerType!=='touch')behaviorRadarPreview(dot);}
 else if(kind==='activate')behaviorRadarActivate(event,dot);
}

function behaviorRadarHTML(visible,selected){
 if(!visible.length)return '<div class="behavior-explore-no-results">No hay comportamientos para mostrar. Crea uno o modifica los filtros.</div>';
 const rows=behaviorRadarLayout(visible),rated=rows.filter(r=>r.level!==null),missing=rows.length-rated.length;
 const pointHTML=rows.map(row=>{
  const closest=rows.reduce((d,r)=>r===row?d:Math.min(d,Math.hypot(row.x-r.x,row.y-r.y)),36);
  const name=String(row.b.name||'Sin título'),description=String(row.b.description||'');
  const label=name+(description?'. '+description:'')+'. '+(row.level===null?'Sin valorar':'Nivel '+row.level+' de 10');
  const on=behaviorExploreDetailOpen&&selected?.ref===row.ref;
  return `<button type="button" class="behavior-radar-point${row.level===null?' is-unrated':''}${on?' is-selected':''}" style="--radar-color:${row.color};--radar-hit:${Math.max(2.8,closest/420*100).toFixed(2)}%;left:${(row.x/420*100).toFixed(4)}%;top:${(row.y/420*100).toFixed(4)}%" data-ref="${safe(row.ref)}" aria-label="${safe(label)}" aria-pressed="${!!on}" onpointerenter="if(event.pointerType!=='touch')behaviorRadarPreview(this)" onpointerleave="if(event.pointerType!=='touch')behaviorRadarScheduleHide()" onpointerdown="this.dataset.pointer=event.pointerType" onfocus="behaviorRadarPreview(this)" onblur="behaviorRadarScheduleHide()" onkeydown="if(event.key==='Escape'){behaviorRadarHide();event.stopPropagation()}" onclick="behaviorRadarActivate(event,this)"><span aria-hidden="true"></span></button>`;
 }).join('');
 return `<div class="behavior-radar">
  <div class="behavior-radar-top"><span>Nivel de desarrollo</span><small>${rated.length} de ${rows.length} valorados</small></div>
  <div class="behavior-radar-stage" onclick="if(!event.target.closest('.behavior-radar-point,.behavior-radar-label,.behavior-radar-tooltip'))behaviorRadarHide()">
   <svg class="behavior-radar-svg" viewBox="0 0 420 420" aria-hidden="true">
    ${Array.from({length:10},(_,i)=>`<circle class="behavior-radar-ring${(i+1)%2===0?' is-major':''}" cx="210" cy="210" r="${((i+1)*17.6).toFixed(1)}"/>`).join('')}
    ${missing?'<circle class="behavior-radar-unrated-ring" cx="210" cy="210" r="192"/>':''}
    ${rows.map(row=>`<line class="behavior-radar-axis" x1="210" y1="210" x2="${row.axisX.toFixed(2)}" y2="${row.axisY.toFixed(2)}"/>`).join('')}
    ${behaviorRadarShape(rows)}
    ${[2,4,6,8,10].map(n=>`<text class="behavior-radar-tick" x="218" y="${(210-n*17.6+13).toFixed(1)}">${n}</text>`).join('')}
    ${behaviorRadarLabelsHTML(rows)}
   </svg>
   ${pointHTML}
   <div id="behavior-radar-tooltip" class="behavior-radar-tooltip" role="tooltip" hidden onpointerenter="behaviorRadarCancelHide()" onpointerleave="behaviorRadarScheduleHide()"><div class="behavior-radar-tooltip-head"><i></i><span data-radar-level></span></div><strong data-radar-name></strong><p data-radar-description></p></div>
  </div>
  <div class="behavior-radar-caption"><span>Pasa sobre un punto para ver la descripción · Haz clic para abrir su ficha.</span><span class="behavior-radar-touch-hint">Toca un punto para ver la descripción; vuelve a tocar para abrir su ficha.</span>${missing?'<span class="behavior-radar-unrated-key"><i></i> Sin valorar (fuera de escala)</span>':''}</div>
 </div>`;
}
function behaviorRadarCancelHide(){
 if(behaviorRadarHideTimer!==null){clearTimeout(behaviorRadarHideTimer);behaviorRadarHideTimer=null;}
}
function behaviorRadarHide(){
 behaviorRadarCancelHide();
 behaviorRadarTouchRef=null;
 const tooltip=document.getElementById('behavior-radar-tooltip');
 if(tooltip){tooltip.hidden=true;const stage=tooltip.closest?.('.behavior-radar-stage');if(stage)stage.style.marginBottom='';}
 document.querySelectorAll?.('.behavior-radar-point.is-preview,.behavior-radar-label.is-preview').forEach(el=>el.classList.remove('is-preview'));
}
function behaviorRadarScheduleHide(){
 behaviorRadarCancelHide();
 behaviorRadarHideTimer=setTimeout(behaviorRadarHide,160);
}
function behaviorRadarPreview(el){
 behaviorRadarCancelHide();
 const x=current(),b=(x?.behaviors||[]).find((item,i)=>behaviorExploreRef(item,i)===el.dataset.ref);
 const stage=el.closest('.behavior-radar-stage'),tooltip=stage?.querySelector('#behavior-radar-tooltip');
 if(!b||!tooltip)return;
 stage.querySelectorAll('.behavior-radar-point.is-preview,.behavior-radar-label.is-preview').forEach(point=>point.classList.remove('is-preview'));
 el.classList.add('is-preview');
 stage.querySelectorAll('.behavior-radar-label').forEach(label=>{if(label.dataset.ref===el.dataset.ref)label.classList.add('is-preview');});
 tooltip.style.setProperty('--radar-color',el.style.getPropertyValue('--radar-color'));
 const level=behaviorDevelopmentValue(b.developmentLevel);
 tooltip.querySelector('[data-radar-level]').textContent=level===null?'Sin valorar':'Nivel '+level+'/10';
 tooltip.querySelector('[data-radar-name]').textContent=b.name||'Sin título';
 const description=tooltip.querySelector('[data-radar-description]');
 description.textContent=b.description||'';
 description.hidden=!b.description;
 tooltip.hidden=false;
 const bounds=stage.getBoundingClientRect(),point=el.getBoundingClientRect(),box=tooltip.getBoundingClientRect();
 if(stage.style)stage.style.marginBottom='';
 const cx=point.left+point.width/2-bounds.left,cy=point.top+point.height/2-bounds.top,gap=16;
 const clamp=(v,min,max)=>Math.max(min,Math.min(Math.max(min,max),v));
 const right=cx+gap,left=cx-gap-box.width;
 let tx=right,ty=cy-box.height/2;
 if(right+box.width>bounds.width-6){
  if(left>=6)tx=left;
  else{
   tx=cx-box.width/2;
   if(cy+gap+box.height<=bounds.height-6)ty=cy+gap;
   else if(cy-box.height-gap>=6)ty=cy-box.height-gap;
   else{
    // En un mapa estrecho o con una descripción extensa, reservar espacio
    // debajo del gráfico para no tapar el punto ni impedir el segundo toque.
    tooltip.style.left=clamp(tx,6,bounds.width-box.width-6)+'px';
    tooltip.style.top=(bounds.height+8)+'px';
    if(stage.style)stage.style.marginBottom=(box.height+8)+'px';
    return;
   }
  }
 }
 tooltip.style.left=clamp(tx,6,bounds.width-box.width-6)+'px';
 tooltip.style.top=clamp(ty,6,bounds.height-box.height-6)+'px';
}
function behaviorRadarActivate(event,el){
 // En táctil, el primer toque previsualiza; el segundo abre la ficha.
 if(event.detail!==0&&el.dataset.pointer==='touch'&&behaviorRadarTouchRef!==el.dataset.ref){
  behaviorRadarPreview(el);behaviorRadarTouchRef=el.dataset.ref;return;
 }
 behaviorRadarHide();
 behaviorExploreSelect(el.dataset.ref);
 document.getElementById('behavior-explore-hide')?.focus({preventScroll:true});
}
function behaviorExploreContent(x,visible,selected){
 return behaviorExploreView==='lista'?behaviorExploreEntries(x,visible,selected):behaviorRadarHTML(visible,selected);
}
function behaviorExploreSetView(view){
 if(!['mapa','lista'].includes(view)||view===behaviorExploreView)return;
 behaviorExploreView=view;
 behaviorExploreRefresh();
}

function behaviorExploreInspector(x,selection){
 if(!selection)return `<div class="behavior-explore-inspector-empty"><span aria-hidden="true">◎</span><strong>Selecciona un comportamiento</strong><p>Cuando elijas uno, verás sus audiencias, indicadores y opciones de edición.</p><button type="button" class="behavior-explore-hide" id="behavior-explore-hide" onclick="behaviorExploreSetDetailOpen(false)">Ocultar ficha <span aria-hidden="true">→</span></button></div>`;
 const {b,i}=selection;
 const linked=(x.indicators||[]).filter(ind=>indicatorHasBehavior(x,ind,b));
 const quality=behaviorDesignQuality(x,b);
 return `<div class="behavior-registered behavior-explore-detail">
 <div class="behavior-explore-detail-top"><span class="behavior-explore-kicker">COMPORTAMIENTO SELECCIONADO</span><div class="behavior-explore-detail-tools"><span class="behavior-explore-detail-number">${i+1} de ${(x.behaviors||[]).length}</span><button type="button" class="behavior-explore-hide" id="behavior-explore-hide" aria-label="Ocultar ficha del comportamiento" title="Ocultar ficha y ampliar vista" onclick="behaviorExploreSetDetailOpen(false)">Ocultar ficha <span aria-hidden="true">→</span></button></div></div>
 <h3>${safe(b.name||"Sin título")}</h3>
 ${behaviorDesignQualityPanel(quality)}
 ${b.description?`<p class="behavior-explore-description">${safe(b.description)}</p>`:""}
 <div class="behavior-explore-detail-meta">
  <div><span>Audiencias</span><strong>${behaviorAudienceLabel(x,b)}</strong></div>
  <div><span>Indicadores asociados</span><strong>${linked.length}</strong></div>
  <div><span>Nivel de desarrollo</span><strong>${behaviorDevelopmentValue(b.developmentLevel)===null?'Sin valorar':behaviorDevelopmentValue(b.developmentLevel)+'/10'}</strong></div>
 </div>
 <div class="behavior-explore-indicators"><strong>Indicadores vinculados</strong>${linked.length?`<div class="behavior-explore-indicator-tags">${linked.map(ind=>`<span title="${safe(ind.type||'Sin tipo')}">${safe(ind.name)}</span>`).join("")}</div>`:`<p class="muted">Sin indicadores vinculados por ahora.</p>`}</div>
 ${behaviorEditForm(x,b,i)}
 <div class="behavior-explore-detail-actions"><button type="button" class="primary" onclick="editBehavior(${i})">Editar comportamiento</button><button type="button" class="secondary" onclick="removeBehavior(${i})">Eliminar</button></div>
 </div>`;
}

function behaviorExploreApplyDetailVisibility(){
 const grid=document.getElementById('behavior-explore-grid');
 const panel=document.getElementById('behavior-explore-inspector');
 const show=document.getElementById('behavior-explore-show');
 if(grid)grid.classList.toggle('is-detail-collapsed',!behaviorExploreDetailOpen);
 if(panel)panel.setAttribute('aria-hidden',String(!behaviorExploreDetailOpen));
 if(show)show.setAttribute('aria-expanded',String(behaviorExploreDetailOpen));
 document.querySelectorAll?.('.behavior-radar-point').forEach(el=>{
  const active=behaviorExploreDetailOpen&&el.dataset.ref===behaviorExploreSelected;
  el.classList.toggle('is-selected',active);
  el.setAttribute('aria-pressed',String(active));
 });
}
function behaviorExploreSetDetailOpen(open){
 behaviorExploreDetailOpen=!!open;
 behaviorExploreApplyDetailVisibility();
 if(!behaviorExploreDetailOpen)document.getElementById('behavior-explore-show')?.focus({preventScroll:true});
 else document.getElementById('behavior-explore-hide')?.focus({preventScroll:true});
}
function behaviorExploreRefresh(){
 const x=current();if(!x)return;
 const visible=behaviorExploreVisible(x),selected=behaviorExploreSelectedRecord(x,visible);
 const list=document.getElementById("behavior-explore-entries");
 const inspector=document.getElementById("behavior-explore-inspector");
 const count=document.getElementById("behavior-explore-count");
 behaviorRadarHide();
 if(list)list.innerHTML=behaviorExploreContent(x,visible,selected);
 const mapControl=document.getElementById('behavior-view-map'),listControl=document.getElementById('behavior-view-list');
 if(mapControl)mapControl.setAttribute('aria-pressed',String(behaviorExploreView==='mapa'));
 if(listControl)listControl.setAttribute('aria-pressed',String(behaviorExploreView==='lista'));
 if(inspector)inspector.innerHTML=behaviorExploreInspector(x,selected);
 if(count)count.textContent=visible.length+" de "+(x.behaviors||[]).length;
 behaviorExploreApplyDetailVisibility();
}

function behaviorExploreSelect(ref){
 if(Date.now()<behaviorDragSuppressClickUntil)return;
 behaviorExploreSelected=String(ref);
 behaviorExploreDetailOpen=true;
 behaviorExploreRefresh();
 if(typeof window!=='undefined'&&window.matchMedia?.('(max-width: 710px)').matches)
  document.getElementById('behavior-explore-hide')?.focus({preventScroll:true});
}

function behaviorExploreSetAudience(ref){behaviorExploreAudience=String(ref);behaviorExploreRefresh()}

function behaviorExploreSetSearch(value){behaviorExploreSearch=String(value||"");behaviorExploreRefresh()}

function behaviorExploreFromMatrix(ref){
 behaviorExploreAudience="__all__";
 behaviorExploreSearch="";
 behaviorExploreSelected=String(ref);
 behaviorExploreDetailOpen=true;
 const audience=document.getElementById("behavior-explore-audience");
 const search=document.getElementById("behavior-explore-search");
 if(audience)audience.value="__all__";
 if(search)search.value="";
 behaviorExploreRefresh();
 if(typeof window!=='undefined'&&window.matchMedia?.('(max-width: 710px)').matches)
  document.getElementById('behavior-explore-hide')?.focus({preventScroll:true});
 else document.getElementById("behavior-explore-browser")?.scrollIntoView({behavior:"smooth",block:"start"});
}

function behaviorExploreMatrix(x){
 const audiences=x.audiences||[],rows=x.behaviors||[];
 const tableRows=rows.map((b,i)=>{
  const general=b.scope!=="specific";
  const ref=behaviorExploreRef(b,i);
  const cell=(on,label)=>`<td class="${on?'behavior-matrix-yes':'behavior-matrix-no'}"><span aria-label="${safe(label)}">${on?'✓':'—'}</span></td>`;
  return `<tr><th scope="row"><button type="button" title="${safe(b.name||'Comportamiento')}" data-ref="${safe(ref)}" onclick="behaviorExploreFromMatrix(this.dataset.ref)">${safe(b.name||'Sin título')}</button></th>
   ${cell(general,general?'Aplica a todas las audiencias':'Solo a las audiencias seleccionadas')}
   ${audiences.map(a=>{const applies=general||(b.audienceIds||[]).some(id=>String(id)===String(a.id));return cell(applies,applies?'Aplica a '+a.name:'No asignado a '+a.name)}).join("")}
  </tr>`;
 }).join("");
 return `<details class="panel behavior-matrix-panel" id="behavior-design-matrix" ${behaviorExploreMatrixOpen?'open':''}>
 <summary onclick="behaviorExploreMatrixOpen=!this.parentElement.open"><span class="behavior-matrix-glyph" aria-hidden="true">▦</span><span class="behavior-matrix-summary-text"><strong>Matriz de cobertura</strong><small>Consulta qué comportamientos corresponden a cada audiencia. Despliega solo cuando la necesites.</small></span><span class="behavior-design-chevron" aria-hidden="true">⌄</span></summary>
 <div class="behavior-matrix-body">${rows.length?`<div class="behavior-matrix-scroll"><table><thead><tr><th scope="col">Comportamiento</th><th scope="col">General</th>${audiences.map(a=>`<th scope="col" title="${safe(a.name)}">${safe(a.name)}</th>`).join("")}</tr></thead><tbody>${tableRows}</tbody></table></div>`:`<p class="muted">No hay comportamientos registrados.</p>`}
 <p class="behavior-matrix-footnote">✓ indica que el comportamiento aplica a esa audiencia, no que ya haya sido adoptado. «General» significa todas las audiencias, incluidas las futuras. Un comportamiento compartido sigue siendo un único registro.</p>
 </div></details>`;
}

function behaviorDesignPage(x){
 const expanded=behaviorDesignFormState(x),count=(x.behaviors||[]).length;
 behaviorExploreEnsure(x);
 const visible=behaviorExploreVisible(x),selected=behaviorExploreSelectedRecord(x,visible);
 return `<div class="behavior-design-layout">
 <details class="panel behavior-create-panel" id="behavior-design-creator" ${expanded?'open':''}>
  <summary onclick="behaviorDesignFormToggle(this.parentElement)"><span class="behavior-create-icon" aria-hidden="true">＋</span><span class="behavior-create-summary-text"><strong>Crear comportamiento</strong></span><span class="behavior-design-chevron" aria-hidden="true">⌄</span></summary>
  <div class="behavior-create-content">
   <form class="behavior-create-form" onsubmit="addBehavior(event)">
    <label class="behavior-create-main-label">¿Qué comportamiento queremos observar?<input name="name" required maxlength="260" placeholder="Ej. Registrar correctamente cada solicitud"></label>
    <details class="behavior-create-optional">
     <summary>Descripción y contexto <small>Opcional</small></summary>
     <label>¿En qué situación debe ocurrir?<textarea name="description" rows="2" placeholder="Contexto, actividad y observaciones"></textarea></label>${behaviorDevelopmentField()}<label class="behavior-observable-review"><input name="observableReviewed" type="checkbox"><span>Revisé que la conducta describe una acción observable y verificable.</span></label>
    </details>
    <details class="behavior-create-optional">
     <summary>Audiencias e indicadores <small>Opcional</small></summary>
     <div class="behavior-create-settings">
      <label>Alcance<select name="scope" onchange="document.getElementById('audienceChoices').hidden=this.value!=='specific'"><option value="all">Todas las audiencias (incluidas las futuras)</option><option value="specific">Audiencias específicas</option></select></label>
      <div id="audienceChoices" hidden><strong>Seleccionar audiencias</strong><div class="behavior-create-audience-list">${audienceChecks(x)}</div></div>
      <div class="behavior-create-extra-actions"><button type="button" class="secondary" onclick="showAudienceForm('designAudience')">+ Crear audiencia</button></div>
      <div id="designAudience" class="hide">${audienceForm()}</div>
      <div class="behavior-create-indicators"><h3>Indicadores existentes</h3>${behaviorIndicatorChoices(x)}</div>
      ${behaviorNewIndicatorDetails()}
     </div>
    </details>
    <div class="behavior-create-actions"><button class="primary" type="submit">Guardar comportamiento</button></div>
   </form>
  </div>
 </details>
 <section class="panel behavior-explorer" id="behavior-explore-browser">
  <div class="behavior-explorer-header"><div><h2>Mapa de comportamientos <span class="behavior-design-count">${count}</span></h2></div><div class="behavior-view-switch" role="group" aria-label="Vista de comportamientos"><button type="button" id="behavior-view-map" aria-pressed="${behaviorExploreView==='mapa'}" onclick="behaviorExploreSetView('mapa')">◎ Mapa</button><button type="button" id="behavior-view-list" aria-pressed="${behaviorExploreView==='lista'}" onclick="behaviorExploreSetView('lista')">☷ Lista y orden</button></div></div>
  <div class="behavior-explorer-controls"><label>Audiencia<select id="behavior-explore-audience" aria-label="Filtrar por audiencia" onchange="behaviorExploreSetAudience(this.value)">
   <option value="__all__" ${behaviorExploreAudience==='__all__'?'selected':''}>Todas las audiencias</option>
   ${(x.audiences||[]).map(a=>`<option value="${safe(a.id)}" ${String(a.id)===behaviorExploreAudience?'selected':''}>${safe(a.name)}</option>`).join("")}
  </select></label>
  <label>Buscar comportamiento<input id="behavior-explore-search" type="search" autocomplete="off" value="${safe(behaviorExploreSearch)}" placeholder="Buscar por nombre o descripción" oninput="behaviorExploreSetSearch(this.value)"></label></div>
  <div class="behavior-explorer-grid ${behaviorExploreDetailOpen?'':'is-detail-collapsed'}" id="behavior-explore-grid">
   <div class="behavior-explorer-list-panel"><div class="behavior-explorer-list-head"><strong>Comportamientos</strong><div class="behavior-explore-list-tools"><small id="behavior-explore-count">${visible.length} de ${count}</small><button type="button" class="behavior-explore-show" id="behavior-explore-show" aria-controls="behavior-explore-inspector" aria-expanded="${behaviorExploreDetailOpen}" onclick="behaviorExploreSetDetailOpen(true)">Mostrar ficha <span aria-hidden="true">←</span></button></div></div><div id="behavior-explore-entries" class="behavior-explore-entries">${behaviorExploreContent(x,visible,selected)}</div></div>
   <div class="behavior-explore-backdrop" aria-hidden="true" onclick="behaviorExploreSetDetailOpen(false)"></div>
   <div id="behavior-explore-inspector" class="behavior-explore-inspector" aria-hidden="${!behaviorExploreDetailOpen}">${behaviorExploreInspector(x,selected)}</div>
  </div>
 </section>
 ${behaviorExploreMatrix(x)}
 </div>`;
}
