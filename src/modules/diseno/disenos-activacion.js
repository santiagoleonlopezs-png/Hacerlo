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
let ddUI=null;
const ddDrafts=new Map();
function ddDraftKey(x,edit,kind=ddUI?.kind||'communication'){return JSON.stringify([ddKey(x,kind),edit??null]);}
function ddDraftFor(x,edit){return ddDrafts.get(ddDraftKey(x,edit));}
function ddTrackDraft(form){
 if(!ddUI||form?.dataset?.ddKind!==ddUI.kind)return;
 const x=current(),d=ddDraftFor(x,ddUI.edit);if(!d||!x||ddUI.key!==d.scope)return;
 d.fields=ddFormValues(form);
 if(typeof hcxRememberForm==='function')hcxRememberForm(form);
}
function ddDiscardDraft(){
 const x=current(),s=ddState(x,ddUI.kind);
 if(!confirm('¿Descartar este borrador y sus propuestas?'))return;
 ddDrafts.delete(ddDraftKey(x,s.edit));s.editor=true;render();
}
function ddOfferKeyMessage(d){
 const message=ddClean(d.choices[0].message,1500);
 const visible=ddUI?.kind===d.kind&&ddUI.key===d.scope&&ddDraftKey(current(),ddUI.edit)===d.key;
 const form=visible?document.getElementById('dd-design-form'):null;
 const field=form?.dataset.ddKind===d.kind?form.elements.namedItem('message'):null;
 if((field?.value||d.fields.message||'').trim()){
  d.status='Conservamos tu texto. Puedes revisar la propuesta antes de reemplazarlo.';
  return;
 }
 d.fields.message=message;
 d.status='La propuesta está en «Mensaje clave final». Revísala antes de guardar.';
 if(field){
  field.value=message;
  ddTrackDraft(form);
 }
}
function ddProposalUI(d){
 if(!d?.choices.length)return '';
 if(d.kind==='communication'&&d.choices.length===1&&d.fields?.message===d.choices[0].message)return d.choices[0].reason?'<p class="dd-note">'+safe(d.choices[0].reason)+'</p>':'';
 return '<div class="dd-suggestions">'+d.choices.map((m,i)=>'<article><p>'+safe(m.message)+'</p><small>'+safe(m.reason||'')+'</small><button type="button" class="secondary" onclick="ddUseMessage('+i+')">'+(d.kind==='learning'?'Agregar tema':'Usar mensaje')+'</button></article>').join('')+'</div>';
}
function ddPaintDraft(d){
 if(ddDrafts.get(d.key)!==d||!ddUI||ddUI.key!==d.scope||ddDraftKey(current(),ddUI.edit)!==d.key)return;
 const label=document.querySelector?.('[data-dd-progress]');if(label)label.textContent=d.busy?' · Generando…':d.choices.length?' · Propuestas listas':' · Borrador';
 const form=document.getElementById('dd-design-form');if(form?.dataset.ddKind!==d.kind)return;
 form.querySelector('[data-dd-ai-status]').textContent=d.status;
 form.querySelector('[data-dd-suggestions]').innerHTML=ddProposalUI(d);
 const button=form.querySelector('[data-dd-generate]');button.disabled=d.busy;button.textContent=d.busy?'Generando…':d.choices.length?(d.kind==='learning'?'Generar otras propuestas':'Generar otra propuesta'):d.kind==='learning'?'✦ Sugerir temas con IA':'✦ Proponer mensaje estratégico con IA';
 form.querySelector('[data-dd-discard]').hidden=false;
}

const ddRows=v=>Array.isArray(v)?v:[];
const ddId=v=>String(v??'');
function ddKey(x,kind){return JSON.stringify([typeof cloudUserId==='undefined'?'':cloudUserId,typeof cloudOrgId==='undefined'?'':cloudOrgId,x?._cloudId||x?.id,kind]);}
function ddState(x,kind){const key=ddKey(x,kind);if(ddUI?.key!==key)ddUI={key,kind,edit:null,openId:null,editor:false,tab:'narrative',actionNotice:'',openPlanIndex:null};return ddUI;}
function ddRecords(x,kind){return ddRows(x?.[DD_CONFIG[kind]?.key]);}
function ddAudienceIds(value){const raw=Array.isArray(value)?value:Array.isArray(value?.audienceIds)?value.audienceIds:value?.audienceId!=null?[value.audienceId]:typeof value==='string'?[value]:[];const ids=[...new Set(raw.map(ddId).filter(Boolean))];return ids.includes('__transversal__')?['__transversal__']:ids;}
function ddAudience(x,id){const ids=ddAudienceIds(id);if(ids[0]==='__transversal__')return ddRows(x?.audiences).length?{id:'__transversal__',name:'Audiencias transversales'}:null;const groups=ids.map(i=>ddRows(x?.audiences).find(a=>ddId(a.id)===i));if(!groups.length||groups.some(a=>!a))return null;return groups.length===1?groups[0]:{id:ids[0],name:groups.map(a=>a.name||'Sin nombre').join(', ')};}
function ddGroupIds(record){return Array.isArray(record?.audienceGroupIds)?[...new Set(record.audienceGroupIds.map(ddId).filter(Boolean))]:[];}
function ddRecordAudienceIds(x,r){const ids=ddGroupIds(r);return ids.length?audGroupScope(x,ids):ddAudienceIds(r);}
function ddAudienceTarget(x,r){const ids=ddGroupIds(r);return ids.length?{id:ids[0],name:'Grupos: '+audGroupNames(x,ids).join(', ')}:ddAudience(x,ddAudienceIds(r));}
function ddScopeValid(x,r){const ids=ddGroupIds(r);return (!ids.length||audGroupValid(x,ids))&&ddPairValid(x,ddRecordAudienceIds(x,r),ddBehaviorIds(r));}
function ddAudiencePicker(x,r,compact=false){
 const groupIds=ddGroupIds(r),ids=groupIds.length?[]:ddAudienceIds(r),groups=typeof audGroups==='function'?audGroups(x):[];
 const item=(a,key,selected,count)=>'<label class="dd-bias-option"><input type="checkbox" name="'+key+'" value="'+safe(a.id)+'"'+(selected.includes(ddId(a.id))?' checked':'')+' onchange="ddOnAudiencePick(this)"><span>'+safe(a.name||'Sin nombre')+(count==null?'':compact?'<small class="dd-member-count">'+count+(count===1?' persona':' personas')+'</small>':' · '+count+' personas')+'</span></label>';
 return '<div><div class="dd-field-title">'+(groups.length?'Audiencias o grupos':'Audiencias')+'</div><details class="dd-bias-picker dd-audience-picker"><summary><span data-dd-audience-label>'+safe(ddAudienceTarget(x,r)?.name||'Selecciona una o varias audiencias')+'</span></summary><div class="dd-bias-options">'+(groups.length?'<small class="dd-picker-group">Audiencias completas</small>':'')+[{id:'__transversal__',name:'Audiencias transversales · todas'},...ddRows(x.audiences)].filter(a=>a.id!=null).map(a=>item(a,'audienceIds',ids)).join('')+(groups.length?'<small class="dd-picker-group">Grupos de audiencia</small>'+groups.map(g=>item({...g,name:audGroupLabel(x,g)},'audienceGroupIds',groupIds,audGroupMembers(x,g).length)).join(''):'')+'</div></details></div>';
}
function ddFormGroupIds(form){return Array.from(form?.querySelectorAll?.('input[name="audienceGroupIds"]')||[]).filter(b=>b.type==='hidden'||b.checked).map(b=>b.value);}
function ddOnAudiencePick(box){
 const form=box.form,boxes=Array.from(form.querySelectorAll('input[name="audienceIds"],input[name="audienceGroupIds"]'));
 if(box.checked)boxes.forEach(b=>{if(b!==box&&(b.name!==box.name||(box.name==='audienceIds'&&(box.value==='__transversal__'||b.value==='__transversal__'))))b.checked=false;});
 const ids=ddFormAudiences(form),groupIds=ddFormGroupIds(form),label=form.querySelector('[data-dd-audience-label]');
 if(label)label.textContent=ddAudienceTarget(current(),{audienceIds:ids,audienceGroupIds:groupIds})?.name||'Selecciona una o varias audiencias';
 ddOnAudience({form,value:ids});
}
function ddFormAudiences(form){const groups=ddFormGroupIds(form);if(groups.length)return audGroupScope(current(),groups);const boxes=form?.querySelectorAll?.('input[name="audienceIds"]');return boxes?.length?Array.from(boxes).filter(b=>b.type==='hidden'||b.checked).map(b=>b.value):ddAudienceIds(form?.elements.namedItem('audienceId')?.value);}
function ddBehaviorIds(value){const raw=Array.isArray(value)?value:Array.isArray(value?.behaviorIds)?value.behaviorIds:value?.behaviorId!=null?[value.behaviorId]:(typeof value==='string'||typeof value==='number')?[value]:[];const ids=[...new Set(raw.map(ddId).filter(Boolean))];return ids.includes('__transversal__')?['__transversal__']:ids;}
function ddBehavior(x,value){
 const ids=ddBehaviorIds(value);if(ids[0]==='__transversal__')return {id:'__transversal__',name:'Comportamientos transversales'};
 const rows=ids.map(id=>ddRows(x?.behaviors).find(b=>ddId(b.id)===id));if(!rows.length||rows.some(b=>!b))return null;
 return rows.length===1?rows[0]:{id:ids[0],name:rows.map(b=>b.name||b.behavior||'Sin nombre').join(', ')};
}
function ddBehaviorLabel(x,ids){ids=ddBehaviorIds(ids);return ids.length>2?ids.length+' comportamientos seleccionados':ddBehavior(x,ids)?.name||'Selecciona uno o varios comportamientos';}
function ddFormBehaviors(form){const boxes=form?.querySelectorAll?.('input[name="behaviorIds"]');return boxes?.length?ddBehaviorIds(Array.from(boxes).filter(b=>b.type==='hidden'||b.checked).map(b=>b.value)):ddBehaviorIds(form?.elements?.namedItem('behaviorId')?.value);}
function ddBehaviorPickerOptions(x,audience,ids){
 const all=ddRows(x.behaviors).filter(b=>b.id!=null&&ddId(b.id)!==''),recommended=ddApplicable(x,audience),linked=new Set(recommended.map(b=>ddId(b.id))),others=all.filter(b=>!linked.has(ddId(b.id)));
 const item=b=>'<label class="dd-bias-option"><input type="checkbox" name="behaviorIds" value="'+safe(b.id)+'"'+(ids.includes(ddId(b.id))?' checked':'')+' onchange="ddOnBehaviorPick(this)"><span>'+safe(b.name||b.behavior||'Sin nombre')+'</span></label>';
 return item({id:'__transversal__',name:'Comportamientos transversales · todos'})+
 (recommended.length?'<small class="dd-picker-group">Vinculados a la audiencia</small>'+recommended.map(item).join(''):'')+
 (others.length?(ddAudienceIds(audience).length?'<small class="dd-picker-group">Otros comportamientos de la iniciativa</small>':'')+others.map(item).join(''):'');
}
function ddBehaviorPicker(x,audience,value){
 const ids=ddBehaviorIds(value);
 return '<div><div class="dd-field-title">Comportamientos esperados</div><details class="dd-bias-picker dd-audience-picker dd-behavior-picker"><summary><span data-dd-behavior-label>'+safe(ddBehaviorLabel(x,ids))+'</span></summary><div class="dd-bias-options" data-dd-behavior-options>'+ddBehaviorPickerOptions(x,audience,ids)+'</div></details></div>';
}
function ddOnBehaviorPick(box){
 const form=box.form,boxes=Array.from(form.querySelectorAll('input[name="behaviorIds"]'));
 if(box.checked)boxes.forEach(b=>{if(b!==box&&(box.value==='__transversal__'||b.value==='__transversal__'))b.checked=false;});
 const label=form.querySelector('[data-dd-behavior-label]');if(label)label.textContent=ddBehaviorLabel(current(),ddFormBehaviors(form));
 ddUpdatePairHint(form);ddClearSuggestions(form);
}
function ddApplicable(x,audienceId){const ids=ddAudienceIds(audienceId);return ids.length?ddRows(x?.behaviors).filter(b=>b.id!=null&&(b.scope!=='specific'||ids.includes('__transversal__')||ddRows(b.audienceIds).some(id=>ids.includes(ddId(id))))):[];}
// El diseño comunicacional establece su propia relación explícita. No modifica el alcance del comportamiento original.
function ddPairValid(x,aud,beh){return !!aud&&!!beh&&!!ddAudience(x,aud)&&!!ddBehavior(x,beh);}
function ddPreviouslyLinked(x,aud,beh){const ids=ddBehaviorIds(beh),eligible=new Set(ddApplicable(x,aud).map(b=>ddId(b.id)));return ids[0]==='__transversal__'||ids.every(id=>eligible.has(id));}
function ddSuggestions(x,kind){
 if(kind==='learning'){const recent=ddRecords(x,'communication').slice().reverse().find(r=>ddScopeValid(x,r));if(recent)return {audienceIds:ddRecordAudienceIds(x,recent),audienceGroupIds:ddGroupIds(recent),audienceId:ddRecordAudienceIds(x,recent)[0],behaviorId:ddBehaviorIds(recent)[0],behaviorIds:ddBehaviorIds(recent),suggested:true};}
 const groups=ddRows(x?.audiences).filter(a=>ddApplicable(x,a.id).length);
 const audienceId=groups.length===1?ddId(groups[0].id):'',eligible=ddApplicable(x,audienceId);
 return {audienceId,behaviorId:eligible.length===1?ddId(eligible[0].id):'',behaviorIds:eligible.length===1?[ddId(eligible[0].id)]:[],suggested:false};
}
function ddOptions(rows,selected,placeholder){
 return '<option value="">'+safe(placeholder)+'</option>'+rows.map(r=>'<option value="'+safe(r.id)+'"'+(ddId(r.id)===ddId(selected)?' selected':'')+'>'+safe(r.name||'Sin nombre')+'</option>').join('');
}
function ddBiasIds(record){const raw=Array.isArray(record?.biases)?record.biases:record?.bias?[record.bias]:[];return [...new Set(raw.map(String))];}
function ddBiasValid(ids){return ids.length>0&&ids.length<=DD_BIASES.length&&ids.every(id=>DD_BIASES.some(b=>b.id===id))&&(!ids.includes('none')||ids.length===1);}
function ddBiasLabels(record){return ddBiasIds(record).map(id=>DD_BIASES.find(b=>b.id===id)?.label).filter(Boolean);}
function ddFormValues(form){const fd=new FormData(form),values=Object.fromEntries(fd);if(typeof fd.getAll==='function'){const ids=fd.getAll('biases');if(ids.length)values.biases=ids;values.audienceGroupIds=fd.getAll('audienceGroupIds');values.audienceIds=values.audienceGroupIds.length?audGroupScope(current(),values.audienceGroupIds):fd.getAll('audienceIds');values.behaviorIds=fd.getAll('behaviorIds');}return values;}
const DD_BARRIERS = [
 {name:'Atención y simplificación',question:'¿Cómo ayudar a las personas a enfocarse en lo esencial?',color:'#52ebd1',ids:['salience','choice_overload','simplicity','confirmation','anchoring']},
 {name:'Contexto e interpretación',question:'¿Cómo facilitar que las personas comprendan y encuentren sentido al mensaje?',color:'#80bfff',ids:['framing','social_norms','authority','ambiguity','overconfidence','optimism','messenger']},
 {name:'Decisión y acción',question:'¿Cómo facilitar que las personas tomen decisiones y actúen?',color:'#ffc879',ids:['status_quo','loss_aversion','present_bias','default','reciprocity','commitment','endowment','sunk_cost','planning_fallacy','goal_gradient']},
 {name:'Memoria y recordación',question:'¿Cómo ayudar a que las personas recuerden lo importante en el momento adecuado?',color:'#c3a0ff',ids:['availability','identifiable_example','implementation_intentions','feedback']}
];
function ddBrainRegion(b,i,active){
 const lower=i>1,right=i%2,x=right?406:134,y=lower?390:30;
 const shape=lower?'M-6 9 Q-25 -3 -43 6 T-79 8 Q-111 -6 -121 13 Q-132 35 -111 53 Q-115 78 -88 86 Q-82 109 -55 108 C-39 129 -7 119 -6 97Z':'M-6 -8 Q-26 -18 -45 -9 T-80 -6 Q-108 -19 -120 -2 Q-134 -29 -113 -45 Q-119 -70 -93 -78 Q-86 -101 -63 -99 C-48 -130 -8 -126 -6 -103Z'
 const folds=lower?'M-111 53 Q-95 41 -80 56 T-50 54 Q-39 41 -53 30 M-88 86 Q-89 68 -70 74 T-42 72 Q-21 61 -33 43 M-55 108 Q-66 94 -49 91 T-29 82 M-120 15 Q-106 36 -89 27 T-72 40 M-6 36 Q-22 32 -25 17 M-6 94 Q-18 90 -20 103':'M-113 -45 Q-95 -56 -82 -39 T-54 -41 Q-48 -56 -64 -59 M-93 -78 Q-71 -86 -77 -65 M-63 -99 Q-44 -97 -51 -80 T-37 -65 Q-19 -67 -26 -87 M-6 -51 Q-28 -56 -31 -38 T-46 -24 M-121 -20 Q-108 -32 -99 -23 M-6 -101 Q-26 -112 -35 -100'
 return `<g role="button" tabindex="0" aria-label="${b.name}" aria-pressed="${active===i}" data-region="${i}" style="--tone:${b.color}"
 onmouseenter="ddBrainHint(this,true)" onmouseleave="ddBrainHint(this,false)" onfocus="ddBrainHint(this,true)" onblur="ddBrainHint(this,false)"
 onclick="ddBrainSelect(this)" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();ddBrainSelect(this)}">
 <g class="dd-lobe" transform="translate(270 210) scale(${right?-1:1} 1)" stroke-linecap="round">
 <path class="dd-cortex" d="${shape}"/><path d="${folds}" fill="none"/><circle cx="-71" cy="${lower?38:-40}" r="8"/></g>
 <path d="M${x} ${lower?364:57} v${lower?-23:23} l${right?-35:35} ${lower?-29:29}" stroke="var(--tone)" fill="none"/>
 <rect x="${x-126}" y="${y-21}" width="252" height="42" rx="21"/>
 <text x="${x}" y="${y+6}" text-anchor="middle">${b.name}</text></g>`;
}
function ddBrainHint(el,preview){
 const root=el.closest('.dd-brain'),b=DD_BARRIERS[preview?el.dataset.region:root.dataset.active];
 const hint=root.querySelector('[data-question]');
 hint.textContent=b.question;hint.style.color=b.color;
}
function ddBrainSelect(el){
 const root=el.closest('.dd-brain'),index=el.dataset.region,b=DD_BARRIERS[index];
 root.dataset.active=index;
 root.querySelectorAll('[data-region]').forEach(node=>node.setAttribute('aria-pressed',String(node===el)));
 root.querySelectorAll('[data-category]').forEach(node=>node.hidden=node.dataset.category!==index);
 const title=root.querySelector('[data-category-title]');
 title.textContent=b.name;title.style.color=b.color;
 root.querySelector('.dd-brain-options').scrollTop=0;
 ddBrainHint(el,true);
}
function ddBrainChips(ids){
 return DD_BIASES.filter(b=>b.id!=='none'&&ids.includes(b.id)).map(b=>
  `<button type="button" aria-label="Quitar ${safe(b.label)}" data-remove="${b.id}" onclick="ddBrainRemove(this)">${safe(b.label)} ×</button>`).join('');
}
function ddBrainRemove(button){
 const root=button.closest('.dd-brain');
 const box=Array.from(button.form.querySelectorAll('input[name="biases"]')).find(c=>c.value===button.dataset.remove);
 if(box?.checked)box.click();
 (root.querySelector('[data-remove]')||root.querySelector('[aria-pressed="true"]')).focus({preventScroll:true});
}
function ddBrainCount(ids){
 return ids.includes('none')?'Sin sesgo específico':ids.length+(ids.length===1?' seleccionado':' seleccionados');
}
function ddBiasPicker(record){
 const selected=ddBiasIds(record);
 const active=Math.max(0,DD_BARRIERS.findIndex(b=>b.ids.includes(selected[0]))),b=DD_BARRIERS[active];
 function option(item){
  const i=DD_BARRIERS.findIndex(g=>g.ids.includes(item.id));
  return `<label class="dd-bias-option" ${i<0?'':'data-category="'+i+'"'+(i===active?'':' hidden')}>
   <input type="checkbox" name="biases" value="${item.id}"${selected.includes(item.id)?' checked':''} onchange="ddOnBias(this)">
   <span><strong>${safe(item.label)}</strong>${i<0?'':'<small>'+safe(item.hint)+'</small>'}</span></label>`;
 }
 return `<section class="dd-brain" data-active="${active}">
 <div class="dd-brain-head"><div class="dd-field-title">¿Qué barreras quieres prevenir o superar con tu comunicación?</div>
 <small data-dd-bias-count aria-live="polite">${ddBrainCount(selected)}</small></div>
 <div class="dd-brain-grid"><div>
 <svg viewBox="0 0 540 420" role="group" aria-label="Barreras de comunicación">
 <circle cx="270" cy="210" r="169" fill="none" stroke="#749aad55" stroke-dasharray="2 6"/>
 ${DD_BARRIERS.map((g,i)=>ddBrainRegion(g,i,active)).join('')}</svg>
 <div data-question aria-live="polite" style="color:${b.color}">${b.question}</div></div>
 <div><div data-category-title style="color:${b.color}">${b.name}</div>
 <div class="dd-brain-options">${DD_BIASES.filter(item=>item.id!=='none').map(option).join('')}</div></div></div>
 <div class="dd-brain-foot"><div data-chips>${ddBrainChips(selected)}</div>${option(DD_BIASES.find(item=>item.id==='none'))}</div></section>`;
}
function ddPairHint(x,aud,beh){const ids=ddBehaviorIds(beh);return ids[0]==='__transversal__'?'Abarca todos los comportamientos actuales y futuros de esta iniciativa.':ddAudienceIds(aud).length&&ids.length&&!ddPreviouslyLinked(x,aud,ids)?'Algún comportamiento no tenía un vínculo previo con la audiencia. Se vinculará en este diseño, sin cambiar el alcance original.':'';}
function ddUpdatePairHint(form){const hint=form?.querySelector('[data-dd-pair-hint]');if(hint)hint.textContent=ddPairHint(current(),ddFormAudiences(form),ddFormBehaviors(form));}
function ddLinkedActions(x,kind,id){return ddRows(x?.actions).map((action,index)=>({action,index})).filter(r=>r.action?.designOrigin?.kind===kind&&ddId(r.action.designOrigin.id)===ddId(id));}
function ddCanStart(x){return ddRows(x?.audiences).length;}
function ddOnAudience(select){
 const form=select.form,x=current(),options=form.querySelector('[data-dd-behavior-options]'),previous=ddFormBehaviors(form),eligible=ddApplicable(x,select.value);
 const next=previous.length||form.hasAttribute?.('data-open-scope')?previous:eligible.length===1?[ddId(eligible[0].id)]:[];
 if(options)options.innerHTML=ddBehaviorPickerOptions(x,select.value,next);
 const label=form.querySelector('[data-dd-behavior-label]');if(label)label.textContent=ddBehaviorLabel(x,next);
 ddUpdatePairHint(form);ddClearSuggestions(form);
}
function ddClearSuggestions(form){
 if(ddUI&&form?.dataset?.ddKind===ddUI.kind){
  const d=ddDraftFor(current(),ddUI.edit);
  if(d){d.token=null;d.busy=false;d.choices=[];d.status='Cambiaste el contexto. Puedes solicitar nuevas propuestas.';ddTrackDraft(form);ddPaintDraft(d);return;}
 }
 const suggestions=form?.querySelector('[data-dd-suggestions]');if(suggestions)suggestions.replaceChildren();const status=form?.querySelector('[data-dd-ai-status]');if(status)status.textContent='';}
