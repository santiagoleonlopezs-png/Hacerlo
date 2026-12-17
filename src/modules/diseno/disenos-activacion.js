/* Diseño RDAIM: comunicación y aprendizaje. Las acciones se crean una sola vez, en initiative.actions. */
const DD_BIASES=Object.freeze([
 {id:'status_quo',label:'Sesgo de statu quo',hint:'Haz visible una transición manejable desde la práctica actual.'},
 {id:'loss_aversion',label:'Aversión a la pérdida',hint:'Explica consecuencias reales sin amenazar ni exagerar.'},
 {id:'present_bias',label:'Sesgo del presente',hint:'Destaca beneficios cercanos y pasos que se pueden realizar hoy.'},
 {id:'social_norms',label:'Normas sociales',hint:'Usa referentes o prácticas reales y verificables; no inventes cifras.'},
 {id:'framing',label:'Efecto de encuadre',hint:'Presenta el cambio desde una perspectiva relevante para la audiencia.'},
 {id:'salience',label:'Saliencia',hint:'Haz fácil reconocer y recordar la acción prioritaria.'},
 {id:'confirmation',label:'Sesgo de confirmación',hint:'Reconoce dudas e invita a contrastar evidencia.'},
 {id:'overconfidence',label:'Exceso de confianza',hint:'Invita a comprobar con hechos y pedir apoyo cuando haga falta.'},
 {id:'anchoring',label:'Sesgo de anclaje',hint:'Ofrece un punto de referencia real y explica su contexto.'},
 {id:'availability',label:'Heurística de disponibilidad',hint:'Usa ejemplos cercanos y representativos, no casos extremos.'},
 {id:'default',label:'Efecto por defecto',hint:'Muestra la opción sugerida y conserva alternativas claras.'},
 {id:'authority',label:'Sesgo de autoridad',hint:'Cita fuentes pertinentes y verificables, no obediencia ciega.'},
 {id:'reciprocity',label:'Reciprocidad',hint:'Presenta el apoyo disponible sin generar una deuda personal.'},
 {id:'commitment',label:'Compromiso y coherencia',hint:'Invita a un compromiso voluntario y concreto, que se pueda revisar.'},
 {id:'optimism',label:'Sesgo de optimismo',hint:'Explica riesgos reales y cómo prepararse sin alarmar.'},
 {id:'ambiguity',label:'Aversión a la ambigüedad',hint:'Aclara qué se sabe, qué no y dónde resolver dudas.'},
 {id:'endowment',label:'Efecto dotación',hint:'Reconoce el valor de las prácticas actuales y lo que se conserva.'},
 {id:'sunk_cost',label:'Falacia del coste hundido',hint:'Invita a decidir con beneficios y costes futuros, no esfuerzos pasados.'},
 {id:'choice_overload',label:'Sobrecarga de elección',hint:'Organiza las opciones y destaca criterios para decidir.'},
 {id:'planning_fallacy',label:'Falacia de planificación',hint:'Usa pasos realistas y prevé obstáculos habituales.'},
 {id:'identifiable_example',label:'Ejemplo identificado',hint:'Incluye un ejemplo verificado, con permiso y sin datos personales.'},
 {id:'goal_gradient',label:'Efecto gradiente de meta',hint:'Muestra avances reales y un próximo paso alcanzable.'},
 {id:'implementation_intentions',label:'Intenciones de implementación',hint:'Propón un plan concreto: si ocurre X, haré Y.'},
 {id:'messenger',label:'Efecto mensajero',hint:'Elige una voz confiable para la audiencia y transparente sobre su rol.'},
 {id:'feedback',label:'Retroalimentación',hint:'Aclara cómo conocer el resultado de la acción y ajustar la práctica.'},
 {id:'simplicity',label:'Simplicidad y fluidez cognitiva',hint:'Reduce esfuerzo de comprensión con instrucciones claras.'},
 {id:'none',label:'Sin sesgo específico',hint:'Comunica de forma clara, honesta y concreta.'}
]);
const DD_CONFIG={
 communication:{key:'communicationDesignV1',title:'Diseño comunicacional',icon:'✉',source:'Diseño comunicacional',dimension:'Entendimiento',action:'comunicado'},
 learning:{key:'learningDesignV1',title:'Diseño del aprendizaje',icon:'◇',source:'Diseño del aprendizaje',dimension:'Aprendizaje',action:'actividad de aprendizaje'}
};
let ddUI=null,ddAiRequest=null;
const ddRows=v=>Array.isArray(v)?v:[];
const ddId=v=>String(v??'');
function ddKey(x,kind){return JSON.stringify([typeof cloudUserId==='undefined'?'':cloudUserId,typeof cloudOrgId==='undefined'?'':cloudOrgId,x?._cloudId||x?.id,kind]);}
function ddState(x,kind){const key=ddKey(x,kind);if(ddUI?.key!==key)ddUI={key,edit:null,openId:null,editor:false,tab:'messages',actionNotice:'',openPlanIndex:null};return ddUI;}
function ddRecords(x,kind){return ddRows(x?.[DD_CONFIG[kind]?.key]);}
function ddAudience(x,id){return ddRows(x?.audiences).find(a=>ddId(a.id)===ddId(id));}
function ddBehavior(x,id){return ddRows(x?.behaviors).find(b=>ddId(b.id)===ddId(id));}
function ddApplicable(x,audienceId){return audienceId?ddRows(x?.behaviors).filter(b=>b.id!=null&&
 (b.scope!=='specific'||ddRows(b.audienceIds).some(id=>ddId(id)===ddId(audienceId)))):[];}
