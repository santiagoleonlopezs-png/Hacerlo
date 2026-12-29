let audienceImportRows=[];
function downloadAudienceTemplate(){
 const csv='nombre,poblacion,impacto,barreras\r\nLíderes,35,Alto,Disponibilidad\r\nOperaciones,120,Medio,Capacitación';
 const blob=new Blob(['\uFEFF'+csv],{type:'text/csv;charset=utf-8'});
 const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='HACERLO_plantilla_audiencias.csv';a.click();URL.revokeObjectURL(url);
}
function parseAudienceCSV(text){
 text=text.replace(/^\uFEFF/,'');let rows=[],row=[],cell='',quoted=false;
 for(let i=0;i<text.length;i++){let c=text[i];if(c==='"'){if(quoted&&text[i+1]==='"'){cell+='"';i++}else quoted=!quoted}
 else if(c===','&&!quoted){row.push(cell.trim());cell=''}
 else if((c==='\n'||c==='\r')&&!quoted){if(c==='\r'&&text[i+1]==='\n')i++;row.push(cell.trim());if(row.some(x=>x!==''))rows.push(row);row=[];cell=''}else cell+=c}
 if(quoted)throw Error('Hay comillas sin cerrar en el archivo');row.push(cell.trim());if(row.some(x=>x!==''))rows.push(row);
 return rows;
}
async function previewAudienceCSV(input){
 const target=document.getElementById('audience-import-preview');audienceImportRows=[];
 if(!input.files.length)return;
 try{
 const file=input.files[0];if(file.size>2e6)throw Error('El archivo supera 2 MB');
 const lines=parseAudienceCSV(await file.text());if(lines.length<2)throw Error('No hay filas para importar');
 const headers=lines.shift().map(x=>x.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim());
 if(!['nombre','poblacion','impacto','barreras'].every(h=>headers.includes(h)))throw Error('Encabezados requeridos: nombre,poblacion,impacto,barreras');
 if(lines.length>2000)throw Error('Máximo 2.000 audiencias por archivo');
 const existing=new Set(current().audiences.map(a=>a.name.trim().toLocaleLowerCase('es'))),seen=new Set();
 audienceImportRows=lines.map((line,index)=>{
 let obj=Object.fromEntries(headers.map((h,i)=>[h,(line[i]||'').trim()]));
 let key=obj.nombre.toLocaleLowerCase('es'),pop=obj.poblacion;
 let errors=[];if(!obj.nombre)errors.push('Nombre vacío');if(pop&&!/^[0-9]+$/.test(pop))errors.push('Población inválida');
 if(obj.impacto&&!['Alto','Medio','Bajo'].includes(obj.impacto))errors.push('Impacto debe ser Alto, Medio o Bajo');
 if(seen.has(key))errors.push('Duplicada dentro del archivo');seen.add(key);
 return {row:index+2,name:obj.nombre,population:pop,impact:obj.impacto,barriers:obj.barreras,existing:existing.has(key),errors};
 });
 let valid=audienceImportRows.filter(r=>!r.errors.length);
 target.innerHTML=`<p>${valid.length} registros válidos; ${audienceImportRows.length-valid.length} con errores; ${valid.filter(r=>r.existing).length} existentes.</p>`+
 `<div style="max-height:270px;overflow:auto"><table><tr><th>Fila</th><th>Audiencia</th><th>Población</th><th>Impacto</th><th>Resultado</th></tr>`+
 audienceImportRows.map(r=>`<tr><td>${r.row}</td><td>${safe(r.name)}</td><td>${safe(r.population)}</td><td>${safe(r.impact)}</td><td>${r.errors.length?safe(r.errors.join('; ')):r.existing?'Existente':'Nueva'}</td></tr>`).join('')+'</table></div>'+
 `<label>Registros existentes<select id="audience-duplicate-mode"><option value="skip">Omitir (conservar datos actuales)</option><option value="update">Actualizar con valores importados</option></select></label>`+
 `<button type="button" class="primary" ${valid.length?'':'disabled'} onclick="commitAudienceImport()">Importar ${valid.length} registros válidos</button>`;
 }catch(e){target.textContent='Error: '+e.message}
}
function commitAudienceImport(){
 let x=current(),mode=document.getElementById('audience-duplicate-mode').value,added=0,updated=0,skipped=0;
 for(let r of audienceImportRows.filter(r=>!r.errors.length)){
 let old=x.audiences.find(a=>a.name.trim().toLocaleLowerCase('es')===r.name.trim().toLocaleLowerCase('es'));
 if(old&&mode==='skip'){skipped++;continue}
 if(old){Object.assign(old,{population:r.population,impact:r.impact,barriers:r.barriers});updated++}
 else{x.audiences.push({id:'aud-'+Date.now()+'-'+added+'-'+Math.random().toString(36).slice(2,7),name:r.name,population:r.population,impact:r.impact,barriers:r.barriers});added++}
 }
 save();alert(`Importación terminada: ${added} nuevas, ${updated} actualizadas, ${skipped} omitidas. Las filas con errores no se importaron.`);audienceImportRows=[];render();
}

function audienceChecks(x){return x.audiences.length?x.audiences.map(a=>`<label style="display:block"><input style="width:auto" type="checkbox" name="audienceIds" value="${a.id}"> ${safe(a.name)}</label>`).join(''):'<p class="muted">Crea una audiencia antes de seleccionar.</p>'}
function audienceForm(){return `<div class="panel"><h3>Nueva audiencia</h3><div class="audience-fields"><input data-field="name" placeholder="Nombre de la audiencia"><input data-field="population" type="number" min="0" placeholder="Número de personas"><select data-field="impact"><option value="">Impacto sin evaluar</option><option>Alto</option><option>Medio</option><option>Bajo</option></select><textarea data-field="barriers" placeholder="Barreras y facilitadores (opcional)"></textarea><button type="button" class="primary" onclick="addAudienceFromButton(this)">Guardar audiencia</button></div></div>`}
function audienceList(x){return x.audiences.length?x.audiences.map(a=>`<div class="panel"><strong>${safe(a.name)}</strong><p class="muted">${safe(a.population||'—')} personas · Impacto: ${safe(a.impact||'Sin evaluar')}</p></div>`).join(''):'<div class="empty">No hay audiencias registradas.</div>'}
function behaviorAudienceLabel(x,b){return b.scope!=='specific'?'Todas las audiencias':(b.audienceIds||[]).map(id=>x.audiences.find(a=>a.id===id)?.name||'Audiencia eliminada').map(safe).join(', ')||'Sin audiencia seleccionada'}
function showAudienceForm(id){$(id).classList.toggle('hide')}
function addAudienceFromButton(button){
 const fields=button.closest('.audience-fields');
 if(!fields)return;
 const a=Object.fromEntries([...fields.querySelectorAll('[data-field]')].map(el=>[el.dataset.field,el.value]));
 if(!String(a.name||'').trim())return alert('Indica el nombre de la audiencia');
 a.id='aud-'+Date.now();
 current().audiences.push(a);
 save();
 // Al crear una audiencia desde Diseño, conservar el comportamiento que ya se está redactando.
 const design=button.closest('#behavior-design-creator');
 const target=design?.querySelector('.behavior-create-audience-list');
 if(target){
  const placeholder=target.querySelector('p.muted');
  if(placeholder)placeholder.remove();
  const label=document.createElement('label'),checkbox=document.createElement('input'),text=document.createElement('span');
  label.style.display='flex';label.style.alignItems='center';label.style.gap='8px';
  checkbox.type='checkbox';checkbox.name='audienceIds';checkbox.value=a.id;checkbox.style.width='auto';
  checkbox.checked=design.querySelector('[name="scope"]')?.value==='specific';
  text.textContent=a.name;label.append(checkbox,text);target.append(label);
  button.closest('#designAudience')?.classList.add('hide');
  return;
 }
 render();
}

// HACERLO V2.2: clasificación configurable, con reglas explícitas (no inferencias sobre personas).
const AUD_AUTH={'Decisor':10,'Influenciador Directo':9,'Influenciador Indirecto':8,'Espectador':5};
const AUD_POSITION={'Promotor':10,'Pasivo':8,'Probable Resistente':6,'Saboteador Abierto':5,'Saboteador Oculto':4};
const AUD_STRATEGIES={Q1:['Cocrear decisiones clave','Patrocinio visible','Involucrar en diseño y validación'],Q2:['Consultas ejecutivas puntuales','Validación de decisiones clave','Negociación y manejo de expectativas'],Q3:['Comunicaciones generales','Actualizaciones periódicas','Monitorear cambios de interés'],Q4:['Escucha activa','Talleres, pilotos y grupos focales','Espacios de retroalimentación']};
let audienceTab='registro',audienceEditing=null,audienceFilter='',audienceSelected=null,audienceQuadrantFilter='';
let audQuickCreateOpen=false;
// Mantener abiertos los desplegables aunque el mapa vuelva a dibujarse tras filtrar.
const audMapFolds={audiences:false,strategies:false};
function audSetMapFold(panel,open){if(Object.prototype.hasOwnProperty.call(audMapFolds,panel))audMapFolds[panel]=!!open;}
function audQuickNew(){audienceTab='registro';audienceEditing=null;audQuickCreateOpen=true;render();
 document.getElementById('aud-audience-editor')?.scrollIntoView?.({behavior:'smooth',block:'start'});}
function audEditAudience(id){const audience=(current().audiences||[]).find(a=>String(a.id)===String(id));if(!audience)return;audienceTab='registro';audienceEditing=audience.id;audQuickCreateOpen=true;render();document.getElementById('aud-audience-editor')?.scrollIntoView?.({behavior:'smooth',block:'start'});}
function audCancelAudienceEdit(){audienceEditing=null;audQuickCreateOpen=false;render();}
function audRememberAudienceEditor(editor){if(editor.isConnected)audQuickCreateOpen=editor.open;}
function audAudienceEditorToggle(summary){audQuickCreateOpen=!summary.parentElement.open;}