function ddOnBias(box){
 const form=box.form,choices=Array.from(form.querySelectorAll('input[name="biases"]'));
 if(box.checked){if(box.value==='none')choices.forEach(c=>{if(c!==box)c.checked=false;});else choices.forEach(c=>{if(c.value==='none')c.checked=false;});}
 const ids=choices.filter(c=>c.checked).map(c=>c.value);
 const count=form.querySelector('[data-dd-bias-count]');if(count)count.textContent=ddBrainCount(ids);
 const summary=form.querySelector('[data-ca-count]');if(summary)summary.textContent=ddBrainCount(ids);
 const chips=form.querySelector('[data-chips]');if(chips)chips.innerHTML=ddBrainChips(ids);
 ddClearSuggestions(form);
}
function ddFormUI(x,kind){
 const c=DD_CONFIG[kind],s=ddState(x,kind),records=ddRecords(x,kind),existing=s.edit==null?null:records.find(r=>ddId(r.id)===s.edit),draft=ddDraftFor(x,s.edit),r=draft?{...existing,...draft.fields}:existing||ddSuggestions(x,kind);
 const locked=existing&&ddLinkedActions(x,kind,existing.id).length>0;
 const invalid=existing&&!ddScopeValid(x,r);
 const audiences=ddRows(x.audiences).filter(a=>a.id!=null);
 const aud=ddAudienceTarget(x,r),beh=ddBehavior(x,ddBehaviorIds(r));
 return '<details class="panel dd-editor" id="dd-editor" '+(s.editor||draft?'open':'')+'><summary><span><strong>'+(existing?'Editar mensaje estratégico':'Nuevo mensaje estratégico')+'</strong><small>Define el enfoque y luego agrega sus acciones al plan.</small></span><span aria-hidden="true">⌄</span></summary>'+(kind==='learning'&&existing?'<div class="dd-design-linked-actions">'+ddActionUI(x,'learning',existing,records.indexOf(existing))+'</div>':'')+'<form id="dd-design-form" oninput="ddTrackDraft(this)" onchange="ddTrackDraft(this)" data-dd-kind="'+kind+'" onsubmit="ddSave(event,\''+kind+'\')">'+
 '<div class="dd-fields">'+(locked?'<div><div class="dd-field-title">Audiencias</div><input aria-label="Audiencias vinculadas" value="'+safe(aud?.name||'Audiencia no disponible')+'" disabled>'+ddRecordAudienceIds(x,r).map(id=>'<input type="hidden" name="audienceIds" value="'+safe(id)+'">').join('')+ddGroupIds(r).map(id=>'<input type="hidden" name="audienceGroupIds" value="'+safe(id)+'">').join('')+'</div>':ddAudiencePicker(x,r,kind==='communication'))+ddBehaviorPicker(x,ddRecordAudienceIds(x,r),r)+'</div><p class="dd-note" data-dd-pair-hint>'+safe(ddPairHint(x,ddRecordAudienceIds(x,r),r))+'</p>'+
 (locked?'<p class="dd-note">Los cambios de comportamientos aplican a este diseño y a nuevas acciones. Las acciones existentes conservan sus vínculos.</p>':'')+
 (r.suggested?'<p class="dd-note">Sugerimos las audiencias y los comportamientos del último diseño comunicacional. Puedes cambiarlos.</p>':'')+
 (invalid?'<p class="notice">Revisa las relaciones no disponibles. Las acciones existentes conservan sus vínculos.</p>':'')+
 (kind==='communication'?
 `<div class="dd-fields"><label>Propósito<input name="purpose" maxlength="160" value="${safe(r.purpose||'')}" placeholder="Ej. Generar expectativa"></label><label>Momento<input name="momentLabel" maxlength="100" value="${safe(r.momentLabel||'')}" placeholder="Antes de las pruebas"></label><label>Fecha prevista<input type="date" name="plannedDate" value="${safe(r.plannedDate||'')}"></label></div>`+
 '<label>¿Qué vamos a comunicar?<textarea name="topic" oninput="ddClearSuggestions(this.form)" required rows="3" maxlength="600" placeholder="Ej. El propósito del nuevo proceso y cuándo usarlo.">'+safe(r.topic||'')+'</textarea></label>'+
 ddBiasPicker(r)+(typeof planGuideOptIn==='function'?planGuideOptIn(planNarrativeConfig(x)):'')+
 '<section class="dd-ai-panel"><div class="dd-ai-head"><strong>Propuesta de mensaje clave</strong><button type="button" data-dd-generate class="secondary" onclick="ddGenerateMessages(this)" '+(draft?.busy?'disabled':'')+'>'+(draft?.busy?'Generando…':draft?.choices.length?'Generar otra propuesta':'✦ Proponer mensaje estratégico con IA')+'</button></div><p class="dd-note" role="status" data-dd-ai-status>'+safe(draft?.status||'Puedes generar una propuesta o escribir tu mensaje.')+'</p><div data-dd-suggestions>'+ddProposalUI(draft)+'</div></section>'+
 '<label>Insumos del mensaje<textarea name="message" rows="4" maxlength="1500" placeholder="Escribe tu mensaje o genera una propuesta con IA.">'+safe(r.message||'')+'</textarea></label><div class="dd-draft-tools"><button type="button" class="secondary" data-dd-discard '+(draft?'':'hidden')+' onclick="ddDiscardDraft()">Descartar borrador</button></div>':
 '<label>Brecha que necesitamos cerrar (opcional)<textarea name="gap" oninput="ddClearSuggestions(this.form)" maxlength="600" rows="2" placeholder="¿Qué se les dificulta hacer hoy?">'+safe(r.gap||'')+'</textarea></label>'+
 '<section class="dd-ai-panel"><div class="dd-ai-head"><strong>¿Qué podemos entrenar?</strong><button type="button" data-dd-generate class="secondary" onclick="ddGenerateMessages(this)" '+(draft?.busy?'disabled':'')+'>'+(draft?.busy?'Generando…':draft?.choices.length?'Generar otras propuestas':'✦ Sugerir temas con IA')+'</button></div><p class="dd-note" role="status" data-dd-ai-status>'+safe(draft?.status||'Con las audiencias y los comportamientos basta para recibir propuestas de temas y ejercicios.')+'</p><div data-dd-suggestions>'+ddProposalUI(draft)+'</div></section>'+
 '<label>Temas de entrenamiento (opcional)<textarea name="topics" rows="4" maxlength="2400" placeholder="Escribe un tema por línea, en el orden en que se aprenderán.">'+safe(Array.isArray(r.topics)?r.topics.join('\n'):r.topics||'')+'</textarea></label><p class="dd-note">El orden inicial define los momentos. Después puedes reorganizar los temas en la malla.</p><div class="dd-draft-tools"><button type="button" data-dd-discard class="secondary" '+(draft?'':'hidden')+' onclick="ddDiscardDraft()">Descartar borrador</button></div>')+
 '<div class="dd-button-row"><button class="primary" type="submit">'+(existing?'Guardar cambios':'Guardar mensaje')+'</button>'+(existing?'<button class="secondary" type="button" onclick="ddCancelEdit(\''+kind+'\')">Cancelar edición</button>':'')+'</div></form></details>';
}
/* Diseño instruccional libre. Un tema conserva su guía y cada acción su copia editable. */
const DD_INSTRUCTION_MAX_STEPS=60;
function ddInstructionPlan(raw={}){
 const objective=ddClean(raw?.objective,600),steps=[];
 if(ddRows(raw?.steps).length>DD_INSTRUCTION_MAX_STEPS)throw Error('Registra hasta '+DD_INSTRUCTION_MAX_STEPS+' pasos por sesión.');
 for(const row of ddRows(raw?.steps)){
  const title=ddClean(row?.title,160),activity=ddClean(row?.activity,1800),resources=ddClean(row?.resources,400),value=row?.minutes;
  const minutes=value===null||value===undefined||String(value).trim()===''?null:Number(value);
  if(!title&&!activity&&!resources&&minutes===null)continue;
  if(minutes!==null&&(!Number.isInteger(minutes)||minutes<1||minutes>1440))throw Error('La duración de cada paso debe ser de 1 a 1440 minutos, o quedar vacía.');
  steps.push({title,activity,minutes,resources});
 }
 return {objective,steps};
}
function ddInstructionSummary(plan){
 const steps=ddRows(plan?.steps),timed=steps.filter(row=>Number.isInteger(Number(row?.minutes))&&Number(row?.minutes)>0),total=timed.reduce((n,row)=>n+Number(row.minutes),0);
 return steps.length?steps.length+' '+(steps.length===1?'paso':'pasos')+(timed.length?' · '+total+' min'+(timed.length<steps.length?' asignados':''):''):'';
}
function ddInstructionExtraHTML(name,label,field,value){
 return '<details class="dd-step-extra" data-dd-step-extra="'+name+'"><summary><span>'+label+'</span><span class="dd-step-filled" data-dd-field-filled title="Con contenido" aria-label="Con contenido" '+(String(value??'').trim()?'':'hidden')+'>✓</span></summary>'+field+'</details>';
}
function ddInstructionStepHTML(step={},i=0,count=1){
 return '<li class="dd-instruction-step" data-dd-step><div class="dd-step-top"><span class="dd-step-number" data-dd-step-number>'+String(i+1)+'</span><label class="dd-step-title">Paso o actividad<input name="instructionTitle" maxlength="160" value="'+safe(step.title||'')+'" placeholder="Nombre del paso"></label><label class="dd-step-time">Minutos<input name="instructionMinutes" type="number" inputmode="numeric" min="1" max="1440" step="1" value="'+safe(step.minutes??'')+'" placeholder="—"></label><div class="dd-step-controls"><button type="button" class="secondary" data-dd-step-up aria-label="Subir paso" title="Subir paso" onclick="ddInstructionMove(this,-1)" '+(i===0?'disabled':'')+'>↑</button><button type="button" class="secondary" data-dd-step-down aria-label="Bajar paso" title="Bajar paso" onclick="ddInstructionMove(this,1)" '+(i===count-1?'disabled':'')+'>↓</button><button type="button" class="secondary" aria-label="Quitar paso" title="Quitar paso" onclick="ddInstructionRemove(this)">×</button></div></div><div class="dd-step-extras">'+ddInstructionExtraHTML('activity','¿Qué harán los participantes?','<textarea name="instructionActivity" aria-label="¿Qué harán los participantes?" rows="3" maxlength="1800" placeholder="Describe la dinámica o las instrucciones.">'+safe(step.activity||'')+'</textarea>',step.activity)+ddInstructionExtraHTML('resources','Recursos o materiales','<input name="instructionResources" aria-label="Recursos o materiales (opcional)" maxlength="400" value="'+safe(step.resources||'')+'" placeholder="Guía, caso, material o herramienta">',step.resources)+'</div></li>';
}
function ddInstructionFields(plan={}){
 const steps=ddRows(plan?.steps);
 return '<div class="dd-instruction"><label>Objetivo de la sesión (opcional)<textarea name="instructionObjective" maxlength="600" rows="2" placeholder="¿Qué deben saber hacer al finalizar?">'+safe(plan?.objective||'')+'</textarea></label><div class="dd-instruction-heading"><strong>Secuencia de la sesión</strong><small data-dd-instruction-total aria-live="polite">'+safe(ddInstructionSummary(plan))+'</small></div><ol class="dd-instruction-steps" data-dd-steps oninput="ddInstructionUpdate(this.closest(\'form\'))">'+steps.map((step,i)=>ddInstructionStepHTML(step,i,steps.length)).join('')+'</ol><button type="button" class="secondary dd-add-step" data-dd-add-step onclick="ddInstructionAdd(this)" '+(steps.length>=DD_INSTRUCTION_MAX_STEPS?'disabled':'')+'>＋ Agregar paso</button></div>';
}
function ddInstructionRows(form){
 return Array.from(form.querySelectorAll?.('[data-dd-step]')||[]).map(row=>({title:row.querySelector('[name="instructionTitle"]')?.value||'',activity:row.querySelector('[name="instructionActivity"]')?.value||'',minutes:row.querySelector('[name="instructionMinutes"]')?.value||'',resources:row.querySelector('[name="instructionResources"]')?.value||''}));
}
function ddInstructionRead(form){return ddInstructionPlan({objective:form.elements?.instructionObjective?.value||'',steps:ddInstructionRows(form)});}
function ddInstructionUpdate(form){
 const rows=Array.from(form.querySelectorAll('[data-dd-step]'));
 rows.forEach((row,i)=>{row.querySelector('[data-dd-step-number]').textContent=String(i+1);row.querySelector('[data-dd-step-up]').disabled=i===0;row.querySelector('[data-dd-step-down]').disabled=i===rows.length-1;for(const extra of row.querySelectorAll('[data-dd-step-extra]')){const field=extra.querySelector('input,textarea'),mark=extra.querySelector('[data-dd-field-filled]');if(field&&mark)mark.hidden=!field.value.trim();}});
 const summary=form.querySelector('[data-dd-instruction-total]');if(summary)summary.textContent=ddInstructionSummary({steps:ddInstructionRows(form).filter(row=>row.title.trim()||row.activity.trim()||row.minutes||row.resources.trim())});
 const add=form.querySelector('[data-dd-add-step]');if(add)add.disabled=rows.length>=DD_INSTRUCTION_MAX_STEPS;
}
function ddInstructionAdd(button){const form=button.form,list=form?.querySelector('[data-dd-steps]');if(!list||list.children.length>=DD_INSTRUCTION_MAX_STEPS)return;list.insertAdjacentHTML('beforeend',ddInstructionStepHTML({},list.children.length,list.children.length+1));ddInstructionUpdate(form);list.lastElementChild?.querySelector('[name="instructionTitle"]')?.focus();}
function ddInstructionMove(button,direction){const form=button.form,row=button.closest('[data-dd-step]'),list=row?.parentElement;if(!list)return;const neighbor=direction<0?row.previousElementSibling:row.nextElementSibling;if(!neighbor)return;if(direction<0)list.insertBefore(row,neighbor);else list.insertBefore(neighbor,row);ddInstructionUpdate(form);row.querySelector('[name="instructionTitle"]')?.focus();}
function ddInstructionRemove(button){const form=button.form,row=button.closest('[data-dd-step]');if(!row)return;row.remove();ddInstructionUpdate(form);form.querySelector('[data-dd-add-step]')?.focus();}
function ddLearningGuide(x,r,topic){return topic&&typeof lcPlace==='function'&&typeof lcRef==='function'?lcPlace(x,lcRef(r,topic)):{};}
function ddLearningActionForm(x,r,index,topicFilter=null,defaults={},action=null,actionIndex=-1){
 const old=action?.learningDesign||{},topic=topicFilter??old.topic??'',guide=topicFilter!==null?{...ddLearningGuide(x,r,topic),...defaults}:ddLearningGuide(x,r,topic),plan=old.instructionalDesignV1??guide.instructionalDesignV1??{},summary=ddInstructionSummary(plan);
 const options=[...new Set([...ddRows(r.topics),...(topic&&!ddRows(r.topics).includes(topic)?[topic]:[])])],scope=action&&(ddGroupIds(action).length||ddAudienceIds(action).length)?action:r;
 return '<form class="dd-learning-action-form" onsubmit="'+(action?'ddSaveLearningAction(event,'+actionIndex+')':'ddCreateAction(event,\'learning\','+index+')')+'"><label>Nombre de la acción<input name="name" required maxlength="180" value="'+safe(action?.name||'')+'" placeholder="Ej. Taller de práctica"></label>'+(topicFilter!==null?'<input type="hidden" name="learningTopic" value="'+safe(topicFilter)+'">':'')+(action?'<div class="dd-learning-scope">'+ddAudiencePicker(x,scope)+ddBehaviorIds(action).map(id=>'<input type="hidden" name="behaviorIds" value="'+safe(id)+'">').join('')+'</div><input type="hidden" name="editingActionId" value="'+safe(ddId(action.id))+'">':'')+
 '<details class="dd-learning-action-optional" open><summary><span>Diseño instruccional (opcional)</span>'+(summary?'<small>'+safe(summary)+'</small>':'')+'</summary><div class="dd-learning-action-body">'+(topicFilter===null&&options.length?'<label>Tema a entrenar (opcional)<select name="learningTopic"><option value="">Sin tema por ahora</option>'+options.map(t=>'<option value="'+safe(t)+'" '+(t===topic?'selected':'')+'>'+safe(t)+'</option>').join('')+'</select></label>':topicFilter===null?'<input type="hidden" name="learningTopic" value="'+safe(topic)+'">':'')+
 '<label>Metodología o formato (opcional)<input name="format" maxlength="150" value="'+safe(old.format??guide.method??'')+'" placeholder="Tu propia metodología"></label>'+ddInstructionFields(plan)+'<label>Evidencia de aprendizaje (opcional)<input name="measurement" maxlength="250" value="'+safe(action?.measurement??guide.evidence??'')+'" placeholder="¿Cómo sabrás que se aprendió?"></label><div class="dd-fields dd-dates"><label>Responsable<input name="owner" maxlength="120" value="'+safe(action?.owner||'')+'"></label><label>Inicio<input name="start" type="date" value="'+safe(action?.start||'')+'"></label><label>Fin<input name="end" type="date" value="'+safe(action?.end||'')+'"></label></div></div></details><div class="dd-button-row"><button class="primary" type="submit">'+(action?'Guardar cambios':'Agregar al plan de cambio')+'</button>'+(action?'<button class="secondary" type="button" onclick="ddCancelLearningAction()">Cancelar</button>':'')+'</div></form>';
}
function ddLearningEditKey(action,index,topic){return JSON.stringify([ddId(action?.id)||String(index),topic??null]);}
function ddOpenLearningAction(index,topicFilter){
 const x=current(),a=x?.actions?.[index];if(a?.designOrigin?.kind!=='learning')return;if(typeof hcxPrepareNavigation==='function'&&!hcxPrepareNavigation())return;
 const s=ddState(x,'learning');s.learningEditKey=ddLearningEditKey(a,index,topicFilter);s.learningCopyKey=null;s.openId=ddId(a.designOrigin.id);s.legacyOpen=topicFilter===null&&s.edit!==ddId(a.designOrigin.id);
 if(topicFilter!==null&&typeof lcState==='function'&&typeof lcRef==='function')lcState(x).openSourceRef=lcRef({id:a.designOrigin.id},topicFilter);
 render();const editor=document.querySelector?.('.dd-learning-action-editor');editor?.scrollIntoView?.({block:'nearest',behavior:'smooth'});editor?.querySelector('.dd-learning-action-optional>summary')?.focus({preventScroll:true});
}
function ddCancelLearningAction(){if(typeof hcxPrepareNavigation==='function'&&!hcxPrepareNavigation())return;ddState(current(),'learning').learningEditKey=null;render();}
function ddLearningValues(form){const fields=Object.fromEntries(new FormData(form));if(form.querySelector?.('[data-dd-steps]'))fields.instructionalDesignV1=ddInstructionRead(form);return fields;}
function ddLearningDetails(x,r,fields,action=null){
 const old=action?.learningDesign||{},topic=ddClean(fields.learningTopic??old.topic,180);
 if(topic&&!ddRows(r.topics).includes(topic)&&topic!==old.topic)throw Error('Selecciona un tema de entrenamiento de este diseño.');
 const guide=ddLearningGuide(x,r,topic),plan=fields.instructionalDesignV1??old.instructionalDesignV1??guide.instructionalDesignV1;
 const learningDesign={...old,topic,format:ddClean(fields.format??old.format??guide.method,150),gap:old.gap??r.gap??''};
 if(plan)learningDesign.instructionalDesignV1=ddInstructionPlan(plan);
 return {learningDesign,measurement:ddClean(fields.measurement??action?.measurement??guide.evidence,250)};
}
function ddLearningHypothesis(x,r,topic){const beh=ddBehavior(x,ddBehaviorIds(r));return (topic?'Practicar '+topic:'Desarrollar el aprendizaje')+' para facilitar '+(beh?.id==='__transversal__'?'todos los comportamientos de la iniciativa':beh?.name||'los comportamientos vinculados')+'.';}
function ddSaveLearningAction(e,index){
 e.preventDefault();const x=current(),action=x?.actions?.[index],form=e.target,r=ddRecords(x,'learning').find(r=>ddId(r.id)===ddId(action?.designOrigin?.id));
 if(!r||action?.designOrigin?.kind!=='learning')return alert('La sesión ya no está disponible.');
 try{const fields=ddLearningValues(form),name=ddClean(fields.name,180),start=ddClean(fields.start,10),end=ddClean(fields.end,10);if(ddId(action.id)!==fields.editingActionId)throw Error('La acción cambió. Vuelve a seleccionarla.');if(!name)throw Error('Escribe el nombre de la acción.');if((start&&!atDate(start))||(end&&!atDate(end))||(start&&end&&end<start))throw Error('Revisa las fechas de inicio y fin.');const details=ddLearningDetails(x,r,fields,action);
  const audienceIds=ddFormAudiences(form),audienceGroupIds=ddFormGroupIds(form),behaviorIds=ddBehaviorIds(action).length?ddBehaviorIds(action):ddBehaviorIds(r),scope={audienceIds,audienceGroupIds,behaviorIds};
  if(!ddScopeValid(x,scope))throw Error('Selecciona una audiencia o grupo disponible.');
  const oldScope=ddGroupIds(action).length||ddAudienceIds(action).length?action:r;
  const changed=!ddCopySameIds(ddGroupIds(oldScope),audienceGroupIds)||!ddCopySameIds(ddRecordAudienceIds(x,oldScope),audienceIds);
  const move=changed?ddLearningScopeMove(x,r,action,scope,details.learningDesign.topic):{record:r};if(!ddOtherFormsOK(form))return;
  const generated=ddLearningHypothesis(x,r,action.learningDesign?.topic||'');if(!action.hypothesis||action.hypothesis===generated)action.hypothesis=ddLearningHypothesis(x,r,details.learningDesign.topic);
  if(move.updateRecord)Object.assign(r,{audienceId:audienceIds[0],audienceIds,audienceGroupIds,updatedAt:new Date().toISOString()});
  if(move.newRecord){x[DD_CONFIG.learning.key]=[...ddRecords(x,'learning'),move.record];if(move.topic&&typeof lcUpdatePlacement==='function')lcUpdatePlacement(x,lcRef(move.record,move.topic),move.placement);}
  if(changed){Object.assign(action,{audienceIds,audienceGroupIds,designOrigin:{...action.designOrigin,id:ddId(move.record.id)}});if('audienceId' in action)action.audienceId=audienceIds[0];}
  Object.assign(action,{name,start,end,owner:ddClean(fields.owner,120),...details});
  const s=ddState(x,'learning');if(changed){if(s.edit!==null&&s.edit!==ddId(move.record.id)){s.edit=null;s.editor=false;}if(details.learningDesign.topic&&typeof lcState==='function'){const ls=lcState(x);if(ls.view==='group'&&!audienceGroupIds.length)ls.view='audience';const ref=lcRef(move.record,details.learningDesign.topic);Object.assign(ls,{node:ref,openSourceRef:ref,route:null,moment:null});}}
  s.learningEditKey=null;s.openId=ddId(move.record.id);s.legacyOpen=!!form.closest?.('.lc-legacy');s.actionNotice='Actividad de aprendizaje actualizada.';save();render();
 }catch(err){alert(err.message);}
}
// Reasignar la misma sesión; conservar el alcance de otros temas y sesiones.
function ddLearningScopeMove(x,r,action,scope,topic){
 const onlyAction=ddLinkedActions(x,'learning',r.id).every(v=>v.action===action),onlyTopic=ddRows(r.topics).every(t=>t===topic);
 if(onlyAction&&onlyTopic&&ddCopySameIds(ddBehaviorIds(r),scope.behaviorIds))return {record:r,updateRecord:true};
 const oldTopic=action.learningDesign?.topic||topic,placement=oldTopic&&typeof lcPlace==='function'?lcPlace(x,lcRef(r,oldTopic)):{};
 const moment=topic&&typeof lcNumber==='function'?lcNumber(placement.moment,Math.max(1,ddRows(r.topics).indexOf(topic)+1)):1;
 const gap=ddClean(action.learningDesign?.gap??r.gap,600);
 const same=record=>ddCopySameIds(ddGroupIds(record),scope.audienceGroupIds)&&ddCopySameIds(ddRecordAudienceIds(x,record),scope.audienceIds)&&ddCopySameIds(ddBehaviorIds(record),scope.behaviorIds)&&ddClean(record.gap,600)===gap&&(!topic||ddRows(record.topics).includes(topic)&&(typeof lcPlace!=='function'||lcNumber(lcPlace(x,lcRef(record,topic)).moment,Math.max(1,ddRows(record.topics).indexOf(topic)+1))===moment));
 const existing=ddRecords(x,'learning').find(same);
 if(existing)return {record:existing};
 const record=ddMakeRecord(x,'learning',{...scope,gap,topics:topic});
 return {record,newRecord:true,topic,placement:{moment,...(placement.separate?{separate:true}:{})}};
}
// Reutilizar una sesión sin copiar su ejecución ni modificar la acción original.
function ddLearningCopyForm(x,action,index){
 const source=ddRecords(x,'learning').find(r=>ddId(r.id)===ddId(action.designOrigin?.id));
 const scope=ddGroupIds(action).length||ddAudienceIds(action).length?action:source;
 const behaviors=ddBehaviorIds(action).length?ddBehaviorIds(action):ddBehaviorIds(source);
 return '<form class="dd-learning-copy-form" onsubmit="ddCopyLearningAction(event,'+index+')"><strong>Duplicar actividad de aprendizaje</strong><input type="hidden" name="copySource" value="'+safe(action.id??'')+'">'+
 '<label>Nombre de la acción<input name="name" required maxlength="180" value="'+safe(action.name||'')+'"></label>'+ddAudiencePicker(x,scope||{})+
 behaviors.map(id=>'<input type="hidden" name="behaviorIds" value="'+safe(id)+'">').join('')+'<p class="dd-note" data-dd-pair-hint>'+safe(ddPairHint(x,ddRecordAudienceIds(x,scope||{}),behaviors))+'</p><div class="dd-fields dd-copy-dates"><label>Inicio<input name="start" type="date"></label><label>Fin<input name="end" type="date"></label></div><p class="dd-copy-error" role="status"></p><div class="dd-button-row"><button type="submit" class="primary">Crear copia</button><button type="button" class="secondary" onclick="ddCancelLearningCopy()">Cancelar</button></div></form>';
}
function ddOpenLearningCopy(index,topicFilter){
 const x=current(),a=x?.actions?.[index];if(a?.designOrigin?.kind!=='learning')return;
 if(typeof hcxPrepareNavigation==='function'&&!hcxPrepareNavigation())return;
 const s=ddState(x,'learning');s.learningCopyKey=ddLearningEditKey(a,index,topicFilter);s.learningEditKey=null;s.openId=ddId(a.designOrigin.id);s.legacyOpen=topicFilter===null&&s.edit!==ddId(a.designOrigin.id);
 if(topicFilter!==null&&typeof lcState==='function'&&typeof lcRef==='function')lcState(x).openSourceRef=lcRef({id:a.designOrigin.id},topicFilter);
 render();const editor=document.querySelector?.('.dd-learning-copy-form');editor?.scrollIntoView?.({block:'nearest',behavior:'smooth'});editor?.querySelector('[name="name"]')?.focus({preventScroll:true});
}
function ddCancelLearningCopy(){if(typeof hcxPrepareNavigation==='function'&&!hcxPrepareNavigation())return;ddState(current(),'learning').learningCopyKey=null;render();}
function ddCopySameIds(a,b){return JSON.stringify([...new Set(a)].sort())===JSON.stringify([...new Set(b)].sort());}
function ddPrepareLearningCopy(x,source,fields){
 const original=source?.designOrigin?.kind==='learning'&&ddRecords(x,'learning').find(r=>ddId(r.id)===ddId(source.designOrigin.id));
 if(!original)throw Error('El diseño original ya no está disponible.');
 const behaviorIds=ddBehaviorIds(source).length?ddBehaviorIds(source):ddBehaviorIds(original),groupIds=ddGroupIds(fields),audienceIds=ddRecordAudienceIds(x,fields);
 const scope={audienceIds,audienceGroupIds:groupIds,behaviorIds};
 if(!ddScopeValid(x,scope))throw Error('Selecciona una audiencia o grupo disponible para la copia.');
 const old=source.learningDesign||{},topic=ddClean(old.topic,180),gap=ddClean(old.gap??original.gap,600),guide=ddLearningGuide(x,original,topic);
 const placement=topic&&typeof lcPlace==='function'&&typeof lcRef==='function'?lcPlace(x,lcRef(original,topic)):{};
 const moment=topic&&typeof lcNumber==='function'?lcNumber(placement.moment,Math.max(1,ddRows(original.topics).indexOf(topic)+1)):1;
 const sameScope=r=>ddCopySameIds(ddGroupIds(r),groupIds)&&ddCopySameIds(ddRecordAudienceIds(x,r),audienceIds)&&ddCopySameIds(ddBehaviorIds(r),behaviorIds);
 const hasTopic=r=>!topic||ddRows(r.topics).includes(topic);
 const sameMoment=r=>!topic||typeof lcPlace!=='function'||typeof lcNumber!=='function'||lcNumber(lcPlace(x,lcRef(r,topic)).moment,Math.max(1,ddRows(r.topics).indexOf(topic)+1))===moment;
 const reusable=[original,...ddRecords(x,'learning').filter(r=>r!==original)].find(r=>sameScope(r)&&hasTopic(r)&&sameMoment(r)&&ddClean(r.gap,600)===gap);
 const record=reusable||ddMakeRecord(x,'learning',{...scope,gap,topics:topic});
 const action=ddBuildAction(x,'learning',record,{name:fields.name,owner:source.owner,start:fields.start,end:fields.end,learningTopic:topic,format:old.format??guide.method,measurement:source.measurement??guide.evidence,instructionalDesignV1:ddInstructionPlan(old.instructionalDesignV1??guide.instructionalDesignV1??{})});
 action.learningDesign.gap=gap;
 if(source.hypothesis)action.hypothesis=source.hypothesis;
 return {record,action,newRecord:!reusable,topic,moment,separate:!!placement.separate};
}
function ddCopyLearningAction(e,index){
 e.preventDefault();const form=e.target,x=current(),source=x?.actions?.[index],error=form.querySelector('.dd-copy-error');
 try{
  if(!source||ddId(source.id)!==form.elements.namedItem('copySource')?.value)throw Error('La acción original cambió. Vuelve a seleccionar la acción.');
  const copy=ddPrepareLearningCopy(x,source,{name:form.elements.namedItem('name').value,start:form.elements.namedItem('start').value,end:form.elements.namedItem('end').value,audienceIds:ddFormAudiences(form),audienceGroupIds:ddFormGroupIds(form)});
  if(!ddOtherFormsOK(form))return;
  if(copy.newRecord){
   x[DD_CONFIG.learning.key]=[...ddRecords(x,'learning'),copy.record];
   if(copy.topic&&typeof lcUpdatePlacement==='function')lcUpdatePlacement(x,lcRef(copy.record,copy.topic),{moment:copy.moment,...(copy.separate?{separate:true}:{})});
  }
  x.actions=x.actions||[];x.actions.push(copy.action);
  if(copy.topic&&typeof lcState==='function'&&typeof lcRef==='function'){
   const ls=lcState(x);if(ls.view==='group'&&!ddGroupIds(copy.record).length)ls.view='audience';
   Object.assign(ls,{node:lcRef(copy.record,copy.topic),openSourceRef:lcRef(copy.record,copy.topic),route:null,moment:null});
  }
  Object.assign(ddState(x,'learning'),{edit:null,editor:false,openId:ddId(copy.record.id),learningEditKey:null,learningCopyKey:null,legacyOpen:!copy.topic,actionNotice:'Copia creada. El diseño instruccional original se conserva.'});
  save();render();
 }catch(err){if(error)error.textContent=err.message;else alert(err.message);}
}
function ddDeleteLearningAction(index,id,topicFilter){
 const x=current(),action=x?.actions?.[index];
 if(action?.designOrigin?.kind!=='learning'||ddId(action.id)!==id)return alert('La actividad ya no está disponible. Vuelve a seleccionarla.');
 if(typeof hcxPrepareNavigation==='function'&&!hcxPrepareNavigation())return;
 if(!confirm('¿Eliminar «'+action.name+'» del plan de cambio? Se eliminará esta actividad y su diseño instruccional propio. El tema, las demás actividades y las encuestas independientes se conservarán.'))return;
 const s=ddState(x,'learning');s.openId=ddId(action.designOrigin.id);s.learningEditKey=null;s.learningCopyKey=null;s.legacyOpen=topicFilter===null&&s.edit!==s.openId;s.actionNotice='Actividad de aprendizaje eliminada.';
 if(topicFilter!==null&&typeof lcState==='function')lcState(x).openSourceRef=lcRef({id:action.designOrigin.id},topicFilter);
 x.actions.splice(index,1);save();render();
}
function ddLearningActionsUI(x,r,index,topicFilter,defaults,linked,valid){
 const s=ddState(x,'learning');
 return '<div class="dd-actions dd-learning-list"><div class="dd-heading"><h3>Actividades de aprendizaje</h3><span>'+linked.length+' '+(linked.length===1?'actividad':'actividades')+'</span></div>'+
 (linked.length?'<ul class="dd-action-list dd-learning-actions">'+linked.map(({action:a,index:i})=>{
  const key=ddLearningEditKey(a,i,topicFilter),editing=s.learningEditKey===key,copying=s.learningCopyKey===key,aud=ddAudienceTarget(x,ddGroupIds(a).length||ddAudienceIds(a).length?a:r),topic=a.learningDesign?.topic||'',arg=safe(JSON.stringify(topicFilter));
  return '<li><div class="dd-learning-action-main"><strong>'+safe(a.name)+'</strong><small>'+safe(aud?.name||'Audiencia no disponible')+(topicFilter===null&&topic&&topic!==a.name?' · '+safe(topic):'')+(a.start?' · '+safe(a.start):'')+'</small></div><div class="dd-button-row dd-learning-action-tools"><button type="button" class="secondary" aria-label="Editar diseño instruccional" title="Editar diseño instruccional" onclick="ddOpenLearningAction('+i+','+arg+')">Editar diseño</button><button type="button" class="secondary dd-copy-button" title="Duplicar actividad" onclick="ddOpenLearningCopy('+i+','+arg+')">Duplicar</button><button type="button" class="secondary" title="Ver acción en el plan de cambio" onclick="ddOpenAction('+i+')">Ver acción ↗</button><button type="button" class="secondary dd-learning-delete" title="Eliminar actividad" aria-label="Eliminar actividad" onclick="ddDeleteLearningAction('+i+','+safe(JSON.stringify(ddId(a.id)))+','+arg+')">Eliminar</button></div>'+(editing?'<div class="dd-learning-action-editor">'+ddLearningActionForm(x,r,index,topicFilter,defaults,a,i)+'</div>':'')+(copying?'<div class="dd-learning-action-editor">'+ddLearningCopyForm(x,a,i)+'</div>':'')+'</li>';}).join('')+'</ul>':'')+
 (valid?'<details class="dd-action-fold" '+(!linked.length?'open':'')+'><summary>＋ Crear actividad de aprendizaje</summary>'+ddLearningActionForm(x,r,index,topicFilter,defaults)+'</details>':'<p class="notice">Actualiza el diseño antes de agregar acciones: la audiencia o el comportamiento no están disponibles.</p>')+'</div>';
}
function ddActionUI(x,kind,r,index,topicFilter=null,defaults={}){
 const c=DD_CONFIG[kind],linked=ddLinkedActions(x,kind,r.id).filter(({action})=>topicFilter===null||action.learningDesign?.topic===topicFilter),valid=ddScopeValid(x,r);
 if(kind==='learning')return ddLearningActionsUI(x,r,index,topicFilter,defaults,linked,valid);
 const seed={name:ddNextCommunicationName(x),start:r.plannedDate||'',designOrigin:{kind:'communication',id:ddId(r.id)},communicationDesign:{channel:'Correo',topic:r.topic,message:r.message,purpose:r.purpose,biases:ddBiasIds(r)}};
 return '<div class="dd-actions"><div class="dd-heading"><h3>Acciones de comunicación</h3><span>'+linked.length+' '+(linked.length===1?'acción':'acciones')+'</span></div><p class="dd-note">Cada acción se incorpora al plan y al Centro de Activación.</p>'+
 (linked.length?'<ul class="dd-action-list">'+linked.map(({action:a,index:i})=>'<li><div><strong>'+safe(a.name)+'</strong><small>'+safe(a.dimension||'Sin dimensión')+' · '+safe(a.status||'Pendiente')+(a.start?' · '+safe(a.start):'')+'</small></div><div class="dd-button-row"><button type="button" class="secondary" onclick="ddOpenCommunicationRow('+i+')">Ver detalle</button></div></li>').join('')+'</ul>':'<p class="dd-note">Aún no hay acciones vinculadas.</p>')+
 (valid?'<details class="dd-action-fold"><summary>＋ Diseñar acción</summary>'+ddCommForm(x,{planMode:'new',messageId:ddId(r.id)},seed)+'</details>':'<p class="notice">Actualiza el diseño o crea uno nuevo antes de agregar acciones: la audiencia o el comportamiento no están disponibles.</p>')+'</div>';
}
function ddDesignPage(x,kind){
 if(kind==='learning')return ddLearningPage(x);
 const c=DD_CONFIG[kind],s=ddState(x,kind);
 if(kind==='learning'&&s.edit===null&&!ddDraftFor(x,null)){const d=[...ddDrafts.values()].find(v=>v.scope===s.key);if(d?.edit&&ddRecords(x,kind).some(r=>ddId(r.id)===d.edit))s.edit=d.edit;}
 if(typeof ensureBehaviorIds==='function')ensureBehaviorIds(x);
 const header=hcxHero(c.title,x,kind==='communication'?'Diseña mensajes que faciliten el comportamiento esperado.':'Diseña experiencias para cerrar brechas de conocimiento y práctica.','RDAIM · DISEÑO',c.icon);
 if(!ddCanStart(x)&&!(kind==='communication'&&s.tab!=='messages')&&!(kind==='learning'&&ddRecords(x,kind).length))return header+(kind==='communication'?ddCommunicationTabs(x):'')+'<section class="panel"><h2>Vincula tu diseño con RDAIM</h2><p>Primero registra una audiencia.</p><div class="dd-button-row"><button class="secondary" onclick="go(\'Gestión de audiencias\')">Ir a audiencias</button><button class="secondary" onclick="go(\'Diseño de comportamientos\')">Ir a comportamientos</button></div></section>';
 const records=ddRecords(x,kind),tabs=kind==='communication'?ddCommunicationTabs(x):'';
 if(kind==='communication'&&s.tab==='narrative')return header+tabs+(typeof planNarrativeEditorUI==='function'?planNarrativeEditorUI(x,'design'):'');
 if(kind==='communication'&&s.tab==='plan')return header+tabs+ddCommunicationPlan(x);
 return header+tabs+'<div class="dd-page">'+(s.actionNotice?'<p class="dd-notice" role="status">'+safe(s.actionNotice)+'</p>':'')+ddFormUI(x,kind)+ddRoute(x,s)+'</div>';
}
function ddRouteRows(x){
 return ddRecords(x,'communication').map((r,i)=>({r,i})).sort((a,b)=>(a.r.routeOrder??a.i)-(b.r.routeOrder??b.i));
}
function ddRouteMatches(x,r,f){
 const match=(ids,selected)=>!selected?.length||ids.includes('__transversal__')||selected.some(id=>ids.includes(id));
 return match(ddRecordAudienceIds(x,r),f.audience)&&match(ddBehaviorIds(r),f.behavior)&&
  (!f.group?.length||ddAudienceIds(r).includes('__transversal__')||f.group.some(id=>ddGroupIds(r).includes(id)))&&
  (!f.channel?.length||ddTxChannels(x,r).some(channel=>f.channel.includes(channel)));
}
function ddTxGroups(x){return typeof audGroups==='function'?audGroups(x):[];}
function ddTxPerspective(x,s){
 return s.txView==='behavior'||(s.txView==='group'&&ddTxGroups(x).length)?s.txView:'audience';
}
function ddTxCount(model){
 const n=model.stations.length,lines=n?model.routes.length:0;
 return n+(n===1?' mensaje':' mensajes')+' · '+lines+(lines===1?' línea':' líneas');
}
function ddTxChannels(x,r){
 const linked=ddLinkedActions(x,'communication',r.id);
 return linked.length?[...new Set(linked.map(({action})=>action.communicationExecutionV1?.channel||ddPlanChannel(action)))]:['Por definir'];
}
function ddTxFilterFields(x){
 const scope=rows=>[{id:'__transversal__',name:'Transversal'},...ddRows(rows)];
 const channels=[...new Set(ddRecords(x,'communication').flatMap(r=>ddTxChannels(x,r)))];
 return [
  ['audience','Audiencia','Todas las audiencias','audiencias',scope(x.audiences)],
  ['group','Grupo','Todos los grupos','grupos',ddTxGroups(x)],
  ['behavior','Comportamiento','Todos los comportamientos','comportamientos',scope(x.behaviors)],
  ['channel','Canal','Todos los canales','canales',channels.map(id=>({id,name:id}))]
 ];
}
function ddTxFilters(x,s){
 const f=s.routeFilter||{};
 return '<div class="cp-filters ddtx-filters">'+ddTxFilterFields(x).map(([key,label,all,plural,items])=>{
  const active=f[key]||[],multiple=active.length>1;
  const options=items.filter(v=>v.id!=null).map(v=>'<option value="'+safe(v.id)+'" '+(!multiple&&active.includes(ddId(v.id))?'selected':'')+'>'+safe(v.name||'Sin nombre')+'</option>').join('');
  return '<select aria-label="'+label+'" name="'+key+'" data-plural="'+plural+'" onchange="ddTxPick(this)" '+(items.length?'':'disabled')+'>'+
   '<option value="">'+all+'</option>'+options+
   '<option data-ddtx-multi value="" '+(multiple?'selected':'hidden')+'>'+active.length+' '+plural+'</option>'+
   (items.length>1?'<option data-ddtx-more value="">Seleccionar varios…</option>':'')+'</select>';
 }).join('')+'</div><div class="ddtx-checks" hidden></div>';
}
function ddTxSyncFilters(root,f){
 root.querySelectorAll('.ddtx-filters select').forEach(select=>{
  const ids=f[select.name]||[],multiple=ids.length>1,summary=select.querySelector('[data-ddtx-multi]');
  summary.hidden=!multiple;
  summary.textContent=ids.length+' '+select.dataset.plural;
  if(multiple)summary.selected=true;
  else select.value=ids[0]||'';
 });
 root.querySelector('[data-ddtx-reset]').hidden=!Object.values(f).some(ids=>ids.length);
}
function ddTxPick(select){
 const root=select.closest('.dd-road'),checks=root.querySelector('.ddtx-checks'),option=select.selectedOptions[0];
 const f=ddState(current(),'communication').routeFilter||{};
 if(option.hasAttribute('data-ddtx-more')||option.hasAttribute('data-ddtx-multi')){
  ddTxSyncFilters(root,f);
  const ids=f[select.name]||[];
  checks.innerHTML='<fieldset><legend>'+safe(select.getAttribute('aria-label'))+'</legend><div>'+
   Array.from(select.options).filter(o=>o.value).map(o=>'<label><input type="checkbox" name="'+select.name+'" value="'+safe(o.value)+'" '+(ids.includes(o.value)?'checked':'')+' onchange="ddRouteFilter(this)"><span>'+safe(o.textContent)+'</span></label>').join('')+
   '</div></fieldset><div class="lc-tools"><button type="button" class="secondary" onclick="ddTxCloseChoices(this)">Listo</button></div>';
  checks.hidden=false;
  checks.querySelector('input')?.focus({preventScroll:true});
  return;
 }
 checks.hidden=true;
 ddRouteFilter(select);
}
function ddTxCloseChoices(button){
 const checks=button.closest('.ddtx-checks'),key=checks.querySelector('input')?.name;
 checks.hidden=true;
 button.closest('.dd-road').querySelector('.ddtx-filters select[name="'+key+'"]')?.focus({preventScroll:true});
}
function ddTxControls(x,s,model){
 const view=ddTxPerspective(x,s),orientation=model.vertical?'vertical':'horizontal';
 const choice=(field,value,title,active)=>'<button type="button" data-ddtx-'+field+'="'+value+'" aria-pressed="'+(value===active)+'" onclick="ddTxChoose(this)">'+title+'</button>';
 const reset='<button type="button" class="secondary" data-ddtx-reset '+(Object.values(s.routeFilter||{}).some(ids=>ids.length)?'':'hidden')+' onclick="ddRouteFilter(this,true)">Limpiar filtros</button>';
 const list='<button type="button" class="secondary" onclick="ddTxToggleList()">'+(s.txList?'Ver mapa':'Vista de lista')+'</button>';
 return '<div class="lc-heading"><div><h2>Ruta de comunicación</h2><p class="dd-note" data-ddtx-count aria-live="polite">'+ddTxCount(model)+'</p></div>'+
  (s.txList?'<div class="lc-tools">'+reset+list+'</div>':
   '<div class="lc-choice" role="group" aria-label="Agrupar líneas">'+choice('view','audience','Por audiencia',view)+choice('view','behavior','Por comportamiento',view)+
    (ddTxGroups(x).length?choice('view','group','Por grupo',view):'')+'</div>')+'</div>'+
  ddTxFilters(x,s)+
  (s.txList?'':'<div class="lc-toolbar"><div class="lc-choice" role="group" aria-label="Orientación">'+
   choice('orientation','horizontal','↔ Horizontal',orientation)+choice('orientation','vertical','↕ Vertical',orientation)+
   '</div><div class="lc-tools">'+reset+list+'<button type="button" class="secondary" onclick="ddTxFit()">Ver mapa</button>'+
   '<button type="button" class="secondary" data-ddtx-expand aria-pressed="'+!!s.txExpanded+'" onclick="ddTxExpand()">'+(s.txExpanded?'Salir de pantalla completa':'⛶ Pantalla completa')+'</button></div></div>');
}
function ddTxChoose(button){
 const x=current(),s=ddState(x,'communication'),root=button.closest('.dd-road');
 if(button.getAttribute('aria-pressed')==='true')return;
 if(button.dataset.ddtxView)s.txView=button.dataset.ddtxView;
 else s.txOrientation=button.dataset.ddtxOrientation;
 for(const option of button.parentElement.querySelectorAll('button'))option.setAttribute('aria-pressed',String(option===button));
 ddTxRefresh(root,x,s);
}
function ddTxRefresh(root,x,s){
 const model=ddTxModel(x,s),content=root.querySelector('[data-ddtx-content]');
 root.querySelector('[data-ddtx-count]').textContent=ddTxCount(model);
 if(!content)return;
 s.txCamera=null;
 content.innerHTML=ddTxCanvas(x,s,model);
 ddTxMount(root,x);
}
function ddRouteFilter(box,clear=false){
 const x=current(),s=ddState(x,'communication'),root=box.closest('.dd-road'),rows=ddRecords(x,'communication');
 const checks=root.querySelector('.ddtx-checks'),f=clear?{}:{...s.routeFilter};
 if(!clear)f[box.name]=box.tagName==='SELECT'?(box.value?[box.value]:[]):Array.from(checks.querySelectorAll('input:checked'),v=>v.value);
 const selected=rows.find(r=>ddId(r.id)===s.openId);
 if(selected&&!ddRouteMatches(x,selected,f)){
  if(root.querySelector('.ddtx-detail')&&!ddTxOK()){
   if(box.type==='checkbox')box.checked=!box.checked;
   ddTxSyncFilters(root,s.routeFilter||{});
   return;
  }
  s.openId=null;
  root.querySelector('.ddtx-detail')?.remove();
  root.querySelector('.ddtx-layout')?.classList.remove('ddtx-has-detail');
 }
 if(clear)checks.hidden=true;
 s.routeFilter=f;
 ddTxSyncFilters(root,f);
 let n=0;
 root.querySelectorAll('[data-road]').forEach(node=>{
  node.hidden=!ddRouteMatches(x,rows[Number(node.dataset.road)],f);
  if(!node.hidden)node.querySelector('.dd-num').textContent=String(++n).padStart(2,'0');
 });
 const empty=root.querySelector('[data-empty]');if(empty)empty.hidden=n>0;
 ddTxRefresh(root,x,s);
}
function ddRouteMove(i,delta,to=null){
 const x=current(),s=ddState(x,'communication'),rows=ddRouteRows(x),shown=rows.filter(v=>ddRouteMatches(x,v.r,s.routeFilter||{}));
 const target=to===null?shown[shown.findIndex(v=>v.i===i)+delta]:shown.find(v=>v.i===to);
 if(!target||target.i===i||!shown.some(v=>v.i===i))return;
 if(typeof hcxPrepareNavigation==='function'&&!hcxPrepareNavigation())return;
 const pos=rows.indexOf(target);
 rows.splice(pos,0,rows.splice(rows.findIndex(v=>v.i===i),1)[0]);
 rows.forEach(({r},j)=>r.routeOrder=j);save();render();
}
function ddRoute(x,s){
 const rows=ddRouteRows(x),f=s.routeFilter||{};
 const model=ddTxModel(x,s);
 let n=0;
 const cards=s.txList?rows.map(({r,i})=>{
  const visible=ddRouteMatches(x,r,f),aud=ddAudienceTarget(x,r)?.name,beh=ddBehavior(x,ddBehaviorIds(r))?.name;
  return `<div class="dd-stop" data-road="${i}" ${visible?'':'hidden'} ondragover="event.preventDefault()" ondrop="event.preventDefault();if(event.dataTransfer.types.includes('application/x-hacerlo-route'))ddRouteMove(Number(event.dataTransfer.getData('application/x-hacerlo-route')),0,${i})">
   <span class="dd-num" title="Arrastrar para ordenar" draggable="true" ondragstart="event.dataTransfer.setData('application/x-hacerlo-route','${i}')">${visible?String(++n).padStart(2,'0'):''}</span>
   <details class="dd-record" name="dd-saved-designs" ${s.openId===ddId(r.id)?'open':''}>
    <summary><span><strong>${safe(r.purpose||r.topic)}</strong><small>${safe([r.momentLabel,r.plannedDate,aud,beh].filter(Boolean).join(' · '))}</small>
    <span class="dd-macro">${safe(r.message)}</span><small>${safe(ddBiasLabels(r).join(' · '))}</small></span><span>⌄</span></summary>
    <div class="dd-record-body"><p>${safe(r.topic)}</p><button type="button" class="secondary" onclick="ddEdit('communication',${i})">Editar mensaje</button>${ddActionUI(x,'communication',r,i)}</div>
   </details><div><button type="button" aria-label="Subir mensaje" onclick="ddRouteMove(${i},-1)">↑</button><button type="button" aria-label="Bajar mensaje" onclick="ddRouteMove(${i},1)">↓</button></div>
  </div>`;
 }).join(''):'';
 const detail=!s.txList&&model.stations.some(m=>ddId(m.r.id)===s.openId)?ddTxDetail(x,s):'';
 const content=s.txList?cards+'<p data-empty '+(n?'hidden':'')+'>Sin mensajes para esta selección.</p>':
  '<div class="ddtx-layout '+(detail?'ddtx-has-detail':'')+'"><div data-ddtx-content role="region" aria-label="Mapa de transmisión narrativa">'+ddTxCanvas(x,s,model)+'</div>'+detail+'</div>';
 return '<section class="panel dd-road lc-panel"><div class="ddtx-shell '+(s.txExpanded?'ddtx-expanded':'')+'" data-ddtx-shell>'+ddTxControls(x,s,model)+content+'</div></section>';
}
function ddEdit(kind,index){
 const x=current(),r=ddRecords(x,kind)[index];if(!r)return;if(typeof hcxPrepareNavigation==='function'&&!hcxPrepareNavigation())return;
 const s=ddState(x,kind);Object.assign(s,{edit:ddId(r.id),editor:true,openId:ddId(r.id),learningEditKey:null,learningCopyKey:null});render();document.getElementById('dd-editor')?.scrollIntoView({block:'start',behavior:'smooth'});
}
function ddCancelEdit(kind){if(ddDraftFor(current(),ddUI.edit)){if(!confirm('¿Cancelar la edición y descartar sus propuestas?'))return;ddDrafts.delete(ddDraftKey(current(),ddUI.edit));}if(typeof hcxPrepareNavigation==='function'&&!hcxPrepareNavigation())return;const s=ddState(current(),kind);s.edit=null;s.editor=false;if(kind==='learning'){s.learningEditKey=null;s.learningCopyKey=null;}render();}
function ddClean(v,max){return String(v??'').trim().slice(0,max);}
function ddMakeRecord(x,kind,values,existing=null){
 const groupIds=ddGroupIds(values),aud=ddRecordAudienceIds(x,values),beh=ddBehaviorIds(values);
 if(groupIds.length&&!audGroupValid(x,groupIds))throw Error('Selecciona grupos disponibles; los grupos interaudiencias deben tener personas asignadas.');
 if(!ddPairValid(x,aud,beh))throw Error('Selecciona una o varias audiencias y uno o varios comportamientos de esta iniciativa.');
 if(existing&&ddLinkedActions(x,kind,existing.id).length&&(JSON.stringify(ddGroupIds(existing).sort())!==JSON.stringify([...groupIds].sort())||(!groupIds.length&&JSON.stringify(ddAudienceIds(existing).sort())!==JSON.stringify([...aud].sort()))))throw Error('El diseño tiene acciones: no puedes cambiar sus audiencias vinculadas.');
 const r={id:existing?.id||crypto.randomUUID(),audienceId:aud[0],audienceIds:aud,...(groupIds.length?{audienceGroupIds:groupIds}:existing?.audienceGroupIds?{audienceGroupIds:[]}:{}),behaviorId:beh[0],behaviorIds:beh,createdAt:existing?.createdAt||new Date().toISOString(),updatedAt:new Date().toISOString()};
 if(kind==='communication'){
  const biases=ddBiasIds(values),topic=ddClean(values.topic,600),message=ddClean(values.message,1500);
  if(!topic||!message||!ddBiasValid(biases))throw Error('Completa el tema, selecciona uno o varios mecanismos y define el mensaje clave final.');
  Object.assign(r,{topic,bias:biases[0],biases,message,purpose:ddClean(values.purpose,160),momentLabel:ddClean(values.momentLabel,100),plannedDate:ddClean(values.plannedDate,10)});
 }else{
  const topics=[...new Set(ddClean(values.topics,2400).split('\n').map(t=>t.trim()).filter(Boolean))];
  if(topics.length>20||topics.some(t=>t.length>180))throw Error('Registra hasta 20 temas, con máximo 180 caracteres cada uno, uno por línea.');
  if(existing&&ddLinkedActions(x,kind,existing.id).some(({action})=>ddRows(existing.topics).includes(action.learningDesign?.topic)&&!topics.includes(action.learningDesign?.topic)))throw Error('Conserva los temas que ya tienen acciones en el plan de cambio.');
  Object.assign(r,{gap:ddClean(values.gap,600),topics});
 }return r;
}
function ddOtherFormsOK(form){const forms=typeof hcxPendingForms==='function'?hcxPendingForms().filter(f=>f!==form):[];return !forms.length||confirm('Hay otros cambios sin guardar en esta pantalla. ¿Continuar y descartarlos?');}
function ddSave(e,kind){
 e.preventDefault();const x=current(),s=ddState(x,kind),form=e.target,records=ddRecords(x,kind),old=s.edit==null?null:records.find(r=>ddId(r.id)===s.edit);
 if(s.edit!==null&&!old)return alert('El diseño ya no está disponible.');
 try{
  if(kind==='communication'&&!ddClean(ddFormValues(form).message,1500)){ddKeepDraft(form);return alert("Escribe un insumo para guardar el mensaje en el mapa.");}
  const record=ddMakeRecord(x,kind,ddFormValues(form),old);if(!ddOtherFormsOK(form))return;
  if(kind==='communication'&&!ddRouteMatches(x,record,s.routeFilter||{}))s.routeFilter={};
  ddDrafts.delete(ddDraftKey(x,s.edit));
  if(old)Object.assign(old,record);else{x[DD_CONFIG[kind].key]=[...records,record];}
  Object.assign(s,{edit:null,editor:false,openId:ddId(record.id),actionNotice:'',learningEditKey:null,learningCopyKey:null});save();render();
 }catch(err){alert(err.message)}
}
function ddBuildAction(x,kind,r,fields){
 if(!ddScopeValid(x,r))throw Error('La audiencia o comportamiento ya no está disponible.');
 const name=ddClean(fields.name,180),start=ddClean(fields.start,10),end=ddClean(fields.end,10),c=DD_CONFIG[kind],beh=ddBehavior(x,ddBehaviorIds(r)),aud=ddAudienceTarget(x,r);
 if(!name)throw Error('Escribe el nombre de la acción.');
 if((start&&!atDate(start))||(end&&!atDate(end))||(start&&end&&end<start))throw Error('Revisa las fechas de inicio y fin.');
 const value={id:crypto.randomUUID(),name,owner:ddClean(fields.owner,120),start,end,status:'Pendiente',source:c.source,dimension:c.dimension,createdAt:new Date().toISOString(),audienceIds:ddRecordAudienceIds(x,r),...(ddGroupIds(r).length?{audienceGroupIds:ddGroupIds(r)}:{}),behaviorIds:ddBehaviorIds(r),designOrigin:{kind,id:ddId(r.id)}};
 if(kind==='communication'){
  const message=ddClean(fields.actionMessage,1500),channel=ddClean(fields.channel,120),dimension='Entendimiento';
  if(!message||!channel||!dims.includes(dimension))throw Error('Completa el canal, dimensión y mensaje.');
  value.dimension=dimension;value.mechanisms=['comunicacion'];
  value.hypothesis='Facilitar '+(beh.id==='__transversal__'?'todos los comportamientos de la iniciativa':beh.name)+' mediante '+(ddBiasLabels(r).join(', ')||'comunicación clara')+'.';
  value.communicationDesign={topic:r.topic,biases:ddBiasIds(r),message,channel};
  value.mechanismDetails={comunicacion:{message,channel,audience:aud.name}};
  // Draft only: no automatic send, schedule or recipient contact.
  value.activationSequence=[{id:crypto.randomUUID(),stage:'activar',kind:'comunicacion',standalone:true,title:name.slice(0,140),body:message,cta:ddBehaviorIds(r)[0]==='__transversal__'?'':ddClean(beh.name,450),audienceIds:ddGroupIds(r).length?[]:ddAudienceIds(r).includes('__transversal__')?ddRows(x.audiences).map(a=>ddId(a.id)):ddAudienceIds(r),...(ddGroupIds(r).length?{audienceGroupIds:ddGroupIds(r)}:{}),scheduledFor:'',status:'draft',createdAt:new Date().toISOString()}];
 }else{
  value.mechanisms=['ninguno'];Object.assign(value,ddLearningDetails(x,r,fields));value.hypothesis=ddLearningHypothesis(x,r,value.learningDesign.topic);
 }
 return value;
}
function ddCreateAction(e,kind,index){
 e.preventDefault();const x=current(),r=ddRecords(x,kind)[index];if(!r)return alert('El diseño ya no está disponible.');
 try{const action=ddBuildAction(x,kind,r,kind==='learning'?ddLearningValues(e.target):Object.fromEntries(new FormData(e.target)));if(!ddOtherFormsOK(e.target))return;x.actions=x.actions||[];x.actions.push(action);if(kind==='learning'&&action.learningDesign?.topic&&!e.target.closest?.('.lc-legacy')&&typeof lcState==='function'&&typeof lcRef==='function')lcState(x).openSourceRef=lcRef(r,action.learningDesign.topic);Object.assign(ddState(x,kind),{openId:ddId(r.id),learningEditKey:null,learningCopyKey:null,legacyOpen:kind==='learning'&&!!e.target.closest?.('.lc-legacy'),actionNotice:kind==='communication'?'Comunicado incorporado a Entendimiento y disponible en Activación.':'Actividad de aprendizaje agregada.'});save();render();}
 catch(err){alert(err.message)}
}
function ddOpenAction(index){const x=current();if(x&&x.actions?.[index]&&typeof atOpen==='function')atOpen(ddId(x.id),index);}
function ddKeepDraft(form){
 const x=current(),s=ddState(x,form.dataset.ddKind),key=ddDraftKey(x,s.edit);
 const d=ddDrafts.get(key)||{kind:s.kind,scope:s.key,key,edit:s.edit,busy:false,choices:[]};
 d.fields=ddFormValues(form);
 if(!d.busy)d.status='Borrador temporal guardado. Puedes navegar en HACERLO. Al cerrar o recargar esta pestaña se perderá.';
 ddDrafts.set(key,d);ddTrackDraft(form);ddPaintDraft(d);return d;
}
async function ddGenerateMessages(button){
 const form=button.form,x=current(),status=form.querySelector('[data-dd-ai-status]'),box=form.querySelector('[data-dd-suggestions]');
 if(!x||button.disabled)return;
 const learning=form.dataset.ddKind==='learning',fields=ddFormValues(form),topic=ddClean(learning?fields.gap:fields.topic,600),biases=ddBiasIds(fields),aud=ddAudienceIds(fields),beh=ddBehaviorIds(fields);
 if(!ddPairValid(x,aud,beh)||(!learning&&(!topic||!ddBiasValid(biases)))){status.textContent=learning?'Selecciona una o varias audiencias y uno o varios comportamientos.':'Selecciona audiencias, comportamientos, tema y sesgo.';return;}
 const include_guide_image=!learning&&!!form.querySelector('[data-guide-opt-in]')?.checked;
 if(!confirm(learning?'La IA recibirá las audiencias, los comportamientos, los criterios de adopción y la brecha si la escribiste. Evita datos personales o confidenciales. ¿Continuar?':'La IA recibirá el tema, las audiencias y los nombres de los grupos seleccionados, los comportamientos y sus criterios, los mecanismos y el concepto visual y la narrativa guardados, si existen.'+(include_guide_image?' También recibirá la imagen guía.':'')+' No incluyas datos personales ni confidenciales. ¿Continuar?'))return;
 const d=ddKeepDraft(form),token=Symbol();d.token=token;d.busy=true;d.choices=[];d.status='Puedes seguir trabajando en HACERLO y volver aquí. Mantén esta pestaña abierta sin recargarla.';ddPaintDraft(d);
 let timer;
 try{
  if(!cloudReady||!x._cloudId)throw Error('Inicia sesión y sincroniza tu iniciativa.');
  // Persiste IDs legados antes de pedir su resolución al servidor.
  save();const saved=await confirmCloudSave();if(!saved?.ok)throw Error(saved?.message||'No se pudo sincronizar.');
  const {data:{session}}=await sb.auth.getSession();if(!session?.access_token)throw Error('Inicia sesión nuevamente.');
  if(ddDrafts.get(d.key)!==d||d.token!==token)return;
  const controller=new AbortController();timer=setTimeout(()=>controller.abort(),143000);
  const result=await fetch(SUPABASE_URL+'/functions/v1/hacerlo-ai-gateway',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+session.access_token,apikey:SUPABASE_PUBLISHABLE_KEY},body:JSON.stringify({action:'communication_design',payload:{initiative_id:x._cloudId,audience_id:aud[0],audience_ids:aud,behavior_id:beh[0],behavior_ids:beh,topic:learning?topic:[topic,fields.purpose,fields.momentLabel].filter(Boolean).join(' · ').slice(0,600),...(learning?{learning:true}:{include_guide_image,audience_group_ids:ddGroupIds(fields),biases,bias:biases[0]})}}),signal:controller.signal});
  const json=await result.json().catch(()=>({}));if(!result.ok)throw Error(typeof json.detail==='string'?json.detail:'No se pudo generar la propuesta.');
  if(ddDrafts.get(d.key)!==d||d.token!==token)return;
  if(learning)json.messages=json.topics;
  if(!Array.isArray(json.messages))throw Error('La IA no entregó propuestas válidas.');
  d.choices=json.messages.filter(m=>typeof m?.message==='string'&&m.message.trim()).slice(0,3);
  if(!d.choices.length)throw Error('La IA no entregó mensajes válidos.');
  if(learning)d.status='Agrega los temas que te sirvan o escribe los tuyos.';
  else ddOfferKeyMessage(d);
 }catch(err){if(d.token===token)d.status=err.name==='AbortError'?'La IA tardó demasiado. Puedes reintentar.':err.message;}
 finally{clearTimeout(timer);if(d.token===token){d.busy=false;ddPaintDraft(d);}}
}
function ddUseMessage(i){
 const form=document.getElementById('dd-design-form'),d=ddDraftFor(current(),ddUI?.edit),value=d?.choices[i]?.message;
 if(!value||form?.dataset.ddKind!==d.kind)return;
 if(d.kind==='learning'){
  const field=form.elements.namedItem('topics'),items=field.value.split('\n').map(t=>t.trim()).filter(Boolean);
  const status=form.querySelector('[data-dd-ai-status]');
  if(items.some(t=>t.toLowerCase()===value.toLowerCase())){status.textContent='Este tema ya está en la lista.';return;}
  const next=(field.value.trim()?field.value.trimEnd()+'\n':'')+value;
  if(items.length>=20||next.length>2400){status.textContent='Revisa el límite de 20 temas y 2400 caracteres.';return;}
  field.value=next;ddTrackDraft(form);status.textContent='Tema agregado. Puedes elegir otro o editar la lista.';return;
 }
 const field=form.elements.namedItem('message');
 if(field.value.trim()&&field.value!==value&&!confirm('¿Reemplazar el mensaje que escribiste por esta propuesta?'))return;
 field.value=ddClean(value,1500);ddTrackDraft(form);field.focus();
 form.querySelector('[data-dd-ai-status]').textContent='Mensaje seleccionado. Puedes editarlo antes de guardar.';
}