// El diseño comunicacional establece su propia relación explícita. No modifica el alcance del comportamiento original.
function ddPairValid(x,aud,beh){return !!aud&&!!beh&&!!ddAudience(x,aud)&&!!ddBehavior(x,beh);}
function ddPreviouslyLinked(x,aud,beh){return ddApplicable(x,aud).some(b=>ddId(b.id)===ddId(beh));}
function ddSuggestions(x,kind){
 if(kind==='learning'){const recent=ddRecords(x,'communication').slice().reverse().find(r=>ddPairValid(x,r.audienceId,r.behaviorId));if(recent)return {audienceId:ddId(recent.audienceId),behaviorId:ddId(recent.behaviorId),suggested:true};}
 const groups=ddRows(x?.audiences).filter(a=>ddApplicable(x,a.id).length);
 const audienceId=groups.length===1?ddId(groups[0].id):'',eligible=ddApplicable(x,audienceId);
 return {audienceId,behaviorId:eligible.length===1?ddId(eligible[0].id):'',suggested:false};
}
function ddOptions(rows,selected,placeholder){
 return '<option value="">'+safe(placeholder)+'</option>'+rows.map(r=>'<option value="'+safe(r.id)+'"'+(ddId(r.id)===ddId(selected)?' selected':'')+'>'+safe(r.name||'Sin nombre')+'</option>').join('');
}
function ddBehaviorOptions(x,audienceId,selected){
 const all=ddRows(x.behaviors).filter(b=>b.id!=null&&ddId(b.id)!==''),recommended=ddApplicable(x,audienceId),ids=new Set(recommended.map(b=>ddId(b.id)));
 if(!audienceId)return ddOptions(all,selected,'Selecciona un comportamiento esperado');
 const opts=rows=>rows.map(r=>'<option value="'+safe(r.id)+'"'+(ddId(r.id)===ddId(selected)?' selected':'')+'>'+safe(r.name||'Sin nombre')+'</option>').join('');
 return '<option value="">Selecciona un comportamiento esperado</option>'+
 (recommended.length?'<optgroup label="Vinculados a esta audiencia">'+opts(recommended)+'</optgroup>':'')+
 (all.some(r=>!ids.has(ddId(r.id)))?'<optgroup label="Otros comportamientos de la iniciativa">'+opts(all.filter(r=>!ids.has(ddId(r.id))))+'</optgroup>':'');
}
function ddBiasIds(record){const raw=Array.isArray(record?.biases)?record.biases:record?.bias?[record.bias]:[];return [...new Set(raw.map(String))];}
function ddBiasValid(ids){return ids.length>0&&ids.length<=DD_BIASES.length&&ids.every(id=>DD_BIASES.some(b=>b.id===id))&&(!ids.includes('none')||ids.length===1);}
function ddBiasLabels(record){return ddBiasIds(record).map(id=>DD_BIASES.find(b=>b.id===id)?.label).filter(Boolean);}
function ddFormValues(form){const fd=new FormData(form),values=Object.fromEntries(fd);if(typeof fd.getAll==='function'){const ids=fd.getAll('biases');if(ids.length)values.biases=ids;}return values;}
function ddBiasPicker(record){
 const selected=ddBiasIds(record);
 return '<details class="dd-bias-picker"><summary><span>Seleccionar sesgos y mecanismos</span><small data-dd-bias-count>'+selected.length+' seleccionados</small></summary><div class="dd-bias-options">'+DD_BIASES.map(b=>'<label class="dd-bias-option"><input type="checkbox" name="biases" value="'+b.id+'"'+(selected.includes(b.id)?' checked':'')+' onchange="ddOnBias(this)"><span><strong>'+safe(b.label)+'</strong><small>'+safe(b.hint)+'</small></span></label>').join('')+'</div></details><p class="dd-note">Puedes combinar varios mecanismos; recomendamos elegir los más pertinentes para evitar mensajes confusos.</p>';
}
function ddUpdatePairHint(form){const hint=form?.querySelector('[data-dd-pair-hint]');if(!hint)return;const aud=form.elements.namedItem('audienceId')?.value,beh=form.elements.namedItem('behaviorId')?.value;hint.textContent=aud&&beh&&!ddPreviouslyLinked(current(),aud,beh)?'Este comportamiento no tenía un vínculo previo con la audiencia. Se vinculará en este diseño, sin cambiar el alcance original.':'';}
function ddLinkedActions(x,kind,id){return ddRows(x?.actions).map((action,index)=>({action,index})).filter(r=>r.action?.designOrigin?.kind===kind&&ddId(r.action.designOrigin.id)===ddId(id));}
function ddCanStart(x){return ddRows(x?.audiences).length&&ddRows(x?.behaviors).length;}
function ddOnAudience(select){
 const form=select.form,x=current(),b=form.elements.namedItem('behaviorId'),previous=b.value,eligible=ddApplicable(x,select.value);
 const next=ddBehavior(x,previous)?previous:(eligible.length===1?ddId(eligible[0].id):'');
 b.innerHTML=ddBehaviorOptions(x,select.value,next);b.disabled=false;ddUpdatePairHint(form);ddClearSuggestions(form);
}
function ddClearSuggestions(form){const suggestions=form?.querySelector('[data-dd-suggestions]');if(suggestions)suggestions.replaceChildren();const status=form?.querySelector('[data-dd-ai-status]');if(status)status.textContent='';ddAiRequest=null;}
function ddOnBias(box){
 const form=box.form,choices=Array.from(form.querySelectorAll('input[name="biases"]'));
 if(box.checked){if(box.value==='none')choices.forEach(c=>{if(c!==box)c.checked=false;});else choices.forEach(c=>{if(c.value==='none')c.checked=false;});}
 const count=form.querySelector('[data-dd-bias-count]');if(count)count.textContent=choices.filter(c=>c.checked).length+' seleccionados';ddClearSuggestions(form);
}
function ddOnBehavior(select){ddUpdatePairHint(select.form);ddClearSuggestions(select.form);}
function ddFormUI(x,kind){
 const c=DD_CONFIG[kind],s=ddState(x,kind),records=ddRecords(x,kind),existing=s.edit==null?null:records.find(r=>ddId(r.id)===s.edit),r=existing||ddSuggestions(x,kind);
 const locked=existing&&ddLinkedActions(x,kind,existing.id).length>0;
 const invalid=existing&&!ddPairValid(x,r.audienceId,r.behaviorId);
 const audiences=ddRows(x.audiences).filter(a=>a.id!=null);
 const aud=ddAudience(x,r.audienceId),beh=ddBehavior(x,r.behaviorId);
 return '<details class="panel dd-editor" id="dd-editor" '+(s.editor?'open':'')+'><summary><span><strong>'+(existing?'Editar diseño':'Nuevo diseño')+'</strong><small>Define el enfoque y luego agrega sus acciones al plan.</small></span><span aria-hidden="true">⌄</span></summary><form id="dd-design-form" data-dd-kind="'+kind+'" onsubmit="ddSave(event,\''+kind+'\')">'+
 (locked?'<div class="dd-fields"><label>Audiencia<input value="'+safe(aud?.name||'Audiencia no disponible')+'" disabled></label><label>Comportamiento esperado<input value="'+safe(beh?.name||'Comportamiento no disponible')+'" disabled></label></div><input type="hidden" name="audienceId" value="'+safe(r.audienceId)+'"><input type="hidden" name="behaviorId" value="'+safe(r.behaviorId)+'"><p class="dd-note">Los vínculos se conservan porque este diseño ya tiene acciones. Para otro comportamiento o audiencia, crea un nuevo diseño.</p>':
 '<div class="dd-fields"><label>Audiencia<select name="audienceId" onchange="ddOnAudience(this)" required>'+ddOptions(audiences,r.audienceId,'Selecciona una audiencia')+'</select></label><label>Comportamiento esperado<select name="behaviorId" onchange="ddOnBehavior(this)" required>'+ddBehaviorOptions(x,r.audienceId,r.behaviorId)+'</select></label></div><p class="dd-note" data-dd-pair-hint>'+safe(r.audienceId&&r.behaviorId&&!ddPreviouslyLinked(x,r.audienceId,r.behaviorId)?'Este comportamiento se vinculará en el diseño, sin cambiar su alcance original.':'')+'</p>')+
 (r.suggested?'<p class="dd-note">Sugerimos la audiencia y el comportamiento del último diseño comunicacional. Puedes cambiarlos.</p>':'')+
 (invalid?'<p class="notice">Este diseño contiene una relación que ya no está disponible. Conserva las acciones existentes y crea un diseño nuevo para la relación actual.</p>':'')+
 (kind==='communication'?
 '<label>¿Qué vamos a comunicar?<textarea name="topic" oninput="ddClearSuggestions(this.form)" required rows="3" maxlength="600" placeholder="Ej. El propósito del nuevo proceso y cuándo usarlo.">'+safe(r.topic||'')+'</textarea></label>'+
 '<div class="dd-field-title">Sesgos o mecanismos a trabajar</div>'+ddBiasPicker(r)+
 '<div class="dd-button-row"><button type="button" class="secondary" onclick="ddGenerateMessages(this)">✦ Sugerir mensajes con IA</button><span class="dd-note" role="status" data-dd-ai-status></span></div><div data-dd-suggestions></div>'+
 '<label>Mensaje clave final<textarea name="message" rows="4" maxlength="1500" required placeholder="Elige una propuesta o escribe y ajusta tu propio mensaje.">'+safe(r.message||'')+'</textarea></label>':
 '<label>Brecha que necesitamos cerrar<textarea name="gap" maxlength="600" rows="3" placeholder="Ej. No conocen los pasos para usar el nuevo proceso.">'+safe(r.gap||'')+'</textarea></label><label>Temas de entrenamiento<textarea name="topics" rows="4" maxlength="2400" required placeholder="Un tema por línea. Ej. Cómo registrar una solicitud.">'+safe(ddRows(r.topics).join('\n'))+'</textarea></label><p class="dd-note">Las actividades se vinculan a uno de estos temas y pasan a la dimensión Aprendizaje (conocimiento).</p>')+
 '<div class="dd-button-row"><button class="primary" type="submit">'+(existing?'Guardar cambios':'Guardar diseño')+'</button>'+(existing?'<button class="secondary" type="button" onclick="ddCancelEdit(\''+kind+'\')">Cancelar edición</button>':'')+'</div></form></details>';
}
function ddActionUI(x,kind,r,index){
 const c=DD_CONFIG[kind],linked=ddLinkedActions(x,kind,r.id),valid=ddPairValid(x,r.audienceId,r.behaviorId);
 const actionOptions=kind==='communication'?
 '<div class="dd-fields"><label>Canal<select name="channel" required>'+['Correo','Teams','WhatsApp','Reunión','Intranet','Otro'].map(t=>'<option>'+t+'</option>').join('')+'</select></label><label>Dimensión del plan<input value="Entendimiento" readonly><input type="hidden" name="dimension" value="Entendimiento"></label></div><label>Mensaje para este comunicado (editable)<textarea name="actionMessage" required maxlength="1500" rows="3">'+safe(r.message||'')+'</textarea></label>':
 '<div class="dd-fields"><label>Tema a entrenar<select name="learningTopic" required><option value="">Selecciona un tema</option>'+ddRows(r.topics).map(t=>'<option value="'+safe(t)+'">'+safe(t)+'</option>').join('')+'</select></label><label>Formato o metodología<input name="format" maxlength="150" placeholder="Ej. Práctica guiada, taller, simulación"></label></div>';
 return '<div class="dd-actions"><div class="dd-heading"><h3>'+(kind==='communication'?'Comunicados del plan de comunicación':'Acciones en el plan de cambio')+'</h3><span>'+linked.length+' '+(linked.length===1?'acción':'acciones')+'</span></div>'+
 (kind==='communication'?'<p class="dd-note">Cada comunicado se agrega a Entendimiento y queda listo en el Centro de Activación.</p>':'')+
 (linked.length?'<ul class="dd-action-list">'+linked.map(({action:a,index:i})=>'<li><div><strong>'+safe(a.name)+'</strong><small>'+safe(a.dimension||'Sin dimensión')+' · '+safe(a.status||'Pendiente')+(a.start?' · '+safe(a.start):'')+'</small></div><div class="dd-button-row">'+(kind==='communication'?(ddPlanChannel(a)==='Correo'?'<button type="button" class="secondary" onclick="ddOpenActivation('+i+')">Activar / consultar ↗</button>':'<button type="button" class="secondary" onclick="ddOpenCommunicationRow('+i+')">Registrar / consultar ↗</button>'):'')+'<button type="button" class="secondary" onclick="ddOpenAction('+i+')">Ver acción ↗</button></div></li>').join('')+'</ul>':'<p class="dd-note">Aún no hay acciones vinculadas.</p>')+
 (valid?'<details class="dd-action-fold" '+(kind==='communication'&&ddState(x,kind).openId===ddId(r.id)?'open':'')+'><summary>＋ Crear '+c.action+'</summary><form onsubmit="ddCreateAction(event,\''+kind+'\','+index+')"><label>Nombre de la acción<input name="name" required maxlength="180" '+(kind==='communication'?'value="'+safe(ddNextCommunicationName(x))+'"':'placeholder="Ej. Taller de práctica"')+'></label>'+actionOptions+
 '<div class="dd-fields dd-dates"><label>Responsable<input name="owner" maxlength="120" placeholder="Responsable (opcional)"></label><label>Inicio<input name="start" type="date"></label><label>Fin<input name="end" type="date"></label></div>'+
 (kind==='learning'?'<label>¿Cómo comprobarás el aprendizaje? (opcional)<input name="measurement" maxlength="250" placeholder="Ej. Demuestra el paso en un caso de práctica"></label>':'')+
 '<button type="submit" class="primary">'+(kind==='communication'?'Crear comunicado y agregar al plan':'Agregar al plan de cambio')+'</button></form></details>':'<p class="notice">Actualiza el diseño o crea uno nuevo antes de agregar acciones: la audiencia o el comportamiento no están disponibles.</p>')+'</div>';
}
function ddDesignPage(x,kind){
 const c=DD_CONFIG[kind],s=ddState(x,kind);if(typeof ensureBehaviorIds==='function')ensureBehaviorIds(x);
 const header=hcxHero(c.title,x,kind==='communication'?'Diseña mensajes que faciliten el comportamiento esperado.':'Diseña experiencias para cerrar brechas de conocimiento y práctica.','RDAIM · DISEÑO',c.icon);
 if(!ddCanStart(x)&&!(kind==='communication'&&s.tab!=='messages'))return header+(kind==='communication'?ddCommunicationTabs(x):'')+'<section class="panel"><h2>Vincula tu diseño con RDAIM</h2><p>Primero registra audiencias y diseña los comportamientos esperados.</p><div class="dd-button-row"><button class="secondary" onclick="go(\'Gestión de audiencias\')">Ir a audiencias</button><button class="secondary" onclick="go(\'Diseño de comportamientos\')">Ir a comportamientos</button></div></section>';
 const records=ddRecords(x,kind),tabs=kind==='communication'?ddCommunicationTabs(x):'';
 if(kind==='communication'&&s.tab==='narrative')return header+tabs+(typeof planNarrativeEditorUI==='function'?planNarrativeEditorUI(x,'design'):'');
 if(kind==='communication'&&s.tab==='plan')return header+tabs+ddCommunicationPlan(x);
 return header+tabs+'<div class="dd-page">'+(s.actionNotice?'<p class="dd-notice" role="status">'+safe(s.actionNotice)+'</p>':'')+ddFormUI(x,kind)+'<section class="panel dd-records"><div class="dd-heading"><h2>Diseños guardados</h2><span>'+records.length+'</span></div>'+
 (records.length?records.map((r,i)=>{
  const aud=ddAudience(x,r.audienceId),beh=ddBehavior(x,r.behaviorId);
  return '<details class="dd-record" '+(s.openId===ddId(r.id)?'open':'')+'><summary><span><strong>'+safe(aud?.name||'Audiencia no disponible')+'</strong><small>'+safe(beh?.name||'Comportamiento no disponible')+'</small></span><span>'+ddLinkedActions(x,kind,r.id).length+' acciones · ⌄</span></summary><div class="dd-record-body">'+
    (kind==='communication'?'<div class="dd-item"><small>Qué comunicaremos</small><p>'+safe(r.topic)+'</p></div><div class="dd-item"><small>Sesgos y mecanismos</small><p>'+safe(ddBiasLabels(r).join(' · ')||'Sin selección')+'</p></div><div class="dd-item"><small>Mensaje clave</small><p class="dd-message">'+safe(r.message)+'</p></div>':
      (r.gap?'<div class="dd-item"><small>Brecha</small><p>'+safe(r.gap)+'</p></div>':'')+'<div class="dd-item"><small>Temas de entrenamiento</small><ul>'+ddRows(r.topics).map(t=>'<li>'+safe(t)+'</li>').join('')+'</ul></div>')+
    '<button type="button" class="secondary" onclick="ddEdit(\''+kind+'\','+i+')">Editar diseño</button>'+ddActionUI(x,kind,r,i)+'</div></details>';
 }).join(''):'<p class="dd-note">Crea tu primer diseño para empezar.</p>')+'</section></div>';
}
function ddEdit(kind,index){
 const x=current(),r=ddRecords(x,kind)[index];if(!r)return;if(typeof hcxPrepareNavigation==='function'&&!hcxPrepareNavigation())return;
 const s=ddState(x,kind);Object.assign(s,{edit:ddId(r.id),editor:true,openId:ddId(r.id)});render();document.getElementById('dd-editor')?.scrollIntoView({block:'start',behavior:'smooth'});
}
function ddCancelEdit(kind){if(typeof hcxPrepareNavigation==='function'&&!hcxPrepareNavigation())return;const s=ddState(current(),kind);s.edit=null;s.editor=false;render();}
function ddClean(v,max){return String(v??'').trim().slice(0,max);}
function ddMakeRecord(x,kind,values,existing=null){
 const aud=ddClean(values.audienceId,100),beh=ddClean(values.behaviorId,100);
 if(!ddPairValid(x,aud,beh))throw Error('Selecciona una audiencia y un comportamiento de esta iniciativa.');
 if(existing&&ddLinkedActions(x,kind,existing.id).length&&(ddId(existing.audienceId)!==aud||ddId(existing.behaviorId)!==beh))throw Error('El diseño tiene acciones: no puedes cambiar sus vínculos.');
 const r={id:existing?.id||crypto.randomUUID(),audienceId:aud,behaviorId:beh,createdAt:existing?.createdAt||new Date().toISOString(),updatedAt:new Date().toISOString()};
 if(kind==='communication'){
  const biases=ddBiasIds(values),topic=ddClean(values.topic,600),message=ddClean(values.message,1500);
  if(!topic||!message||!ddBiasValid(biases))throw Error('Completa el tema, selecciona uno o varios mecanismos y define el mensaje clave final.');
  Object.assign(r,{topic,bias:biases[0],biases,message});
 }else{
  const topics=[...new Set(ddClean(values.topics,2400).split('\n').map(t=>t.trim()).filter(Boolean))];
  if(!topics.length||topics.length>20||topics.some(t=>t.length>180))throw Error('Registra de 1 a 20 temas, con máximo 180 caracteres cada uno, uno por línea.');
  Object.assign(r,{gap:ddClean(values.gap,600),topics});
 }return r;
}
function ddOtherFormsOK(form){const forms=typeof hcxPendingForms==='function'?hcxPendingForms().filter(f=>f!==form):[];return !forms.length||confirm('Hay otros cambios sin guardar en esta pantalla. ¿Continuar y descartarlos?');}
function ddSave(e,kind){
 e.preventDefault();const x=current(),s=ddState(x,kind),form=e.target,records=ddRecords(x,kind),old=s.edit==null?null:records.find(r=>ddId(r.id)===s.edit);
 if(s.edit!==null&&!old)return alert('El diseño ya no está disponible.');
 try{
  const record=ddMakeRecord(x,kind,ddFormValues(form),old);if(!ddOtherFormsOK(form))return;
  if(old)Object.assign(old,record);else{x[DD_CONFIG[kind].key]=[...records,record];}
  Object.assign(s,{edit:null,editor:false,openId:ddId(record.id),actionNotice:''});save();render();
 }catch(err){alert(err.message)}
}
function ddBuildAction(x,kind,r,fields){
 if(!ddPairValid(x,r.audienceId,r.behaviorId))throw Error('La audiencia o comportamiento ya no está disponible.');
 const name=ddClean(fields.name,180),start=ddClean(fields.start,10),end=ddClean(fields.end,10),c=DD_CONFIG[kind],beh=ddBehavior(x,r.behaviorId),aud=ddAudience(x,r.audienceId);
 if(!name)throw Error('Escribe el nombre de la acción.');
 if((start&&!atDate(start))||(end&&!atDate(end))||(start&&end&&end<start))throw Error('Revisa las fechas de inicio y fin.');
 const value={id:crypto.randomUUID(),name,owner:ddClean(fields.owner,120),start,end,status:'Pendiente',source:c.source,dimension:c.dimension,createdAt:new Date().toISOString(),audienceIds:[ddId(r.audienceId)],behaviorIds:[ddId(r.behaviorId)],designOrigin:{kind,id:ddId(r.id)}};
 if(kind==='communication'){
  const message=ddClean(fields.actionMessage,1500),channel=ddClean(fields.channel,120),dimension='Entendimiento';
  if(!message||!channel||!dims.includes(dimension))throw Error('Completa el canal, dimensión y mensaje.');
  value.dimension=dimension;value.mechanisms=['comunicacion'];
  value.hypothesis='Facilitar '+beh.name+' mediante '+(ddBiasLabels(r).join(', ')||'comunicación clara')+'.';
  value.communicationDesign={topic:r.topic,biases:ddBiasIds(r),message,channel};
  value.mechanismDetails={comunicacion:{message,channel,audience:aud.name}};
  // Draft only: no automatic send, schedule or recipient contact.
  value.activationSequence=[{id:crypto.randomUUID(),stage:'activar',kind:'comunicacion',standalone:true,title:name.slice(0,140),body:message,cta:ddClean(beh.name,450),audienceIds:[ddId(r.audienceId)],scheduledFor:'',status:'draft',createdAt:new Date().toISOString()}];
 }else{
  const topic=ddClean(fields.learningTopic,180);
  if(!ddRows(r.topics).includes(topic))throw Error('Selecciona un tema de entrenamiento de este diseño.');
  value.mechanisms=['ninguno'];value.learningDesign={topic,format:ddClean(fields.format,150),gap:r.gap||''};value.measurement=ddClean(fields.measurement,250);
  value.hypothesis='Practicar '+topic+' para facilitar '+beh.name+'.';
 }
 return value;
}
function ddCreateAction(e,kind,index){
 e.preventDefault();const x=current(),r=ddRecords(x,kind)[index];if(!r)return alert('El diseño ya no está disponible.');
 try{const action=ddBuildAction(x,kind,r,Object.fromEntries(new FormData(e.target)));if(!ddOtherFormsOK(e.target))return;x.actions=x.actions||[];x.actions.push(action);Object.assign(ddState(x,kind),{openId:ddId(r.id),actionNotice:kind==='communication'?'Comunicado incorporado a Entendimiento y disponible en Activación.':''});save();render();}
 catch(err){alert(err.message)}
}
function ddOpenAction(index){const x=current();if(x&&x.actions?.[index]&&typeof atOpen==='function')atOpen(ddId(x.id),index);}
async function ddGenerateMessages(button){
 const form=button.form,x=current(),status=form.querySelector('[data-dd-ai-status]'),box=form.querySelector('[data-dd-suggestions]');
 if(!x||button.disabled)return;
 const fields=ddFormValues(form),topic=ddClean(fields.topic,600),biases=ddBiasIds(fields),aud=ddClean(fields.audienceId,100),beh=ddClean(fields.behaviorId,100),original=String(fields.message||'');
 if(!ddPairValid(x,aud,beh)||!topic||!ddBiasValid(biases)){status.textContent='Selecciona audiencia, comportamiento, tema y sesgo.';return;}
 if(!confirm('La IA recibirá el tema y un resumen del comportamiento, de la audiencia y de los mecanismos y la narrativa guardada, si existe. No incluyas datos personales ni confidenciales. ¿Continuar?'))return;
 const request={form,key:ddKey(x,'communication'),token:Symbol(),choices:[]};ddAiRequest=request;box.replaceChildren();button.disabled=true;status.textContent='Generando propuestas…';
 let timer;
 try{
  if(!cloudReady||!x._cloudId)throw Error('Inicia sesión y sincroniza tu iniciativa.');
  // Persiste IDs legados antes de pedir su resolución al servidor.
  save();const saved=await confirmCloudSave();if(!saved?.ok)throw Error(saved?.message||'No se pudo sincronizar.');
  const {data:{session}}=await sb.auth.getSession();if(!session?.access_token)throw Error('Inicia sesión nuevamente.');
  const controller=new AbortController();timer=setTimeout(()=>controller.abort(),143000);
  const result=await fetch(SUPABASE_URL+'/functions/v1/hacerlo-ai-gateway',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+session.access_token,apikey:SUPABASE_PUBLISHABLE_KEY},body:JSON.stringify({action:'communication_design',payload:{initiative_id:x._cloudId,audience_id:aud,behavior_id:beh,topic,biases,bias:biases[0]}}),signal:controller.signal});
  const json=await result.json().catch(()=>({}));if(!result.ok)throw Error(typeof json.detail==='string'?json.detail:'No se pudo generar la propuesta.');
  if(ddAiRequest!==request||!form.isConnected||ddKey(current(),'communication')!==request.key)return;
  const live=ddFormValues(form);
  if(ddClean(live.topic,600)!==topic||JSON.stringify(ddBiasIds(live))!==JSON.stringify(biases)||ddClean(live.audienceId,100)!==aud||ddClean(live.behaviorId,100)!==beh||String(live.message||'')!==original){status.textContent='Cambiaste el diseño mientras se generaba. Solicita nuevas propuestas.';return;}
  if(!Array.isArray(json.messages)||!json.messages.length)throw Error('La IA no entregó mensajes válidos.');
  request.choices=json.messages.filter(m=>typeof m?.message==='string'&&m.message.trim()).slice(0,3);
  if(!request.choices.length)throw Error('La IA no entregó mensajes válidos.');
  box.innerHTML='<div class="dd-suggestions">'+request.choices.map((m,i)=>'<article><p>'+safe(m.message)+'</p><small>'+safe(m.reason||'')+'</small><button type="button" class="secondary" onclick="ddUseMessage('+i+')">Usar mensaje</button></article>').join('')+'</div>';
  status.textContent='Revisa las propuestas antes de elegir. No se enviará ningún mensaje.';
 }catch(err){if(form.isConnected)status.textContent=err.name==='AbortError'?'La IA tardó demasiado. Puedes reintentar.':err.message;}
 finally{clearTimeout(timer);if(form.isConnected)button.disabled=false;}
}
function ddUseMessage(i){
 const r=ddAiRequest,form=document.getElementById('dd-design-form'),value=r?.choices?.[i]?.message;
 if(!r||r.form!==form||!value||ddKey(current(),'communication')!==r.key)return;
 form.elements.namedItem('message').value=ddClean(value,1500);form.querySelector('[data-dd-ai-status]').textContent='Mensaje seleccionado. Puedes editarlo antes de guardar.';
}

