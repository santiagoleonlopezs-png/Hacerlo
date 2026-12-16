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
function ddState(x,kind){const key=ddKey(x,kind);if(ddUI?.key!==key)ddUI={key,edit:null,openId:null,editor:false};return ddUI;}
function ddRecords(x,kind){return ddRows(x?.[DD_CONFIG[kind]?.key]);}
function ddAudience(x,id){return ddRows(x?.audiences).find(a=>ddId(a.id)===ddId(id));}
function ddBehavior(x,id){return ddRows(x?.behaviors).find(b=>ddId(b.id)===ddId(id));}
function ddApplicable(x,audienceId){return audienceId?ddRows(x?.behaviors).filter(b=>b.id!=null&&
 (b.scope!=='specific'||ddRows(b.audienceIds).some(id=>ddId(id)===ddId(audienceId)))):[];}
function ddPairValid(x,aud,beh){return !!ddAudience(x,aud)&&ddApplicable(x,aud).some(b=>ddId(b.id)===ddId(beh));}
function ddSuggestions(x,kind){
 if(kind==='learning'){const recent=ddRecords(x,'communication').slice().reverse().find(r=>ddPairValid(x,r.audienceId,r.behaviorId));if(recent)return {audienceId:ddId(recent.audienceId),behaviorId:ddId(recent.behaviorId),suggested:true};}
 const groups=ddRows(x?.audiences).filter(a=>ddApplicable(x,a.id).length);
 const audienceId=groups.length===1?ddId(groups[0].id):'',eligible=ddApplicable(x,audienceId);
 return {audienceId,behaviorId:eligible.length===1?ddId(eligible[0].id):'',suggested:false};
}
function ddOptions(rows,selected,placeholder){
 return '<option value="">'+safe(placeholder)+'</option>'+rows.map(r=>'<option value="'+safe(r.id)+'"'+(ddId(r.id)===ddId(selected)?' selected':'')+'>'+safe(r.name||'Sin nombre')+'</option>').join('');
}
function ddBehaviorOptions(x,audienceId,selected){return ddOptions(ddApplicable(x,audienceId),selected,audienceId?'Selecciona un comportamiento':'Selecciona primero la audiencia');}
function ddBiasOptions(selected){return '<option value="">Selecciona un sesgo o mecanismo</option>'+DD_BIASES.map(b=>'<option value="'+b.id+'"'+(b.id===selected?' selected':'')+'>'+safe(b.label)+'</option>').join('');}
function ddLinkedActions(x,kind,id){return ddRows(x?.actions).map((action,index)=>({action,index})).filter(r=>r.action?.designOrigin?.kind===kind&&ddId(r.action.designOrigin.id)===ddId(id));}
function ddCanStart(x){return ddRows(x?.audiences).length&&ddRows(x?.behaviors).length;}
function ddOnAudience(select){
 const form=select.form,x=current(),b=form.elements.namedItem('behaviorId'),previous=b.value,eligible=ddApplicable(x,select.value);
 const next=eligible.some(v=>ddId(v.id)===previous)?previous:(eligible.length===1?ddId(eligible[0].id):'');
 b.innerHTML=ddBehaviorOptions(x,select.value,next);b.disabled=!select.value;ddClearSuggestions(form);
}
function ddClearSuggestions(form){const suggestions=form?.querySelector('[data-dd-suggestions]');if(suggestions)suggestions.replaceChildren();const status=form?.querySelector('[data-dd-ai-status]');if(status)status.textContent='';ddAiRequest=null;}
function ddOnBias(select){const hint=select.form.querySelector('[data-dd-bias-hint]');if(hint)hint.textContent=DD_BIASES.find(v=>v.id===select.value)?.hint||'';ddClearSuggestions(select.form);}
function ddFormUI(x,kind){
 const c=DD_CONFIG[kind],s=ddState(x,kind),records=ddRecords(x,kind),existing=s.edit==null?null:records.find(r=>ddId(r.id)===s.edit),r=existing||ddSuggestions(x,kind);
 const locked=existing&&ddLinkedActions(x,kind,existing.id).length>0;
 const invalid=existing&&!ddPairValid(x,r.audienceId,r.behaviorId);
 const audiences=ddRows(x.audiences).filter(a=>a.id!=null),eligible=ddApplicable(x,r.audienceId);
 const aud=ddAudience(x,r.audienceId),beh=ddBehavior(x,r.behaviorId);
 return '<details class="panel dd-editor" id="dd-editor" '+(s.editor?'open':'')+'><summary><span><strong>'+(existing?'Editar diseño':'Nuevo diseño')+'</strong><small>Define el enfoque y luego agrega sus acciones al plan.</small></span><span aria-hidden="true">⌄</span></summary><form id="dd-design-form" data-dd-kind="'+kind+'" onsubmit="ddSave(event,\''+kind+'\')">'+
 (locked?'<div class="dd-fields"><label>Audiencia<input value="'+safe(aud?.name||'Audiencia no disponible')+'" disabled></label><label>Comportamiento esperado<input value="'+safe(beh?.name||'Comportamiento no disponible')+'" disabled></label></div><input type="hidden" name="audienceId" value="'+safe(r.audienceId)+'"><input type="hidden" name="behaviorId" value="'+safe(r.behaviorId)+'"><p class="dd-note">Los vínculos se conservan porque este diseño ya tiene acciones. Para otro comportamiento o audiencia, crea un nuevo diseño.</p>':
 '<div class="dd-fields"><label>Audiencia<select name="audienceId" onchange="ddOnAudience(this)" required>'+ddOptions(audiences,r.audienceId,'Selecciona una audiencia')+'</select></label><label>Comportamiento esperado<select name="behaviorId" onchange="ddClearSuggestions(this.form)" '+(!r.audienceId?'disabled ':'')+'required>'+ddOptions(eligible,r.behaviorId,'Selecciona un comportamiento aplicable')+'</select></label></div>')+
 (r.suggested?'<p class="dd-note">Sugerimos la audiencia y el comportamiento del último diseño comunicacional. Puedes cambiarlos.</p>':'')+
 (invalid?'<p class="notice">Este diseño contiene una relación que ya no está disponible. Conserva las acciones existentes y crea un diseño nuevo para la relación actual.</p>':'')+
 (kind==='communication'?
 '<label>¿Qué vamos a comunicar?<textarea name="topic" oninput="ddClearSuggestions(this.form)" required rows="3" maxlength="600" placeholder="Ej. El propósito del nuevo proceso y cuándo usarlo.">'+safe(r.topic||'')+'</textarea></label>'+
 '<label>Sesgo o mecanismo a trabajar<select name="bias" required onchange="ddOnBias(this)">'+ddBiasOptions(r.bias)+'</select></label><p data-dd-bias-hint class="dd-note">'+safe(DD_BIASES.find(v=>v.id===r.bias)?.hint||'Selecciona una opción según el diagnóstico; no presupongas un sesgo de la audiencia.')+'</p>'+
 '<label>Mensaje clave<textarea name="message" rows="4" maxlength="1500" required placeholder="Escribe el mensaje que invitará a realizar el comportamiento esperado.">'+safe(r.message||'')+'</textarea></label><div class="dd-button-row"><button type="button" class="secondary" onclick="ddGenerateMessages(this)">✦ Sugerir mensajes con IA</button><span class="dd-note" role="status" data-dd-ai-status></span></div><div data-dd-suggestions></div>':
 '<label>Brecha que necesitamos cerrar<textarea name="gap" maxlength="600" rows="3" placeholder="Ej. No conocen los pasos para usar el nuevo proceso.">'+safe(r.gap||'')+'</textarea></label><label>Temas de entrenamiento<textarea name="topics" rows="4" maxlength="2400" required placeholder="Un tema por línea. Ej. Cómo registrar una solicitud.">'+safe(ddRows(r.topics).join('\n'))+'</textarea></label><p class="dd-note">Las actividades se vinculan a uno de estos temas y pasan a la dimensión Aprendizaje (conocimiento).</p>')+
 '<div class="dd-button-row"><button class="primary" type="submit">'+(existing?'Guardar cambios':'Guardar diseño')+'</button>'+(existing?'<button class="secondary" type="button" onclick="ddCancelEdit(\''+kind+'\')">Cancelar edición</button>':'')+'</div></form></details>';
}
function ddActionUI(x,kind,r,index){
 const c=DD_CONFIG[kind],linked=ddLinkedActions(x,kind,r.id),valid=ddPairValid(x,r.audienceId,r.behaviorId);
 const actionOptions=kind==='communication'?
 '<div class="dd-fields"><label>Canal<select name="channel" required>'+['Correo','Teams','WhatsApp','Reunión','Intranet','Otro'].map(t=>'<option>'+t+'</option>').join('')+'</select></label><label>Dimensión del plan<select name="dimension">'+dims.map(d=>'<option '+(d===c.dimension?'selected':'')+'>'+safe(d)+'</option>').join('')+'</select></label></div><label>Mensaje para este comunicado (editable)<textarea name="actionMessage" required maxlength="1500" rows="3">'+safe(r.message||'')+'</textarea></label>':
 '<div class="dd-fields"><label>Tema a entrenar<select name="learningTopic" required><option value="">Selecciona un tema</option>'+ddRows(r.topics).map(t=>'<option value="'+safe(t)+'">'+safe(t)+'</option>').join('')+'</select></label><label>Formato o metodología<input name="format" maxlength="150" placeholder="Ej. Práctica guiada, taller, simulación"></label></div>';
 return '<div class="dd-actions"><div class="dd-heading"><h3>Acciones en el plan de cambio</h3><span>'+linked.length+' '+(linked.length===1?'acción':'acciones')+'</span></div>'+
 (linked.length?'<ul class="dd-action-list">'+linked.map(({action:a,index:i})=>'<li><div><strong>'+safe(a.name)+'</strong><small>'+safe(a.dimension||'Sin dimensión')+' · '+safe(a.status||'Pendiente')+(a.start?' · '+safe(a.start):'')+'</small></div><button type="button" class="secondary" onclick="ddOpenAction('+i+')">Ver acción ↗</button></li>').join('')+'</ul>':'<p class="dd-note">Aún no hay acciones vinculadas.</p>')+
 (valid?'<details class="dd-action-fold"><summary>＋ Agregar '+c.action+'</summary><form onsubmit="ddCreateAction(event,\''+kind+'\','+index+')"><label>Nombre de la acción<input name="name" required maxlength="180" placeholder="Ej. '+(kind==='communication'?'Envío del mensaje inicial':'Taller de práctica')+'"></label>'+actionOptions+
 '<div class="dd-fields dd-dates"><label>Responsable<input name="owner" maxlength="120" placeholder="Responsable (opcional)"></label><label>Inicio<input name="start" type="date"></label><label>Fin<input name="end" type="date"></label></div>'+
 (kind==='learning'?'<label>¿Cómo comprobarás el aprendizaje? (opcional)<input name="measurement" maxlength="250" placeholder="Ej. Demuestra el paso en un caso de práctica"></label>':'')+
 '<button type="submit" class="primary">Agregar al plan de cambio</button></form></details>':'<p class="notice">Actualiza el diseño o crea uno nuevo antes de agregar acciones: la audiencia o el comportamiento no están disponibles.</p>')+'</div>';
}
function ddDesignPage(x,kind){
 const c=DD_CONFIG[kind],s=ddState(x,kind);if(typeof ensureBehaviorIds==='function')ensureBehaviorIds(x);
 const header=hcxHero(c.title,x,kind==='communication'?'Diseña mensajes que faciliten el comportamiento esperado.':'Diseña experiencias para cerrar brechas de conocimiento y práctica.','RDAIM · DISEÑO',c.icon);
 if(!ddCanStart(x))return header+'<section class="panel"><h2>Vincula tu diseño con RDAIM</h2><p>Primero registra audiencias y diseña los comportamientos esperados.</p><div class="dd-button-row"><button class="secondary" onclick="go(\'Gestión de audiencias\')">Ir a audiencias</button><button class="secondary" onclick="go(\'Diseño de comportamientos\')">Ir a comportamientos</button></div></section>';
 const records=ddRecords(x,kind);
 return header+'<div class="dd-page">'+ddFormUI(x,kind)+'<section class="panel dd-records"><div class="dd-heading"><h2>Diseños guardados</h2><span>'+records.length+'</span></div>'+
 (records.length?records.map((r,i)=>{
  const aud=ddAudience(x,r.audienceId),beh=ddBehavior(x,r.behaviorId),bias=DD_BIASES.find(b=>b.id===r.bias);
  return '<details class="dd-record" '+(s.openId===ddId(r.id)?'open':'')+'><summary><span><strong>'+safe(aud?.name||'Audiencia no disponible')+'</strong><small>'+safe(beh?.name||'Comportamiento no disponible')+'</small></span><span>'+ddLinkedActions(x,kind,r.id).length+' acciones · ⌄</span></summary><div class="dd-record-body">'+
    (kind==='communication'?'<div class="dd-item"><small>Qué comunicaremos</small><p>'+safe(r.topic)+'</p></div><div class="dd-item"><small>Sesgo o mecanismo</small><p>'+safe(bias?.label||'Sin selección')+'</p></div><div class="dd-item"><small>Mensaje clave</small><p class="dd-message">'+safe(r.message)+'</p></div>':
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
 if(!ddPairValid(x,aud,beh))throw Error('Selecciona una audiencia y un comportamiento aplicable de esta iniciativa.');
 if(existing&&ddLinkedActions(x,kind,existing.id).length&&(ddId(existing.audienceId)!==aud||ddId(existing.behaviorId)!==beh))throw Error('El diseño tiene acciones: no puedes cambiar sus vínculos.');
 const r={id:existing?.id||crypto.randomUUID(),audienceId:aud,behaviorId:beh,createdAt:existing?.createdAt||new Date().toISOString(),updatedAt:new Date().toISOString()};
 if(kind==='communication'){
  const bias=ddClean(values.bias,50),topic=ddClean(values.topic,600),message=ddClean(values.message,1500);
  if(!topic||!message||!DD_BIASES.some(b=>b.id===bias))throw Error('Completa el tema, sesgo o mecanismo y mensaje clave.');
  Object.assign(r,{topic,bias,message});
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
  const record=ddMakeRecord(x,kind,Object.fromEntries(new FormData(form)),old);if(!ddOtherFormsOK(form))return;
  if(old)Object.assign(old,record);else{x[DD_CONFIG[kind].key]=[...records,record];}
  Object.assign(s,{edit:null,editor:false,openId:ddId(record.id)});save();render();
 }catch(err){alert(err.message)}
}
function ddBuildAction(x,kind,r,fields){
 if(!ddPairValid(x,r.audienceId,r.behaviorId))throw Error('La audiencia o comportamiento ya no está disponible.');
 const name=ddClean(fields.name,180),start=ddClean(fields.start,10),end=ddClean(fields.end,10),c=DD_CONFIG[kind],beh=ddBehavior(x,r.behaviorId),aud=ddAudience(x,r.audienceId);
 if(!name)throw Error('Escribe el nombre de la acción.');
 if((start&&!atDate(start))||(end&&!atDate(end))||(start&&end&&end<start))throw Error('Revisa las fechas de inicio y fin.');
 const value={id:crypto.randomUUID(),name,owner:ddClean(fields.owner,120),start,end,status:'Pendiente',source:c.source,dimension:c.dimension,createdAt:new Date().toISOString(),audienceIds:[ddId(r.audienceId)],behaviorIds:[ddId(r.behaviorId)],designOrigin:{kind,id:ddId(r.id)}};
 if(kind==='communication'){
  const message=ddClean(fields.actionMessage,1500),channel=ddClean(fields.channel,120),dimension=ddClean(fields.dimension,80);
  if(!message||!channel||!dims.includes(dimension))throw Error('Completa el canal, dimensión y mensaje.');
  value.dimension=dimension;value.mechanisms=['comunicacion'];
  value.hypothesis='Facilitar '+beh.name+' mediante '+(DD_BIASES.find(b=>b.id===r.bias)?.label||'comunicación clara')+'.';
  value.mechanismDetails={comunicacion:{message,channel,audience:aud.name}};
  // Draft only: no automatic send, schedule or recipient contact.
  value.activationSequence=[{id:crypto.randomUUID(),stage:'activar',kind:'comunicacion',standalone:true,title:name,body:message,cta:ddClean(beh.name,450),audienceIds:[ddId(r.audienceId)],scheduledFor:'',status:'draft',createdAt:new Date().toISOString()}];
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
 try{const action=ddBuildAction(x,kind,r,Object.fromEntries(new FormData(e.target)));if(!ddOtherFormsOK(e.target))return;x.actions=x.actions||[];x.actions.push(action);ddState(x,kind).openId=ddId(r.id);save();render();}
 catch(err){alert(err.message)}
}
function ddOpenAction(index){const x=current();if(x&&x.actions?.[index]&&typeof atOpen==='function')atOpen(ddId(x.id),index);}
async function ddGenerateMessages(button){
 const form=button.form,x=current(),status=form.querySelector('[data-dd-ai-status]'),box=form.querySelector('[data-dd-suggestions]');
 if(!x||button.disabled)return;
 const fields=Object.fromEntries(new FormData(form)),topic=ddClean(fields.topic,600),bias=ddClean(fields.bias,50),aud=ddClean(fields.audienceId,100),beh=ddClean(fields.behaviorId,100),original=String(fields.message||'');
 if(!ddPairValid(x,aud,beh)||!topic||!DD_BIASES.some(v=>v.id===bias)){status.textContent='Selecciona audiencia, comportamiento, tema y sesgo.';return;}
 if(!confirm('La IA recibirá el tema y un resumen del comportamiento, de la audiencia y del mecanismo. No incluyas datos personales ni confidenciales. ¿Continuar?'))return;
 const request={form,key:ddKey(x,'communication'),token:Symbol(),choices:[]};ddAiRequest=request;box.replaceChildren();button.disabled=true;status.textContent='Generando propuestas…';
 let timer;
 try{
  if(!cloudReady||!x._cloudId)throw Error('Inicia sesión y sincroniza tu iniciativa.');
  // Persiste IDs legados antes de pedir su resolución al servidor.
  save();const saved=await confirmCloudSave();if(!saved?.ok)throw Error(saved?.message||'No se pudo sincronizar.');
  const {data:{session}}=await sb.auth.getSession();if(!session?.access_token)throw Error('Inicia sesión nuevamente.');
  const controller=new AbortController();timer=setTimeout(()=>controller.abort(),143000);
  const result=await fetch(SUPABASE_URL+'/functions/v1/hacerlo-ai-gateway',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+session.access_token,apikey:SUPABASE_PUBLISHABLE_KEY},body:JSON.stringify({action:'communication_design',payload:{initiative_id:x._cloudId,audience_id:aud,behavior_id:beh,topic,bias}}),signal:controller.signal});
  const json=await result.json().catch(()=>({}));if(!result.ok)throw Error(typeof json.detail==='string'?json.detail:'No se pudo generar la propuesta.');
  if(ddAiRequest!==request||!form.isConnected||ddKey(current(),'communication')!==request.key)return;
  const live=Object.fromEntries(new FormData(form));
  if(ddClean(live.topic,600)!==topic||ddClean(live.bias,50)!==bias||ddClean(live.audienceId,100)!==aud||ddClean(live.behaviorId,100)!==beh||String(live.message||'')!==original){status.textContent='Cambiaste el diseño mientras se generaba. Solicita nuevas propuestas.';return;}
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