// Una sola fuente: diseño, acciones y estados reales de los borradores de Activación.
function ddCommunicationTabs(x){
 const state=ddState(x,'communication'),tab=state.tab;
 const draft=ddDraftFor(x,state.edit)||[...ddDrafts.values()].find(d=>d.scope===state.key);
 return '<div class="at-tabs dd-tabs" role="group" aria-label="Diseño comunicacional">'+[{id:'narrative',label:'Narrativa y concepto visual'},{id:'messages',label:'Mensajes y sesgos'},{id:'plan',label:'Acciones de comunicación'}].map(t=>'<button type="button" class="'+(tab===t.id?'active':'')+'" aria-pressed="'+(tab===t.id)+'" onclick="ddSelectTab(\''+t.id+'\')">'+safe(t.label)+(t.id==='messages'?'<small data-dd-progress>'+(draft?(draft.busy?' · Generando…':draft.choices.length?' · Propuestas listas':' · Borrador'):'')+'</small>':'')+'</button>').join('')+'</div>';
}
function ddSelectTab(tab){
 if(!['messages','narrative','plan'].includes(tab)||typeof hcxPrepareNavigation==='function'&&!hcxPrepareNavigation())return;
 const x=current();if(!x)return;const state=ddState(x,'communication');state.txExpanded=false;
 if(tab==='messages'&&!ddDraftFor(x,state.edit)){const d=[...ddDrafts.values()].find(v=>v.scope===state.key);if(d&&(!d.edit||ddRecords(x,'communication').some(r=>ddId(r.id)===d.edit)))state.edit=d.edit;}
 Object.assign(state,{tab,openPlanIndex:null,planMode:null,planRef:null,external:false,actionNotice:''});render();
}
function ddGoCommunication(tab='narrative'){
 if(!['messages','narrative','plan'].includes(tab)||!current())return;
 if(typeof page!=='undefined'&&page==='Diseño comunicacional'){ddSelectTab(tab);return;}
 if(go('Diseño comunicacional')===false)return;
 Object.assign(ddState(current(),'communication'),{tab,openPlanIndex:null,planMode:null,planRef:null,external:false});render();
}
function ddCommunicationSteps(action){return ddRows(action?.activationSequence).filter(s=>s?.kind===ddCommKind(action));}
function ddCommunicationRows(x){return ddRows(x?.actions).map((action,index)=>({action,index})).filter(({action:a})=>a?.designOrigin?.kind==='communication'||(typeof actionMechanisms==='function'?actionMechanisms(a):ddRows(a?.mechanisms)).includes('comunicacion')||ddRows(a?.mechanisms).includes('reconocimiento')||ddCommunicationSteps(a).length);}
function ddNextCommunicationName(x){
 const names=new Set(ddCommunicationRows(x).map(r=>String(r.action.name||'').toLowerCase().trim()));let n=1;while(names.has('comunicado '+n))n++;return 'Comunicado '+n;
}
function ddDesignForAction(x,a){return ddRecords(x,'communication').find(r=>a?.designOrigin?.kind==='communication'&&ddId(r.id)===ddId(a.designOrigin.id));}
function ddPlanMessage(x,a){
 const record=ddDesignForAction(x,a);
 return typeof a.communicationDesign?.message==='string'?a.communicationDesign.message:a.mechanismDetails?.comunicacion?.message||record?.message||ddCommunicationSteps(a)[0]?.body||'';
}
function ddPlanChannel(a){return typeof a.communicationDesign?.channel==='string'?(a.communicationDesign.channel||'Por definir'):a.mechanismDetails?.comunicacion?.channel||(ddCommunicationSteps(a).length?'Correo':'Por definir');}
function ddPlanStatus(a){
 const steps=ddCommunicationSteps(a);
 if(a.communicationExecutionV1?.date)return 'Registrado fuera de HACERLO';
 if(steps.some(s=>s.status==='sent'))return 'Aceptado para envío';
 if(steps.some(s=>s.status==='partial'))return 'Envío parcial';
 if(steps.some(s=>s.status==='scheduled'))return 'Programado';
 if(steps.some(s=>s.status==='unknown'))return 'Verificar estado';
 return 'Pendiente de comunicar';
}
/* El pulso permanece visible; la acción original se consulta o edita dentro de su tarjeta. */
function ddCommRef(a,index){return ddSessionRef(a,index);}
function ddCommRow(x,index){if(index==null)return null;return ddCommunicationRows(x).find(r=>r.index===Number(index));}
function ddCommReset(s){Object.assign(s,{seed:null,openIdToLink:null,openPlanIndex:null,planMode:null,planRef:null,external:false});}
function ddCommAccordion(el){if(el?.isConnected)ddState(current(),'communication').planActionsOpen=!!el.open;}
function ddCommOpen(index,mode='view'){
 const x=current(),row=ddCommRow(x,index);if(mode!=='new'&&!row)return;
 if(typeof hcxPrepareNavigation==='function'&&!hcxPrepareNavigation())return;
 const s=ddState(x,'communication');ddCommReset(s);Object.assign(s,{tab:'plan',openPlanIndex:mode==='new'?null:Number(index),planMode:mode,planRef:row?ddCommRef(row.action,row.index):null,external:mode==='external',planActionsOpen:true,actionNotice:''});
 render();document.querySelector('.dd-comm-selected,.dd-session-new')?.scrollIntoView?.({block:'nearest',behavior:'smooth'});
}
function ddCommClose(){
 if(typeof hcxPrepareNavigation==='function'&&!hcxPrepareNavigation())return;
 ddCommReset(ddState(current(),'communication'));render();
}
function ddCommToggle(index){const s=ddState(current(),'communication');if(s.openPlanIndex===index&&(!s.planMode||s.planMode==='view'))ddCommClose();else ddCommOpen(index,'view');}
function ddCommScope(x,a){
 const design=ddDesignForAction(x,a),hasAud=Array.isArray(a?.audienceIds)||a?.audienceId!=null||Array.isArray(a?.audienceGroupIds),hasBeh=Array.isArray(a?.behaviorIds)||a?.behaviorId!=null;
 const scope=hasAud?a:design||{};
 return {audienceIds:ddRecordAudienceIds(x,scope),audienceGroupIds:ddGroupIds(scope),behaviorIds:ddBehaviorIds(hasBeh?a:design||{})};
}
function ddPlanSeed(a,seed){
 for(const k of ['dimension','source','hypothesis'])if(seed[k])a[k]=seed[k];
 if(seed.mechanisms?.length&&a.learningDesign)a.mechanisms=seed.mechanisms.slice();
}
function ddSaveButtons(copy=false){
 return '<div class="dd-button-row"><button type="submit" class="primary">'+(copy?'Guardar copia':'Guardar acción')+'</button><button type="submit" name="destination" value="activation" class="secondary">Guardar acción e ir a activación ↗</button></div>';
}
function ddCommKind(a){
 const mechanisms=ddRows(a?.mechanisms);
 return a?.communicationDesign?.type||((mechanisms.includes('reconocimiento')&&!mechanisms.includes('comunicacion'))?'reconocimiento':'comunicacion');
}
function ddCommTypeChange(select){
 const form=select.form,rec=select.value==='reconocimiento';
 form.querySelector('[data-recognition]').hidden=!rec;
 form.querySelector('[data-topic-label]').textContent=rec?'¿Qué queremos reconocer?':'¿Qué queremos comunicar?';
}
function ddCommTypeFields(x,a,locked){
 const old=a.communicationDesign||{},rec=ddCommKind(a)==='reconocimiento',enabled=!locked;
 const options=['Mensaje','Correo','Pieza gráfica','Video','Audio','Otro'];
 return '<div class="dd-fields"><label>Tipo de comunicación<select name="communicationType" onchange="ddCommTypeChange(this)" '+(enabled?'':'disabled')+'><option value="comunicacion">Comunicación del cambio</option><option value="reconocimiento" '+(rec?'selected':'')+'>Reconocimiento</option></select></label>'+
 '<label>Formato previsto<select name="communicationFormat"><option value="">Por definir</option>'+options.map(v=>'<option '+(old.format===v?'selected':'')+'>'+v+'</option>').join('')+'</select></label></div>'+
 '<div data-recognition '+(rec?'':'hidden')+'>'+ddRecognizedPeople(x,old.recognizedPersonIds)+'</div>';
}
function ddRecognizedPeople(x,ids=[],immutable=false){
 const people=ddRows(x.audiencePeople).filter(p=>p?.id!=null),selected=ddRows(ids).map(String);
 return '<details class="dd-session-fold"><summary>Personas reconocidas</summary><small>Elige a quién reconoces. Los destinatarios del mensaje se definen por separado.</small><div class="fa-people">'+
 (people.map(p=>'<label><input type="checkbox" name="recognizedPersonIds" value="'+safe(p.id)+'" '+(selected.includes(String(p.id))?'checked':'')+' '+(immutable?'disabled':'')+'> '+safe(p.name||p.nombre||'Sin nombre')+'</label>').join('')||'<small>Sin personas registradas.</small>')+'</div></details>';
}
function ddCommForm(x,s,a){
 const editing=s.planMode==='edit',copy=s.planMode==='copy',scope=ddCommScope(x,a),old=a.communicationDesign||{},design=ddDesignForAction(x,a)||{},channel=ddPlanChannel(a)==='Por definir'?'':ddPlanChannel(a);
 const macros={...a,learningDesign:{audienceSelectionIds:old.audienceSelectionIds||scope.audienceIds}};
 const editLabel=editing?'Editar diseño':copy?'Duplicar acción':'Nueva acción';
 const channels=[...new Set(['','Correo','Teams','WhatsApp','Reunión','Intranet','Otro',channel])];
 return '<form class="dd-session-form dd-comm-form" onsubmit="ddCommSave(event)" data-comm-mode="'+safe(s.planMode)+'" data-origin="'+safe(s.messageId||'')+'" >'+
 (s.messageId?'':'<div class="dd-session-form-head"><h3>'+editLabel+'</h3><button type="button" class="secondary dd-session-close" onclick="ddCommClose()">Cancelar</button></div>')+
 (s.openIdToLink?faLinkPanel(x,s):'')+
 ddCommTypeFields(x,a,!!s.openIdToLink||editing&&!!(ddRows(a.activationSequence).length||a.communicationExecutionV1))+

 '<label>Nombre de la acción<input name="name" required maxlength="180" value="'+safe(a.name||'')+'" placeholder="Ej. Conversación de lanzamiento"></label>'+
 '<details class="dd-session-fold"><summary>Audiencias y comportamientos'+(ddAudienceTarget(x,scope)?'<small>'+safe(ddAudienceTarget(x,scope).name)+'</small>':'')+'</summary><div class="dd-fields dd-session-scope">'+ddSessionAudienceFields(x,macros,scope)+ddBehaviorPicker(x,scope.audienceIds,scope)+'</div></details>'+
 '<details class="dd-session-fold"><summary>Momento y fechas'+(a.start&&!copy?'<small>'+safe(a.start)+'</small>':'')+'</summary><div class="dd-fields dd-session-dates"><label>Momento (opcional)<input name="moment" type="number" min="1" max="999" value="'+safe(copy?'':a.communicationMomentV1||'')+'" placeholder="Según fecha"></label><label>Inicio<input name="start" type="date" value="'+safe(copy?'':a.start||'')+'"></label><label>Fin<input name="end" type="date" value="'+safe(copy?'':a.end||'')+'"></label></div></details>'+
 '<details class="dd-session-fold"><summary>Diseño de la comunicación'+(channel?'<small>'+safe(channel)+'</small>':'')+'</summary><label>Propósito<input name="purpose" maxlength="160" value="'+safe(old.purpose??design.purpose??'')+'"></label><label><span data-topic-label>'+(ddCommKind(a)==='reconocimiento'?'¿Qué queremos reconocer?':'¿Qué queremos comunicar?')+'</span><textarea name="topic" rows="2" maxlength="600">'+safe(old.topic??design.topic??'')+'</textarea></label><label>Canal<select name="channel">'+channels.map(v=>'<option value="'+safe(v)+'" '+(v===channel?'selected':'')+'>'+safe(v||'Por definir')+'</option>').join('')+'</select></label><label>Insumos del mensaje (opcional)<textarea name="message" maxlength="2400" rows="4">'+safe(ddPlanMessage(x,a))+'</textarea></label>'+ddBiasPicker(old.biases?old:design)+'</details>'+
 '<details class="dd-session-fold"><summary>Responsable</summary><label>Responsable (opcional)<input name="owner" maxlength="120" value="'+safe(a.owner||'')+'"></label></details>'+
 '<p class="dd-session-error" role="status"></p>'+ddSaveButtons(copy)+'</form>';
}
function ddCommBuild(x,fields,existing=null,source=null){
 const name=ddClean(fields.name,180),start=ddClean(fields.start,10),end=ddClean(fields.end,10),topic=ddClean(fields.topic,600),message=ddClean(fields.message,2400),channel=ddClean(fields.channel,120);
 const moment=fields.moment===''||fields.moment==null?null:Number(fields.moment);
 if(!name)throw Error('Escribe el nombre de la acción.');
 if((start&&!atDate(start))||(end&&!atDate(end))||(start&&end&&end<start))throw Error('Revisa las fechas de inicio y fin.');
 if(moment!==null&&(!Number.isInteger(moment)||moment<1||moment>999))throw Error('Indica un momento entre 1 y 999.');
 const groupIds=ddGroupIds(fields),audienceIds=ddRecordAudienceIds(x,fields),behaviorIds=ddBehaviorIds(fields),macros=ddAudienceIds(fields.macroAudienceIds||audienceIds);
 if(groupIds.length&&!audGroupValid(x,groupIds))throw Error('Revisa los grupos seleccionados.');
 if(audienceIds.length&&!ddAudience(x,audienceIds)||macros.length&&!ddAudience(x,macros))throw Error('Revisa las audiencias seleccionadas.');
 if(behaviorIds.length&&!ddBehavior(x,behaviorIds))throw Error('Revisa los comportamientos seleccionados.');
 const previous=existing||source||{},prior=previous.communicationDesign||{},linked=ddDesignForAction(x,previous)||{},id=existing?.id||crypto.randomUUID(),audienceSelectionIds=groupIds.length&&!macros.includes('__transversal__')?[...new Set([...macros,...audienceIds])]:macros;
 const type=fields.communicationType||ddCommKind(previous),recognition=type==='reconocimiento';
 if(!['comunicacion','reconocimiento'].includes(type))throw Error('Elige un tipo de comunicación.');
 if(existing&&type!==ddCommKind(previous)&&(ddRows(previous.activationSequence).length||previous.communicationExecutionV1))throw Error('Esta acción ya tiene producción vinculada. Conserva su tipo.');
 const biases=fields.biases===undefined?ddBiasIds(prior.biases?prior:linked):ddBiasIds(fields);
 if(biases.length&&!ddBiasValid(biases))throw Error('Revisa los mecanismos conductuales.');
 const recognizedPersonIds=recognition?[...new Set(ddRows(fields.recognizedPersonIds??prior.recognizedPersonIds).map(String))]:[];
 if(recognizedPersonIds.some(id=>!ddRows(x.audiencePeople).some(p=>String(p.id)===id)))throw Error('Revisa las personas reconocidas.');
 const creation={id,dimension:recognition?'Disposición':'Entendimiento',status:'Pendiente',createdAt:new Date().toISOString(),source:'Diseño comunicacional',designOrigin:previous.designOrigin?.kind==='communication'?{...previous.designOrigin}:{kind:'communication',id},mechanisms:['comunicacion']};
 const result={...(existing||creation),id,name,start,end,owner:ddClean(fields.owner,120),audienceIds,audienceGroupIds:groupIds,behaviorIds,communicationDesign:{...prior,type,topic,message,channel,biases,recognizedPersonIds,purpose:ddClean(fields.purpose??prior.purpose??linked.purpose,160),format:ddClean(fields.communicationFormat??prior.format,80),audienceSelectionIds},mechanismDetails:{...(existing?.mechanismDetails||{}),[type]:{...(existing?.mechanismDetails?.[type]||{}),message,channel,audience:ddAudienceTarget(x,{audienceIds,audienceGroupIds:groupIds})?.name||''}}};
 if(moment===null)delete result.communicationMomentV1;else result.communicationMomentV1=moment;
 if(existing&&'audienceId' in existing)result.audienceId=audienceIds[0]||'';
 if(existing&&'behaviorId' in existing)result.behaviorId=behaviorIds[0]||'';
 if(!existing){result.hypothesis=previous.hypothesis||'';result.mechanisms=[type];}
 else if(type!==ddCommKind(previous)){
  result.mechanisms=[...new Set([...ddRows(previous.mechanisms).filter(v=>v!==ddCommKind(previous)&&v!=='ninguno'),type])];
  if(previous.source==='Diseño comunicacional')result.dimension=creation.dimension;
 }
 return result;
}
function ddCommDraftUpdates(x,old,next){
 const oldScope=ddCommScope(x,old),newScope=ddCommScope(x,next),key=scope=>JSON.stringify([scope.audienceIds.slice().sort(),scope.audienceGroupIds.slice().sort()]);
 const changed=key(oldScope)!==key(newScope),previousMessage=ddPlanMessage(x,old);
 return ddCommunicationSteps(old).filter(v=>(v.status||'draft')==='draft').map(step=>{
  const update={};
  if(step.requestKey||step.logId)return {step,update,changed:false};
  if(old.communicationDesign?.type==='reconocimiento'&&JSON.stringify(step.recognizedPersonIds||[])===JSON.stringify(old.communicationDesign.recognizedPersonIds||[]))update.recognizedPersonIds=next.communicationDesign.recognizedPersonIds;
  if(!step.operational||JSON.stringify(step.biases)===JSON.stringify(old.communicationDesign?.biases))update.biases=next.communicationDesign.biases;
  // Solo se actualizan los insumos que siguen iguales al diseño de origen.
  if(step.body===previousMessage)update.body=next.communicationDesign.message;
  if(step.title===String(old.name||'').slice(0,140))update.title=next.name.slice(0,140);
  if(changed)Object.assign(update,{audienceGroupIds:newScope.audienceGroupIds.slice(),audienceIds:newScope.audienceGroupIds.length?[]:newScope.audienceIds.includes('__transversal__')?ddRows(x.audiences).map(a=>ddId(a.id)):newScope.audienceIds.slice(),contactIds:[],manualEmail:'',manualName:''});
  return {step,update,changed};
 });
}
function ddCommSave(e){
 e.preventDefault();const x=current(),s=ddState(x,'communication'),form=e.target,error=form.querySelector('.dd-session-error');
 try{
  const origin=form.dataset.origin,record=origin&&ddRecords(x,'communication').find(r=>ddId(r.id)===origin);
  if(origin&&!record)throw Error('El mensaje ya no está disponible.');
  const mode=origin?'new':s.planMode,row=mode==='new'?null:ddCommRow(x,s.openPlanIndex);
  if(form.dataset.commMode!==mode||!['new','edit','copy'].includes(mode)||mode!=='new'&&(!row||ddCommRef(row.action,row.index)!==s.planRef))throw Error('La acción cambió. Vuelve a seleccionarla.');
  const fd=new FormData(form);
  const values={...ddFormValues(form),biases:fd.getAll('biases'),recognizedPersonIds:fd.getAll('recognizedPersonIds'),audienceIds:ddFormAudiences(form),macroAudienceIds:ddSessionMacroIds(form),audienceGroupIds:ddFormGroupIds(form),behaviorIds:ddFormBehaviors(form)};
  const result=ddCommBuild(x,values,mode==='edit'?row.action:null,mode==='copy'?row.action:record?{designOrigin:{kind:'communication',id:origin}}:s.seed);
  const updates=mode==='edit'?ddCommDraftUpdates(x,row.action,result):[];
  if(updates.some(v=>v.changed&&(ddRows(v.step.contactIds).length||v.step.manualEmail))&&!confirm('Al cambiar las audiencias se quitarán los destinatarios individuales de los borradores. Los envíos anteriores se conservan. ¿Continuar?'))return;
  if(!ddOtherFormsOK(form))return;
  if(!origin&&mode==='new'&&s.seed?.dimension)ddPlanSeed(result,s.seed);
  if(!origin&&s.openIdToLink)faAttach(x,s,result);
  if(mode==='edit'){Object.assign(row.action,result);if(!result.communicationMomentV1)delete row.action.communicationMomentV1;updates.forEach(v=>Object.assign(v.step,v.update));}
  else{x.actions=x.actions||[];x.actions.push(result);}
  if(result.communicationMomentV1&&typeof cpWrite==='function'){const data=cpWrite(x);data.count=Math.max(Number(data.count)||0,result.communicationMomentV1);}
  const linked=!origin&&s.openIdToLink;ddCommReset(s);if(!origin)s.planActionsOpen=true;s.actionNotice=mode==='edit'?'Acción actualizada.':mode==='copy'?'Acción duplicada sin historial ni envíos.':'Acción creada.';save();render();
  if(linked||e.submitter?.value==='activation')faHome(ddCommKind(result),mode==='edit'?row.index:x.actions.length-1);
 }catch(err){if(error)error.textContent=err.message;else alert(err.message);}
}
function ddCommDeleteReason(x,a){
 if(a?.designOrigin?.kind!=='communication'||a.dimension!=='Entendimiento'||ddRows(a.mechanisms).some(m=>m!=='comunicacion'&&m!=='ninguno'))return 'Esta acción pertenece también a otro proceso. Gestiona su eliminación en el Plan de cambio.';
 if(a.communicationExecutionV1?.date||ddRows(a.contentStudioV1).length||ddRows(a.activationSequence).some(v=>(v.status||'draft')!=='draft'||v.logId||v.pulsePublicationId))return 'La acción tiene ejecución, recursos o historial. No se eliminará desde el diseño.';
 if(ddRows(x.communicationPulseV1?.diagnosticLinks).some(l=>ddId(l.actionId)===ddId(a.id)))return 'La acción tiene encuestas vinculadas.';
 if(typeof cloudReady!=='undefined'&&cloudReady&&x._cloudId){
  if(typeof cpState!=='function'||!cpState(x).loaded)return 'Actualiza el Pulso del cambio para comprobar si tiene valoraciones.';
  if(cpState(x).pubs.some(p=>p.snapshot?.communicationPulseV1?.actionId===ddId(a.id)))return 'La acción tiene publicaciones de valoración.';
 }
 return '';
}
function ddCommDelete(index){
 const x=current(),row=ddCommRow(x,index);if(!row)return;
 const reason=ddCommDeleteReason(x,row.action);if(reason)return alert(reason);
 if(typeof hcxPrepareNavigation==='function'&&!hcxPrepareNavigation())return;
 if(!confirm('¿Eliminar «'+row.action.name+'» del plan? No se eliminarán otros diseños ni acciones.'))return;
 x.actions.splice(index,1);const s=ddState(x,'communication');ddCommReset(s);s.actionNotice='Acción eliminada.';s.planActionsOpen=true;save();render();
}
function ddCommCard(x,a,index,s){
 const selected=s.openPlanIndex===index,mode=s.planMode||'view',context=ddAudienceTarget(x,ddCommScope(x,a))?.name||'Sin audiencia asignada',channel=ddPlanChannel(a);
 const tools=ddSessionButton('Ir a activación ↗','faHome(ddCommKind(current().actions['+index+']),'+index+')')+ddSessionButton('Editar diseño','ddCommOpen('+index+',\'edit\')','Editar diseño de comunicación')+ddSessionButton('Duplicar','ddCommOpen('+index+',\'copy\')','Duplicar acción de comunicación')+(typeof csOpen==='function'?ddSessionButton('Recursos ↗','csOpen('+index+')','Abrir recursos en el Estudio de contenidos'):'')+ddSessionButton('Ver acción ↗','ddOpenAction('+index+')','Ver acción en el plan de cambio')+(!ddCommDeleteReason(x,a)?ddSessionButton('Eliminar','ddCommDelete('+index+')','Eliminar borrador de comunicación','dd-session-delete'):'');
 return '<article class="dd-session-card'+(selected?' dd-session-selected dd-comm-selected':'')+'"><div class="dd-session-row"><div class="dd-session-main"><button class="dd-session-title dd-plan-row" type="button" onclick="ddCommToggle('+index+')" aria-expanded="'+selected+'">'+safe(a.name||'Comunicación')+'</button><small>'+safe([ddCommKind(a)==='reconocimiento'?'Reconocimiento':'',context,a.start,channel==='Por definir'?'':channel,ddPlanStatus(a)].filter(Boolean).join(' · '))+'</small></div><div class="dd-button-row dd-session-tools">'+tools+'</div></div>'+
 (selected?['edit','copy'].includes(mode)?ddCommForm(x,s,a):ddCommunicationDetail(x,{action:a,index},mode==='external'||s.external):'')+'</article>';
}
function ddCommunicationPlan(x){
 const rows=ddCommunicationRows(x),s=ddState(x,'communication'),pulse=typeof cpRender==='function',pending=rows.filter(r=>ddPlanStatus(r.action)==='Pendiente de comunicar').length;
 const opened=s.planActionsOpen??rows.length===0,expanded=opened||s.openPlanIndex!=null||s.planMode==='new';
 return (pulse?'<div id="cp-board">'+cpRender(x)+'</div>':'')+
 '<details class="panel behavior-matrix-panel dd-session-accordion dd-comm-accordion" '+(expanded?'open':'')+' ontoggle="ddCommAccordion(this)"><summary onclick="ddState(current(),\'communication\').planActionsOpen=!this.parentElement.open"><span class="behavior-matrix-glyph dd-session-glyph" aria-hidden="true">☷</span><span class="behavior-matrix-summary-text"><strong>Acciones de comunicación</strong><small>'+rows.length+' '+(rows.length===1?'acción':'acciones')+' · '+pending+(pending===1?' pendiente':' pendientes')+'</small></span><span class="behavior-design-chevron" aria-hidden="true">⌄</span></summary><div class="dd-session-list dd-session-accordion-body"><div class="dd-session-list-top"><button class="secondary dd-session-new-button" type="button" onclick="ddCommOpen(null,\'new\')">＋ Nueva acción</button></div>'+
 (s.actionNotice?'<p class="dd-notice" role="status">'+safe(s.actionNotice)+'</p>':'')+(s.planMode==='new'?'<div class="dd-session-new">'+ddCommForm(x,s,s.seed||{})+'</div>':'')+
 (rows.length?rows.map(({action,index})=>ddCommCard(x,action,index,s)).join(''):'<p class="dd-note">Crea una acción de comunicación o utiliza un diseño de Mensajes y sesgos.</p>')+'</div></details>';
}
function ddMessagePreview(label,body){
 if(!body)return '';
 const text=String(body).trim(),short=text.replace(/\s+/g,' ');
 const more=short.length>170||text.split('\n').length>3;
 return '<div class="dd-item dd-preview"><small>'+safe(label)+'</small><p>'+safe(more?(short.length>170?short.slice(0,167)+'…':short):text)+'</p>'+
 (more?'<p hidden>'+safe(text)+'</p><button type="button" class="secondary" aria-expanded="false" onclick="ddTogglePreview(this)">Leer completo</button>':'')+'</div>';
}
function ddTogglePreview(button){
 const expanded=button.getAttribute('aria-expanded')==='true',parts=button.parentElement.querySelectorAll('p');
 parts[0].hidden=!expanded;parts[1].hidden=expanded;
 button.setAttribute('aria-expanded',String(!expanded));button.textContent=expanded?'Leer completo':'Ver menos';
}
function ddShowCommunication(select,index){
 const a=current()?.actions?.[index],step=ddCommunicationSteps(a)[Number(select.value)],target=select.parentElement.querySelector('[data-dd-version]');
 if(!target)return;
 target.innerHTML=!select.value||!step?'':ddMessagePreview(step.title||'Mensaje',step.body)+ddActivationButton(index,Number(select.value),step);
}
function ddActivationButton(index,i,step){
 return '<button type="button" class="secondary" onclick="ddOpenActivation('+index+','+i+')">'+(step.status==='draft'?'Revisar correo en Activación':'Consultar en Activación')+'</button>';
}
function ddCommunicationDetail(x,{action:a,index},external){
 const steps=ddCommunicationSteps(a),design=ddDesignForAction(x,a),channel=ddPlanChannel(a),manual=a.communicationExecutionV1,planned=ddPlanMessage(x,a);
 const aud=ddAudienceTarget(x,a)?.name||'',beh=ddRows(a.behaviorIds).map(id=>ddBehavior(x,id)?.name).filter(Boolean).join(', ');
 const head='<section class="dd-session-form dd-comm-detail dd-single"><div class="dd-session-form-head"><h3>'+(external?'Registro externo':'Detalle de la comunicación')+'</h3><button type="button" class="secondary dd-session-close" onclick="ddCommClose()">Cerrar</button></div>';
 if(external)return head+'<form onsubmit="ddRecordExternal(event,'+index+')"><div class="dd-fields"><label>Fecha de realización<input type="date" name="date" required value="'+safe(manual?.date||'')+'"></label><label>Canal<input name="channel" required maxlength="120" value="'+safe(manual?.channel||channel)+'"></label></div><label>Mensaje que se comunicó<textarea name="message" maxlength="2400" required rows="4">'+safe(manual?.message||planned)+'</textarea></label><div class="dd-button-row"><button type="submit" class="primary">Guardar registro sin enviar</button><button type="button" class="secondary" onclick="ddOpenCommunicationRow('+index+')">Cancelar</button></div></form></section>';
 const topic=a.communicationDesign?.topic||design?.topic;
 const email=channel==='Correo',versions=steps.map((step,i)=>({step,i})).filter(({step})=>email||step.status!=='draft');
 const counts=new Map(),labels={draft:'borradores',sent:'aceptados para envío',scheduled:'programados',partial:'envíos parciales',unknown:'por verificar'};
 for(const {step} of versions)counts.set(step.status,(counts.get(step.status)||0)+1);
 const summary=[...counts].map(([status,n])=>n+' '+(n===1?({draft:'borrador',sent:'aceptado para envío',scheduled:'programado',partial:'envío parcial',unknown:'por verificar'}[status]||'mensaje'):labels[status]||'mensajes')).join(' · ');
 const original=a.communicationDesign?.message||a.mechanismDetails?.comunicacion?.message||design?.message;
 const info=[beh&&'Comportamientos: '+beh,topic&&topic!==original&&'Tema: '+topic].filter(Boolean).join('\n');
 let history='';
 if(versions.length>1){
  history='<div class="dd-version-picker"><p class="dd-note">'+safe(summary)+'</p><select aria-label="Consultar un mensaje" onchange="ddShowCommunication(this,'+index+')"><option value="">Consultar un mensaje ('+versions.length+')</option>'+
   versions.map(({step,i})=>{
    const stamp=String(step.scheduledFor||step.updatedAt||step.createdAt||'').slice(0,10);
    const state=typeof cacStepLabel==='function'?cacStepLabel(step):step.status;
    return '<option value="'+i+'">'+safe([String(i+1)+'. '+(step.title||'Mensaje'),state,stamp].filter(Boolean).join(' · '))+'</option>';
   }).join('')+'</select><div data-dd-version aria-live="polite"></div></div>';
 }else if(versions.length){
  const {step,i}=versions[0];
  history=(step.body!==original?ddMessagePreview(step.status==='draft'?'Borrador actual':'Mensaje de la solicitud',step.body):'')+ddActivationButton(index,i,step);
 }else if(email)history='<button type="button" class="secondary" onclick="ddOpenActivation('+index+')">Preparar correo en Activación</button>';
 return head+'<details class="dd-session-fold"><summary>Mensaje planificado</summary>'+ddMessagePreview('Mensaje planificado',typeof a.communicationDesign?.message==='string'?a.communicationDesign.message:original)+'</details>'+
 '<details class="dd-session-fold"><summary>Activación e historial</summary>'+(manual?.date?ddMessagePreview('Comunicado por '+manual.channel+' · '+manual.date,manual.message):'')+(history||'<p class="dd-note">Todavía no hay versiones de envío.</p>')+'</details>'+
 (typeof cpDetail==='function'?'<details class="dd-session-fold"><summary>Valoración y encuestas</summary><div id="cp-feedback-box" data-action-index="'+index+'">'+cpDetail(x,a,index)+'</div></details>':'')+
 '<details class="dd-session-fold"><summary>Más opciones</summary>'+ddMessagePreview('Contexto de la acción',info)+
 '<div class="dd-button-row"><button type="button" class="secondary" onclick="ddOpenCommunicationRow('+index+',true)">'+(manual?'Editar registro externo':'Registrar por otro canal')+'</button><button type="button" class="secondary" onclick="ddOpenAction('+index+')">Ver en el Plan de cambio ↗</button></div></details></section>';
}
function ddRecordExternal(e,index){
 e.preventDefault();const x=current(),row=ddCommunicationRows(x).find(r=>r.index===index);if(!row)return;
 const data=ddFormValues(e.target),date=ddClean(data.date,10),channel=ddClean(data.channel,120),message=ddClean(data.message,2400);
 if(!date||!atDate(date)||!channel||!message)return alert('Completa la fecha, el canal y el mensaje comunicado.');
 const today=new Date();const local=[today.getFullYear(),String(today.getMonth()+1).padStart(2,'0'),String(today.getDate()).padStart(2,'0')].join('-');
 if(date>local)return alert('La fecha de realización no puede ser futura.');
 if(!ddOtherFormsOK(e.target))return;
 row.action.communicationExecutionV1={date,channel,message,updatedAt:new Date().toISOString()};Object.assign(ddState(x,'communication'),{openPlanIndex:index,planMode:'view',external:false,planActionsOpen:true});save();render();
}
function ddOpenCommunicationRow(index,external=false){ddCommOpen(index,external?'external':'view');}
function ddOpenActivation(index,stepIndex=0){
 const x=current(),action=x?.actions?.[index];if(!action||typeof cacChooseAction!=='function')return;
 if(go('Centro de activación')===false)return;
 cacTab=ddCommKind(action);cacChooseAction(index);
 const step=ddCommunicationSteps(action)[stepIndex];
 if(step)cacChooseStep(step.id);else cacStartDirect(ddCommKind(action));
}
function ddResetCommunication(){ddUI=null;}
function ddClearTemporary(){ddDrafts.clear();ddUI=null;}