function audScore(a){return {authority:AUD_AUTH[a.authority]??null,interest:AUD_POSITION[a.position]??null}}
function audQuadrant(a){let s=audScore(a);if(s.authority===null||s.interest===null)return null;return `Q${s.authority>=7?(s.interest>=7?1:2):(s.interest>=7?4:3)}`}
function audSelect(field,values,value){return `<select name="${field}"><option value="">Sin clasificar</option>${Object.keys(values).map(k=>`<option ${value===k?'selected':''}>${safe(k)}</option>`).join('')}</select>`}
function audInput(label,field,value='',type='text'){return `<label>${label}<input type="${type}" name="${field}" value="${safe(value)}"></label>`}
function audienceManagementPage(x){audInitPeopleUI(x);if(typeof graphSyncAudiences==='function'&&graphSyncAudiences(x))save();let rows=x.audiences||[],counts={Q1:0,Q2:0,Q3:0,Q4:0};rows.forEach(a=>{let q=audQuadrant(a);if(q)counts[q]+=a.kind==='Grupo'?Number(a.population)||0:1});return hcxHero('Gestión de audiencias',x,'Organiza personas, equipos y grupos para acompañar mejor el cambio.','RDAIM · DISEÑO','◎')+`<section class="panel"><div class="flex hcx-section-tabs"><button class="${audienceTab==='registro'?'primary':'secondary'}" onclick="audienceTab='registro';render()">Personas</button><button class="${audienceTab!=='registro'?'primary':'secondary'}" onclick="audienceTab='mapa';render()">Distribución y estrategias</button><button class="secondary" type="button" onclick="audQuickNew()">＋ Nueva audiencia</button></div></section>${audienceTab==='registro'?audienceRegistration(x):audienceMap(x,counts)+audDrawerHTML(x)}`}
function audAudienceListHTML(x){
 if(!x.audiences.length)return '<div class="empty">No hay audiencias registradas.</div>';
 return `<div class="aud-v22-list aud-group-browser" id="aud-audience-list">
  <div class="aud-group-actions">
   <button type="button" class="secondary" data-audience-action="edit" disabled onclick="audRunAudienceAction(this)">Editar</button>
   <button type="button" class="secondary aud-danger" data-audience-action="delete" disabled onclick="audRunAudienceAction(this)">Eliminar</button>
  </div>
  <div role="radiogroup" aria-label="Seleccionar audiencia">${x.audiences.map(a=>`<label class="aud-group-option">
   <input type="radio" name="aud-list-choice" value="${safe(String(a.id))}" onchange="audChooseAudience(this)">
   <span>${safe(a.name)}</span><small>${safe(a.authority||'Sin autoridad')} · ${safe(a.position||'Sin posición')}</small><small>${audQuadrant(a)||'Sin cuadrante'}</small>
  </label>`).join('')}</div></div>`;
}
function audChooseAudience(input){
 if(!input.checked)return;
 const root=input.closest('#aud-audience-list');
 root.querySelectorAll('[data-audience-action]').forEach(b=>b.disabled=false);
}
function audRunAudienceAction(button){
 const choice=button.closest('#aud-audience-list').querySelector('input[name="aud-list-choice"]:checked');
 if(!choice)return;
 const matches=current().audiences.filter(a=>String(a.id)===choice.value);
 if(matches.length!==1)return;
 if(button.dataset.audienceAction==='edit')audEditAudience(matches[0].id);
 else if(button.dataset.audienceAction==='delete')deleteAudienceV23(matches[0].id);
}
function audienceRegistrationBase(x){let a=x.audiences.find(a=>a.id===audienceEditing)||{};return `<div class="grid"><section class="panel"><h2>${audienceEditing?'Editar':'Registrar'} audiencia</h2><form onsubmit="saveAudienceV22(event)"><div class="aud-v22-fields"><label>Tipo<select name="kind"><option ${a.kind!=='Grupo'?'selected':''}>Persona</option><option ${a.kind==='Grupo'?'selected':''}>Grupo</option></select></label>${audInput('Nombre / grupo *','name',a.name)}${audInput('Número de personas (grupos)','population',a.population||'','number')}${audInput('Cargo','job',a.job)}${audInput('Dirección','direction',a.direction)}${audInput('Equipo','team',a.team)}${audInput('Correo (opcional)','email',a.email,'email')}<label>Rol dentro del cambio<input name="changeRole" value="${safe(a.changeRole)}" placeholder="Ej. Líder, ejecutor, usuario"></label><label>Capacidad de incidencia${audSelect('authority',AUD_AUTH,a.authority)}</label><label>Posicionamiento${audSelect('position',AUD_POSITION,a.position)}</label><label>Impacto<select name="impact"><option value="">Sin evaluar</option>${['Alto','Medio','Bajo'].map(v=>`<option ${a.impact===v?'selected':''}>${v}</option>`).join('')}</select></label>${audInput('Segmento','segment',a.segment)}</div><label>Impactos específicos<textarea name="specificImpact">${safe(a.specificImpact)}</textarea></label><label>Historial de cambio<textarea name="changeHistory">${safe(a.changeHistory)}</textarea></label><label>Evidencias de clasificación (opcional)<textarea name="classificationEvidence" placeholder="Hechos observados, fuente y fecha">${safe(a.classificationEvidence)}</textarea></label><button class="primary">${audienceEditing?'Guardar cambios':'Agregar audiencia'}</button> ${audienceEditing?'<button type="button" class="secondary" onclick="audCancelAudienceEdit()">Cancelar</button>':''}</form></section><section class="panel"><h2>Importar audiencias desde Excel</h2><p class="muted">Carga tu archivo .xlsx directamente, sin convertirlo. La primera hoja debe tener los encabezados en la primera fila; nombre es obligatorio. Revisa la vista previa antes de importar.</p><button class="secondary" onclick="downloadAudienceTemplateV22()">↓ Plantilla CSV (opcional)</button><input type="file" accept=".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv" onchange="previewAudienceCSVV22(this)"><div id="aud-v22-import"></div><h3>Audiencias (${x.audiences.length})</h3>${audAudienceListHTML(x)}</section></div>`}
function saveAudienceV22(e){e.preventDefault();let f=e.target,d=Object.fromEntries(new FormData(f));if(!d.name.trim())return alert('Indica un nombre');if(d.population&&(!Number.isInteger(Number(d.population))||Number(d.population)<0))return alert('La población debe ser un entero no negativo');let x=current(),a=x.audiences.find(a=>a.id===audienceEditing);if(!a){a={id:'aud-'+crypto.randomUUID()};x.audiences.push(a)}Object.assign(a,d,{name:d.name.trim()});audienceEditing=null;audQuickCreateOpen=false;if(typeof graphSyncAudiences==='function')graphSyncAudiences(x);save();render()}
function deleteAudienceV23(id){
 const x=current(),a=x.audiences.find(a=>a.id===id);if(!a)return;
 const linked=(x.behaviors||[]).filter(b=>(b.audienceIds||[]).includes(id)).length;
 const warning=linked?`\nEstá vinculada a ${linked} comportamiento(s); se quitará esa asociación, pero se conservarán los comportamientos.`:'';
 if(!confirm(`¿Eliminar la audiencia «${a.name}»?${warning}\nEsta acción no se puede deshacer.`))return;
 x.audiences=x.audiences.filter(item=>item.id!==id);
 for(const person of x.audiencePeople||[]){
  const memberships=audPersonAudienceIds(person);
  if(!memberships.includes(String(id)))continue;
  const [primary,...rest]=memberships.filter(value=>value!==String(id));
  person.audienceId=primary||'';person.additionalAudienceIds=rest;
 }
 (x.behaviors||[]).forEach(b=>{if(Array.isArray(b.audienceIds))b.audienceIds=b.audienceIds.filter(aid=>aid!==id)});
 for(const action of x.actions||[]){if(Array.isArray(action.audienceIds))action.audienceIds=action.audienceIds.filter(aid=>String(aid)!==String(id));}
 if(audienceEditing===id){audienceEditing=null;audQuickCreateOpen=false;}if(audienceSelected===id)audienceSelected=null;
 save();render();
}
function audPopulation(a){return a.kind==='Grupo'?Math.max(0,Number(a.population)||0):1}
function audPriority(a){return a.impact==='Alto'&&(a.position==='Probable Resistente'||a.position==='Saboteador Abierto'||a.position==='Saboteador Oculto')}
function audFocus(id){audienceSelected=id;render();document.getElementById('audience-detail-v23')?.scrollIntoView({block:'nearest',behavior:'smooth'})}
function audFilterQuadrant(q){audienceQuadrantFilter=audienceQuadrantFilter===q?'':q;audienceSelected=null;render()}
function audMapSearch(value){audienceFilter=value;const root=document.getElementById('aud-map-results');if(!root)return;root.querySelectorAll('[data-aud-search]').forEach(el=>{el.hidden=!el.dataset.audSearch.includes(value.toLocaleLowerCase('es'))});document.querySelectorAll('.aud-map-label').forEach(el=>{el.hidden=!!value&&!el.dataset.audSearch.includes(value.toLocaleLowerCase('es'))})}
function audSendStrategy(id,q,index){
 const x=current(),a=x.audiences.find(a=>a.id===id),strategy=AUD_STRATEGIES[q]?.[index];if(!a||!strategy)return;
 if(!confirm(`¿Crear una acción pendiente en Implementación para «${a.name}»?\n\n${strategy}`))return;
 x.actions=x.actions||[];
 x.actions.push({name:`${strategy} · ${a.name}`,title:`${strategy} · ${a.name}`,description:`Estrategia orientativa del mapa de audiencias (${q}). Validar pertinencia con evidencias.`,hypothesis:`Dado el posicionamiento registrado de ${a.name}, esperamos que ${strategy.toLocaleLowerCase('es')} favorezca su involucramiento. Hipótesis por validar.`,origin:'Diagnóstico',source:'Mapa de audiencias',audienceId:a.id,audienceName:a.name,quadrant:q,status:'Pendiente',createdAt:new Date().toISOString()});
 save();alert('Acción registrada como pendiente en Implementación. Revisa y completa sus datos allí.');
}
function audienceMapLegacy(x,counts){
 const all=x.audiences||[],positioned=all.filter(a=>audQuadrant(a)),unclassified=all.length-positioned.length;
 const filtered=positioned.filter(a=>!audienceQuadrantFilter||audQuadrant(a)===audienceQuadrantFilter);
 const total=all.reduce((n,a)=>n+audPopulation(a),0),priority=all.filter(audPriority).length;
 const overlaps={};
 const dots=filtered.map(a=>{
  const sc=audScore(a),key=sc.authority+'-'+sc.interest,idx=overlaps[key]||0;overlaps[key]=idx+1;
  const theta=idx*2.39996,r=idx?Math.min(30,9*Math.sqrt(idx)):0;
  const px=12+(sc.interest-4)/6*76,py=88-(sc.authority-5)/5*76;
  const color=a.position==='Promotor'?'#20c5aa':a.position==='Pasivo'?'#efb957':'#ed837f';
  const size=Math.min(30,13+Math.sqrt(audPopulation(a))*2);
  return `<button type="button" class="aud-map-label ${audienceSelected===a.id?'is-selected':''}" data-aud-search="${safe(a.name.toLocaleLowerCase('es'))}" style="left:clamp(5%,calc(${px}% + ${Math.cos(theta)*r}px),95%);top:clamp(6%,calc(${py}% + ${Math.sin(theta)*r}px),94%)" title="${safe(a.name)} · ${safe(a.authority)} · ${safe(a.position)}" onclick="audFocus('${safe(a.id)}')"><span class="aud-map-bubble" style="width:${size}px;height:${size}px;background:${color}"></span><span class="aud-map-name">${safe(a.name)}</span></button>`;
 }).join('');
 const selected=all.find(a=>a.id===audienceSelected);
 const detail=selected?`<section id="audience-detail-v23" class="panel aud-detail"><div class="flex" style="justify-content:space-between"><h3>${safe(selected.name)}</h3><button class="secondary" onclick="audienceSelected=null;render()">Cerrar ×</button></div><p class="muted">${safe(selected.kind||'Persona')} · ${audPopulation(selected)} persona(s) · ${safe(selected.team||selected.direction||'Sin equipo')}</p><p><b>Autoridad:</b> ${safe(selected.authority||'Sin clasificar')} (${audScore(selected).authority??'—'}) · <b>Posicionamiento:</b> ${safe(selected.position||'Sin clasificar')} (${audScore(selected).interest??'—'})</p><p><b>Impacto:</b> ${safe(selected.impact||'Sin evaluar')} · <b>Cuadrante:</b> ${audQuadrant(selected)||'Sin clasificar'}</p>${selected.classificationEvidence?`<p><b>Evidencias:</b> ${safe(selected.classificationEvidence)}</p>`:''}${audPriority(selected)?'<p class="notice">Revisión prioritaria sugerida: impacto alto y posible oposición. Contrasta la clasificación con evidencias.</p>':''}<h3>Estrategias orientativas</h3>${(AUD_STRATEGIES[audQuadrant(selected)]||[]).map((st,i)=>`<div class="aud-strategy-line"><span>${safe(st)}</span><button class="secondary" onclick="audSendStrategy('${safe(selected.id)}','${audQuadrant(selected)}',${i})">+ Llevar a Implementación</button></div>`).join('')||'<p class="muted">Clasifica la audiencia para visualizar estrategias.</p>'}</section>`:'';
 const quadrants=[['Q2','Consultar'],['Q1','Colaborar'],['Q3','Informar'],['Q4','Involucrar']];
 return `<section class="panel"><h2>Mapa y estrategias de audiencias</h2><p class="muted">Explora las audiencias y selecciona un punto para conocer sus características y acciones sugeridas. Puntuaciones según las categorías acordadas; corte alto: 7.</p><div class="aud-kpis"><div><b>${all.length}</b><small>Audiencias</small></div><div><b>${total}</b><small>Personas representadas</small></div><div><b>${priority}</b><small>Para revisión prioritaria</small></div><div><b>${unclassified}</b><small>Sin clasificar</small></div></div><div class="flex"><label class="aud-search">Buscar audiencia<input aria-label="Buscar audiencia" placeholder="Nombre de persona o grupo" value="${safe(audienceFilter)}" oninput="audMapSearch(this.value)"></label><button class="secondary" onclick="audienceQuadrantFilter='';audienceFilter='';render()">Limpiar filtros</button></div><div class="aud-map-v23"><div class="aud-map-quadrants">${quadrants.map(([q,label])=>`<button style="flex-direction:column;justify-content:flex-start;overflow:auto" class="aud-quadrant ${audienceQuadrantFilter===q?'selected':''}" onclick="audFilterQuadrant('${q}')"><span>${q} · ${label}</span><strong>${counts[q]}</strong></button>`).join('')}</div>${dots||'<div class="aud-no-dots">No hay audiencias clasificadas en este filtro.</div>'}<div class="aud-axis-y">Autoridad ↑</div><div class="aud-axis-x">Interés / influencia →</div></div><div class="aud-legend"><span><i style="background:#20c5aa"></i> Promotor</span><span><i style="background:#efb957"></i> Pasivo</span><span><i style="background:#ed837f"></i> Posible oposición</span><span>El tamaño indica población</span></div>${detail}<details class="aud-map-fold" ontoggle="audSetMapFold('audiences',this.open)" ${audMapFolds.audiences?'open':''}><summary class="aud-map-fold-summary"><span>Audiencias en el mapa</span><span class="aud-map-fold-meta">${filtered.length} audiencia(s)<i class="aud-map-fold-chevron" aria-hidden="true"></i></span></summary><div id="aud-map-results" class="aud-results">${filtered.map(a=>`<button data-aud-search="${safe(a.name.toLocaleLowerCase('es'))}" class="aud-result" onclick="audFocus('${safe(a.id)}')"><b>${safe(a.name)}</b><small>${audQuadrant(a)} · ${safe(a.position)} · ${audPopulation(a)} persona(s)</small></button>`).join('')||'<p class="muted">No hay resultados.</p>'}</div></details><details class="aud-map-fold" ontoggle="audSetMapFold('strategies',this.open)" ${audMapFolds.strategies?'open':''}><summary class="aud-map-fold-summary"><span>Estrategias por cuadrante</span><span class="aud-map-fold-meta">4 cuadrantes<i class="aud-map-fold-chevron" aria-hidden="true"></i></span></summary><div class="aud-map-fold-body"><p class="muted">Selecciona un cuadrante para filtrar sus audiencias. Las estrategias son orientativas y deben contrastarse con evidencias.</p><div class="aud-strategies-grid">${quadrants.map(([q,label])=>`<section class="aud-strategy-card"><button class="aud-strategy-head" onclick="audFilterQuadrant('${q}')"><b>${q} · ${label}</b><span>${counts[q]} persona(s)</span></button>${AUD_STRATEGIES[q].map(s=>`<p>• ${safe(s)}</p>`).join('')}</section>`).join('')}</div></div></details></section>`;
}
function audienceStrategies(x,counts){return `<section class="panel"><h2>Estrategias por cuadrante</h2><p class="muted">Orientaciones iniciales: contrasta las acciones con el diagnóstico y la evidencia antes de aplicarlas.</p><div class="grid">${Object.entries(AUD_STRATEGIES).map(([q,items])=>`<section class="panel"><h3>${q} · ${{Q1:'Colaborar',Q2:'Consultar',Q3:'Informar',Q4:'Involucrar'}[q]} (${counts[q]})</h3>${items.map(t=>`<p>• ${safe(t)}</p>`).join('')}</section>`).join('')}</div><h3>Audiencias y recomendaciones</h3>${x.audiences.map(a=>{let q=audQuadrant(a);return `<div class="aud-v22-row"><div><strong>${safe(a.name)}</strong><p class="muted">${q||'Pendiente de clasificación'} · ${safe(a.position||'Sin posición')}</p></div><span>${q?AUD_STRATEGIES[q].map(safe).join(' · '):'Selecciona las categorías para obtener una orientación.'}</span></div>`}).join('')}</section>`}
const AUD_CSV_FIELDS=['nombre','tipo','poblacion','cargo','direccion','equipo','correo','rol_cambio','autoridad','interes_influencia','impacto','segmento','impactos_especificos','historial_cambio','evidencia'];
function downloadAudienceTemplateV22(){let header=AUD_CSV_FIELDS.join(','),example=['Líderes regionales','Grupo','12','Líder','Operaciones','Regional','','Patrocinador','Decisor','Promotor','Alto','','','',''].join(',');let b=new Blob(['\uFEFF'+header+'\r\n'+example],{type:'text/csv;charset=utf-8'}),url=URL.createObjectURL(b),a=document.createElement('a');a.href=url;a.download='HACERLO_plantilla_audiencias_V22.csv';a.click();URL.revokeObjectURL(url)}
let audV22Rows=[];
let audV22ImportInitiative=null;
function audienceImportRecordsV269(data){const normalize=v=>String(v??'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().replace(/[\s/]+/g,'_'),keys=data.headers.map(normalize);if(keys.some(k=>!k)||new Set(keys).size!==keys.length)throw Error('Hay encabezados vacíos o repetidos.');if(!keys.includes('nombre'))throw Error('Falta la columna nombre.');if(!data.rows.length)throw Error('El archivo no tiene registros.');if(data.rows.length>2000)throw Error('Máximo 2.000 registros.');const seen=new Set();return data.rows.map((row,i)=>{const d=Object.fromEntries(keys.map((key,j)=>[key,String(row[data.headers[j]]??'').trim()])),errors=[],name=d.nombre.toLocaleLowerCase('es');if(!d.nombre)errors.push('Nombre vacío');if(seen.has(name))errors.push('Nombre repetido');seen.add(name);if(d.autoridad&&!Object.hasOwn(AUD_AUTH,d.autoridad))errors.push('Autoridad no reconocida');if(d.interes_influencia&&!Object.hasOwn(AUD_POSITION,d.interes_influencia))errors.push('Interés/influencia no reconocido');if(d.poblacion&&!/^\d+$/.test(d.poblacion))errors.push('Población inválida');if(d.tipo&&!['Persona','Grupo'].includes(d.tipo))errors.push('Tipo debe ser Persona o Grupo');if(d.impacto&&!['Alto','Medio','Bajo'].includes(d.impacto))errors.push('Impacto debe ser Alto, Medio o Bajo');return {d,errors,line:i+2};});}
let audExcelSetup=null;
const AUD_IMPORT_LABELS={codigo:'Código de persona',vicepresidencia:'Vicepresidencia',nombre:'Nombre / grupo',tipo:'Tipo: Persona o Grupo',poblacion:'Número de personas',cargo:'Cargo',direccion:'Dirección',equipo:'Equipo',correo:'Correo',celular:'Celular',rol_cambio:'Rol dentro del cambio',autoridad:'Autoridad',interes_influencia:'Interés / influencia',impacto:'Impacto',segmento:'Segmento',audiencia:'Audiencia de destino',impactos_especificos:'Impactos específicos',historial_cambio:'Historial de cambio',evidencia:'Evidencias'};
function audSuggestImportField(header){const k=String(header).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim().replace(/[\s/]+/g,'_'),aliases={codigo_persona:'codigo',id:'codigo',puesto:'cargo',rol_conectados_para_crecer:'audiencia',name:'nombre',nombres:'nombre',nombre_completo:'nombre',nombre_grupo:'nombre',numero_de_personas:'poblacion',rol:'rol_cambio',rol_dentro_del_cambio:'rol_cambio',email:'correo',telefono:'celular',telefono_celular:'celular',movil:'celular',telefono_movil:'celular',numero_de_celular:'celular',whatsapp:'celular',phone:'celular',mobile:'celular',celular_corporativo:'celular',area:'direccion',audiencia_destino:'audiencia',grupo:'audiencia'};return Object.hasOwn(AUD_IMPORT_LABELS,k)?k:Object.hasOwn(aliases,k)?aliases[k]:'';}
async function previewAudienceCSVV22(input){const target=document.getElementById('aud-v22-import'),initiativeId=current().id;audV22Rows=[];audV22ImportInitiative=null;audExcelSetup=null;if(!input.files.length)return;try{const file=input.files[0];if(file.size>10*1024*1024)throw Error('Máximo 10 MB.');if(!/\.(xlsx|csv)$/i.test(file.name))throw Error('Selecciona Excel .xlsx o CSV.');const data=/\.xlsx$/i.test(file.name)?await eeReadXLSX(file):EE.records(EE.parseCSV(await file.text()));if(current().id!==initiativeId||document.getElementById('aud-v22-import')!==target)return;if(!data.rows.length||data.rows.length>10000)throw Error('El archivo debe tener entre 1 y 10.000 filas.');audExcelSetup={data,initiativeId,fileName:file.name,mode:'personas'};target.innerHTML=audImportMappingHTML(data,file.name,current());audRefreshAudienceAssignments();}catch(e){target.textContent='Error: '+e.message;}}
function audImportMappingHTML(data,fileName,x){
 const people=audExcelSetup?.mode!=='audiencias';
 return `<h3>Configurar columnas</h3><label>Qué vas a importar<select onchange="audSetImportMode(this.value)"><option value="personas"${people?' selected':''}>Personas y asignarlas a audiencias</option><option value="audiencias"${!people?' selected':''}>Crear o actualizar audiencias</option></select></label><p>${safe(fileName)} · ${data.rows.length} filas</p>${people?'<p class="muted">Conserva cualquier columna del Excel como campo propio para consultarla y filtrarla.</p>':''}<form onsubmit="audValidateMappedImport(event)" onchange="audInvalidateImportPreview()">${data.headers.map((header,i)=>{
  const detected=audSuggestImportField(header),suggested=!people&&detected==='celular'?'':detected,custom=people&&!suggested,candidates=(x.audiencePersonFields||[]).filter(f=>audFieldLabelKey(f.label)===audFieldLabelKey(header)),matched=candidates.length===1?candidates[0]:null,specific=matched?.scope==='behavior';
  return `<div class="aud-import-column" data-aud-column="${i}"><label>${safe(header)}<select data-aud-map="${i}" onchange="audRefreshAudienceAssignments()"><option value="">No importar</option>${Object.entries(AUD_IMPORT_LABELS).filter(([key])=>people||key!=='celular').map(([key,label])=>`<option value="${key}"${suggested===key?' selected':''}>${label}</option>`).join('')}${people?`<option value="custom:${i}"${custom?' selected':''}>Conservar como campo propio</option>`:''}</select></label>${people?`<div data-aud-extra ${custom?'':'hidden'}><label>Nombre del campo<input data-aud-label value="${safe(matched?.label||header)}" maxlength="160"></label><input type="hidden" data-aud-scope value="${specific?'behavior':'general'}"><input type="hidden" data-aud-behavior value="${safe(specific?matched.behaviorId:'')}"></div>`:''}</div>`;
 }).join('')}<div id="aud-person-assignments"></div><details><summary>Asignación masiva (opcional)</summary><label>Rol dentro del cambio<input name="bulkRole" placeholder="Ej. Usuario, líder, patrocinador"></label><label>Audiencia de destino<select name="bulkAudience"><option value="">Sin asignación común</option>${(x.audiences||[]).filter(a=>!a.parentAudienceId).map(a=>`<option value="${safe(a.id)}">${safe(a.name)}</option>`).join('')}</select></label><label><input type="checkbox" name="overwrite"> Reemplazar también los roles y audiencias que ya vienen en el archivo</label><p class="muted">Por defecto, los valores del archivo tienen prioridad. La audiencia de destino debe existir en esta iniciativa.</p></details><button class="primary">Validar y ver vista previa</button></form><div id="aud-mapped-preview"></div>`;
}
function audInvalidateImportPreview(){audV22Rows=[];audV22ImportInitiative=null;const preview=document.getElementById('aud-mapped-preview');if(preview)preview.textContent='';}
function audBuildMappedImport(data,mapping,bulk,x){const selected=mapping.filter(Boolean);if(new Set(selected).size!==selected.length)throw Error('Cada campo debe asignarse a una sola columna.');if(!selected.includes('nombre'))throw Error('Relaciona una columna con Nombre / grupo.');const rows=data.rows.map(row=>{const record={};mapping.forEach((key,i)=>{if(key)record[key]=String(row[data.headers[i]]??'').trim();});if(bulk.role&&(bulk.overwrite||!record.rol_cambio))record.rol_cambio=bulk.role;if(bulk.audience&&(bulk.overwrite||!record.audiencia))record.audiencia=bulk.audience;return record;});const keys=[...new Set(rows.flatMap(Object.keys))],parsed=audienceImportRecordsV269({headers:keys,rows});for(const row of parsed){if(row.d.audiencia){const dest=(x.audiences||[]).find(a=>a.id===row.d.audiencia||a.name.trim().toLocaleLowerCase('es')===row.d.audiencia.toLocaleLowerCase('es'));if(!dest)row.errors.push('Audiencia de destino no encontrada');else if(dest.name.trim().toLocaleLowerCase('es')===row.d.nombre.toLocaleLowerCase('es'))row.errors.push('La audiencia no puede asignarse a sí misma');else row.d.parent_audience_id=dest.id;}}return parsed;}
function audValidateMappedImport(e){e.preventDefault();const target=document.getElementById('aud-mapped-preview'),st=audExcelSetup;audV22Rows=[];if(!st||st.initiativeId!==current().id)return;try{const fd=new FormData(e.target),mapping=[...e.target.querySelectorAll('[data-aud-map]')].map(el=>{const row=el.closest('[data-aud-column]');return el.value.startsWith('custom:')?{key:el.value,label:row.querySelector('[data-aud-label]').value,scope:row.querySelector('[data-aud-scope]').value,behaviorId:row.querySelector('[data-aud-behavior]').value}:el.value;});const bulk={role:String(fd.get('bulkRole')||'').trim(),audience:String(fd.get('bulkAudience')||''),overwrite:fd.get('overwrite')==='on'},assignments=Object.fromEntries([...e.target.querySelectorAll('[data-person-assignment]')].map(el=>[el.dataset.personAssignment,el.value]));audV22Rows=st.mode==='personas'?audBuildPeopleImport(st.data,mapping,bulk,current(),assignments):audBuildMappedImport(st.data,mapping,bulk,current());audV22ImportInitiative=st.initiativeId;audRenderMappedPreview(target,st.fileName);}catch(err){target.textContent='Error: '+err.message;}}
function audRenderMappedPreview(target,fileName){
 const valid=audV22Rows.filter(r=>!r.errors.length),people=audExcelSetup?.mode==='personas',hasFields=audV22Rows.some(r=>r.customFields?.length);
 target.innerHTML=`<p>${safe(fileName)} · ${valid.length} filas válidas · ${audV22Rows.length-valid.length} con errores</p><details><summary>Vista previa de ${people?'personas':'audiencias'}</summary><div style="max-height:300px;overflow:auto"><table><thead><tr><th>Fila</th><th>Nombre</th><th>Rol</th><th>Audiencia de destino</th>${hasFields?'<th>Campos y estados</th>':''}<th>Resultado</th></tr></thead><tbody>${audV22Rows.slice(0,100).map(r=>`<tr><td>${r.line}</td><td>${safe(r.d.nombre||r.d.codigo)}</td><td>${safe(r.d.rol_cambio||'')}</td><td>${safe((current().audiences||[]).find(a=>a.id===r.d.parent_audience_id)?.name||'')}</td>${hasFields?`<td>${(r.customFields||[]).map(f=>`<p><b>${safe(f.label)}:</b> ${safe(f.value||'Sin dato')}<br><small>${safe(f.scope==='behavior'?'Por comportamiento · '+audBehaviorName(current().behaviors.find(b=>b.id===f.behaviorId)):'Dato del Excel')}</small></p>`).join('')}</td>`:''}<td>${r.errors.length?safe(r.errors.join(', ')):'Válida'}</td></tr>`).join('')}</tbody></table></div>${audV22Rows.length>100?'<small>Vista previa: primeras 100 filas. Se validaron todas las filas.</small>':''}</details>${audV22Rows.filter(r=>r.errors.length).slice(0,10).map(r=>`<p class="notice">Fila ${r.line}: ${safe(r.errors.join(', '))}</p>`).join('')}<label>Duplicados por ${people?'código de persona':'nombre'}<select id="aud-v22-mode" onchange="audRefreshImportMode()"><option value="skip">Omitir existentes</option><option value="update">Actualizar existentes</option><option value="delta">Importar solo cambios</option></select></label><small class="muted" id="aud-v22-mode-note"></small><p id="aud-v22-mode-summary" role="status"></p><button type="button" class="primary" id="aud-v22-commit" ${valid.length?'':'disabled'} onclick="commitAudienceCSVV22()">Importar ${valid.length} ${people?'personas':'audiencias'} válidas</button>`;
 audRefreshImportMode();
}

const AUD_AUDIENCE_IMPORT_MAP={nombre:'name',tipo:'kind',poblacion:'population',cargo:'job',direccion:'direction',equipo:'team',correo:'email',rol_cambio:'changeRole',autoridad:'authority',interes_influencia:'position',impacto:'impact',segmento:'segment',impactos_especificos:'specificImpact',historial_cambio:'changeHistory',evidencia:'classificationEvidence',parent_audience_id:'parentAudienceId'};
function audImportKey(value){return String(value??'').trim().toLocaleLowerCase('es');}
function audImportMode(){const mode=document.getElementById('aud-v22-mode')?.value;return ['skip','update','delta'].includes(mode)?mode:'skip';}
function audImportIndex(x,people){const records=new Map();for(const record of (people?x.audiencePeople||[]:x.audiences||[])){const key=audImportKey(people?record.code:record.name);if(!records.has(key))records.set(key,record);}return records;}
function audImportChanged(old,value){return String(value??'').trim()!==''&&String(old??'')!==String(value??'');}
function audMappedImportPatch(record,row,map,mode,people=false){
 return Object.fromEntries(Object.entries(map).filter(([from,to])=>{
  if(row.d[from]===undefined)return false;
  if(people&&record&&from==='parent_audience_id'&&row.inferredAudience)return false;
  if(!record||mode!=='delta')return true;
  if(people&&from==='codigo')return false; // el código identifica, no se cambia por mayúsculas.
  if(people&&from==='rol_cambio'&&row.inferredRole&&record.changeRole)return false;
  return audImportChanged(record[to],row.d[from]);
 }).map(([from,to])=>[to,row.d[from]]));
}
function audPeopleImportPatch(x,record,row,mode){
 const standard=audMappedImportPatch(record,row,AUD_PERSON_IMPORT_MAP,mode,true);
 const custom=(row.customFields||[]).filter(f=>{
  if(!record||mode!=='delta')return true;
  const definition=audExistingField(x,f);
  return audImportChanged(definition?record.customFields?.[definition.id]:undefined,f.value);
 });
 return {standard,custom};
}
function audImportPlan(x,rows,people,mode){
 const index=audImportIndex(x,people),plan=[];
 for(const row of rows){
  if(row.errors.length)continue;
  const record=index.get(audImportKey(people?row.d.codigo:row.d.nombre));
  if(record&&mode==='skip'){plan.push({row,record,kind:'skip'});continue;}
  const patch=people?audPeopleImportPatch(x,record,row,mode):{standard:audMappedImportPatch(record,row,AUD_AUDIENCE_IMPORT_MAP,mode),custom:[]};
  const changed=Object.keys(patch.standard).length>0||patch.custom.length>0;
  plan.push({row,record,patch,kind:!record?'add':mode==='delta'&&!changed?'skip':'update'});
 }
 return plan;
}
function audImportCounts(plan){return {added:plan.filter(item=>item.kind==='add').length,updated:plan.filter(item=>item.kind==='update').length,skipped:plan.filter(item=>item.kind==='skip').length};}
function audRefreshImportMode(){
 const mode=audImportMode(),people=audExcelSetup?.mode==='personas',plan=audImportPlan(current(),audV22Rows,people,mode),{added,updated,skipped}=audImportCounts(plan),total=added+updated;
 const note=document.getElementById('aud-v22-mode-note'),summary=document.getElementById('aud-v22-mode-summary'),button=document.getElementById('aud-v22-commit');
 if(note)note.textContent={skip:'Importa solo los registros nuevos; conserva los existentes.',update:'Actualiza los campos del archivo, incluso si están vacíos.',delta:'Agrega registros nuevos y modifica solo valores diferentes. Las celdas vacías conservan los datos guardados.'}[mode];
 if(summary)summary.textContent=added+' nuevas · '+updated+' para actualizar · '+skipped+(mode==='delta'?' sin cambios':' omitidas');
 if(button){button.disabled=!total;button.textContent=total?'Importar '+total+(people?' personas':' audiencias'):'Sin registros nuevos o cambios para importar';}
}
function commitAudienceCSVV22(){
 if(audExcelSetup?.mode==='personas')return audCommitPeopleImport();
 const x=current();if(audV22ImportInitiative!==x.id){audV22Rows=[];return alert('Vuelve a cargar el archivo en esta iniciativa.');}
 const mode=audImportMode(),plan=audImportPlan(x,audV22Rows,false,mode),{added,updated,skipped}=audImportCounts(plan);
 for(const item of plan){if(item.kind==='skip')continue;const record=item.record||{id:'aud-'+crypto.randomUUID()};Object.assign(record,item.patch.standard);if(item.kind==='add')x.audiences.push(record);}
 audV22Rows=[];audExcelSetup=null;if(added||updated)save();alert(`Importadas: ${added} nuevas, ${updated} actualizadas, ${skipped} omitidas.`);render();
}

function audienceRegistration(x){const html=audienceRegistrationBase(x),start=html.indexOf('<form'),end=html.indexOf('</form>',start)+7,i=html.indexOf('<p class="muted">Carga tu archivo'),j=html.indexOf('<h3>Audiencias',i),list=html.slice(html.indexOf('</h3>',j)+5,html.lastIndexOf('</section>'));return `<section class="panel aud-setup"><h2>Gestionar audiencias</h2><details id="aud-audience-editor" data-aud-editor-initiative="${safe(x.id)}" data-aud-editor-id="${safe(audienceEditing??'')}" ${audQuickCreateOpen?'open':''} ontoggle="audRememberAudienceEditor(this)"><summary class="secondary" onclick="audAudienceEditorToggle(this)">${audienceEditing?'Editar audiencia':'＋ Crear audiencia'}</summary>${html.slice(start,end)}</details><details><summary class="secondary">↑ Importar Excel</summary>${html.slice(i,j)}</details><details><summary class="secondary">Ver audiencias · ${x.audiences.length}</summary>${list}</details></section>`+audGroupPanel(x)+audPeoplePanel(x);}

function audSetImportMode(mode){if(!audExcelSetup)return;audExcelSetup.mode=mode==='audiencias'?'audiencias':'personas';audV22Rows=[];document.getElementById('aud-v22-import').innerHTML=audImportMappingHTML(audExcelSetup.data,audExcelSetup.fileName,current());audRefreshAudienceAssignments();}
function audRefreshAudienceAssignments(){
 const st=audExcelSetup,target=document.getElementById('aud-person-assignments');if(!st||!target)return;
 audInvalidateImportPreview();
 document.querySelectorAll('[data-aud-column]').forEach(row=>{const extra=row.querySelector('[data-aud-extra]');if(extra)extra.hidden=!row.querySelector('[data-aud-map]').value.startsWith('custom:');});
 const previous=Object.fromEntries([...target.querySelectorAll('[data-person-assignment]')].map(el=>[el.dataset.personAssignment,el.value]));
 const el=[...document.querySelectorAll('[data-aud-map]')].find(el=>el.value==='audiencia');if(!el||st.mode!=='personas'){target.innerHTML='';return;}
 const header=st.data.headers[Number(el.dataset.audMap)],values=[...new Set(st.data.rows.map(r=>String(r[header]??'').trim()).filter(Boolean))],audiences=current().audiences||[];
 target.innerHTML=`<details open><summary>Relacionar roles del Excel con audiencias</summary>${values.map(value=>{const found=audiences.find(a=>a.name.trim().toLocaleLowerCase('es')===value.toLocaleLowerCase('es')||a.id===value),id=Object.hasOwn(previous,value)?previous[value]:found?.id;return `<label>${safe(value)}<select data-person-assignment="${safe(value)}"><option value="">Selecciona una audiencia existente</option>${audiences.map(a=>`<option value="${safe(a.id)}"${id===a.id?' selected':''}>${safe(a.name)}</option>`).join('')}</select></label>`;}).join('')}</details>`;
}
function audFieldLabelKey(label){return String(label||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLocaleLowerCase('es').replace(/\s+/g,' ');}
function audFieldIdentity(field){return JSON.stringify([audFieldLabelKey(field.label),field.scope,field.scope==='behavior'?field.behaviorId:'']);}
function audValidatePersonField(x,field){
 const label=String(field.label||'').trim(),scope=field.scope||'general',behaviorId=scope==='behavior'?String(field.behaviorId||''):'';
 if(!label||label.length>160)throw Error('Indica un nombre de campo de hasta 160 caracteres.');
 if(!['general','behavior'].includes(scope))throw Error('Selecciona un alcance válido.');
 if(scope==='behavior'&&!(x.behaviors||[]).some(b=>b.id===behaviorId))throw Error('Selecciona un comportamiento vigente para «'+label+'».');
 const result={label,scope,behaviorId};
 if(field.type!==undefined&&field.type!==''){
  const type=String(field.type);
  if(!['text','number','date','choice'].includes(type))throw Error('Selecciona un tipo de dato válido.');
  result.type=type;
  if(type==='choice'){
   const options=[...new Set((Array.isArray(field.options)?field.options:String(field.options||'').split(/\r?\n/)).map(v=>String(v).trim()).filter(Boolean))];
   if(!options.length||options.length>60||options.some(v=>v.length>120))throw Error('Registra entre 1 y 60 opciones, de máximo 120 caracteres, una por línea.');
   result.options=options;
  }
 }
 return result;
}
function audCustomValue(field,raw){
 const value=String(raw??'').trim();if(!value)return '';
 if(field.type==='number'){
  const normalized=/^[+-]?\d+,\d+$/.test(value)?value.replace(',','.'):value;
  if(!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(normalized)||!Number.isFinite(Number(normalized)))throw Error('«'+field.label+'» debe ser un número válido.');
  return String(Number(normalized));
 }
 if(field.type==='date'){
  const latin=value.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/),iso=latin?latin[3]+'-'+latin[2].padStart(2,'0')+'-'+latin[1].padStart(2,'0'):value;
  const parsed=/^\d{4}-\d{2}-\d{2}$/.test(iso)?new Date(iso+'T00:00:00Z'):null;
  if(!parsed||!Number.isFinite(parsed.getTime())||parsed.toISOString().slice(0,10)!==iso)throw Error('«'+field.label+'» debe ser una fecha válida (AAAA-MM-DD o DD/MM/AAAA).');
  return iso;
 }
 if(field.type==='choice'&&Array.isArray(field.options)){
  const option=field.options.find(v=>v===value)||field.options.find(v=>v.toLocaleLowerCase('es')===value.toLocaleLowerCase('es'));
  if(option===undefined)throw Error('«'+field.label+'»: selecciona una de las opciones definidas.');
  return option;
 }
 return value;
}
function audExistingField(x,definition){return (x.audiencePersonFields||[]).find(f=>audFieldIdentity(f)===audFieldIdentity(definition));}
function audBuildPeopleImport(data,mapping,bulk,x,assignments={}){
 const fields=mapping.map(m=>typeof m==='string'?{key:m}:m||{key:''}),selected=fields.filter(m=>m.key),standard=selected.filter(m=>!m.key.startsWith('custom:')).map(m=>m.key);
 if(new Set(standard).size!==standard.length)throw Error('Cada campo debe usarse una sola vez.');
 if(!standard.includes('codigo'))throw Error('Relaciona la columna Código de persona.');
 const extra=fields.map((m,i)=>m.key.startsWith('custom:')?{...audValidatePersonField(x,m),sourceHeader:String(data.headers[i]||'').trim()}:null),identities=extra.filter(Boolean).map(audFieldIdentity);
 if(new Set(identities).size!==identities.length)throw Error('Hay campos propios repetidos con el mismo nombre y alcance.');
 const sourceColumns=fields.map((m,i)=>({field:m.key,label:String(data.headers[i]||'').trim()})).filter(c=>c.field&&!c.field.startsWith('custom:'));
 const seen=new Set(),existingByCode=audImportIndex(x,true);return data.rows.map((row,i)=>{
  const d={},customFields=[];fields.forEach((field,j)=>{const value=String(row[data.headers[j]]??'').trim();if(extra[j])customFields.push({...extra[j],value});else if(field.key)d[field.key]=value;});
  const errors=[],key=String(d.codigo||'').toLocaleLowerCase('es');if(!key)errors.push('Código vacío');if(d.celular!==undefined){const phone=audContactPhone(d.celular);if(phone===null)errors.push('Celular inválido: incluye código de país si no es colombiano');else d.celular=phone?'+'+phone:'';}if(seen.has(key))errors.push('Código repetido en el archivo');seen.add(key);
  if(bulk.role&&(bulk.overwrite||!d.rol_cambio))d.rol_cambio=bulk.role;
  const fileAudience=d.audiencia||'',inferredRole=!!(fileAudience&&!d.rol_cambio);if(inferredRole)d.rol_cambio=fileAudience;
  const existing=existingByCode.get(key),explicitDestination=bulk.audience&&(bulk.overwrite||!fileAudience)?bulk.audience:(assignments[fileAudience]||fileAudience),inferredAudience=!explicitDestination&&!!existing?.audienceId,destination=explicitDestination||existing?.audienceId||'',audience=(x.audiences||[]).find(a=>String(a.id)===String(destination)||a.name.trim().toLocaleLowerCase('es')===String(destination).toLocaleLowerCase('es'));
  if(!audience)errors.push('Selecciona una audiencia de destino');else d.parent_audience_id=audience.id;
  for(const f of customFields)if(f.value&&f.scope==='behavior'&&audience&&!audApplicable((x.behaviors||[]).find(b=>b.id===f.behaviorId),{audienceId:audience.id}))errors.push('El comportamiento de «'+f.label+'» no aplica a esta audiencia');
  for(const f of customFields){try{f.value=audCustomValue(audExistingField(x,f)||f,f.value);}catch(err){errors.push(err.message);}}
  return {d,customFields,sourceColumns,inferredRole,inferredAudience,errors,line:i+2};
 });
}
const AUD_PERSON_IMPORT_MAP={codigo:'code',nombre:'name',tipo:'kind',poblacion:'population',cargo:'job',vicepresidencia:'vicepresidency',direccion:'direction',equipo:'team',correo:'email',celular:'phone',rol_cambio:'changeRole',parent_audience_id:'audienceId',segmento:'segment',autoridad:'authority',interes_influencia:'position',impacto:'impact',evidencia:'classificationEvidence',impactos_especificos:'specificImpact',historial_cambio:'changeHistory'};
function audEnsurePersonField(x,definition){
 const field=audValidatePersonField(x,definition);x.audiencePersonFields ||= [];
 let found=x.audiencePersonFields.find(f=>audFieldIdentity(f)===audFieldIdentity(field));
 if(!found){found={id:'field-'+crypto.randomUUID(),...field};x.audiencePersonFields.push(found);}return found;
}
function audRememberImportedColumn(x,key,label,sourceHeader=label){
 x.audiencePersonImportColumns ||= [];
 const column={key,label,sourceHeader},previous=x.audiencePersonImportColumns.find(c=>c.key===key);
 if(previous)Object.assign(previous,column);else x.audiencePersonImportColumns.push(column);
}
function audCommitPeopleImport(){
 const x=current(),st=audExcelSetup;if(!st||st.initiativeId!==x.id||audV22ImportInitiative!==x.id)return alert('Vuelve a cargar el archivo en esta iniciativa.');
 const mode=audImportMode(),valid=audV22Rows.filter(r=>!r.errors.length);
 try{for(const {d,customFields=[]} of valid){if(!x.audiences.some(a=>a.id===d.parent_audience_id))throw Error('La audiencia de destino ya no existe. Vuelve a validar.');for(const f of customFields){audValidatePersonField(x,f);f.value=audCustomValue(audExistingField(x,f)||f,f.value);if(f.value&&f.scope==='behavior'&&!audApplicable(x.behaviors.find(b=>b.id===f.behaviorId),{audienceId:d.parent_audience_id}))throw Error('El alcance del comportamiento cambió. Vuelve a validar.');}}}catch(err){return alert(err.message);}
 const plan=audImportPlan(x,valid,true,mode),{added,updated,skipped}=audImportCounts(plan);
 if(added)x.audiencePeople ||= [];
 for(const {row,record,patch,kind} of plan){
  if(kind==='skip')continue;
  const person=record||{id:'person-'+crypto.randomUUID(),code:row.d.codigo,createdAt:new Date().toISOString()};
  Object.assign(person,patch.standard);
  if(kind==='add')x.audiencePeople.push(person);
  for(const c of row.sourceColumns||[]){const property=AUD_PERSON_IMPORT_MAP[c.field]||(c.field==='audiencia'&&!row.sourceColumns.some(col=>col.field==='rol_cambio')?'changeRole':'');if(property&&(kind==='add'||mode!=='delta'||Object.hasOwn(patch.standard,property)))audRememberImportedColumn(x,'person:'+property,c.label);}
  for(const f of patch.custom){const definition=audEnsurePersonField(x,f);person.customFields ||= {};person.customFields[definition.id]=f.value;audRememberImportedColumn(x,'custom:'+definition.id,definition.label,f.sourceHeader||definition.label);}
  person.updatedAt=new Date().toISOString();
 }
 audV22Rows=[];audV22ImportInitiative=null;audExcelSetup=null;audFilterRows=[];if(added||updated)save();alert(`Personas importadas: ${added} nuevas, ${updated} actualizadas, ${skipped} omitidas${mode==='delta'?' por no tener cambios':''}.`);render();
}
// V2.6.13: valoración individual, selección masiva y distribución filtrada.
let audPeopleExpanded=false;
let audPersonFilters={audienceId:'',team:'',direction:'',search:''},audPersonSelection=new Set(),audPersonEditing=null,audPeoplePage=0;
let audDataFieldKey='',audFilterRows=[],audViewOptionsOpen=false;
let audColumnsOpen=false;
function audPersonDataFields(x){
 const standard=Object.entries(AUD_PERSON_IMPORT_MAP).filter(([key])=>key!=='parent_audience_id').map(([key,property])=>({key:'person:'+property,label:AUD_IMPORT_LABELS[key],scope:'general',property}));
 const labels=new Map((x.audiencePersonImportColumns||[]).map(c=>[c.key,c.label]));
 return standard.concat((x.audiencePersonFields||[]).map(f=>({...f,key:'custom:'+f.id}))).map(f=>({...f,label:labels.get(f.key)||f.label}));
}
// Columns are a view of the existing person fields, not a second data model.
const AUD_FIXED_COLUMN_PROPERTIES=new Set(['name','vicepresidency','direction','job']);
function audColumnChoices(x){return audPersonDataFields(x).filter(f=>!AUD_FIXED_COLUMN_PROPERTIES.has(f.property));}
function audVisibleColumnKeys(x){const valid=new Set(audColumnChoices(x).map(f=>f.key));return [...new Set((Array.isArray(x.audiencePersonVisibleColumnsV1)?x.audiencePersonVisibleColumnsV1:[]).filter(key=>valid.has(key)))];}
function audVisibleColumns(x){
 const fields=audColumnChoices(x),current=audPeopleView==='data'?audCurrentDataField(x)?.key:audPeopleView==='position'?'person:position':audPeopleView==='authority'?'person:authority':'';
 return audVisibleColumnKeys(x).filter(key=>key!==current).map(key=>fields.find(f=>f.key===key));
}
function audColumnToggle(key,show){
 const x=current();if(!audColumnChoices(x).some(f=>f.key===key))return;
 const keys=new Set(audVisibleColumnKeys(x));if(show)keys.add(key);else keys.delete(key);
 x.audiencePersonVisibleColumnsV1=[...keys];audColumnsOpen=true;audPeopleExpanded=true;save();audUIRender();
}
function audColumnTypeChange(select){
 const choices=select.form?.querySelector('[data-aud-choice-options]');if(choices){choices.hidden=select.value!=='choice';choices.querySelector('textarea').required=select.value==='choice';}
}
function audColumnPanel(x){
 const choices=audColumnChoices(x),visible=new Set(audVisibleColumnKeys(x));
 return `<details class="aud-column-panel" ${audColumnsOpen?'open':''} ontoggle="audColumnsOpen=this.open"><summary>＋ Campos y columnas${visible.size?' · '+visible.size+' adicionales':''}</summary><div class="aud-column-body">
 <form class="aud-column-form" onsubmit="audCreateColumn(event)">
 <label>Nombre del campo<input name="label" required maxlength="160" placeholder="Ej. Sede"></label>
 <label>Tipo de dato<select name="type" onchange="audColumnTypeChange(this)"><option value="text">Texto</option><option value="number">Número</option><option value="date">Fecha</option><option value="choice">Lista de opciones</option></select></label>
 <label data-aud-choice-options hidden>Opciones (una por línea)<textarea name="options" rows="3" placeholder="Opción 1&#10;Opción 2"></textarea></label>
 <label class="aud-column-check"><input type="checkbox" name="showColumn" checked> Mostrar en la tabla</label>
 <button type="submit" class="secondary">Crear campo</button></form>
 <details class="aud-column-existing"><summary>Columnas disponibles</summary><div class="aud-column-checks">${choices.map(f=>`<label class="aud-column-check"><input type="checkbox" value="${safe(f.key)}" ${visible.has(f.key)?'checked':''} onchange="audColumnToggle(this.value,this.checked)"><span>${safe(audDataFieldLabel(x,f))}</span></label>`).join('')}</div></details></div></details>`;
}
function audCreateColumn(e){
 e.preventDefault();const x=current(),fd=new FormData(e.target);
 try{
  const definition=audValidatePersonField(x,{label:fd.get('label'),scope:'general',type:fd.get('type'),options:fd.get('options')});
  const labelKey=audFieldLabelKey(definition.label);
  if(['persona','audiencia','adopcion','ficha'].includes(labelKey)||audPersonDataFields(x).some(f=>audFieldLabelKey(f.label)===labelKey&&f.scope==='general'))throw Error('Ya existe un campo con ese nombre. Puedes mostrarlo desde Columnas disponibles.');
  const field=audEnsurePersonField(x,definition);
  if(fd.get('showColumn'))x.audiencePersonVisibleColumnsV1=[...new Set([...audVisibleColumnKeys(x),'custom:'+field.id])];
  audColumnsOpen=true;audPeopleExpanded=true;save();audUIRender();
 }catch(err){alert(err.message);}
}
function audCustomInput(f,value,bulk){
 const name=safe(f.id),placeholder=bulk?'Vacío: conservar el valor actual':'Sin dato';
 if(f.type==='choice'&&Array.isArray(f.options)){
  return `<select name="${name}"><option value="">${bulk?'No modificar':'Sin dato'}</option>${f.options.map(option=>`<option value="${safe(option)}" ${value===option?'selected':''}>${safe(option)}</option>`).join('')}${value&&!f.options.includes(value)?`<option value="${safe(value)}" selected>${safe(value)} (valor anterior)</option>`:''}</select>`;
 }
 const type=f.type==='number'?'number':f.type==='date'?'date':'text';
 return `<input name="${name}" type="${type}" ${type==='number'?'step="any"':''} value="${safe(value)}" placeholder="${placeholder}">`;
}
function audEditColumnCell(personId,fieldId){
 audPersonEdit(personId);
 const section=document.querySelector('#aud-person-drawer [data-aud-own-fields]');
 if(section){section.open=true;Array.from(section.querySelectorAll('[name]')).find(el=>el.name===fieldId)?.focus();}
}
function audColumnCell(x,p,f){
 if(!audDataFieldApplies(x,p,f))return '<span class="muted">No aplica</span>';
 const value=audDataFieldValue(p,f);
 if(f.id)return `<button type="button" class="aud-column-cell-link" aria-label="Editar ${safe(f.label)} de ${safe(p.name||p.code)}" onclick="audEditColumnCell(${audArgs(p.id)},${audArgs(f.id)})">${value?safe(value):'<span class="muted">—</span>'}</button>`;
 return value?safe(value):'<span class="muted">—</span>';
}
function audAvailableDataFields(x){const imported=new Set((x.audiencePersonImportColumns||[]).map(c=>c.key));return audPersonDataFields(x).filter(f=>f.id||imported.has(f.key)||(x.audiencePeople||[]).some(p=>audDataFieldApplies(x,p,f)&&audDataFieldValue(p,f)!==''));}
function audDataFieldLabel(x,f){return f.scope==='behavior'?f.label+' · '+audBehaviorName((x.behaviors||[]).find(b=>b.id===f.behaviorId)):f.label;}
function audDataFieldApplies(x,p,f){return f.scope!=='behavior'||audApplicable((x.behaviors||[]).find(b=>b.id===f.behaviorId),p);}
function audDataFieldValue(p,f){return String(f.property?p[f.property]??'':p.customFields?.[f.id]??'');}
function audDataFieldToken(x,p,f){return !audDataFieldApplies(x,p,f)?JSON.stringify(['notApplicable']):audDataFieldValue(p,f)===''?JSON.stringify(['missing']):JSON.stringify(['value',audDataFieldValue(p,f)]);}
function audDataFilterOptions(x,f){
 const values=[...new Set((x.audiencePeople||[]).filter(p=>audDataFieldApplies(x,p,f)).map(p=>audDataFieldValue(p,f)).filter(v=>v!==''))].sort((a,b)=>a.localeCompare(b,'es',{numeric:true}));
 return values.map(v=>[JSON.stringify(['value',v]),v]).concat([[JSON.stringify(['missing']),'Sin dato']],f.scope==='behavior'?[[JSON.stringify(['notApplicable']),'No aplica']]:[]);
}
function audDataFieldOptions(x,selected='',fields=audAvailableDataFields(x)){
 return [['general','Datos de la persona'],['behavior','Campos vinculados a comportamientos']].map(([scope,label])=>`<optgroup label="${label}">${fields.filter(f=>f.scope===scope).map(f=>`<option value="${safe(f.key)}" ${f.key===selected?'selected':''}>${safe(audDataFieldLabel(x,f))}</option>`).join('')}</optgroup>`).join('');
}
function audCurrentDataField(x){const fields=audPersonDataFields(x);if(!fields.some(f=>f.key===audDataFieldKey))audDataFieldKey=fields.find(f=>f.id)?.key||fields[0]?.key||'';return fields.find(f=>f.key===audDataFieldKey);}
function audDataFieldPicker(x){
 audCurrentDataField(x);
 return `<label>Campo o estado<select id="aud-data-view-field" onchange="audDataFieldKey=this.value;audPeoplePage=0;audUIRender()">${audDataFieldOptions(x,audDataFieldKey)}</select></label>`;
}
function audDataCell(x,p){const f=audCurrentDataField(x);return !f?'Sin dato':!audDataFieldApplies(x,p,f)?'<span class="muted">No aplica</span>':safe(audDataFieldValue(p,f)||'Sin dato');}
function audDataValueFilter(x){const f=audCurrentDataField(x);return f?audFilterSelect(f.key,'Filtrar por valor o estado',audDataFilterOptions(x,f)):'';}
const AUD_ORG_FIELDS={vicepresidency:'Vicepresidencia',direction:'Dirección',job:'Cargo'};
function audSimpleFilterFields(x){
 const org=Object.keys(AUD_ORG_FIELDS).map(property=>({key:'person:'+property,property,label:AUD_ORG_FIELDS[property],scope:'general'}));
 const data=[...org,...audAvailableDataFields(x).filter(f=>!Object.hasOwn(AUD_ORG_FIELDS,f.property))].map(f=>({...f,group:'Datos de la lista'}));
 const tracking=[...(audGroups(x).length?[{key:'groupId',label:'Grupo de audiencia'}]:[]),{key:'adoptionState',label:'Estado de adopción'},{key:'position',label:'Posicionamiento'},{key:'authority',label:'Capacidad de incidencia'},{key:'impact',label:'Impacto'},{key:'quadrant',label:'Cuadrante'}];
 return data.concat(tracking.filter(f=>!data.some(d=>d.property===f.key)||audPersonFilters[f.key]).map(f=>({...f,group:'Seguimiento'})));
}
function audSimpleFilterOptions(x,field){
 if(field.key==='groupId')return audGroups(x).map(g=>[String(g.id),audGroupLabel(x,g)]);
 if(field.key.startsWith('person:')||field.key.startsWith('custom:'))return audDataFilterOptions(x,field);
 if(field.key==='adoptionState')return Object.entries(AUD_ADOPTION_STAGES).map(([k,v])=>[k,v.label]).concat(audBehaviorId===AUD_GENERAL_ADOPTION?[]:[['notApplicable','No aplica']]);
 if(field.key==='quadrant')return [['Q1','Colaborar'],['Q2','Consultar'],['Q3','Informar'],['Q4','Involucrar'],['unclassified','Sin clasificar']];
 const values=field.key==='authority'?Object.keys(AUD_AUTH):field.key==='position'?Object.keys(AUD_POSITION):['Alto','Medio','Bajo'];
 return values.map(v=>[v,v]).concat([['unclassified','Sin clasificar']]);
}
function audSyncFilterRows(x){
 const fields=audSimpleFilterFields(x),keys=new Set(fields.map(f=>f.key));
 audFilterRows=audFilterRows.map(key=>keys.has(key)?key:'');
 if(!audFilterRows.length){const active=Object.entries(audPersonFilters).find(([key,value])=>value&&keys.has(key))?.[0],preferred=['person:vicepresidency','person:direction','person:job','person:team','person:changeRole'];audFilterRows=[active||preferred.find(key=>keys.has(key))||fields.find(f=>f.id)?.key||'adoptionState'];}
 for(const [key,value] of Object.entries(audPersonFilters))if(value&&keys.has(key)&&!audFilterRows.includes(key))audFilterRows.push(key);
 return fields;
}
function audChangeFilterField(index,key){
 if(!Number.isInteger(index)||index<0||index>=audFilterRows.length)return;
 if(key&&!audSimpleFilterFields(current()).some(f=>f.key===key))return;
 if(key&&audFilterRows.some((v,i)=>i!==index&&v===key))return;
 const previous=audFilterRows[index];if(previous!==key){delete audPersonFilters[previous];audFilterRows[index]=key;audPeoplePage=0;}audUIRender();
}
function audAddFilterRow(){const fields=audSyncFilterRows(current());if(audFilterRows.includes('')||!fields.some(f=>!audFilterRows.includes(f.key)))return;audFilterRows.push('');audUIRender();}
function audRemoveFilterRow(index){const key=audFilterRows[index];if(key)delete audPersonFilters[key];audFilterRows.splice(index,1);if(!audFilterRows.length)audFilterRows=[''];audPeoplePage=0;audUIRender();}
function audAddDataFilter(key){if(!audSimpleFilterFields(current()).some(f=>f.key===key))return;audSyncFilterRows(current());if(!audFilterRows.includes(key)){const empty=audFilterRows.indexOf('');if(empty>=0)audFilterRows[empty]=key;else audFilterRows.push(key);}audUIRender();}
function audRemoveDataFilter(key){const index=audFilterRows.indexOf(key);if(index>=0)audRemoveFilterRow(index);else{delete audPersonFilters[key];audUIRender();}}
function audDataFiltersHTML(x){
 const fields=audSyncFilterRows(x),active=Object.values(audPersonFilters).some(Boolean),canAdd=!audFilterRows.includes('')&&fields.some(f=>!audFilterRows.includes(f.key));
 const options=selected=>['Datos de la lista','Seguimiento'].map(group=>{const list=fields.filter(f=>f.group===group&&(f.key===selected||!audFilterRows.includes(f.key)));return list.length?`<optgroup label="${group}">${list.map(f=>`<option value="${safe(f.key)}" ${f.key===selected?'selected':''}>${safe(f.group==='Datos de la lista'?audDataFieldLabel(x,f):f.label)}</option>`).join('')}</optgroup>`:'';}).join('');
 return `<section class="aud-list-data-filters aud-simple-filters" aria-label="Filtrar lista">${audFilterRows.map((key,index)=>{const field=fields.find(f=>f.key===key);return `<div class="aud-simple-filter-row"><label>Campo<select aria-label="Campo del filtro ${index+1}" onchange="audChangeFilterField(${index},this.value)"><option value="">Selecciona un campo de tu lista</option>${options(key)}</select></label>${field?audFilterSelect(field.key,'Valores',audSimpleFilterOptions(x,field)):'<label>Valores<select disabled><option>Elige un campo</option></select></label>'}${audFilterRows.length>1||audPersonFilters[key]?`<button type="button" class="secondary aud-filter-remove" aria-label="Quitar filtro ${index+1}" onclick="audRemoveFilterRow(${index})">×</button>`:''}</div>`;}).join('')}<div class="aud-filter-actions">${canAdd?'<button type="button" class="aud-filter-link" onclick="audAddFilterRow()">＋ Agregar filtro</button>':''}${active?'<button type="button" class="aud-filter-link" onclick="audClearPeopleFilters()">Limpiar filtros</button>':''}</div></section>`;
}
function audPersonDataHTML(x,p,bulk){
 const fields=(x.audiencePersonFields||[]).map(f=>({...f,key:'custom:'+f.id})).filter(f=>bulk||audDataFieldApplies(x,p,f));
 return `<details class="aud-drawer-section" data-aud-own-fields><summary>Datos y estados propios · ${fields.length}</summary><p class="muted">Edita los datos de tu archivo o agrega un campo con el nombre y valor que necesites.</p>${fields.length?`<form onsubmit="audSavePersonData(event,${bulk})">${fields.map(f=>`<label>${safe(audDataFieldLabel(x,f))}${audCustomInput(f,bulk?'':audDataFieldValue(p,f),bulk)}</label>`).join('')}${bulk?'<p class="muted">Los valores específicos se aplican solo a las personas a las que corresponde el comportamiento. Los campos vacíos conservan el valor actual.</p>':''}<button class="primary">Guardar datos y estados</button></form>`:''}<details><summary>＋ Agregar campo o estado</summary><form onsubmit="audCreatePersonData(event,${bulk})"><label>Nombre del campo<input name="label" required maxlength="160" placeholder="Ej. Estado de participación"></label><label>Valor o estado<input name="value" required placeholder="Ej. Activo, pendiente, completado…"></label><button class="secondary">Agregar y guardar</button></form></details></details>`;
}
function audSavePersonData(e,bulk){
 e.preventDefault();const x=current(),data=new FormData(e.target),ids=bulk?new Set(audPersonSelection):new Set([audPersonEditing]);let count=0,changes=[];
 try{
  for(const f of x.audiencePersonFields||[]){const raw=data.get(f.id);if(raw===null)continue;const value=audCustomValue(f,raw);if(bulk&&!value)continue;changes.push({f,value});}
 }catch(err){return alert(err.message);}
 for(const p of x.audiencePeople||[]){if(!ids.has(p.id))continue;let changed=false;for(const {f,value} of changes){if(!audDataFieldApplies(x,p,f))continue;p.customFields ||= {};p.customFields[f.id]=value;changed=true;}if(changed){p.updatedAt=new Date().toISOString();count++;}}
 save();audUIRender();const note=document.getElementById('aud-drawer-message');if(note)note.textContent=`Datos guardados en ${count} persona(s).`;
}
function audCreatePersonData(e,bulk){
 e.preventDefault();const x=current(),data=Object.fromEntries(new FormData(e.target)),ids=bulk?new Set(audPersonSelection):new Set([audPersonEditing]);
 try{const definition=audValidatePersonField(x,{label:data.label,scope:'general'}),value=audCustomValue(audExistingField(x,definition)||definition,data.value);if(!value)throw Error('Indica un valor o estado.');const people=(x.audiencePeople||[]).filter(p=>ids.has(p.id)&&audDataFieldApplies(x,p,definition));if(!people.length)throw Error('El comportamiento no aplica a las personas seleccionadas.');const field=audEnsurePersonField(x,definition);for(const p of people){p.customFields ||= {};p.customFields[field.id]=value;p.updatedAt=new Date().toISOString();}save();audUIRender();const note=document.getElementById('aud-drawer-message');if(note)note.textContent=`${field.label} guardado en ${people.length} persona(s).`;}catch(err){alert(err.message);}
}

function audOpenPersonForm(id) {
 const x = current();
 if (!(x.audiences || []).length) {
  alert('Crea una audiencia para poder asignarle la persona.');
  audQuickNew();
  return;
 }
 audienceTab = 'registro';
 audPeopleExpanded = true;
 audPersonEditing = id || null;
 audDrawerMode = 'identity';
 audUIRender();
 document.getElementById('aud-identity-name')?.focus();
}
function audIdentityDialog(x, person) {
 const p = person || {}, ids = audPersonAudienceIds(p);
 if (!person) {
  const selectedAudiences=audFilterValues(audPersonFilters.audienceId);
  const contextual = selectedAudiences.length===1?x.audiences.find(a => String(a.id) === selectedAudiences[0]):null;
  if (contextual || x.audiences.length === 1) ids.push(String((contextual || x.audiences[0]).id));
 }
 return `<dialog id="aud-person-drawer" class="aud-drawer" aria-labelledby="aud-drawer-title" oncancel="audCloseDrawer(event)">
 <header><h2 id="aud-drawer-title">${person ? 'Editar persona' : 'Agregar persona'}</h2><button type="button" class="secondary aud-drawer-close" onclick="audCloseDrawer()">Cerrar ×</button></header>
 <form onsubmit="audSaveIdentity(event)" class="aud-drawer-section">
 <label>Nombre completo<input id="aud-identity-name" name="name" required value="${safe(p.name || '')}"></label>
 ${person ? `<label>Código o identificación<input name="code" value="${safe(p.code || '')}" placeholder="Opcional"></label>` : ''}
 <label>Correo electrónico<input name="email" type="email" value="${safe(p.email || p.correo || '')}" placeholder="Opcional"></label>
 <label>Celular (WhatsApp)<input name="phone" type="tel" inputmode="tel" maxlength="30" value="${safe(p.phone || '')}" placeholder="Opcional · +57 300 000 0000"></label>
 <fieldset><legend>Audiencias</legend>${x.audiences.map(a => `<label><input type="checkbox" name="memberships" value="${safe(a.id)}" ${ids.includes(String(a.id)) ? 'checked' : ''}> ${safe(a.name)}</label>`).join('')}</fieldset>
 <p role="alert" data-identity-error></p><button class="primary" type="submit">Guardar persona</button></form></dialog>`;
}
function audSaveIdentity(event) {
 event.preventDefault();
 const form = event.currentTarget, data = new FormData(form), x = current();
 const fail = message => { form.querySelector('[data-identity-error]').textContent = message; };
 const people = x.audiencePeople || [], old = people.find(p => p.id === audPersonEditing);
 if (audPersonEditing && !old) return fail('Esta persona ya no está disponible.');
 const name = data.get('name').trim(), code = (data.get('code') || '').trim(), email = (data.get('email') || '').trim(), phone = audContactPhone(data.get('phone') ?? old?.phone ?? '');
 if(phone===null)return fail('Revisa el celular: 10 dígitos de Colombia o número internacional con +.');
 const ids = [...new Set(data.getAll('memberships'))];
 if (!name) return fail('Escribe el nombre de la persona.');
 if (!ids.length || ids.some(id => !x.audiences.some(a => String(a.id) === id))) return fail('Selecciona al menos una audiencia vigente.');
 const norm = value => String(value || '').trim().toLowerCase();
 if (people.some(p => p !== old && ((code && norm(p.code) === norm(code)) || (email && norm(p.email) === norm(email)))))
  return fail('Ya existe una persona con ese código o correo. Busca su ficha para editarla.');
 const stamp = new Date().toISOString(), person = old || {id:'person-' + crypto.randomUUID(), createdAt:stamp};
 const primary = ids.includes(person.audienceId) ? person.audienceId : ids[0];
 Object.assign(person, {name, code:code || person.code || person.id, email, phone:phone?'+'+phone:'',
  audienceId:primary, additionalAudienceIds:ids.filter(id => id !== primary), updatedAt:stamp});
 if (!old) (x.audiencePeople ||= []).push(person);
 save();
 if (!old) {
  audPersonEditing = person.id;
  audDrawerMode = 'created';
  audUIRender();
  document.getElementById('aud-created-view')?.focus();
  return;
 }
 audPersonEdit(person.id);
 const message = document.getElementById('aud-drawer-message');
 if (message) message.textContent = 'Persona guardada.';
}

function audPersonFields(p={},bulk=false){return `<div class="aud-v22-fields"><label>Capacidad de incidencia${audSelect('authority',AUD_AUTH,p.authority)}</label><label>Posicionamiento${audSelect('position',AUD_POSITION,p.position)}</label><label>Impacto<select name="impact"><option value="">${bulk?'No modificar':'Sin evaluar'}</option>${['Alto','Medio','Bajo'].map(v=>`<option ${p.impact===v?'selected':''}>${v}</option>`).join('')}</select></label>${audInput('Segmento','segment',p.segment||'')}${bulk?`<label>Audiencia principal<select name="audienceId"><option value="">${bulk?'No modificar':'Sin audiencia'}</option>${(current().audiences||[]).map(a=>`<option value="${safe(a.id)}" ${a.id===p.audienceId?'selected':''}>${safe(a.name)}</option>`).join('')}</select></label>`:''}</div>${bulk?'<small>Los campos vacíos conservan el valor actual de cada persona.</small>':''}<label>Evidencias<textarea name="classificationEvidence">${safe(p.classificationEvidence||'')}</textarea></label>`;}
function audApplyPersonChanges(x,ids,data,bulk){const allowed={authority:Object.keys(AUD_AUTH),position:Object.keys(AUD_POSITION),impact:['Alto','Medio','Bajo'],audienceId:(x.audiences||[]).map(a=>a.id)};for(const [k,values] of Object.entries(allowed))if(data[k]&&!values.includes(data[k]))throw Error('Valor inválido: '+k);let n=0;for(const p of x.audiencePeople||[]){if(!ids.has(p.id))continue;for(const k of ['authority','position','impact','segment','audienceId','classificationEvidence'])if(data[k]!==undefined&&(!bulk||data[k]!==''))p[k]=data[k];p.updatedAt=new Date().toISOString();n++;}return n;}
function audPeopleList(x,audienceId='',search='',page=0){return audPeoplePanel(x);}
function audShowPeople(){render();}
function audDistribution(x){const rows=audPersonRows(x),counts={Q1:0,Q2:0,Q3:0,Q4:0,unclassified:0},groups={};for(const p of rows){const q=audQuadrant(p)||'unclassified';counts[q]++;for(const id of (audPersonAudienceIds(p).length?audPersonAudienceIds(p):[''])){groups[id] ||= {Q1:0,Q2:0,Q3:0,Q4:0,unclassified:0};groups[id][q]++;}}return {rows,counts,groups};}
function audienceStrategicMap(x,counts){if(!(x.audiencePeople||[]).length)return audienceMapLegacy(x,counts);const d=audDistribution(x),qs=[['Q2','Consultar'],['Q1','Colaborar'],['Q3','Informar'],['Q4','Involucrar']],name=id=>x.audiences.find(a=>a.id===id)?.name||'Sin audiencia';return `<section class="panel"><h2>Distribución de personas</h2>${audPersonFilterHTML(x)}<p><b>${d.rows.length}</b> personas · <b>${d.counts.unclassified}</b> sin clasificar</p><div class="aud-map-v23"><div class="aud-map-quadrants">${qs.map(([q,label])=>`<button style="flex-direction:column;justify-content:flex-start;overflow:auto" class="aud-quadrant ${audienceQuadrantFilter===q?'selected':''}" onclick="audFilterQuadrant('${q}')"><span>${q} · ${label}</span><strong>${d.counts[q]} personas</strong>${Object.entries(d.groups).filter(([id,c])=>c[q]).map(([id,c])=>`<small>${safe(name(id))}: ${c[q]}</small>`).join('')}</button>`).join('')}</div><div class="aud-axis-y">Autoridad ↑</div><div class="aud-axis-x">Interés / influencia →</div></div><small>Autoridad e interés/influencia: alto desde 7. Cada persona cuenta una vez. Las valoraciones de la audiencia no se asignan automáticamente a sus personas.</small><details ${audienceQuadrantFilter?'open':''}><summary>Ver personas ${audienceQuadrantFilter||'del mapa'}</summary><label>Cuadrante<select onchange="audienceQuadrantFilter=this.value;render()"><option value="">Todos</option>${[...qs,['unclassified','Sin clasificar']].map(([q,n])=>`<option value="${q}" ${audienceQuadrantFilter===q?'selected':''}>${q==='unclassified'?n:q+' · '+n}</option>`).join('')}</select></label><div style="max-height:360px;overflow:auto">${d.rows.filter(p=>!audienceQuadrantFilter||(audQuadrant(p)||'unclassified')===audienceQuadrantFilter).map(p=>`<p><button class="secondary" onclick="audienceTab='registro';audPersonEdit('${safe(p.id)}')">${safe(p.name||p.code)}</button> · ${safe(audPersonAudienceLabel(x,p))} · ${safe(p.direction||'—')} / ${safe(p.team||'—')} · ${audQuadrant(p)||'Sin clasificar'}</p>`).join('')||'<p>No hay personas en este filtro.</p>'}</div></details><details><summary>Estrategias por cuadrante</summary><p class="muted">Selecciona una tarjeta para ver las personas de ese cuadrante. Estas estrategias sirven como guía para decidir cómo acompañarlas.</p><div class="aud-strategies-grid">${qs.map(([q,n])=>`<section class="aud-strategy-card"><button type="button" class="aud-strategy-head" onclick="audFilterQuadrant('${q}')"><b>${q} · ${n}</b><span>${d.counts[q]} persona(s)</span></button><p class="muted">${({Q1:'Alta autoridad y alto interés/influencia. Involucrar en las decisiones y trabajar en conjunto.',Q2:'Alta autoridad y menor interés/influencia. Escuchar sus inquietudes y consultar decisiones clave.',Q3:'Menor autoridad y menor interés/influencia. Mantener información clara y observar cómo evoluciona su participación.',Q4:'Menor autoridad y alto interés/influencia. Dar espacios para participar y aportar.'})[q]}</p>${AUD_STRATEGIES[q].map(st=>`<p>• ${safe(st)}</p>`).join('')}</section>`).join('')}</div></details></section>`;}

// V2.7: adopción por comportamiento. Son valoraciones documentadas, sin inferir intención.
const AUD_ADOPTION_STAGES={
 unknown:{label:'Sin evidencia suficiente',color:'#9db0c3',help:'No hay evidencia suficiente para asignar otro estado.'},
 understands:{label:'Reconoce y comprende',color:'#69b7ff',help:'Explica qué debe hacer y en qué situación. No demuestra todavía ejecución.'},
 tries:{label:'Prueba',color:'#edbd69',help:'Ha ejecutado el comportamiento en una prueba o con orientación.'},
 performs:{label:'Realiza',color:'#5bd5d1',help:'Ejecuta el comportamiento de forma autónoma cuando corresponde.'},
 sustains:{label:'Sostiene',color:'#6ee3a7',help:'Repite el comportamiento con la frecuencia y durante el periodo definidos para él.'}
};
const AUD_ADOPTION_CONTEXTS={observed:'Hubo oportunidad de observar',noOpportunity:'No hubo oportunidad',barriers:'Hubo barreras'};
const AUD_GENERAL_ADOPTION='__general__';
let audPeopleView='adoption',audBehaviorId='',audDistributionView='strategic',audDrawerMode='',audDrawerBehaviorId='',audUIInitiative=null;
function audBehaviorName(b){return b?.name||b?.behavior||'Comportamiento sin nombre';}
function audApplicable(b,p){return !!b&&(b.scope!=='specific'||audPersonAudienceIds(p).some(id=>(b.audienceIds||[]).includes(id)));}
function audAdoptionBehaviors(x,p=null){return (x.behaviors||[]).filter(b=>b.id&&(!p||audApplicable(b,p)));}
function audCurrentBehavior(x){return (x.behaviors||[]).find(b=>b.id===audBehaviorId)||null;}
function audInitPeopleUI(x){
 if(audUIInitiative!==x.id){audUIInitiative=x.id;audienceEditing=null;audQuickCreateOpen=!(x.audiences||[]).length;audPersonFilters={audienceId:'',team:'',direction:'',search:''};audPersonSelection.clear();audPeoplePage=0;audPeopleExpanded=false;audPersonEditing=null;audDrawerMode='';audBehaviorId='';audDrawerBehaviorId='';audienceQuadrantFilter='';audDataFieldKey='';audFilterRows=[];audViewOptionsOpen=false;audGroupsOpen=false;audColumnsOpen=false;}
 const validPeople=new Set((x.audiencePeople||[]).map(p=>p.id));for(const id of audPersonSelection)if(!validPeople.has(id))audPersonSelection.delete(id);
 const missing=(x.behaviors||[]).some(b=>!b.id);if(missing&&typeof ensureBehaviorIds==='function'){ensureBehaviorIds(x);save();}
 if(audBehaviorId&&audBehaviorId!==AUD_GENERAL_ADOPTION&&!audViewBehaviors(x).some(b=>b.id===audBehaviorId)){audBehaviorId='';audPersonFilters.adoptionState='';}
}
function audAdoptionRecords(p,behaviorId){return (p.adoptionHistory||[]).filter(r=>behaviorId===AUD_GENERAL_ADOPTION?r.scope==='general':r.scope!=='general'&&r.behaviorId===behaviorId);}
function audLatestAdoption(p,behaviorId){
 return audAdoptionRecords(p,behaviorId).filter(r=>Object.hasOwn(AUD_ADOPTION_STAGES,r.stage)).reduce((latest,r)=>!latest||r.observedOn>latest.observedOn||(r.observedOn===latest.observedOn&&r.recordedAt>=latest.recordedAt)?r:latest,null);
}
function audGeneralAdoptionState(p){return audLatestAdoption(p,AUD_GENERAL_ADOPTION)?.stage||'unknown';}
function audGeneralStateBadge(p){const meta=AUD_ADOPTION_STAGES[audGeneralAdoptionState(p)];return `<span class="aud-status" style="--aud-state:${meta.color}">${meta.label}</span>`;}

function audAdoptionState(p,b){if(!b||!audApplicable(b,p))return 'notApplicable';return audLatestAdoption(p,b.id)?.stage||'unknown';}
function audLocalDate(){const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;}
function audDateValid(v){if(!/^\d{4}-\d{2}-\d{2}$/.test(v))return false;const d=new Date(v+'T12:00:00Z');return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===v;}
function audRecordAdoption(x,ids,data,bulk=false){
 const scope=data.scope||'behavior';if(!['general','behavior'].includes(scope))throw Error('Selecciona el alcance de la valoración.');
 const general=scope==='general',b=general?null:(x.behaviors||[]).find(b=>b.id===data.behaviorId);if(!general&&!b)throw Error('Selecciona un comportamiento vigente de Diseño.');
 if(general&&data.behaviorId&&data.behaviorId!==AUD_GENERAL_ADOPTION)throw Error('La valoración transversal debe tener alcance general.');
 const criteria=String(general?x.audienceGeneralAdoptionCriteria||'':b.adoptionCriteria||'');
 if(!Object.hasOwn(AUD_ADOPTION_STAGES,data.stage))throw Error('Selecciona un estado de adopción.');
 if(!audDateValid(data.observedOn)||data.observedOn>audLocalDate())throw Error('Indica una fecha válida que no esté en el futuro.');
 const evidence=String(data.evidence||'').trim(),source=String(data.source||'').trim();
 if(!evidence||!source)throw Error('Describe lo observado e indica la fuente.');
 if(!Object.hasOwn(AUD_ADOPTION_CONTEXTS,data.context))throw Error('Indica si hubo oportunidad de observar.');
 if(data.context==='noOpportunity'&&data.stage!=='unknown')throw Error('Sin oportunidad de observar, registra Sin evidencia suficiente.');
 if(data.stage==='sustains'&&!criteria.trim())throw Error(general?'Define primero el criterio de Sostiene para la valoración transversal.':'Define primero el criterio de Sostiene para este comportamiento.');
 if(bulk&&data.bulkEvidence!=='on')throw Error('Confirma que la evidencia corresponde a cada persona seleccionada.');
 const parseCount=(v,label)=>{if(v===undefined||v==='')return null;const n=Number(v);if(!Number.isInteger(n)||n<0)throw Error(label+' debe ser un entero no negativo.');return n;};
 const opportunities=parseCount(data.opportunities,'Oportunidades'),executions=parseCount(data.executions,'Ejecuciones');
 if(opportunities!==null&&executions!==null&&executions>opportunities)throw Error('Las ejecuciones no pueden superar las oportunidades.');
 if(opportunities===0&&data.stage!=='unknown')throw Error('Con cero oportunidades, registra Sin evidencia suficiente.');
 if(data.context==='noOpportunity'&&((opportunities||0)>0||(executions||0)>0))throw Error('Sin oportunidad no puede tener oportunidades o ejecuciones mayores que cero.');
 if(['tries','performs','sustains'].includes(data.stage)&&executions===0)throw Error('Para este estado debe haber ejecución observada.');
 if(data.autonomy&&!['supported','independent'].includes(data.autonomy))throw Error('Selecciona una autonomía válida.');
 if(['performs','sustains'].includes(data.stage)&&data.autonomy!=='independent')throw Error('Realiza y Sostiene requieren ejecución autónoma.');
 const selected=(x.audiencePeople||[]).filter(p=>ids.has(p.id)),eligible=general?selected:selected.filter(p=>audApplicable(b,p));
 if(!eligible.length)throw Error(general?'Selecciona al menos una persona.':'El comportamiento no aplica a las personas seleccionadas.');
 const stamp=new Date().toISOString();const entries=eligible.map(p=>({p,record:{id:'adopt-'+crypto.randomUUID(),scope,behaviorId:general?'':b.id,behaviorName:general?'Estado transversal':audBehaviorName(b),stage:data.stage,observedOn:data.observedOn,evidence,source,context:data.context,barriers:String(data.barriers||'').trim(),opportunities,executions,autonomy:data.autonomy||'',criteriaSnapshot:criteria,recordedAt:stamp,mode:bulk?'bulk':'individual'}}));
 for(const {p,record} of entries){p.adoptionHistory ||= [];p.adoptionHistory.push(record);p.updatedAt=stamp;}
 return {updated:eligible.length,skipped:selected.length-eligible.length};
}
function audAdoptionSummary(x,behaviorId,rows=audPersonRows(x)){
 const b=(x.behaviors||[]).find(b=>b.id===behaviorId),counts=Object.fromEntries(Object.keys(AUD_ADOPTION_STAGES).map(k=>[k,0]));let notApplicable=0;
 for(const p of rows){const state=behaviorId===AUD_GENERAL_ADOPTION?audGeneralAdoptionState(p):audAdoptionState(p,b);if(state==='notApplicable')notApplicable++;else counts[state]++;}
 return {counts,notApplicable,total:rows.length-notApplicable,rows};
}
function audStateBadge(p,b){const state=audAdoptionState(p,b),meta=AUD_ADOPTION_STAGES[state];return meta?`<span class="aud-status" style="--aud-state:${meta.color}">${meta.label}</span>`:'<span class="muted">No aplica</span>';}
function audArgs(v){return safe(JSON.stringify(String(v)));}
function audUIRender(){
 const y=typeof window!=='undefined'?window.scrollY:0,editor=document.getElementById('aud-audience-editor');
 // Redibujar una lista/tabla no debe reabrir el editor ni borrar un borrador.
 let draft=null;
 if(editor){
  audQuickCreateOpen=editor.open;
  draft={initiative:editor.dataset.audEditorInitiative,id:editor.dataset.audEditorId,values:Array.from(editor.querySelectorAll('form input[name],form select[name],form textarea[name]')).map(el=>[el.name,el.value])};
 }
 render();
 const next=document.getElementById('aud-audience-editor');
 if(draft&&next&&next.dataset.audEditorInitiative===draft.initiative&&next.dataset.audEditorId===draft.id){
  const values=new Map(draft.values);next.querySelectorAll('form input[name],form select[name],form textarea[name]').forEach(el=>{if(values.has(el.name))el.value=values.get(el.name);});
 }
 if(typeof window!=='undefined')window.scrollTo(0,y);audMountDrawer();
}
function audChangePeopleView(view){audPeopleView=['position','authority','adoption','data'].includes(view)?view:'adoption';audPersonFilters={...audPersonFilters,position:'',authority:'',adoptionState:''};audPeoplePage=0;audUIRender();}
function audChangeBehavior(id){audBehaviorId=id;audPersonFilters.adoptionState='';audPeoplePage=0;audUIRender();}
// Un valor o varios por campo; OR dentro de cada filtro, AND entre campos.
function audFilterValues(raw){return [...new Set((Array.isArray(raw)?raw:[raw]).filter(v=>v!==null&&v!==undefined&&String(v)!=='').map(String))];}
function audPersonRows(x){
 const fields=new Map(audPersonDataFields(x).map(f=>[f.key,f]));
 const filters=Object.entries(audPersonFilters).map(([key,value])=>[key,audFilterValues(value)]).filter(([,values])=>values.length);
 const groupIds=audFilterValues(audPersonFilters.groupId),members=new Set(groupIds.flatMap(id=>audGroupMembers(x,audGroups(x).find(g=>String(g.id)===id)).map(p=>String(p.id))));
 return (x.audiencePeople||[]).filter(p=>filters.every(([k,values])=>{
 if(k==='search')return audFieldLabelKey(String(p.code||'')+' '+(p.name||'')).includes(audFieldLabelKey(values[0]));
 if(k==='audienceId')return audPersonAudienceIds(p).some(id=>values.includes(String(id)));
 if(k==='groupId')return members.has(String(p.id));
 if(k==='quadrant')return values.includes(audQuadrant(p)||'unclassified');
 if(k==='adoptionState'){
  if(audBehaviorId===AUD_GENERAL_ADOPTION)return values.includes(audGeneralAdoptionState(p));
  const b=audCurrentBehavior(x);if(b)return values.includes(audAdoptionState(p,b));
  const behaviors=audAdoptionBehaviors(x,p),general=audLatestAdoption(p,AUD_GENERAL_ADOPTION);
  return values.some(v=>v==='notApplicable'?!behaviors.length&&!general:general?.stage===v||behaviors.some(b=>audAdoptionState(p,b)===v));
 }
 if(k.startsWith('person:')||k.startsWith('custom:')){const field=fields.get(k);return !!field&&values.includes(audDataFieldToken(x,p,field));}
 return values.includes(String(p[k]||'unclassified'));
 }));
}
function audPersonFilter(k,v){
 const selected=audFilterValues(v);audPersonFilters[k]=selected.length>1?selected:selected[0]||'';audPeoplePage=0;audUIRender();
}
// Actualiza los resultados sin reconstruir el buscador ni perder el foco al escribir.
function audPersonSearch(input){
 const value=input.value;if(value===audPersonFilters.search)return;audPersonFilters.search=value;audPeoplePage=0;
 const results=document.getElementById('aud-people-results'),x=current();
 if(results){results.innerHTML=audPeopleResultsHTML(x);const filters=document.querySelector('.aud-people-panel .aud-list-data-filters');if(filters)filters.outerHTML=audDataFiltersHTML(x);}
 else{const pos=input.selectionStart;audUIRender();const next=document.querySelector('[data-aud-person-search]');next?.focus({preventScroll:true});if(pos!=null)next?.setSelectionRange?.(pos,pos);}
}
function audClearPeopleFilters(){audFilterRows=[];audPersonFilters={audienceId:'',direction:'',team:'',search:''};audPeoplePage=0;audUIRender();}
function audFilterSelect(key,label,options,empty='Todos'){
 const selected=new Set(audFilterValues(audPersonFilters[key])),labels=options.filter(([value])=>selected.has(String(value))).map(([,name])=>String(name));
 const caption=selected.size===0?empty:selected.size===1?(labels[0]||'1 seleccionado'):selected.size+' seleccionados';
 return `<div class="aud-filter-field"><span class="aud-filter-label">${safe(label)}</span><details class="aud-filter-multi" data-aud-filter-key="${safe(key)}"><summary aria-label="${safe(label+': '+caption)}" title="${safe(labels.join(', ')||empty)}" onclick="audFilterCloseOthers(this)"><span data-aud-filter-caption>${safe(caption)}</span></summary><div class="aud-filter-popover">${options.length>7?'<input type="search" class="aud-filter-option-search" data-aud-filter-search aria-label="Buscar opciones" placeholder="Buscar opciones…" oninput="audFilterSearch(this)">':''}<div class="aud-filter-options" data-aud-filter-options>${options.map(([v,n])=>`<label class="aud-filter-choice" data-aud-filter-choice data-aud-search-label="${safe(audFieldLabelKey(n))}"><input type="checkbox" value="${safe(v)}" ${selected.has(String(v))?'checked':''} onchange="audToggleFilterValue(this)"><span>${safe(n)}</span></label>`).join('')||'<small class="muted">No hay opciones disponibles</small>'}<small class="muted" data-aud-filter-no-results hidden>No hay coincidencias</small></div><div class="aud-filter-popover-actions">${selected.size?'<button type="button" class="aud-filter-link" onclick="audClearFilterPicker(this)">Limpiar</button>':''}<button type="button" class="aud-filter-link" onclick="audFinishFilterPicker(this)">Listo</button></div></div></details></div>`;
}
function audFilterCloseOthers(summary){const currentPicker=summary.closest('[data-aud-filter-key]');document.querySelectorAll('.aud-filter-multi[open]').forEach(picker=>{if(picker!==currentPicker)picker.open=false;});}
// Cerrar al interactuar fuera sin consumir el clic, ni borrar los valores elegidos.
// En captura, antes de que seleccionar una casilla pueda volver a renderizar el selector.
function audDismissFilterPickers(event){
 const clicked=event.target?.closest?.('.aud-filter-multi');
 document.querySelectorAll('.aud-filter-multi[open]').forEach(picker=>{if(picker!==clicked)picker.open=false;});
}
document.addEventListener?.('pointerdown',audDismissFilterPickers,true);
document.addEventListener?.('click',audDismissFilterPickers,true);
document.addEventListener?.('keydown',event=>{
 if(event.key!=='Escape')return;
 const picker=event.target?.closest?.('.aud-filter-multi[open]');
 if(picker){picker.open=false;picker.querySelector('summary')?.focus({preventScroll:true});event.preventDefault();}
},true);
function audFilterSearch(input){
 const picker=input.closest('[data-aud-filter-key]'),query=audFieldLabelKey(input.value),options=Array.from(picker.querySelectorAll('[data-aud-filter-choice]'));
 options.forEach(option=>{option.hidden=!option.dataset.audSearchLabel.includes(query);});
 const none=picker.querySelector('[data-aud-filter-no-results]');if(none)none.hidden=!options.length||options.some(option=>!option.hidden);
}
function audApplyFilterPicker(picker,selected,focusValue=null){
 const key=picker.dataset.audFilterKey,search=picker.querySelector('[data-aud-filter-search]')?.value||'',scroll=picker.querySelector('[data-aud-filter-options]')?.scrollTop||0;
 audPersonFilter(key,selected);
 const next=Array.from(document.querySelectorAll('.aud-filter-multi')).find(el=>el.dataset.audFilterKey===key);if(!next)return;
 next.open=true;
 const searchInput=next.querySelector('[data-aud-filter-search]');if(searchInput){searchInput.value=search;audFilterSearch(searchInput);}
 const list=next.querySelector('[data-aud-filter-options]');if(list)list.scrollTop=scroll;
 const focus=focusValue===null?next.querySelector('summary'):Array.from(next.querySelectorAll('input[type="checkbox"]')).find(input=>input.value===focusValue);
 focus?.focus({preventScroll:true});
}
function audToggleFilterValue(input){
 const picker=input.closest('[data-aud-filter-key]'),selected=new Set(audFilterValues(audPersonFilters[picker.dataset.audFilterKey]));
 if(input.checked)selected.add(input.value);else selected.delete(input.value);
 audApplyFilterPicker(picker,[...selected],input.value);
}
function audClearFilterPicker(button){audApplyFilterPicker(button.closest('[data-aud-filter-key]'),[]);}
function audFinishFilterPicker(button){const picker=button.closest('[data-aud-filter-key]');picker.open=false;picker.querySelector('summary')?.focus({preventScroll:true});}
function audPersonFilterHTML(x){
 return `<div class="aud-filterbar"><label>Buscar persona<input type="search" data-aud-person-search placeholder="Código o nombre" value="${safe(audPersonFilters.search||'')}" oninput="audPersonSearch(this)"></label>${audFilterSelect('audienceId','Audiencia',(x.audiences||[]).map(a=>[a.id,a.name]),'Todas')}</div>${audDataFiltersHTML(x)}`;
}
function audViewBehaviors(x){const ids=audFilterValues(audPersonFilters.audienceId);return audAdoptionBehaviors(x).filter(b=>!ids.length||ids.some(id=>audApplicable(b,{audienceId:id})));}
function audAssignedSummary(x,p){const behaviors=audAdoptionBehaviors(x,p),assessed=behaviors.filter(b=>{const r=audLatestAdoption(p,b.id);return r&&r.stage!=='unknown';}).length;return {total:behaviors.length,assessed,behaviors};}
function audPersonAdoptionCell(x,p,b){
 if(b)return audStateBadge(p,b);if(audBehaviorId===AUD_GENERAL_ADOPTION)return audGeneralStateBadge(p);
 const summary=audAssignedSummary(x,p),general=audLatestAdoption(p,AUD_GENERAL_ADOPTION);
 return (general?`${audGeneralStateBadge(p)}<small class="muted">Estado transversal</small>`:'')+(summary.total?`<span>${summary.assessed} de ${summary.total} comportamientos valorados</span><small class="muted">Asignados por su audiencia</small>`:'<span class="muted">Sin comportamientos asignados</span>');
}

function audDrawerChoices(x,p=null){return p?audAdoptionBehaviors(x,p):audAdoptionBehaviors(x).filter(b=>(x.audiencePeople||[]).some(v=>audPersonSelection.has(v.id)&&audApplicable(b,v)));}
function audBehaviorPicker(x,drawer=false,p=null,distribution=false){
 const list=drawer?audDrawerChoices(x,p):audViewBehaviors(x),id=drawer?audDrawerBehaviorId:audBehaviorId;
 return `<label>${drawer?'Alcance de la valoración':'Ver valoración'}<select id="${drawer?'aud-adoption-target':'aud-behavior-picker'}" onchange="${drawer?'audDrawerBehaviorChange':'audChangeBehavior'}(this.value)">${!drawer&&!distribution?'<option value="">Resumen de adopción</option>':''}<option value="${AUD_GENERAL_ADOPTION}" ${id===AUD_GENERAL_ADOPTION?'selected':''}>Transversal · Estado general de la persona</option>${distribution?'<option value="" '+(!id?'selected':'')+'>Consolidado por comportamientos</option>':''}${list.length?`<optgroup label="Por comportamiento">${list.map(b=>`<option value="${safe(b.id)}" ${b.id===id?'selected':''}>${safe(audBehaviorName(b))}</option>`).join('')}</optgroup>`:''}</select></label>`;
}

function audAssignedBehaviorsHTML(x,p){const summary=audAssignedSummary(x,p);return `<details><summary>Comportamientos de su audiencia · ${summary.total}</summary><p class="muted">Se asignan automáticamente desde Diseño. Puedes valorar cada uno por separado.</p>${summary.behaviors.map(b=>`<article><button type="button" class="secondary" onclick="audChooseAssignedBehavior(${audArgs(b.id)})">${safe(audBehaviorName(b))}</button> ${audStateBadge(p,b)}</article>`).join('')||'<p>Esta audiencia todavía no tiene comportamientos asignados.</p>'}</details>`;}
function audChooseAssignedBehavior(id){const select=document.getElementById('aud-adoption-target');if(select)select.value=id;audDrawerBehaviorChange(id);}

function audPeopleViewLabel(x){return {position:'Posicionamiento',authority:'Capacidad de incidencia',adoption:audBehaviorId===AUD_GENERAL_ADOPTION?'Estado transversal':'Adopción',data:audCurrentDataField(x)?.label||'Campo o estado'}[audPeopleView];}
let audGroupsOpen=false;
const audGroupChoices=new WeakMap();
function audChooseGroup(input){
 const x=current();
 if(!input.checked||!audGroups(x).some(g=>String(g.id)===input.value))return;
 audGroupChoices.set(x,input.value);
 input.closest('.aud-group-browser').querySelectorAll('[data-group-action]').forEach(b=>b.disabled=false);
}
function audRunGroupAction(button){
 const x=current(),id=button.closest('.aud-group-browser').querySelector('input:checked')?.value;
 if(!id||id!==audGroupChoices.get(x)||!audGroups(x).some(g=>String(g.id)===id))return;
 if(button.dataset.groupAction==='view')audViewGroup(id);
 else if(button.dataset.groupAction==='rename')audRenameGroup(id);
}
function audGroupPanel(x){
 const groups=audGroups(x),selected=groups.find(g=>String(g.id)===audGroupChoices.get(x));
 return `<section class="panel aud-groups-section" id="aud-groups-panel"><details class="aud-group-details" ${audGroupsOpen?'open':''} ontoggle="audGroupsOpen=this.open"><summary class="secondary"><b>Grupos de audiencia · ${groups.length}</b></summary>
 <form class="aud-group-form" onsubmit="audCreateGroup(event)"><label>Nombre del grupo<input name="name" required maxlength="100" placeholder="Ej. Líderes"></label><label>Pertenece a<select name="audienceId"><option value="">Interaudiencias · varias audiencias</option>${(x.audiences||[]).map(a=>`<option value="${safe(a.id)}">${safe(a.name)}</option>`).join('')}</select></label><button class="primary" type="submit">Crear grupo</button></form>
 ${groups.length?`<div class="aud-group-browser">
 <div class="aud-group-actions"><button type="button" class="secondary" data-group-action="view" onclick="audRunGroupAction(this)" ${selected?'':'disabled'}>Ver personas</button><button type="button" class="secondary" data-group-action="rename" onclick="audRunGroupAction(this)" ${selected?'':'disabled'}>Renombrar</button></div>
 <div role="radiogroup" aria-label="Seleccionar grupo">${groups.map(g=>{
  const count=audGroupMembers(x,g).length;
  const owner=g.audienceId?(x.audiences||[]).find(a=>String(a.id)===String(g.audienceId))?.name||'Audiencia no disponible':'Interaudiencias';
  return `<label class="aud-group-option"><input type="radio" name="aud-group-choice" value="${safe(String(g.id))}" ${selected===g?'checked':''} onchange="audChooseGroup(this)"><span>${safe(g.name)}</span><small>${safe(owner)}</small><small>${count} ${count===1?'persona':'personas'}</small></label>`;
 }).join('')}</div></div>`:''}
 <p class="muted">Selecciona personas en la tabla para agregarlas a uno o varios grupos sin cambiar sus audiencias.</p></details></section>`;
}
function audCreateGroup(e){
 e.preventDefault();const x=current(),fd=new FormData(e.target),name=String(fd.get('name')||'').trim(),audienceId=String(fd.get('audienceId')||'');
 if(!name)return alert('Escribe un nombre.');if(audienceId&&!(x.audiences||[]).some(a=>String(a.id)===audienceId))return alert('La audiencia no está disponible.');
 if(audGroups(x).some(g=>g.name.toLocaleLowerCase('es')===name.toLocaleLowerCase('es')&&String(g.audienceId||'')===audienceId))return alert('Ya existe un grupo con ese nombre en este alcance.');
 x.audienceGroupsV1=[...audGroups(x),{id:crypto.randomUUID(),name,audienceId,personIds:[]}];audGroupsOpen=true;save();audUIRender();
}
function audRenameGroup(id){const x=current(),g=audGroups(x).find(g=>String(g.id)===String(id));if(!g)return;const name=prompt('Nombre del grupo',g.name)?.trim();if(!name)return;if(name.length>100)return alert('Usa máximo 100 caracteres.');g.name=name;save();audUIRender();}
function audViewGroup(id){audPersonFilters={audienceId:'',search:'',groupId:String(id)};audFilterRows=['groupId'];audPeoplePage=0;audPeopleExpanded=true;audUIRender();document.querySelector('.aud-people-panel')?.scrollIntoView?.({block:'nearest',behavior:'smooth'});}
function audAssignSelectedGroup(button,remove=false){
 const id=button.parentElement.querySelector('select')?.value;if(!id)return alert('Selecciona un grupo.');
 try{audGroupChangeMembers(current(),id,[...audPersonSelection],remove);audGroupsOpen=true;save();audUIRender();}catch(err){alert(err.message);}
}
function audGroupSelectionTools(x){
 const groups=audGroups(x);return groups.length?`<span style="display:inline-flex;gap:6px;align-items:center;flex-wrap:wrap"><select aria-label="Grupo de audiencia"><option value="">Selecciona grupo</option>${groups.map(g=>`<option value="${safe(g.id)}">${safe(audGroupLabel(x,g))}</option>`).join('')}</select><button class="secondary" type="button" onclick="audAssignSelectedGroup(this)">Agregar al grupo</button><button class="secondary" type="button" onclick="audAssignSelectedGroup(this,true)">Quitar del grupo</button></span>`:'';
}
function audPeoplePanel(x){
 const viewLabel=audPeopleViewLabel(x);
 return `<section class="panel aud-people-panel"><details ${audPeopleExpanded?'open':''} ontoggle="audPeopleExpanded=this.open"><summary class="secondary"><b>Personas asignadas a audiencias · ${(x.audiencePeople||[]).length}</b></summary><details class="aud-view-options" ${audViewOptionsOpen?'open':''}><summary onclick="audViewOptionsOpen=!this.parentElement.open">Ver en la tabla · ${safe(viewLabel)}</summary><div class="aud-viewbar"><label>Vista<select onchange="audChangePeopleView(this.value)">${[['adoption','Estados de adopción'],['position','Posicionamiento'],['authority','Capacidad de incidencia'],['data','Datos y estados']].map(([v,n])=>`<option value="${v}" ${v===audPeopleView?'selected':''}>${n}</option>`).join('')}</select></label>${audPeopleView==='adoption'?audBehaviorPicker(x):audPeopleView==='data'?audDataFieldPicker(x):''}</div></details>${audPersonFilterHTML(x)}${audColumnPanel(x)}<div id="aud-people-results">${audPeopleResultsHTML(x)}</div></details></section>${audDrawerHTML(x)}`;
}
function audOrgCell(p,property){const value=String(p[property]??'').trim();return value?safe(value):'<span class="muted" aria-label="Sin dato">—</span>';}
function audPeopleResultsHTML(x){
 const rows=audPersonRows(x),pages=Math.max(1,Math.ceil(rows.length/30)),b=audCurrentBehavior(x);audPeoplePage=Math.min(audPeoplePage,pages-1);
 const viewLabel=audPeopleViewLabel(x),extra=audVisibleColumns(x);
 return `<div class="aud-list-toolbar"><span aria-live="polite">${rows.length} ${rows.length===1?'persona':'personas'} en este filtro</span><button type="button" class="secondary" ${rows.length?'':'disabled'} onclick="audSelectFiltered()">Seleccionar todas las del filtro</button></div><div id="aud-selection-tools">${audSelectionTools(x,rows)}</div><div class="aud-compact-table aud-people-table" role="region" aria-label="Tabla de personas asignadas, desplazable horizontalmente" tabindex="0"><table ${extra.length?'style="min-width:'+(1040+150*extra.length)+'px"':''}><thead><tr><th class="aud-check-cell"><span aria-label="Seleccionar">✓</span></th><th class="aud-name-cell">Persona</th><th class="aud-audience-cell">Audiencia</th><th class="aud-vp-cell">Vicepresidencia</th><th class="aud-dir-cell">Dirección</th><th class="aud-job-cell">Cargo</th><th class="aud-state-cell">${safe(viewLabel)}</th>${extra.map(f=>`<th class="aud-extra-cell">${safe(audDataFieldLabel(x,f))}</th>`).join('')}<th class="aud-action-cell">Ficha</th></tr></thead><tbody>${rows.slice(audPeoplePage*30,audPeoplePage*30+30).map(p=>`<tr><td class="aud-check-cell"><input type="checkbox" aria-label="Seleccionar ${safe(p.name||p.code)}" ${audPersonSelection.has(p.id)?'checked':''} onchange="audPersonToggle(${audArgs(p.id)},this.checked)"></td><td class="aud-name-cell"><button id="aud-person-${safe(p.id)}" type="button" class="aud-person-link" onclick="audPersonEdit(${audArgs(p.id)})">${safe(p.name||p.code)}</button>${p.name?`<small class="muted">${safe(p.code)}</small>`:''}</td><td>${safe(audPersonAudienceLabel(x,p))}${audGroups(x).filter(g=>audGroupMembers(x,g).some(m=>String(m.id)===String(p.id))).map(g=>`<small class="muted"> · ${safe(g.name)}</small>`).join('')}</td><td>${audOrgCell(p,'vicepresidency')}</td><td>${audOrgCell(p,'direction')}</td><td>${audOrgCell(p,'job')}</td><td>${audPeopleView==='adoption'?audPersonAdoptionCell(x,p,b):audPeopleView==='data'?audDataCell(x,p):safe(p[audPeopleView==='position'?'position':'authority']||'Sin clasificar')}</td>${extra.map(f=>`<td class="aud-extra-cell">${audColumnCell(x,p,f)}</td>`).join('')}<td class="aud-action-cell"><button type="button" class="secondary aud-ficha-button" aria-label="Ver ficha de ${safe(p.name||p.code)}" onclick="audPersonEdit(${audArgs(p.id)})">Ver ficha</button></td></tr>`).join('')||'<tr><td colspan="'+(8+extra.length)+'">No hay personas en este filtro.</td></tr>'}</tbody></table></div><div class="aud-list-toolbar"><button class="secondary" ${audPeoplePage===0?'disabled':''} onclick="audPeoplePage--;audUIRender()">Anterior</button><span>${audPeoplePage+1} de ${pages}</span><button class="secondary" ${audPeoplePage>=pages-1?'disabled':''} onclick="audPeoplePage++;audUIRender()">Siguiente</button></div>${audPeopleView==='adoption'&&!b?`<p class="muted">${audBehaviorId===AUD_GENERAL_ADOPTION?'El estado transversal registra una valoración general de la persona. Puedes valorar sus comportamientos por separado.':'Abre la ficha para asignar un estado transversal o valorar cada comportamiento de su audiencia.'}</p>`:''}`;
}
function audSelectionStats(x,rows=audPersonRows(x)){
 const selected=(x.audiencePeople||[]).filter(p=>audPersonSelection.has(p.id)),visible=new Set(rows.map(p=>p.id));
 return {total:selected.length,hidden:selected.filter(p=>!visible.has(p.id)).length};
}
// Elimina únicamente personas seleccionadas de la iniciativa actual. Conserva
// las audiencias, las definiciones de grupos, las acciones y los envíos históricos.
function audRemovePeople(x,ids){
 const requested=new Set(Array.from(ids||[],String));
 const people=(x.audiencePeople||[]).filter(p=>requested.has(String(p.id)));
 const removed=new Set(people.map(p=>String(p.id)));
 if(!removed.size)return 0;
 x.audiencePeople=(x.audiencePeople||[]).filter(p=>!removed.has(String(p.id)));
 for(const group of audGroups(x)){
  if(Array.isArray(group.personIds))group.personIds=group.personIds.filter(id=>!removed.has(String(id)));
 }
 // Un borrador no debe mantener contactos que ya no existen; no alteramos
 // los pasos enviados, programados o con estado de envío incierto.
 for(const action of x.actions||[]){
  for(const step of action.activationSequence||[]){
   if(step.status==='draft'&&Array.isArray(step.contactIds))step.contactIds=step.contactIds.filter(id=>!removed.has(String(id)));
  }
 }
 return removed.size;
}
function audDeleteSelected(){
 const x=current();if(!x||audUIInitiative!==x.id)return;
 const selected=(x.audiencePeople||[]).filter(p=>audPersonSelection.has(p.id));
 if(!selected.length)return;
 const stats=audSelectionStats(x),multiple=selected.filter(p=>audPersonAudienceIds(p).length>1).length;
 const count=selected.length,subject=count===1?'1 persona':count+' personas';
 const hidden=stats.hidden?'\nAtención: '+stats.hidden+' de las seleccionadas no están visibles en el filtro actual.':'';
 const cross=multiple?'\n'+multiple+' '+(multiple===1?'persona pertenece':'personas pertenecen')+' a varias audiencias: se eliminará su registro de todas ellas.':'';
 const warning='¿Eliminar '+subject+' de esta iniciativa?'+hidden+cross+'\n\nSe eliminarán sus fichas, historial de adopción y pertenencias a grupos. Se conservarán las audiencias, los grupos, las acciones y los resultados históricos de envíos. No se cancelarán envíos ya programados.\n\nEsta operación no se puede deshacer.';
 if(!confirm(warning))return;
 const countRemoved=audRemovePeople(x,selected.map(p=>p.id));
 if(!countRemoved)return;
 audPersonSelection.clear();audPeoplePage=0;audPeopleExpanded=true;
 if(audPersonEditing!=null&&!x.audiencePeople.some(p=>p.id===audPersonEditing)){audPersonEditing=null;audDrawerMode='';}
 save();audUIRender();
}
function audSelectionTools(x,rows){const {total,hidden}=audSelectionStats(x,rows);return total?`<div class="aud-selection-bar"><span aria-live="polite"><b id="aud-selected-count">${total}</b> seleccionada${total===1?'':'s'}${hidden?` <small class="aud-hidden-selection">· ${hidden} fuera del filtro</small>`:''}</span><button type="button" class="primary" onclick="audOpenBulk()">Modificar seleccionadas</button>${audGroupSelectionTools(x)}<button type="button" class="secondary" data-aud-clear-selection onclick="audPersonSelection.clear();audUIRender()">Quitar selección</button><button type="button" class="secondary aud-danger" onclick="audDeleteSelected()">Eliminar ${total===1?'seleccionada':'seleccionadas'}</button></div>`:'';}
function audSelectFiltered(){audPersonRows(current()).forEach(p=>audPersonSelection.add(p.id));audUIRender();}
function audPersonToggle(id,checked){const x=current();if(!(x.audiencePeople||[]).some(p=>p.id===id))return;if(checked)audPersonSelection.add(id);else audPersonSelection.delete(id);const target=document.getElementById('aud-selection-tools');if(target)target.innerHTML=audSelectionTools(x,audPersonRows(x));}
function audPersonEdit(id){const x=current(),p=(x.audiencePeople||[]).find(p=>p.id===id);if(!p)return;audPersonEditing=id;audDrawerMode='person';audPeopleExpanded=true;const choices=audAdoptionBehaviors(x,p);audDrawerBehaviorId=choices.some(b=>b.id===audBehaviorId)?audBehaviorId:AUD_GENERAL_ADOPTION;audUIRender();}
function audOpenBulk(){if(!audPersonSelection.size)return;audDrawerMode='bulk';audPersonEditing=null;const choices=audDrawerChoices(current());audDrawerBehaviorId=choices.some(b=>b.id===audBehaviorId)?audBehaviorId:AUD_GENERAL_ADOPTION;audUIRender();}
function audMountDrawer(){const d=typeof document!=='undefined'?document.getElementById('aud-person-drawer'):null;if(d&&!d.open){d.showModal();d.querySelector('.aud-drawer-close')?.focus();}}
function audCloseDrawer(e){e?.preventDefault();const id=audPersonEditing;document.getElementById('aud-person-drawer')?.close();audDrawerMode='';audPersonEditing=null;audUIRender();if(id)document.getElementById('aud-person-'+id)?.focus({preventScroll:true});}
function audDrawerBehaviorChange(id){audDrawerBehaviorId=id;const p=(current().audiencePeople||[]).find(p=>p.id===audPersonEditing);document.getElementById('aud-adoption-fields').innerHTML=audAdoptionForm(current(),p,audDrawerMode==='bulk');}
function audAdoptionForm(x,p,bulk){
 const general=audDrawerBehaviorId===AUD_GENERAL_ADOPTION,b=general?null:(x.behaviors||[]).find(b=>b.id===audDrawerBehaviorId);if(!general&&!b)return '<p class="muted">No hay comportamientos aplicables. Crea uno en Diseño y asígnalo a esta audiencia.</p>';
 const criteria=String(general?x.audienceGeneralAdoptionCriteria||'':b.adoptionCriteria||''),target=general?AUD_GENERAL_ADOPTION:b.id;
 const latest=p?audLatestAdoption(p,target):null,eligible=bulk?(x.audiencePeople||[]).filter(v=>audPersonSelection.has(v.id)&&(general||audApplicable(b,v))).length:1;
 return `<form onsubmit="audSaveAdoption(event,${bulk})"><input type="hidden" name="scope" value="${general?'general':'behavior'}"><input type="hidden" name="behaviorId" value="${general?'':safe(b.id)}">${general?'<p class="muted">Valoración transversal de la persona frente a la iniciativa. Las valoraciones de cada comportamiento se registran por separado.</p>':''}${bulk?`<p><b>${eligible}</b> personas aplicables de ${audPersonSelection.size} seleccionadas. Las demás no se modificarán.</p>`:''}${latest?`<p>Estado actual: ${general?audGeneralStateBadge(p):audStateBadge(p,b)} · ${safe(latest.observedOn)}</p>`:''}<label>Estado observado<select name="stage" required>${Object.entries(AUD_ADOPTION_STAGES).map(([k,v])=>`<option value="${k}" ${latest?.stage===k?'selected':''}>${v.label}</option>`).join('')}</select></label><details><summary>Cómo elegir el estado</summary>${Object.values(AUD_ADOPTION_STAGES).map(v=>`<p><b>${v.label}:</b> ${v.help}</p>`).join('')}</details><div class="aud-filtergrid"><label>Fecha de observación<input name="observedOn" type="date" required value="${audLocalDate()}" max="${audLocalDate()}"></label><label>Fuente<input name="source" required placeholder="Registro de uso, observación, entrevista…"></label></div><label>Qué observaste<textarea name="evidence" required placeholder="${general?'Ej. Explica el propósito del cambio y las prácticas esperadas.':'Ej. Registró 4 de las 5 solicitudes de esta semana sin ayuda.'}"></textarea></label><label>Oportunidad de observar<select name="context">${Object.entries(AUD_ADOPTION_CONTEXTS).map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}</select></label><details><summary>Frecuencia, autonomía y barreras</summary><div class="aud-filtergrid"><label>Oportunidades<input name="opportunities" type="number" min="0" step="1"></label><label>Ejecuciones<input name="executions" type="number" min="0" step="1"></label></div><label>Autonomía<select name="autonomy"><option value="">Sin registrar</option><option value="supported">Con apoyo</option><option value="independent">Sin ayuda</option></select></label><label>Barreras observadas<textarea name="barriers"></textarea></label></details><p class="muted">Para Realiza o Sostiene, registra autonomía sin ayuda. La categoría no se calcula a partir de NPS o posicionamiento.</p>${criteria?`<p><b>Criterio de Sostiene:</b> ${safe(criteria)}</p>`:'<p class="notice">Antes de usar Sostiene, define abajo el periodo y frecuencia esperados.</p>'}${bulk?'<label class="aud-check-label"><input name="bulkEvidence" type="checkbox" required> Confirmo que esta observación corresponde a cada persona aplicable seleccionada.</label>':''}<button class="primary" ${eligible?'':'disabled'}>Guardar valoración${bulk?' masiva':''}</button></form><details><summary>Definir criterio de Sostiene</summary><form onsubmit="audSaveAdoptionCriteria(event)"><input type="hidden" name="scope" value="${general?'general':'behavior'}"><input type="hidden" name="behaviorId" value="${general?'':safe(b.id)}"><label>Qué debe repetirse, con qué frecuencia y durante cuánto tiempo<textarea name="criteria" required placeholder="Ej. Registrar al menos 4 de cada 5 solicitudes durante cuatro semanas consecutivas.">${safe(criteria)}</textarea></label><button class="secondary">Guardar criterio</button></form></details>${p?audAdoptionHistoryHTML(p,target):''}`;
}
function audAdoptionHistoryHTML(p,behaviorId){const rows=audAdoptionRecords(p,behaviorId).slice().sort((a,b)=>b.observedOn.localeCompare(a.observedOn)||b.recordedAt.localeCompare(a.recordedAt));return `<details><summary>Historial · ${rows.length} valoraciones</summary><div class="aud-history">${rows.map(r=>`<article><b>${safe(AUD_ADOPTION_STAGES[r.stage]?.label||r.stage)}</b> · ${safe(r.observedOn)}<p>${safe(r.evidence)}</p><small>${safe(r.source)} · ${safe(AUD_ADOPTION_CONTEXTS[r.context]||'')} · ${r.mode==='bulk'?'Valoración masiva':'Individual'}</small>${r.opportunities!==null&&r.opportunities!==undefined?`<p>${r.executions??'—'} ejecuciones / ${r.opportunities} oportunidades</p>`:''}${r.barriers?`<p>Barreras: ${safe(r.barriers)}</p>`:''}${r.criteriaSnapshot?`<p>Criterio al valorar: ${safe(r.criteriaSnapshot)}</p>`:''}</article>`).join('')||'<p>Sin valoraciones registradas.</p>'}</div></details>`;}
function audDrawerHTML(x){
 if(!audDrawerMode)return '';if(audDrawerMode==='identity')return audIdentityDialog(x,(x.audiencePeople||[]).find(p=>p.id===audPersonEditing));const bulk=audDrawerMode==='bulk',p=(x.audiencePeople||[]).find(v=>v.id===audPersonEditing);if(!bulk&&!p)return '';
 if(audDrawerMode==='created')return `<dialog id="aud-person-drawer" class="aud-drawer" aria-labelledby="aud-drawer-title" oncancel="audCloseDrawer(event)">
 <header><h2 id="aud-drawer-title">Persona agregada</h2></header>
 <p><strong>${safe(p.name)}</strong> · ${safe(audPersonAudienceLabel(x,p))}</p>
 <p>En su ficha puedes registrar observaciones y el estado de adopción.</p>
 <button id="aud-created-view" class="primary" type="button" onclick="audPersonEdit(${audArgs(p.id)})">Ver ficha</button>
 <button class="secondary aud-drawer-close" type="button" onclick="audCloseDrawer()">Cerrar</button></dialog>`;
 const title=bulk?`Modificar ${audPersonSelection.size} personas`:p.name||p.code;
 return `<dialog id="aud-person-drawer" class="aud-drawer" aria-labelledby="aud-drawer-title" oncancel="audCloseDrawer(event)"><header><h2 id="aud-drawer-title">${safe(title)}</h2><button type="button" class="secondary aud-drawer-close" onclick="audCloseDrawer()" aria-label="Cerrar ficha">Cerrar ×</button></header>${bulk?`<details><summary>Ver ${audPersonSelection.size} personas seleccionadas</summary><div class="aud-history">${(x.audiencePeople||[]).filter(v=>audPersonSelection.has(v.id)).map(v=>`<p>${safe(v.name||v.code)}</p>`).join('')}</div></details>`:`<p class="muted">${safe(p.code)} · ${safe(audPersonAudienceLabel(x,p))}</p><button class="secondary" onclick="audOpenPersonForm(${audArgs(p.id)})">Editar persona y audiencias</button><details><summary>Datos de la persona</summary>${audPersonDataFields(x).filter(f=>f.property).map(f=>`<p><b>${safe(f.label)}:</b> ${safe(audDataFieldValue(p,f)||'—')}</p>`).join('')}</details>`}${audPersonDataHTML(x,p,bulk)}<section class="aud-drawer-section"><h3>Estado de adopción</h3>${!bulk?audAssignedBehaviorsHTML(x,p):''}${audBehaviorPicker(x,true,bulk?null:p)}<div id="aud-adoption-fields">${audAdoptionForm(x,p,bulk)}</div></section><details class="aud-drawer-section"><summary>Posicionamiento, incidencia y audiencia</summary><form onsubmit="audPersonSave(event,${bulk})">${audPersonFields(p||{},bulk)}<button class="primary">Guardar ${bulk?'en seleccionadas':'cambios'}</button></form></details><p id="aud-drawer-message" role="status"></p></dialog>`;
}
function audSaveAdoption(e,bulk){e.preventDefault();try{const result=audRecordAdoption(current(),bulk?new Set(audPersonSelection):new Set([audPersonEditing]),Object.fromEntries(new FormData(e.target)),bulk);save();audUIRender();const m=document.getElementById('aud-drawer-message');if(m)m.textContent=`${result.updated} persona(s) valoradas${result.skipped?'; '+result.skipped+' no aplicables, sin cambios':''}.`;}catch(err){alert(err.message);}}
function audSaveAdoptionCriteria(e){
 e.preventDefault();const data=Object.fromEntries(new FormData(e.target)),x=current(),general=data.scope==='general',b=(x.behaviors||[]).find(b=>b.id===data.behaviorId),criteria=String(data.criteria||'').trim();
 if((!general&&!b)||!criteria)return alert('Describe el periodo y la frecuencia para Sostiene.');
 if(general)x.audienceGeneralAdoptionCriteria=criteria;else b.adoptionCriteria=criteria;
 save();const note=document.getElementById('aud-drawer-message');if(note)note.textContent='Criterio guardado. Puedes continuar con la valoración.';
}

function audPersonSave(e,bulk){e.preventDefault();const x=current(),ids=bulk?new Set(audPersonSelection):new Set([audPersonEditing]);if(!ids.size)return alert('Selecciona al menos una persona.');try{const n=audApplyPersonChanges(x,ids,Object.fromEntries(new FormData(e.target)),bulk);save();audUIRender();const m=document.getElementById('aud-drawer-message');if(m)m.textContent=`${n} persona(s) actualizadas.`;}catch(err){alert(err.message);}}
function audAdoptionConsolidated(x,rows=audPersonRows(x)){
 // Cada combinación persona-comportamiento aplicable cuenta una vez, con su último estado.
 // No se mezclan registros históricos ni se calcula una media de categorías ordinales.
 const behaviors=audViewBehaviors(x);
 const counts=Object.fromEntries(Object.keys(AUD_ADOPTION_STAGES).map(k=>[k,0]));
 let total=0;
 const breakdown=behaviors.map(b=>{
  const result=audAdoptionSummary(x,b.id,rows);
  total+=result.total;
  Object.keys(counts).forEach(k=>counts[k]+=result.counts[k]);
  return {behavior:b,counts:result.counts,total:result.total};
 });
 const peopleCount=rows.filter(p=>behaviors.some(b=>audApplicable(b,p))).length;
 return {counts,total,peopleCount,breakdown,behaviorCount:behaviors.length};
}
function audGeneralAdoptionDistribution(x){
 const result=audAdoptionSummary(x,AUD_GENERAL_ADOPTION);
 return `<section class="panel"><h2>Adopción transversal</h2>${audBehaviorPicker(x,false,null,true)}${audPersonFilterHTML(x)}<p><b>${result.total}</b> personas · Valoración general frente a la iniciativa</p><div class="aud-adoption-cards">${Object.entries(AUD_ADOPTION_STAGES).map(([key,meta])=>`<button class="aud-stage-card" style="--aud-state:${meta.color}" onclick="audViewStagePeople(${audArgs(key)})"><span>${meta.label}</span><strong>${result.counts[key]}</strong><small>${result.total?(100*result.counts[key]/result.total).toLocaleString('es',{maximumFractionDigits:1}):0}% de las personas</small></button>`).join('')}</div><p class="muted">Cada persona cuenta una vez, con su último estado transversal. Las valoraciones por comportamiento conservan su propio seguimiento.</p></section>`;
}
function audAdoptionDistribution(x){
 if(audBehaviorId===AUD_GENERAL_ADOPTION)return audGeneralAdoptionDistribution(x);
 const b=audCurrentBehavior(x);
 if(!b){
  const r=audAdoptionConsolidated(x);
  const cards=Object.entries(AUD_ADOPTION_STAGES).map(([key,meta])=>
   `<div class="aud-stage-card aud-stage-summary" style="--aud-state:${meta.color}"><span>${meta.label}</span><strong>${r.counts[key].toLocaleString('es-CO')}</strong><small>${r.total?(100*r.counts[key]/r.total).toLocaleString('es-CO',{maximumFractionDigits:1}):0}% de las combinaciones aplicables</small></div>`).join('');
  const table=r.breakdown.map(({behavior,counts,total})=>
   `<tr><th scope="row">${safe(audBehaviorName(behavior))}</th><td>${total.toLocaleString('es-CO')}</td>${Object.keys(AUD_ADOPTION_STAGES).map(k=>`<td>${counts[k].toLocaleString('es-CO')}</td>`).join('')}</tr>`).join('');
  return `<section class="panel aud-adoption-consolidated"><h2>Adopción por comportamiento</h2>${audBehaviorPicker(x,false,null,true)}${audPersonFilterHTML(x)}
   <p><b>Consolidado de todos los comportamientos</b> · ${r.peopleCount.toLocaleString('es-CO')} personas con comportamientos aplicables · ${r.behaviorCount.toLocaleString('es-CO')} comportamientos · ${r.total.toLocaleString('es-CO')} combinaciones aplicables</p>
   <div class="aud-adoption-cards">${cards}</div>
   <p class="aud-consolidated-note">Cada persona aporta una valoración por cada comportamiento que le corresponde. Se utiliza el último estado registrado; sin registro se clasifica como «Sin evidencia suficiente». Los porcentajes se calculan sobre el total de combinaciones persona–comportamiento, no sobre personas únicas.</p>
   <details class="aud-consolidated-breakdown"><summary>Ver desglose por comportamiento</summary>
    <div class="aud-consolidated-table"><table><thead><tr><th scope="col">Comportamiento</th><th scope="col">Aplicables</th>${Object.values(AUD_ADOPTION_STAGES).map(s=>`<th scope="col">${s.label}</th>`).join('')}</tr></thead><tbody>${table||'<tr><td colspan="7">Todavía no hay comportamientos asociados a esta iniciativa.</td></tr>'}</tbody></table></div>
   </details></section>`;
 }
 const result=audAdoptionSummary(x,b.id),eligible=result.rows.filter(p=>audApplicable(b,p));
 return `<section class="panel"><h2>Adopción por comportamiento</h2>${audBehaviorPicker(x,false,null,true)}${audPersonFilterHTML(x)}<p><b>${result.total}</b> personas aplicables · ${result.notApplicable} fuera del alcance de este comportamiento</p><div class="aud-adoption-cards">${Object.entries(AUD_ADOPTION_STAGES).map(([key,meta])=>`<button class="aud-stage-card" style="--aud-state:${meta.color}" onclick="audViewStagePeople(${audArgs(key)})"><span>${meta.label}</span><strong>${result.counts[key]}</strong><small>${result.total?(100*result.counts[key]/result.total).toLocaleString('es',{maximumFractionDigits:1}):0}% de las personas aplicables</small></button>`).join('')}</div><details><summary>Ver distribución por audiencia</summary><div class="aud-history">${[...new Set(eligible.flatMap(p=>audPersonAudienceIds(p).length?audPersonAudienceIds(p):['']))].map(id=>{const group=audAdoptionSummary(x,b.id,eligible.filter(p=>id?audPersonAudienceIds(p).includes(id):!audPersonAudienceIds(p).length));return `<article><b>${safe((x.audiences||[]).find(a=>a.id===id)?.name||'Sin audiencia')} · ${group.total} personas</b>${Object.entries(group.counts).map(([k,n])=>`<p>${AUD_ADOPTION_STAGES[k].label}: ${n}</p>`).join('')}</article>`;}).join('')||'<p>No hay personas aplicables en este filtro.</p>'}</div></details><details><summary>Criterios y acompañamiento</summary>${Object.entries(AUD_ADOPTION_STAGES).map(([k,v])=>`<p><b>${v.label}:</b> ${v.help} ${({unknown:'Recoger evidencia y revisar si hubo oportunidad.',understands:'Facilitar una primera práctica.',tries:'Dar apoyo y resolver dificultades.',performs:'Asegurar oportunidades y seguimiento.',sustains:'Mantener las condiciones y revisar retrocesos.'})[k]}</p>`).join('')}${b.adoptionCriteria?`<p><b>Para Sostiene:</b> ${safe(b.adoptionCriteria)}</p>`:''}</details></section>`;
}
function audViewStagePeople(stage){audPeopleView='adoption';audPersonFilters.adoptionState=stage;audienceTab='registro';audPeopleExpanded=true;audPeoplePage=0;audUIRender();}
function audienceMap(x,counts){return `<div class="ah-nav-tabs ah-distribution-tabs" role="group" aria-label="Distribución y estrategia"><button type="button" aria-pressed="${audDistributionView==='adoption'}" class="${audDistributionView==='adoption'?'is-active':''}" onclick="audDistributionView='adoption';if(!audBehaviorId)audChangeBehavior(AUD_GENERAL_ADOPTION);else audUIRender()">Adopción</button><button type="button" aria-pressed="${audDistributionView==='strategic'}" class="${audDistributionView==='strategic'?'is-active':''}" onclick="audDistributionView='strategic';audUIRender()">Mapa estratégico y estrategias</button></div>${audDistributionView==='adoption'?audAdoptionDistribution(x):audienceStrategicMap(x,counts)}`;}