// Una sola fuente: diseño, acciones y estados reales de los borradores de Activación.
function ddCommunicationTabs(x){
 const tab=ddState(x,'communication').tab;
 return '<div class="at-tabs dd-tabs" role="group" aria-label="Diseño comunicacional">'+[{id:'messages',label:'Mensajes y sesgos'},{id:'narrative',label:'Narrativa y concepto visual'},{id:'plan',label:'Plan de comunicación'}].map(t=>'<button type="button" class="'+(tab===t.id?'active':'')+'" aria-pressed="'+(tab===t.id)+'" onclick="ddSelectTab(\''+t.id+'\')">'+safe(t.label)+'</button>').join('')+'</div>';
}
function ddSelectTab(tab){
 if(!['messages','narrative','plan'].includes(tab)||typeof hcxPrepareNavigation==='function'&&!hcxPrepareNavigation())return;
 const x=current();if(!x)return;ddState(x,'communication').tab=tab;ddAiRequest=null;render();
}
function ddGoCommunication(tab='messages'){
 if(!['messages','narrative','plan'].includes(tab)||!current())return;
 if(typeof page!=='undefined'&&page==='Diseño comunicacional'){ddSelectTab(tab);return;}
 if(go('Diseño comunicacional')===false)return;
 ddState(current(),'communication').tab=tab;render();
}
function ddCommunicationSteps(action){return ddRows(action?.activationSequence).filter(s=>s?.kind==='comunicacion');}
function ddCommunicationRows(x){return ddRows(x?.actions).map((action,index)=>({action,index})).filter(({action:a})=>a?.designOrigin?.kind==='communication'||(typeof actionMechanisms==='function'?actionMechanisms(a):ddRows(a?.mechanisms)).includes('comunicacion')||ddCommunicationSteps(a).length);}
function ddNextCommunicationName(x){
 const names=new Set(ddCommunicationRows(x).map(r=>String(r.action.name||'').toLowerCase().trim()));let n=1;while(names.has('comunicado '+n))n++;return 'Comunicado '+n;
}
function ddDesignForAction(x,a){return ddRecords(x,'communication').find(r=>a?.designOrigin?.kind==='communication'&&ddId(r.id)===ddId(a.designOrigin.id));}
function ddPlanMessage(x,a){
 const record=ddDesignForAction(x,a);
 return a.communicationDesign?.message||a.mechanismDetails?.comunicacion?.message||record?.message||ddCommunicationSteps(a)[0]?.body||'';
}
function ddPlanChannel(a){return a.communicationDesign?.channel||a.mechanismDetails?.comunicacion?.channel||(ddCommunicationSteps(a).length?'Correo':'Por definir');}
function ddPlanStatus(a){
 const steps=ddCommunicationSteps(a);
 if(a.communicationExecutionV1?.date)return 'Registrado fuera de HACERLO';
 if(steps.some(s=>s.status==='sent'))return 'Aceptado para envío';
 if(steps.some(s=>s.status==='partial'))return 'Envío parcial';
 if(steps.some(s=>s.status==='scheduled'))return 'Programado';
 if(steps.some(s=>s.status==='unknown'))return 'Verificar estado';
 return 'Pendiente de comunicar';
}
function ddCommunicationPlan(x){
 const rows=ddCommunicationRows(x),counts={pending:0,scheduled:0,submitted:0,external:0,review:0};
 for(const {action:a} of rows){const status=ddPlanStatus(a);counts[status==='Pendiente de comunicar'?'pending':status==='Programado'?'scheduled':status==='Verificar estado'?'review':status==='Registrado fuera de HACERLO'?'external':'submitted']++;}
 return '<section class="panel dd-plan"><div class="dd-heading"><h2>Plan de comunicación</h2><button type="button" class="secondary" onclick="ddSelectTab(\'messages\')">＋ Diseñar comunicado</button></div>'+
 '<div class="dd-plan-counts"><span><strong>'+rows.length+'</strong> Planificados</span><span><strong>'+counts.pending+'</strong> Pendientes</span><span><strong>'+counts.scheduled+'</strong> Programados</span><span><strong>'+counts.submitted+'</strong> Envío aceptado / parcial</span><span><strong>'+counts.external+'</strong> Realizados fuera de HACERLO</span>'+(counts.review?'<span><strong>'+counts.review+'</strong> Por verificar</span>':'')+'</div>'+
 '<p class="dd-note">El estado se toma de Activación y del registro manual, no de una segunda lista de acciones. Un correo aceptado no equivale a una entrega confirmada.</p>'+
 (rows.length?rows.map(({action:a,index})=>{
  const steps=ddCommunicationSteps(a),design=ddDesignForAction(x,a),channel=ddPlanChannel(a),manual=a.communicationExecutionV1,planned=ddPlanMessage(x,a);
  const aud=ddRows(a.audienceIds).map(id=>ddAudience(x,id)?.name).filter(Boolean).join(', '),beh=ddRows(a.behaviorIds).map(id=>ddBehavior(x,id)?.name).filter(Boolean).join(', ');
  return '<details class="dd-record dd-plan-row" '+(ddState(x,'communication').openPlanIndex===index?'open':'')+'><summary><span><strong>'+safe(a.name||'Comunicación')+'</strong><small>'+safe([channel,aud,a.start||'Sin fecha'].filter(Boolean).join(' · '))+'</small></span><span>'+safe(ddPlanStatus(a))+' · ⌄</span></summary><div class="dd-record-body">'+
  (beh?'<p class="dd-note">Comportamiento esperado: '+safe(beh)+'</p>':'')+
  '<div class="dd-item"><small>Qué vamos a comunicar</small><p>'+safe(a.communicationDesign?.topic||design?.topic||planned||'Por definir')+'</p></div>'+
  (planned?'<div class="dd-item"><small>Mensaje planificado</small><p class="dd-message">'+safe(planned)+'</p></div>':'')+
  '<div class="dd-item"><small>Estado de la comunicación</small>'+
  (steps.length?'<ul class="dd-action-list">'+steps.map((st,i)=>'<li><div><strong>'+safe(st.title||'Comunicación')+'</strong><small>'+safe(typeof cacStepLabel==='function'?cacStepLabel(st):st.status||'Borrador')+(st.scheduledFor?' · '+safe(st.scheduledFor.slice(0,10)):'')+'</small>'+(['sent','partial','scheduled','unknown'].includes(st.status)&&st.body?'<p>'+safe(st.body)+'</p>':'')+'</div><button type="button" class="secondary" onclick="ddOpenActivation('+index+','+i+')">'+(st.status==='draft'?(channel==='Correo'?'Preparar / activar':'Abrir borrador de correo'):'Consultar')+'</button></li>').join('')+'</ul>':'<p>Sin borrador de envío.</p>')+'</div>'+
  (manual?.date?'<div class="dd-item"><small>Comunicación registrada fuera de HACERLO · '+safe(manual.date)+'</small><p>'+safe(manual.message)+'</p><p class="dd-note">'+safe(manual.channel)+'</p></div>':'')+
  '<div class="dd-button-row"><button type="button" class="secondary" onclick="ddOpenAction('+index+')">Ver acción en Intervenciones</button>'+(!steps.length?'<button type="button" class="secondary" onclick="ddOpenActivation('+index+')">Preparar correo en Activación</button>':'')+'</div>'+
  '<details class="dd-action-fold"><summary>'+(manual?'Editar registro externo':'Registrar comunicación realizada por otro canal')+'</summary><form onsubmit="ddRecordExternal(event,'+index+')"><div class="dd-fields"><label>Fecha de realización<input type="date" name="date" required value="'+safe(manual?.date||'')+'"></label><label>Canal<input name="channel" required maxlength="120" value="'+safe(manual?.channel||channel)+'"></label></div><label>Mensaje que se comunicó<textarea name="message" maxlength="2400" required rows="3">'+safe(manual?.message||planned)+'</textarea></label><button type="submit" class="primary">Guardar registro (sin enviar)</button></form></details>'+
  '</div></details>';
 }).join(''):'<p class="dd-note">Crea un comunicado desde Mensajes y sesgos para verlo aquí.</p>')+'</section>';
}
function ddRecordExternal(e,index){
 e.preventDefault();const x=current(),row=ddCommunicationRows(x).find(r=>r.index===index);if(!row)return;
 const data=ddFormValues(e.target),date=ddClean(data.date,10),channel=ddClean(data.channel,120),message=ddClean(data.message,2400);
 if(!date||!atDate(date)||!channel||!message)return alert('Completa la fecha, el canal y el mensaje comunicado.');
 const today=new Date();const local=[today.getFullYear(),String(today.getMonth()+1).padStart(2,'0'),String(today.getDate()).padStart(2,'0')].join('-');
 if(date>local)return alert('La fecha de realización no puede ser futura.');
 if(!ddOtherFormsOK(e.target))return;
 row.action.communicationExecutionV1={date,channel,message,updatedAt:new Date().toISOString()};ddState(x,'communication').openPlanIndex=index;save();render();
}
function ddOpenCommunicationRow(index){if(typeof hcxPrepareNavigation==='function'&&!hcxPrepareNavigation())return;const x=current();if(!x)return;Object.assign(ddState(x,'communication'),{tab:'plan',openPlanIndex:index});render();}
function ddOpenActivation(index,stepIndex=0){
 const x=current(),action=x?.actions?.[index];if(!action||typeof cacChooseAction!=='function')return;
 if(go('Centro de activación')===false)return;
 cacChooseAction(index);
 const step=ddCommunicationSteps(action)[stepIndex];
 if(step)cacChooseStep(step.id);else cacStartDirect('comunicacion');
}