/* Aprendizaje: initiative.actions es la única fuente de sesiones. Los diseños
   antiguos se conservan como contexto/ideas recuperables, no como otro nivel. */
function ddIsLearningAction(a){
 return !!a&&(a.designOrigin?.kind==='learning'||!!a.learningDesign||String(a.dimension||'').trim().toLocaleLowerCase('es')==='aprendizaje');
}
function ddSessionRows(x){return ddRows(x?.actions).map((action,index)=>({action,index})).filter(({action})=>ddIsLearningAction(action));}
function ddSessionRef(a,index){return JSON.stringify(a?.id!=null&&String(a.id)!==''?['action',String(a.id)]:['legacy-action',index]);}
function ddSessionByRef(x,ref){return ddSessionRows(x).find(({action,index})=>ddSessionRef(action,index)===ref);}
function ddSessionSource(x,a){return a?.designOrigin?.kind==='learning'?ddRecords(x,'learning').find(r=>ddId(r.id)===ddId(a.designOrigin.id)):null;}
function ddSessionScope(x,a){
 const r=ddSessionSource(x,a)||{},ownAud=Array.isArray(a?.audienceIds)||a?.audienceId!=null||Array.isArray(a?.audienceGroupIds);
 const scope=ownAud?a:r,ownBeh=Array.isArray(a?.behaviorIds)||a?.behaviorId!=null;
 return {audienceIds:ddRecordAudienceIds(x,scope),audienceGroupIds:ddGroupIds(scope),behaviorIds:ddBehaviorIds(ownBeh?a:r)};
}
function ddSessionTopic(a){return ddClean(a?.learningDesign?.topic,180);}
function ddSessionLegacyRef(x,a){
 const r=ddSessionSource(x,a),topic=ddSessionTopic(a);
 return r?lcRef(r,topic):null;
}
function ddSessionMoment(x,a){
 const stored=lcNumber(a?.learningDesign?.moment,0);if(stored)return stored;
 const r=ddSessionSource(x,a),topic=ddSessionTopic(a);
 if(r){const p=lcPlace(x,lcRef(r,topic));return lcNumber(p.moment,Math.max(1,ddRows(r.topics).indexOf(topic)+1));}
 return 1;
}
function ddSessionIdeaHandled(x,ref){
 if(!ref)return;const d=lcWrite(x);d.handledIdeas=[...new Set([...ddRows(d.handledIdeas),ref])];
}
function ddSessionIdeas(x){
 const used=new Set([...ddRows(lcData(x).handledIdeas),...ddSessionRows(x).map(({action})=>ddSessionLegacyRef(x,action)).filter(Boolean)]),ideas=[];
 for(const record of ddRecords(x,'learning')){
  const linked=ddLinkedActions(x,'learning',record.id);
  for(const topic of ddRows(record.topics).length?ddRows(record.topics):linked.length?[]:['']){
   const ref=lcRef(record,topic);if(!used.has(ref))ideas.push({record,topic,ref});
  }
 }return ideas;
}
function ddSessionFromIdea(x,idea){
 const r=idea.record,topic=idea.topic,guide=ddLearningGuide(x,r,topic);
 return {name:topic,...ddSessionScope(x,{designOrigin:{kind:'learning',id:r.id}}),learningDesign:{topic,gap:r.gap||'',format:guide.method||'',instructionalDesignV1:guide.instructionalDesignV1||{},moment:lcNumber(guide.moment,Math.max(1,ddRows(r.topics).indexOf(topic)+1))},measurement:guide.evidence||''};
}
function ddSessionDraftAction(x,s){
 if(s.sessionMode==='idea'){const idea=ddSessionIdeas(x).find(i=>i.ref===s.sessionIdeaRef);return idea?ddSessionFromIdea(x,idea):null;}
 if(s.sessionMode==='new')return s.seed||{learningDesign:{moment:Math.min(LC_MAX_MOMENT,Math.max(1,lcModel(x).count+1))}};
 return ddSessionByRef(x,s.sessionRef)?.action||null;
}
function ddSessionScopeLabel(x,a){return ddAudienceTarget(x,ddSessionScope(x,a))?.name||'Sin audiencia asignada';}
function ddSessionButton(label,handler,title=label,extra=''){return '<button type="button" class="secondary '+extra+'" title="'+safe(title)+'" aria-label="'+safe(title)+'" onclick="'+handler+'">'+safe(label)+'</button>';}
function ddSessionTools(x,a,index,closeMap=false){
 const ref=safe(JSON.stringify(ddSessionRef(a,index)));
 return '<div class="dd-button-row dd-session-tools">'+ddSessionButton('Editar diseño','ddSessionOpen('+ref+',\'edit\')','Editar acción de aprendizaje')+ddSessionButton('Ir a activación ↗','faHome(\'learning\','+index+')')+ddSessionButton('Duplicar','ddSessionOpen('+ref+',\'copy\')','Duplicar acción')+ddSessionButton('Ver acción ↗','ddOpenAction('+index+')','Ver acción en el plan de cambio')+(typeof csOpen==='function'?ddSessionButton('Recursos ↗','csOpen('+index+')','Abrir recursos en Estudio de contenidos'):'')+(typeof lrOpenFromAction==='function'?ddSessionButton('Rutas ↗','lrOpenFromAction('+index+')','Ver rutas de este tema'):'')+ddSessionButton('Eliminar','ddSessionDelete('+ref+')','Eliminar acción','dd-session-delete')+(closeMap?ddSessionButton('Practicar con IA ↗','lcOpenSimulation(0)','Practicar esta acción con IA'):'')+'</div>';
}
/* La audiencia macro y los grupos son dos campos independientes de esta ficha.
   Los grupos son el destino efectivo cuando se seleccionan; no amplían el envío
   a toda la audiencia madre. La selección macro se conserva para filtrar grupos. */
function ddSessionMacroIds(form){
 return ddAudienceIds(Array.from(form.querySelectorAll('input[name="audienceIds"]:checked')).map(b=>b.value));
}
function ddSessionMacroScope(x,a,scope){
 const ids=ddAudienceIds(a?.learningDesign?.audienceSelectionIds||[]),effective=ddAudienceIds(scope.audienceIds);
 if(scope.audienceGroupIds.length&&ids.length&&ddAudience(x,ids)&&(ids.includes('__transversal__')||effective.every(id=>ids.includes(id))))return ids;
 return effective;
}
function ddSessionGroupVisible(x,id,macroIds,selected){
 return selected.includes(ddId(id))||!macroIds.length||macroIds.includes('__transversal__')||audGroupScope(x,[ddId(id)]).some(a=>macroIds.includes(a));
}
function ddSessionAudienceFields(x,a,scope){
 const macro=ddSessionMacroScope(x,a,scope),selected=scope.audienceGroupIds,groups=typeof audGroups==='function'?audGroups(x):[];
 const audienceLabel=ddAudience(x,macro)?.name||'Selecciona una o varias audiencias',groupLabel=selected.length?audGroupNames(x,selected).join(', '):'Sin grupos seleccionados';
 const item=(id,name,key,checked,attrs='')=>'<label class="dd-bias-option" '+attrs+'><input type="checkbox" name="'+key+'" value="'+safe(id)+'"'+(checked?' checked':'')+' onchange="ddSessionAudiencePick(this)"><span>'+safe(name)+'</span></label>';
 return '<div class="dd-session-audience-fields"><div class="dd-field-title">Audiencias</div><details class="dd-bias-picker dd-audience-picker" data-session-macro><summary><span data-session-macro-label>'+safe(audienceLabel)+'</span></summary><div class="dd-bias-options">'+
 [{id:'__transversal__',name:'Audiencias transversales · todas'},...ddRows(x.audiences)].filter(a=>a.id!=null).map(a=>item(a.id,a.name||'Sin nombre','audienceIds',macro.includes(ddId(a.id)))).join('')+'</div></details>'+
 '<div class="dd-field-title">Grupos de audiencia</div><details class="dd-bias-picker dd-audience-picker" data-session-groups><summary><span data-session-group-label>'+safe(groupLabel)+'</span></summary><div class="dd-bias-options">'+groups.map(g=>item(g.id,audGroupLabel(x,g)+' · '+audGroupMembers(x,g).length+' personas','audienceGroupIds',selected.includes(ddId(g.id)), 'data-session-group-option data-group-id="'+safe(ddId(g.id))+'" '+(ddSessionGroupVisible(x,g.id,macro,selected)?'':'hidden'))).join('')+
 '<small data-session-group-empty '+(groups.some(g=>ddSessionGroupVisible(x,g.id,macro,selected))?'hidden':'')+'>'+(!groups.length?'No hay grupos creados.':'No hay grupos para las audiencias seleccionadas.')+'</small></div></details><small class="dd-note dd-session-target-hint" data-session-target-hint>'+ (selected.length?'La acción se dirige solo a los grupos seleccionados.':'Sin grupos, la acción se dirige a las audiencias completas.')+'</small></div>';
}
function ddSessionAudiencePick(box){
 const form=box.form,x=current(),macroBoxes=Array.from(form.querySelectorAll('input[name="audienceIds"]'));
 if(box.name==='audienceIds'&&box.checked)macroBoxes.forEach(b=>{if(b!==box&&(box.value==='__transversal__'||b.value==='__transversal__'))b.checked=false;});
 const groupIds=ddFormGroupIds(form),parentIds=groupIds.length?audGroupScope(x,groupIds):[],blocked=box.name==='audienceIds'&&!box.checked&&parentIds.includes(box.value);
 let macros=ddSessionMacroIds(form);
 if(!macros.includes('__transversal__')){
  macroBoxes.forEach(b=>{if(parentIds.includes(b.value))b.checked=true;});
  macros=ddSessionMacroIds(form);
 }
 const macroLabel=form.querySelector('[data-session-macro-label]'),groupLabel=form.querySelector('[data-session-group-label]'),hint=form.querySelector('[data-session-target-hint]');
 if(macroLabel)macroLabel.textContent=ddAudience(x,macros)?.name||'Selecciona una o varias audiencias';
 if(groupLabel)groupLabel.textContent=groupIds.length?audGroupNames(x,groupIds).join(', '):'Sin grupos seleccionados';
 if(hint)hint.textContent=blocked?'Para quitar esa audiencia, desmarca primero sus grupos.':groupIds.length?'La acción se dirige solo a los grupos seleccionados.':'Sin grupos, la acción se dirige a las audiencias completas.';
 const options=Array.from(form.querySelectorAll('[data-session-group-option]'));options.forEach(el=>el.hidden=!ddSessionGroupVisible(x,el.dataset.groupId,macros,groupIds));
 const empty=form.querySelector('[data-session-group-empty]');if(empty)empty.hidden=options.some(el=>!el.hidden);
 ddOnAudience({form,value:ddFormAudiences(form)});
}
function ddSessionNormalizeSubtopics(value){
 const raw=Array.isArray(value)?value:String(value??'').split(/\r?\n/),result=[],seen=new Set();
 for(const item of raw){const v=String(item??'').trim().replace(/\s+/g,' '),key=v.toLocaleLowerCase('es');if(!v||seen.has(key))continue;if(v.length>180)throw Error('Cada subtema admite hasta 180 caracteres.');seen.add(key);result.push(v);}
 if(result.length>30||result.join('\n').length>3600)throw Error('Registra hasta 30 subtemas y 3600 caracteres en total.');
 return result;
}
function ddSessionSubtopics(a){
 const raw=a?.learningDesign?.subtopics??a?.learningDesign?.topics??a?.subtopics??[];
 return Array.isArray(raw)?raw.map(v=>String(v??'')).filter(v=>v.trim()):String(raw||'').split(/\r?\n/).filter(v=>v.trim());
}
function ddSessionPriorSubtopics(x,a){
 const source=ddSessionSource(x,a),main=ddSessionTopic(a),known=new Set([main,...ddSessionSubtopics(a)].map(v=>v.trim().toLocaleLowerCase('es')));
 return ddRows(source?.topics).map(t=>ddClean(t,180)).filter(t=>t&&!known.has(t.toLocaleLowerCase('es')));
}
function ddSessionAppendSubtopics(form,items){
 const field=form.elements.namedItem('subtopics'),status=form.querySelector('[data-session-subtopic-status]');
 try{const before=ddSessionNormalizeSubtopics(field.value),next=ddSessionNormalizeSubtopics([...before,...items]);field.value=next.join('\n');field.dispatchEvent(new Event('input',{bubbles:true}));if(status)status.textContent=next.length===before.length?'Los subtemas ya estaban registrados.':'Subtemas agregados. Puedes editarlos antes de guardar.';return next.length>before.length;}
 catch(err){if(status)status.textContent=err.message;return false;}
}
function ddSessionRestoreSubtopics(button){try{const old=JSON.parse(button.dataset.priorSubtopics);if(ddSessionAppendSubtopics(button.form,old))button.disabled=true;}catch(_err){}}
function ddFormatField(value=''){
 const formats=['Microlearning','Cápsula con pregunta','Podcast','Audio','Video','Sesión de capacitación','Entrenamiento con IA','Lectura','Guía práctica','Infografía','Evaluación'];
 return '<label>Formato de aprendizaje<input name="format" list="dd-learning-formats" maxlength="150" autocomplete="off" placeholder="Selecciona o escribe el formato" value="'+safe(value)+'"><datalist id="dd-learning-formats">'+formats.map(f=>'<option value="'+f+'"></option>').join('')+'</datalist></label>';
}
function ddSessionForm(x,s,a){
 const mode=s.sessionMode,copy=mode==='copy',editing=mode==='edit',old=a.learningDesign||{},scope=ddSessionScope(x,a),source=ddSessionSource(x,a),guide=source?ddLearningGuide(x,source,old.topic):{},priorSubtopics=ddSessionPriorSubtopics(x,a),title=editing?'Editar diseño':copy?'Duplicar acción':'Nueva acción';
 return '<form class="dd-session-form" onsubmit="ddSessionSave(event)" data-session-mode="'+safe(mode)+'"><div class="dd-session-form-head"><h3>'+title+'</h3><button type="button" class="secondary dd-session-close" onclick="ddSessionCancel()">Cancelar</button></div>'+
 (s.openIdToLink?faLinkPanel(x,s):'')+
 '<div class="dd-fields"><label>Nombre de la acción<input name="name" required maxlength="180" value="'+safe(a.name||'')+'" placeholder="Ej. Práctica con casos reales"></label>'+ddFormatField(old.format??guide.method??'')+'</div>'+
 '<label>Propósito de aprendizaje<input name="purpose" maxlength="300" value="'+safe(old.purpose||'')+'" placeholder="¿Qué podrán hacer las personas?"></label>'+
 '<details class="dd-session-fold"><summary>Audiencias y comportamientos'+(ddAudienceTarget(x,scope)?'<small>'+safe(ddAudienceTarget(x,scope).name)+'</small>':'')+'</summary><div class="dd-fields dd-session-scope">'+ddSessionAudienceFields(x,a,scope)+ddBehaviorPicker(x,scope.audienceIds,scope)+'</div></details>'+
 '<details class="dd-session-fold"><summary>Momento y fechas<small>Momento '+ddSessionMoment(x,a)+(!copy&&a.start?' · '+safe(a.start):'')+'</small></summary><div class="dd-fields dd-session-dates"><label>Momento<input name="moment" type="number" min="1" max="'+LC_MAX_MOMENT+'" value="'+ddSessionMoment(x,a)+'" oninvalid="this.closest(\'details\').open=true"></label><label>Inicio<input name="start" type="date" value="'+safe(copy?'':a.start||'')+'"></label><label>Fin<input name="end" type="date" value="'+safe(copy?'':a.end||'')+'"></label></div></details>'+
 '<details class="dd-session-fold"><summary>Contexto y tema de aprendizaje'+(old.topic?'<small>'+safe(old.topic)+'</small>':'')+'</summary><label>Tema (opcional)<input name="topic" maxlength="180" value="'+safe(old.topic||'')+'" placeholder="Puedes usar el mismo tema en varias acciones"></label><label>Necesidad o brecha (opcional)<textarea name="gap" maxlength="600" rows="2">'+safe(old.gap??source?.gap??'')+'</textarea></label><label>Subtemas a entrenar (opcional)<textarea name="subtopics" maxlength="3600" rows="3" placeholder="Escribe un subtema por línea.">'+safe(ddSessionSubtopics(a).join('\n'))+'</textarea></label><div class="dd-session-subtopic-tools">'+(priorSubtopics.length?'<button type="button" class="secondary" data-prior-subtopics="'+safe(JSON.stringify(priorSubtopics))+'" onclick="ddSessionRestoreSubtopics(this)">Traer temas anteriores</button>':'')+'</div><p class="dd-note" data-session-subtopic-status role="status"></p></details>'+

 '<details class="dd-session-fold"><summary>Responsable y evidencia</summary><label>Responsable<input name="owner" maxlength="120" value="'+safe(a.owner||'')+'"></label><label>Evidencia de aprendizaje<input name="measurement" maxlength="250" value="'+safe(a.measurement??guide.evidence??'')+'"></label></details>'+
 '<p class="dd-session-error" role="status"></p>'+ddSaveButtons(copy)+'</form>';
}
function ddSessionReset(s){Object.assign(s,{seed:null,openIdToLink:null,sessionMode:null,sessionRef:null,sessionIdeaRef:null});}
function ddSessionOpen(ref,mode){
 const x=current(),s=ddState(x,'learning'),row=ref?ddSessionByRef(x,ref):null;
 if((mode!=='new'&&!row)||(typeof hcxPrepareNavigation==='function'&&!hcxPrepareNavigation()))return;
 ddSessionReset(s);s.sessionMode=mode;s.sessionRef=ref;s.actionsOpen=true;
 const ls=lcState(x);ls.moment=null;if(row)ls.node=ref;
 render();const form=document.querySelector('.dd-session-form');form?.scrollIntoView?.({block:'nearest',behavior:'smooth'});form?.querySelector('[name="name"]')?.focus({preventScroll:true});
}
function ddSessionOpenIdea(ref){
 const x=current(),s=ddState(x,'learning');if(!ddSessionIdeas(x).some(i=>i.ref===ref)||!lcOK())return;
 ddSessionReset(s);Object.assign(s,{sessionMode:'idea',sessionIdeaRef:ref,actionsOpen:true});render();document.querySelector('.dd-session-form')?.scrollIntoView?.({block:'nearest'});
}
function ddSessionCancel(){if(!lcOK())return;ddSessionReset(ddState(current(),'learning'));render();}
function ddSessionAccordion(el){if(el?.isConnected)ddState(current(),'learning').actionsOpen=!!el.open;}
function ddSessionValues(form){
 const fields=Object.fromEntries(new FormData(form));
 return {...fields,audienceIds:ddFormAudiences(form),macroAudienceIds:ddSessionMacroIds(form),audienceGroupIds:ddFormGroupIds(form),behaviorIds:ddFormBehaviors(form)};
}
function ddSessionBuild(x,fields,existing=null){
 const name=ddClean(fields.name,180),start=ddClean(fields.start,10),end=ddClean(fields.end,10),groupIds=ddGroupIds(fields),audienceIds=ddRecordAudienceIds(x,fields),behaviorIds=ddBehaviorIds(fields),moment=lcNumber(fields.moment,0);
 if(!name)throw Error('Escribe el nombre de la acción.');
 if((start&&!atDate(start))||(end&&!atDate(end))||(start&&end&&end<start))throw Error('Revisa las fechas de inicio y fin.');
 if(fields.moment!==''&&fields.moment!=null&&!moment)throw Error('Indica un momento entre 1 y '+LC_MAX_MOMENT+'.');
 if(groupIds.length&&!audGroupValid(x,groupIds))throw Error('Revisa los grupos seleccionados.');
 if(audienceIds.length&&!ddAudience(x,audienceIds))throw Error('Selecciona audiencias disponibles.');
 if(behaviorIds.length&&!ddBehavior(x,behaviorIds))throw Error('Selecciona comportamientos disponibles.');
 const old=existing?.learningDesign||{},source=existing&&ddSessionSource(x,existing),topic=ddClean(fields.topic,180),id=existing?.id||crypto.randomUUID();
 const chosenMacros=ddAudienceIds(fields.macroAudienceIds||audienceIds),macroAudienceIds=groupIds.length?(chosenMacros.includes('__transversal__')?chosenMacros:[...new Set([...chosenMacros,...audienceIds])]):audienceIds;
 if(macroAudienceIds.length&&!ddAudience(x,macroAudienceIds))throw Error('Revisa las audiencias seleccionadas.');
 const learningDesign={...old,topic,purpose:ddClean(fields.purpose??old.purpose,300),subtopics:ddSessionNormalizeSubtopics(fields.subtopics??ddSessionSubtopics(existing)),gap:ddClean(fields.gap,600),format:ddClean(fields.format,150),moment:moment||1,audienceSelectionIds:macroAudienceIds,instructionalDesignV1:fields.instructionalDesignV1?ddInstructionPlan(fields.instructionalDesignV1):old.instructionalDesignV1};
 const result={...(existing||{id,createdAt:new Date().toISOString(),status:'Pendiente',source:'Diseño del aprendizaje',dimension:'Aprendizaje',mechanisms:['ninguno'],designOrigin:{kind:'learning',id}}),id,name,start,end,owner:ddClean(fields.owner,120),measurement:ddClean(fields.measurement,250),audienceIds,audienceGroupIds:groupIds,behaviorIds,learningDesign};
 // El registro original y sus datos de ejecución se conservan al editar.
 if(existing&&'audienceId' in existing)result.audienceId=audienceIds[0]||'';
 if(existing&&'behaviorId' in existing)result.behaviorId=behaviorIds[0]||'';
 if(!result.hypothesis||source&&result.hypothesis===ddLearningHypothesis(x,source,old.topic))result.hypothesis=ddLearningHypothesis(x,{behaviorIds},topic||name);
 return result;
}
function ddSessionSave(e){
 e.preventDefault();const x=current(),s=ddState(x,'learning'),form=e.target,error=form.querySelector('.dd-session-error');
 try{
  if(form.dataset.sessionMode!==s.sessionMode)throw Error('La acción cambió. Vuelve a seleccionarla.');
  const mode=s.sessionMode,row=ddSessionByRef(x,s.sessionRef),idea=mode==='idea'?ddSessionIdeas(x).find(i=>i.ref===s.sessionIdeaRef):null;
  if((mode==='edit'||mode==='copy')&&!row||mode==='idea'&&!idea)throw Error('La acción ya no está disponible.');
  const fields=ddSessionValues(form),oldRef=mode==='edit'?ddSessionLegacyRef(x,row.action):null;
  const original=mode==='copy'?row.action:idea?ddSessionFromIdea(x,idea):null;
  if(original)fields.instructionalDesignV1=original.learningDesign?.instructionalDesignV1??ddLearningGuide(x,ddSessionSource(x,original)||{},ddSessionTopic(original))?.instructionalDesignV1;
  const action=ddSessionBuild(x,fields,mode==='edit'?row.action:null);
  if(!ddOtherFormsOK(form))return;
  const linked=s.openIdToLink;
  if(mode==='new'&&s.seed?.dimension)ddPlanSeed(action,s.seed);
  if(linked)faAttach(x,s,action);
  if(mode==='edit'){
   if(typeof csUI!=='undefined'&&csUI?.key===csKey(x)&&csUI.ref===csToken(row.action,row.index))csUI.ref=csToken(action,row.index);
   Object.assign(row.action,action);ddSessionIdeaHandled(x,oldRef);
  }else{x.actions=x.actions||[];x.actions.push(action);if(idea)ddSessionIdeaHandled(x,idea.ref);}
  const idx=mode==='edit'?row.index:x.actions.length-1,ls=lcState(x);ls.node=ddSessionRef(action,idx);ls.moment=null;ls.route=null;
  ddSessionReset(s);s.actionsOpen=true;s.actionNotice=mode==='edit'?'Acción actualizada.':mode==='copy'?'Acción duplicada.':'Acción creada.';save();render();
  if(linked||e.submitter?.value==='activation')faHome('learning',idx);
 }catch(err){if(error)error.textContent=err.message;else alert(err.message);}
}
function ddSessionDelete(ref){
 const x=current(),row=ddSessionByRef(x,ref);if(!row||!lcOK())return;
 if(!confirm('¿Eliminar «'+row.action.name+'» del plan de cambio? Se eliminará su sesión y diseño instruccional, no las otras acciones ni las encuestas independientes.'))return;
 ddSessionIdeaHandled(x,ddSessionLegacyRef(x,row.action));x.actions.splice(row.index,1);
 const s=ddState(x,'learning');ddSessionReset(s);s.actionsOpen=true;s.actionNotice='Acción eliminada.';const ls=lcState(x);ls.node=null;ls.moment=null;save();render();
}
function ddSessionCard(x,action,index){
 const s=ddState(x,'learning'),ref=ddSessionRef(action,index),selected=lcState(x).node===ref,opened=s.sessionRef===ref&&['edit','copy'].includes(s.sessionMode);
 const context=ddSessionScopeLabel(x,action),moment=ddSessionMoment(x,action),topic=ddSessionTopic(action);
 return '<article class="dd-session-card'+(selected?' dd-session-selected':'')+'"><div class="dd-session-row"><div class="dd-session-main"><button type="button" class="dd-session-title" onclick="ddSessionOpen('+safe(JSON.stringify(ref))+',\'edit\')">'+safe(action.name||'Acción sin nombre')+'</button><small>'+safe(context)+(action.start?' · '+safe(action.start):'')+' · Momento '+moment+'</small>'+(topic&&topic!==action.name?'<small class="dd-session-topic">'+safe(topic)+'</small>':'')+'</div>'+ddSessionTools(x,action,index,selected)+'</div>'+(opened?ddSessionForm(x,s,action):'')+'</article>';
}
function ddLearningPage(x){
 const s=ddState(x,'learning'),rows=ddSessionRows(x),ideas=ddSessionIdeas(x),newForm=['new','idea'].includes(s.sessionMode)?ddSessionDraftAction(x,s):null;
 const isOpen=s.actionsOpen??rows.length===0;
 if(typeof lrGet==='function'&&lrGet(x).designOpen)return hcxHero('Diseño del aprendizaje',x,'','RDAIM · DISEÑO','◇')+'<div class="dd-page"><button class="secondary cs-small" onclick="lrReturnDesign()">← Líneas de aprendizaje</button>'+lrRender(x)+'</div>';
 return hcxHero('Diseño del aprendizaje',x,'','RDAIM · DISEÑO','◇')+'<div class="dd-page dd-sessions-page"><div class="dd-session-list-top"><button class="secondary dd-session-new-button" type="button" onclick="ddSessionOpen(null,\'new\')">＋ Nueva acción</button></div>'+lcRender(x)+
 (typeof lrDesignPanel==='function'?'<details class="fa-routes"><summary>Rutas de aprendizaje</summary>'+lrDesignPanel(x)+'</details>':'')+
 '<details class="panel behavior-matrix-panel dd-session-accordion" '+(isOpen?'open':'')+' ontoggle="ddSessionAccordion(this)"><summary onclick="ddState(current(),\'learning\').actionsOpen=!this.parentElement.open"><span class="behavior-matrix-glyph dd-session-glyph" aria-hidden="true">☷</span><span class="behavior-matrix-summary-text"><strong>Acciones de aprendizaje</strong><small>'+rows.length+' '+(rows.length===1?'acción':'acciones')+'</small></span><span class="behavior-design-chevron" aria-hidden="true">⌄</span></summary><div class="dd-session-list dd-session-accordion-body">'+
 (s.actionNotice?'<p class="dd-notice" role="status">'+safe(s.actionNotice)+'</p>':'')+(newForm?'<div class="dd-session-new">'+ddSessionForm(x,s,newForm)+'</div>':'')+
 (rows.length?rows.map(({action,index})=>ddSessionCard(x,action,index)).join(''):'<p class="dd-note">Crea una acción para comenzar a construir la malla curricular.</p>')+'</div></details>'+
 (ideas.length?'<details class="panel dd-session-ideas"><summary>Ideas sin acción · '+ideas.length+'</summary><p class="dd-note">Temas guardados anteriormente. Puedes convertir los que necesites en acciones del plan.</p>'+ideas.map(i=>'<div class="dd-session-idea"><div><strong>'+safe(i.topic||'Idea sin nombre')+'</strong><small>'+safe(ddAudienceTarget(x,i.record)?.name||'Sin audiencia asignada')+'</small></div>'+ddSessionButton('Crear acción','ddSessionOpenIdea('+safe(JSON.stringify(i.ref))+')','Crear acción a partir de esta idea')+'</div>').join('')+'</details>':'')+'</div>';
}
function ddSessionInstructionPreview(form,proposal){
 const box=form.querySelector('[data-session-ai-results]'),status=form.querySelector('[data-session-ai-status]');
 box.replaceChildren();
 const article=document.createElement('article');article.className='dd-instruction-proposal';
 const heading=document.createElement('strong');heading.textContent='Propuesta de diseño instruccional';article.append(heading);
 const objective=document.createElement('p');objective.textContent='Objetivo: '+proposal.objective;article.append(objective);
 const list=document.createElement('ol');
 for(const step of proposal.steps){
  const li=document.createElement('li'),details=document.createElement('details'),title=document.createElement('summary'),activity=document.createElement('p');
  title.textContent=step.title+(step.minutes?' · '+step.minutes+' min':'');activity.textContent=step.activity;
  details.append(title,activity);if(step.resources){const resources=document.createElement('small');resources.textContent='Recursos: '+step.resources;details.append(resources);}li.append(details);list.append(li);
 }
 article.append(list);
 const evidence=document.createElement('p');evidence.textContent='Evidencia: '+proposal.measurement;article.append(evidence);
 const controls=document.createElement('div');controls.className='dd-session-subtopic-tools';
 const apply=document.createElement('button'),discard=document.createElement('button');apply.type=discard.type='button';apply.className='secondary';discard.className='secondary';
 apply.textContent='Incorporar propuesta';discard.textContent='Descartar';
 apply.addEventListener('click',()=>{
  try{
   const list=form.querySelector('[data-dd-steps]'),existing=ddInstructionRead(form),known=new Set(existing.steps.map(row=>row.title.toLocaleLowerCase('es')));
   const additions=proposal.steps.filter(step=>!known.has(step.title.toLocaleLowerCase('es')));
   if(list.children.length+additions.length>DD_INSTRUCTION_MAX_STEPS)throw Error('No hay espacio para agregar todos los pasos. Elimina algún paso y reintenta.');
   if(!form.elements.instructionObjective.value.trim())form.elements.instructionObjective.value=proposal.objective;
   if(!form.elements.measurement.value.trim())form.elements.measurement.value=proposal.measurement;
   for(const step of additions)list.insertAdjacentHTML('beforeend',ddInstructionStepHTML(step,list.children.length,list.children.length+1));
   ddInstructionUpdate(form);form.dispatchEvent(new Event('input',{bubbles:true}));
   box.replaceChildren();status.textContent='Propuesta incorporada al borrador. Guarda los cambios para conservarla.';
  }catch(err){status.textContent=err.message+' Tu diseño se conserva.';}
 });
 discard.addEventListener('click',()=>{box.replaceChildren();status.textContent='Propuesta descartada. Tu diseño se conserva.';});
 const note=document.createElement('small');note.textContent='Añade pasos nuevos y completa los campos vacíos sin modificar tu diseño existente.';
 controls.append(apply,discard);article.append(note,controls);box.append(article);
 status.textContent='Revisa la propuesta antes de incorporarla.';
}
async function ddSessionSuggest(button){
 const form=button.form,x=current(),status=form.querySelector('[data-session-ai-status]'),box=form.querySelector('[data-session-ai-results]');
 const origin=form.id==='cs-instruction-form'?csRow(x)?.action:null;
 const scope=origin?ddSessionScope(x,origin):null;
 const aud=scope?.audienceIds||ddFormAudiences(form),beh=scope?.behaviorIds||ddFormBehaviors(form),groups=scope?.audienceGroupIds||ddFormGroupIds(form);
 if(button.disabled)return;
 if(!origin?.openKind&&!ddPairValid(x,aud,beh)){status.textContent='Selecciona audiencias y comportamientos para orientar el diseño.';return;}
 let subtopics,existing;try{subtopics=ddSessionNormalizeSubtopics(form.elements.subtopics.value);existing=ddInstructionRead(form);}catch(err){status.textContent=err.message;return;}
 const theme=ddClean(origin?.openKind?origin.learningDesign?.topic||origin.name:form.elements.topic.value,180),gap=ddClean(origin?.openKind?origin.learningDesign?.purpose:form.elements.gap.value,600),name=ddClean(form.elements.name.value,180);
 if(!theme&&!gap&&!subtopics.length){status.textContent='Registra el tema, la brecha o los subtemas en Contexto y tema de aprendizaje.';return;}
 if(!confirm('La IA recibirá las audiencias, los comportamientos, los grupos, el tema, la brecha, los subtemas y el diseño registrado. Evita incluir datos personales o confidenciales. ¿Continuar?'))return;
 button.disabled=true;button.textContent='Generando…';status.textContent='Generando el diseño instruccional…';box.replaceChildren();let timer;
 try{
  if(!cloudReady||!x._cloudId)throw Error('Inicia sesión y sincroniza tu iniciativa.');
  save();const saved=await confirmCloudSave();if(!saved?.ok)throw Error(saved?.message||'No se pudo sincronizar.');
  const {data:{session}}=await sb.auth.getSession();if(!session?.access_token)throw Error('Inicia sesión nuevamente.');
  const ctrl=new AbortController();timer=setTimeout(()=>ctrl.abort(),143000);
  const result=await fetch(SUPABASE_URL+'/functions/v1/hacerlo-ai-gateway',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+session.access_token,apikey:SUPABASE_PUBLISHABLE_KEY},body:JSON.stringify({action:'communication_design',payload:{initiative_id:x._cloudId,audience_id:aud[0],audience_ids:aud.length?aud:undefined,behavior_id:beh[0]||'__studio__',behavior_ids:beh.length?beh:undefined,...(origin?.openKind?{open_production_id:origin.id}:{}),topic:gap,learning_topic:theme,learning_subtopics:subtopics,learning:true,instructional_design:true,learning_name:name,learning_format:ddClean(form.elements.format.value,150),instructional_objective:existing.objective,instructional_steps:existing.steps,learning_evidence:ddClean(form.elements.measurement.value,250),learning_group_ids:groups}}),signal:ctrl.signal});
  const json=await result.json().catch(()=>({}));if(!result.ok)throw Error(typeof json.detail==='string'?json.detail:'No se pudo generar la propuesta (HTTP '+result.status+').');
  if(!form.isConnected||current()!==x)return;
  if(!json.instructionalDesign&&Array.isArray(json.topics))throw Error('El motor de diseño instruccional aún no está actualizado.');
  const proposal=ddInstructionPlan(json.instructionalDesign),measurement=ddClean(json.instructionalDesign?.measurement,250);
  if(!proposal.objective||!measurement||!proposal.steps.length||proposal.steps.some(step=>!step.title||!step.activity))throw Error('No se recibió un diseño válido.');
  ddSessionInstructionPreview(form,{...proposal,measurement});
 }catch(err){status.textContent=(err.name==='AbortError'?'La IA tardó demasiado.':err.message)+' Tu diseño se conserva; puedes reintentar o diseñar la sesión manualmente.';}
 finally{clearTimeout(timer);button.disabled=false;button.textContent='✦ Sugerir diseño con IA';}
}


/* Transmisión narrativa: representación de los mensajes guardados, sin datos paralelos. */
const DDTX_COLORS=['#42d6c5','#8ab8ff','#d6a4f4','#f2c078','#ed93ae','#a8d88b','#76d3ef','#c9c3fa'];
function ddTxModel(x,s){
 const view=ddTxPerspective(x,s),vertical=s.txOrientation==='vertical';
 const source=view==='group'?ddTxGroups(x):view==='behavior'?x.behaviors:x.audiences;
 const noun=view==='group'?'grupo':view==='behavior'?'comportamiento':'audiencia';
 const catalog=ddRows(source).filter(a=>a.id!=null).map(a=>({id:ddId(a.id),label:a.name||'Sin nombre'}));
 const all=catalog.map(a=>a.id),known=new Set(all),filter=s.routeFilter?.[view];
 const messages=ddRouteRows(x).filter(({r})=>ddRouteMatches(x,r,s.routeFilter||{})).map(({r,i})=>{
  const raw=view==='group'?ddGroupIds(r):view==='behavior'?ddBehaviorIds(r):ddRecordAudienceIds(x,r);
  const transversal=raw.includes('__transversal__')||(view==='group'&&!raw.length&&ddAudienceIds(r).includes('__transversal__'));
  const ids=transversal?all.slice():[...new Set(raw)];
  if(!ids.length)ids.push(transversal?'__transversal__':'__missing__');
  return {r,i,ids,transversal,title:r.purpose||r.topic||'Mensaje estratégico'};
 });
 const active=new Set(messages.flatMap(m=>m.ids));
 const extra=[...active].filter(id=>!known.has(id)).map(id=>({id,label:id==='__missing__'?'Sin '+noun:id==='__transversal__'?'Transversal':noun[0].toUpperCase()+noun.slice(1)+' no disponible'}));
 const routes=[...catalog.filter(a=>!filter?.length||filter.includes('__transversal__')||filter.includes(a.id)||active.has(a.id)),...extra]
  .map((r,i)=>({...r,color:DDTX_COLORS[(known.has(r.id)?all.indexOf(r.id):all.length+i)%DDTX_COLORS.length],cross:vertical?120+i*228:100+i*112}));
 // Las rutas avanzan por el eje principal. Las etiquetas conservan su orientación al cambiar de vista.
 const byId=new Map(routes.map(r=>[r.id,r])),start=vertical?100:180,step=vertical?152:260;
 const length=Math.max(vertical?330:560,start+messages.length*step+50);
 const span=Math.max(vertical?280:300,(routes.at(-1)?.cross||0)+(vertical?120:98));
 const stations=messages.map((m,k)=>{
  const rs=m.ids.map(id=>byId.get(id)).filter(Boolean).sort((a,b)=>a.cross-b.cross);
  const along=start+(k+.5)*step,cross=rs[Math.floor((rs.length-1)/2)]?.cross||100;
  return {...m,k,along,cross,x:vertical?cross:along,y:vertical?along:cross,rs,shared:rs.length>1};
 });
 return {routes,stations,start,step,width:vertical?span:length,height:vertical?length:span,vertical,view,length};
}
function ddTxPaths(model){
 const out=[],point=(a,b)=>model.vertical?b+' '+a:a+' '+b;
 const line=(a,b,cross)=>'M '+point(a,cross)+' L '+point(b,cross);
 const half=model.vertical?70:115,join=model.vertical?40:48,bend=(half-join)*.5;
 for(const r of model.routes){
  let x=model.start-25;
  for(const m of model.stations){
   const left=m.along-half,right=m.along+half,from=m.along-join,to=m.along+join,selected=m.ids.includes(r.id);
   if(left>x)out.push({d:line(x,left,r.cross),color:r.color});
   if(selected&&m.shared){
    out.push({d:'M '+point(left,r.cross)+' C '+point(left+bend,r.cross)+' '+point(from-bend,m.cross)+' '+point(from,m.cross),color:r.color});
    out.push({d:'M '+point(to,m.cross)+' C '+point(to+bend,m.cross)+' '+point(right-bend,r.cross)+' '+point(right,r.cross),color:r.color});
   }else out.push({d:line(left,right,r.cross),color:r.color,opacity:selected ? .95 : .46});
   x=right;
  }
  out.push({d:line(x,model.length-26,r.cross),color:r.color});
 }
 for(const m of model.stations.filter(m=>m.shared))out.push({d:line(m.along-join,m.along+join,m.cross),color:'#91e4d2',shared:true});
 return out;
}
function ddTxSvgPaths(model,width=2.3){
 return ddTxPaths(model).map(p=>'<path d="'+p.d+'" fill="none" stroke="'+p.color+'" stroke-width="'+(p.shared?width+1:width)+'" opacity="'+(p.opacity??.88)+'" stroke-linecap="round" stroke-linejoin="round"/>').join('');
}
function ddTxCanvas(x,s,m=ddTxModel(x,s)){
 if(!m.stations.length)return '<div class="lc-empty ddtx-empty">Sin mensajes para esta selección.</div>';
 const labels=m.routes.map(r=>'<div class="ddtx-label" style="left:'+(m.vertical?r.cross-94:12)+'px;top:'+(m.vertical?14:r.cross-20)+'px;--tx-color:'+r.color+'" title="'+safe(r.label)+'"><i></i><span>'+safe(r.label)+'</span></div>').join('');
 const picks=m.stations.map(n=>'<button type="button" class="ddtx-message'+(s.openId===ddId(n.r.id)?' ddtx-picked':'')+'" data-ddtx-station="'+n.i+'" data-ddtx-order="'+n.k+'" style="left:'+(n.x-104)+'px;top:'+(n.y-56)+'px;--tx-color:'+(n.shared?'#91e4d2':n.rs[0]?.color||'#42d6c5')+'" onclick="ddTxSelect('+n.i+')" title="'+safe(n.title+' · '+(ddAudienceTarget(x,n.r)?.name||'Sin audiencia asignada'))+'" aria-pressed="'+(s.openId===ddId(n.r.id))+'"><span class="ddtx-message-title">'+safe(n.title)+'</span><small>'+safe(n.transversal?'Transversal':n.shared?n.rs.length+(m.view==='group'?' grupos':m.view==='behavior'?' comportamientos':' audiencias'):ddGroupIds(n.r).length?'Grupo de audiencia':'')+'</small><i></i></button>').join('');
 const mini='<svg viewBox="0 0 '+m.width+' '+m.height+'" preserveAspectRatio="xMidYMid meet" data-ddtx-mini aria-hidden="true">'+ddTxSvgPaths(m,5)+m.stations.map(n=>'<circle cx="'+n.x+'" cy="'+n.y+'" r="6" fill="#b2ddd3"/>').join('')+'<rect data-ddtx-mini-view fill="#42d6c51a" stroke="#42d6c5" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>';
 return '<div class="lc-viewport ddtx-viewport" data-ddtx-viewport tabindex="0" aria-label="Mapa de transmisión desplazable. Arrastra el fondo o usa las flechas; selecciona un mensaje para editar."><div class="lc-world ddtx-world'+(m.vertical?' ddtx-vertical':'')+'" data-ddtx-world style="width:'+m.width+'px;height:'+m.height+'px"><svg class="lc-paths" width="'+m.width+'" height="'+m.height+'" aria-hidden="true">'+ddTxSvgPaths(m)+'</svg>'+labels+picks+'</div><div class="lc-nav"><button type="button" class="secondary" onclick="ddTxZoom(.8)" aria-label="Alejar">−</button><span data-ddtx-zoom>100%</span><button type="button" class="secondary" onclick="ddTxZoom(1.25)" aria-label="Acercar">+</button></div><div class="lc-minimap" data-ddtx-minimap title="Navegar por el mapa">'+mini+'</div></div><div class="lc-footer"><span>Arrastra el fondo para recorrer · Arrastra un mensaje para ordenar</span><span><i></i> Transmisión compartida</span></div>';
}
function ddTxDetail(x,s){
 const i=ddRecords(x,'communication').findIndex(r=>ddId(r.id)===s.openId),r=ddRecords(x,'communication')[i];
 if(!r)return '';
 const aud=ddAudienceTarget(x,r)?.name,beh=ddBehavior(x,ddBehaviorIds(r))?.name;
 return '<section class="ddtx-detail" aria-label="Mensaje estratégico" tabindex="-1"><div class="ddtx-detail-head"><strong>Mensaje estratégico</strong><button type="button" class="secondary" onclick="ddTxClose()">Cerrar</button></div><h3>'+safe(r.purpose||r.topic||'Mensaje estratégico')+'</h3><small>'+safe([r.momentLabel,r.plannedDate,aud,beh].filter(Boolean).join(' · '))+'</small><p class="ddtx-body">'+safe(r.message||'')+'</p><small>'+safe(ddBiasLabels(r).join(' · '))+'</small><div class="dd-button-row"><button type="button" class="secondary" onclick="ddTxEdit('+i+')">Editar mensaje</button><button type="button" class="secondary" onclick="ddRouteMove('+i+',-1)" title="Mover antes">←</button><button type="button" class="secondary" onclick="ddRouteMove('+i+',1)" title="Mover después">→</button></div>'+ddActionUI(x,'communication',r,i)+'</section>';
}
function ddTxToggleList(){if(!ddTxOK())return;const s=ddState(current(),'communication');s.txList=!s.txList;s.txExpanded=false;render();}
function ddTxSelect(i){
 const x=current(),s=ddState(x,'communication'),r=ddRecords(x,'communication')[i];if(!r||!ddTxOK())return;
 s.openId=ddId(r.id);render();
 const detail=document.querySelector('.ddtx-detail');
 detail?.focus({preventScroll:true});
 detail?.scrollIntoView?.({block:'nearest'});
}
function ddTxClose(){
 if(!ddTxOK())return;
 const s=ddState(current(),'communication'),i=ddRecords(current(),'communication').findIndex(r=>ddId(r.id)===s.openId);
 s.openId=null;render();
 document.querySelector('[data-ddtx-station="'+i+'"]')?.focus({preventScroll:true});
}
function ddTxEdit(i){ddTxExit();ddEdit('communication',i);}
function ddTxOK(){return typeof hcxPrepareNavigation!=='function'||hcxPrepareNavigation();}
function ddTxExit(){const s=ddState(current(),'communication');s.txExpanded=false;document.querySelector('.ddtx-expanded')?.classList.remove('ddtx-expanded');}
function ddTxExpand(){const x=current(),s=ddState(x,'communication'),el=document.querySelector('[data-ddtx-shell]');if(!el)return;s.txExpanded=!s.txExpanded;el.classList.toggle('ddtx-expanded',s.txExpanded);const button=el.querySelector('[data-ddtx-expand]');if(button){button.setAttribute('aria-pressed',String(s.txExpanded));button.textContent=s.txExpanded?'Salir de pantalla completa':'⛶ Pantalla completa';}ddTxFit();}
function ddTxFit(){document.querySelector('[data-ddtx-viewport]')?.ddTxFit?.();}
function ddTxZoom(f){document.querySelector('[data-ddtx-viewport]')?.ddTxZoom?.(f);}
function ddTxMount(root,x){
 const viewport=root.querySelector('[data-ddtx-viewport]');if(!viewport||viewport.dataset.mounted)return;
 viewport.dataset.mounted='1';
 const s=ddState(x,'communication'),model=ddTxModel(x,s),world=viewport.querySelector('[data-ddtx-world]'),mini=viewport.querySelector('[data-ddtx-mini]'),miniView=viewport.querySelector('[data-ddtx-mini-view]'),zoom=viewport.querySelector('[data-ddtx-zoom]');
 function apply(){const c=s.txCamera;if(!c)return;world.style.transform='translate('+c.x+'px,'+c.y+'px) scale('+c.scale+')';zoom.textContent=Math.round(c.scale*100)+'%';if(miniView){miniView.setAttribute('x',-c.x/c.scale);miniView.setAttribute('y',-c.y/c.scale);miniView.setAttribute('width',viewport.clientWidth/c.scale);miniView.setAttribute('height',viewport.clientHeight/c.scale);}}
 function fit(){const scale=Math.max(.01,Math.min(1,(viewport.clientWidth-32)/model.width,(viewport.clientHeight-58)/model.height));s.txCamera={scale,x:(viewport.clientWidth-model.width*scale)/2,y:12};apply();}
 function at(f,x,y){const c=s.txCamera,scale=Math.max(.01,Math.min(3,c.scale*f)),ratio=scale/c.scale;c.x=x-(x-c.x)*ratio;c.y=y-(y-c.y)*ratio;c.scale=scale;apply();}
 viewport.ddTxFit=fit;viewport.ddTxZoom=f=>at(f,viewport.clientWidth/2,viewport.clientHeight/2);
 if(!s.txCamera){const scale=Math.max(.15,Math.min(1,(viewport.clientWidth-24)/Math.min(model.width,1000),(viewport.clientHeight-58)/Math.min(model.height,520)));s.txCamera={scale,x:12,y:12};}
 const picked=model.stations.find(n=>ddId(n.r.id)===s.openId);
 if(picked){
  const c=s.txCamera,px=c.x+picked.x*c.scale,py=c.y+picked.y*c.scale;
  if(px-106*c.scale<0||px+106*c.scale>viewport.clientWidth)c.x=viewport.clientWidth/2-picked.x*c.scale;
  if(py-60*c.scale<0||py+12*c.scale>viewport.clientHeight)c.y=viewport.clientHeight/2-picked.y*c.scale;
 }
 apply();
 if(typeof ResizeObserver!=='undefined'){
  let width=viewport.clientWidth;
  const resize=new ResizeObserver(()=>{
   if(!viewport.isConnected){resize.disconnect();return;}
   if(width===viewport.clientWidth)return;
   width=viewport.clientWidth;
   if(width>0)fit();
  });
  resize.observe(viewport);
 }
 let drag=null,station=null,blockClick=false;
 viewport.addEventListener('pointerdown',e=>{
  if(e.button!==0)return;blockClick=false;
  const node=e.target.closest('[data-ddtx-station]');
  if(node){station={el:node,id:e.pointerId,x:e.clientX,y:e.clientY,i:Number(node.dataset.ddtxStation),moved:false};node.setPointerCapture?.(e.pointerId);return;}
  if(e.target.closest('button,[data-ddtx-minimap]'))return;
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,cx:s.txCamera.x,cy:s.txCamera.y};viewport.setPointerCapture(e.pointerId);viewport.classList.add('lc-dragging');
 });
 viewport.addEventListener('pointermove',e=>{
  if(station?.id===e.pointerId){const d=station,dx=e.clientX-d.x,dy=e.clientY-d.y;if(!d.moved&&Math.hypot(dx,dy)<8)return;d.moved=true;d.el.classList.add('ddtx-moving');d.el.style.transform='translate('+dx/s.txCamera.scale+'px,'+dy/s.txCamera.scale+'px)';return;}
  if(drag?.id===e.pointerId){s.txCamera.x=drag.cx+e.clientX-drag.x;s.txCamera.y=drag.cy+e.clientY-drag.y;apply();}
 });
 function stop(e,cancel=false){
  if(drag?.id===e.pointerId){drag=null;viewport.classList.remove('lc-dragging');}
  if(station?.id!==e.pointerId)return;
  const d=station;station=null;d.el.classList.remove('ddtx-moving');d.el.style.transform='';
  if(d.moved){blockClick=true;if(cancel)return;const vr=viewport.getBoundingClientRect();if(e.clientX<vr.left||e.clientX>vr.right||e.clientY<vr.top||e.clientY>vr.bottom)return;const wr=world.getBoundingClientRect(),axis=(model.vertical?e.clientY-wr.top:e.clientX-wr.left)/s.txCamera.scale,target=model.stations[Math.max(0,Math.min(model.stations.length-1,Math.floor((axis-model.start)/model.step)))];if(target&&target.i!==d.i)ddRouteMove(d.i,0,target.i);}
 }
 viewport.addEventListener('pointerup',e=>stop(e));['pointercancel','lostpointercapture'].forEach(t=>viewport.addEventListener(t,e=>stop(e,true)));
 viewport.addEventListener('click',e=>{if(blockClick&&e.target.closest('[data-ddtx-station]')){blockClick=false;e.preventDefault();e.stopImmediatePropagation();}},true);
 viewport.addEventListener('wheel',e=>{if(e.target.closest('[data-ddtx-minimap]'))return;if(e.ctrlKey||e.metaKey){e.preventDefault();const r=viewport.getBoundingClientRect();at(Math.exp(-e.deltaY*.004),e.clientX-r.left,e.clientY-r.top);}else if(e.shiftKey||Math.abs(e.deltaX)>0){e.preventDefault();s.txCamera.x-=e.deltaX||e.deltaY;s.txCamera.y-=e.deltaX?e.deltaY:0;apply();}},{passive:false});
 viewport.addEventListener('keydown',e=>{if(e.key==='Escape'&&s.txExpanded){ddTxExpand();return;}if(e.target!==viewport)return;const v={ArrowLeft:[70,0],ArrowRight:[-70,0],ArrowUp:[0,70],ArrowDown:[0,-70]}[e.key];if(v){e.preventDefault();s.txCamera.x+=v[0];s.txCamera.y+=v[1];apply();}});
 mini?.addEventListener('click',e=>{const r=mini.getBoundingClientRect(),k=Math.min(r.width/model.width,r.height/model.height),mx=(e.clientX-r.left-(r.width-model.width*k)/2)/k,my=(e.clientY-r.top-(r.height-model.height*k)/2)/k;s.txCamera.x=viewport.clientWidth/2-mx*s.txCamera.scale;s.txCamera.y=viewport.clientHeight/2-my*s.txCamera.scale;apply();});
}
