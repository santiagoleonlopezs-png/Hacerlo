/* Gestión individual. No se copian notas al estado compartido de la iniciativa. */
window.GI=(()=>{
 const esc=safe, today=audLocalDate, keys=['attendance','awareness','learning'],
 labels=['Asistencia','Sensibilización','Aprendizaje'],
 states={pending:'Pendiente',yes:'Asistió',no:'No asistió',partial:'Parcial',excused:'Justificada',qr:'QR por confirmar',out:'No convocada'},
 quick=['Todos','Requieren atención','Compromisos pendientes','Seguimientos vencidos'];
 const list=a=>Array.isArray(a)?a:[], norm=v=>String(v??'').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
 const options=(rows,val)=>rows.map(([v,l])=>`<option value="${esc(v)}" ${String(v)===String(val)?'selected':''}>${esc(l)}</option>`).join('');
 const button=(txt,call,cl='secondary')=>`<button type="button" class="${cl}" onclick="GI.${call}">${esc(txt)}</button>`;
 let s,dialog;
 function state(x){
  const key=csKey(x);
  if(!s||s.key!==key){dialog?.close();s={key,selected:new Set(),records:[],routes:[],page:0,tab:0,limits:['','',''],from:'',to:'',sort:-1,order:1,actionFilter:'',sessionFilter:'',attendanceFilter:'',emailQuery:null,emailFocus:''};}
  return s;
 }
 function valid(o){return o===s&&csKey(current())===o.key;}
 async function load(x,refresh=false){
  const o=state(x);
  if(o.loading)return o.loading;
  o.error='';o.ready=false;
  o.loading=(async()=>{
   try{
    if(!x._cloudId)throw Error('Sincroniza la iniciativa para consultar el seguimiento.');
    const {data,error}=await sb.rpc('gi_overview',{iid:x._cloudId});
    if(error)throw error;
    if(valid(o)){o.records=data.records;o.routes=data.routes;o.ready=true;}
   }catch(e){o.error=e.message||'No se pudo consultar el seguimiento.';}
   finally{if(valid(o)&&document.getElementById('gi-root'))refreshTable();}
  })();
  await o.loading;o.loading=null;
 }
 async function persist(kind,data,prev,extra={}){
  const o=s,initiative_id=current()._cloudId;
  const values={data,revision:crypto.randomUUID(),...extra};
  const db=sb.from('gi_records');
  const op=prev?db.update(values).eq('id',prev.id).eq('initiative_id',initiative_id).eq('revision',prev.revision):db.insert({...values,initiative_id,kind});
  const res=await op.select().single();
  if(res.error)throw Error(res.error.code==='PGRST116'?'Hay cambios recientes, posiblemente por QR. Cierra y vuelve a abrir la sesión antes de guardar.':res.error.message);
  if(!valid(o))throw Error('La iniciativa cambió.');
  o.records=[res.data,...o.records.filter(r=>r.id!==res.data.id)];
  refreshTable();return res.data;
 }
 function scope(x,a){
  const groups=audGroupIds(a),ids=list(a.audienceIds).map(String);
  if(groups.length)return audGroupPeople(x,groups);
  return list(x.audiencePeople).filter(p=>ids.includes('__transversal__')||audPersonAudienceIds(p).some(k=>ids.includes(k)));
 }
 const actionKey=(a,i)=>a.giKey||csToken(a,i);
 function actionFlags(a){const d=norm(a?.dimension);return {attendance:true,awareness:['entendimiento','disposicion','sensibilizacion'].includes(d),learning:d==='aprendizaje'};}
 function actionIndicators(x){const map=new Map();list(x.actions).forEach((a,i)=>{const flags=actionFlags(a);map.set(actionKey(a,i),flags);map.set(csToken(a,i),flags);});return map;}
 function sessionIndicators(d,flags){return {...d,awareness:!!d.awareness||!!(d.attendance&&flags?.awareness),learning:!!d.learning||!!(d.attendance&&flags?.learning)};}
 function actionRecords(x,o){
  if(!o.actionFilter)return [];
  const i=list(x.actions).findIndex((a,j)=>actionKey(a,j)===o.actionFilter);
  if(i<0)return [];
  const a=x.actions[i],keys=new Set([actionKey(a,i),csToken(a,i)]);
  return list(o.records).filter(r=>r.kind==='session'&&r.data.attendance&&keys.has(r.data.key)&&(!o.from||r.data.date>=o.from)&&(!o.to||r.data.date<=o.to));
 }
 function actionMarks(records,pid,sessionId=''){return records.filter(r=>!sessionId||String(r.id)===sessionId).map(r=>r.data.marks?.[String(pid)]).filter(v=>v&&v!=='out');}
 function metrics(x,p,o,indicatorMap=actionIndicators(x),behavior=audCurrentBehavior(x)){
  const pid=String(p.id),b=behavior,rows=[[],[],[]],notes=[],pending=[];
  const period=d=>(!o.from||d>=o.from)&&(!o.to||d<=o.to);
  const applies=ids=>!b||ids?.includes(b.id)||ids?.includes('__transversal__');
  for(const r of o.records){
   const d=r.data;
   if(r.kind==='note'){
    if(d.pid!==pid||!applies([d.behavior]))continue;
    if(period(d.date))notes.push(r);
    if(!d.closed&&(d.task||d.due))pending.push(r);
    continue;
   }
   const mark=d.marks?.[pid];
   if(!mark||mark==='out'||!period(d.date)||!applies(d.behaviors))continue;
   const indicators=sessionIndicators(d,indicatorMap.get(d.key));
   keys.forEach((k,i)=>{
    if(!indicators[k])return;
    const counted=['yes','no','partial'].includes(mark)&&d.date<=today();
    const label=!d.attendance&&mark==='yes'?'Completada':!d.attendance&&mark==='no'?'Sin completar':states[mark];
    rows[i].push({date:d.date,name:d.title,label,counted,done:counted&&mark==='yes'});
   });
  }
  for(const r of o.routes){
   if(r.pid!==pid||!period(r.date))continue;
   const ids=[...list(r.sources),...list(r.actions).map(v=>v.actionId)];
   const sources=list(x.actions).filter(a=>a.id&&ids.includes(String(a.id)));
   if(b&&!sources.some(a=>applies(a.behaviorIds)))continue;
   const idx=sources.length&&sources.every(a=>actionFlags(a).awareness)?1:2;
   const videos=list(r.videos).map(v=>v.title+' · '+(Number(v.duration)>0?Math.min(100,Math.max(0,Math.floor(100*(Number(v.seconds)||0)/Number(v.duration))))+'% visto':'sin duración registrada')+(v.question?(v.answered?' · respondió':' · sin respuesta'):''));
   rows[idx].push({date:r.date,name:r.title,label:(r.done?'Ruta completada':'En curso '+r.next+'/'+r.total)+(r.mode==='code'?' · código declarado':' · cuenta')+' '+videos.join(' • '),counted:true,done:r.done});
  }
  const stats=rows.map(items=>{
   const total=items.filter(v=>v.counted).length,n=items.filter(v=>v.done).length;
   return {items:items.sort((a,b)=>b.date.localeCompare(a.date)),n,total,rate:total?n/total:null};
  });
  const overdue=pending.some(r=>r.data.due&&r.data.due<today());
  return {p,stats,notes,pending,overdue,attention:overdue||stats.some(v=>v.rate!==null&&v.rate<.5),b};
 }
 function view(x){
  const o=state(x);
  const ids=new Set(list(x.audiencePeople).map(p=>String(p.id)));
  for(const id of o.selected)if(!ids.has(id))o.selected.delete(id);
  if(!o.ready&&!o.loading&&!o.error)queueMicrotask(()=>{if(valid(o))load(x)});
  return `<section class="panel gi" id="gi-root"><div class="gi-line"><h2>Gestión individual</h2>${button('Buscar personas','emailSearch()','primary')}${button('Registrar asistencia','bulk()','primary')}${button('Seguimiento de participantes','session()')}</div>
   <details class="gi-filters" ${o.filters?'open':''} ontoggle="GI.filters(this.open)"><summary>Filtros y opciones de visualización</summary>
   ${audPersonFilterHTML(x)}<div class="gi-line">${audBehaviorPicker(x)}
   ${['from','to'].map((k,i)=>`<label>${i?'Hasta':'Desde'}<input type="date" value="${o[k]}" onchange="GI.filter('${k}',this.value)"></label>`).join('')}
   ${labels.map((l,i)=>`<label>${l}<select onchange="GI.limit(${i},this.value)">${options([['','Todos'],['low','Menos del 50 %'],['missing','Sin datos'],['some','Con pendientes'],['all','100 %']],o.limits[i])}</select></label>`).join('')}
   ${button('Restablecer','reset()')}</div></details>
   <div id="gi-list">${table(x)}</div></section>`;
 }
 function table(x){
  if(!s.ready)return `<p role="status">${esc(s.error||'Consultando seguimiento…')}</p>${s.error?button('Reintentar','reload()'):''}`;
  if(s.to&&s.from>s.to)return '<p>Revisa las fechas del periodo.</p>';
  const actions=list(x.actions),actionOptions=actions.map((a,i)=>[actionKey(a,i),a.name||'Acción']);
  if(s.actionFilter&&!actionOptions.some(([k])=>k===s.actionFilter)){s.actionFilter=s.sessionFilter=s.attendanceFilter='';s.selected.clear();}
  const records=actionRecords(x,s),indicatorMap=actionIndicators(x);
  if(s.sessionFilter&&!records.some(r=>String(r.id)===s.sessionFilter)){s.sessionFilter='';s.selected.clear();}
  const marksByPerson=p=>actionMarks(records,p.id,s.sessionFilter);
  const query=s.emailQuery?lookupPeople(x,s):null,report=query?groupOverview(x,s,query.ids):null;
  if(report&&s.emailFocus&&!report.cohorts.has(s.emailFocus))s.emailFocus='';
  const focused=report&&s.emailFocus?report.cohorts.get(s.emailFocus):null;
  const emailIds=query?new Set(focused?focused.ids:query.ids):null;
  const data=audPersonRows(x).filter(p=>(!emailIds||emailIds.has(String(p.id)))&&(!s.actionFilter||marksByPerson(p).some(v=>!s.attendanceFilter||v===s.attendanceFilter))).map(p=>metrics(x,p,s,indicatorMap)).filter(m=>m.stats.every((v,i)=>{
   switch(s.limits[i]){case 'low':return v.total&&v.rate<.5;case 'all':return v.rate===1;case 'missing':return !v.total;case 'some':return v.items.some(z=>!z.done&&z.label!=='Justificada');default:return true;}
  }));
  const tests=[()=>true,m=>m.attention,m=>m.pending.length,m=>m.overdue];
  const filtered=data.filter(tests[s.tab]);
  const visible=new Set(filtered.map(m=>String(m.p.id)));for(const id of s.selected)if(!visible.has(id))s.selected.delete(id);
  if(s.sort>=0)filtered.sort((a,b)=>s.order*((a.stats[s.sort].rate??-1)-(b.stats[s.sort].rate??-1)));
  s.filtered=filtered;s.page=Math.min(s.page,Math.max(0,Math.ceil(filtered.length/40)-1));
  const start=s.page*40;
  return `${query?groupReportHTML(report,query,focused,filtered.length):''}<div class="gi-line"><label>Acción del Plan de Cambio<select onchange="GI.actionFilter('actionFilter',this.value)">${options([['','Todas las acciones'],...actionOptions],s.actionFilter)}</select></label>${s.actionFilter?`<label>Sesión<select onchange="GI.actionFilter('sessionFilter',this.value)">${options([['','Todas las sesiones'],...records.map(r=>[String(r.id),r.data.date+' · '+r.data.title])],s.sessionFilter)}</select></label><label>Estado de asistencia<select onchange="GI.actionFilter('attendanceFilter',this.value)">${options([['','Todos los convocados'],...Object.entries(states).filter(([k])=>k!=='out')],s.attendanceFilter)}</select></label>`:''}</div>
  <div class="gi-line gi-tabs">${quick.map((q,i)=>button(q+' · '+data.filter(tests[i]).length,'tab('+i+')',i===s.tab?'primary':'secondary')).join('')}${button('Actualizar','reload()')}</div>
  <div class="gi-line">${button('Seleccionar filtrados','selectAll(true)')}${s.selected.size?button('Limpiar selección','selectAll(false)')+button('Gestionar selección ('+s.selected.size+')','manageSelection()','primary'):'<button type="button" class="primary" disabled>Gestionar selección (0)</button>'+button('Asignar acción por correos','bulk(\'assign\')')}</div>
  <div class="gi-scroll"><table><thead><tr><th>Persona</th>${s.actionFilter?'<th>Estado en la acción</th>':''}${labels.map((l,i)=>'<th>'+button(l+(s.sort===i?(s.order===1?' ↑':' ↓'):''),'sort('+i+')')+'</th>').join('')}<th>Adopción actual</th></tr></thead>
  <tbody>${filtered.slice(start,start+40).map(({p,stats,b,overdue,pending},j)=>`<tr><td><label><input type="checkbox" onchange="GI.toggle(${start+j},this.checked)" ${s.selected.has(String(p.id))?'checked':''}> ${esc(p.name)}</label><small>${esc(p.job||p.code)}${overdue?' · Vencido':pending.length?' · Compromiso pendiente':''}</small>${query?'<small>'+esc(p.email||p.correo||'')+'</small>':''}</td>${s.actionFilter?'<td>'+esc([...new Set(marksByPerson(p))].map(v=>states[v]||v).join(' · '))+'</td>':''}
  ${stats.map((v,i)=>`<td>${button(v.total?v.n+'/'+v.total+' · '+Math.round(100*v.rate)+'%':v.items.length?'Sin evaluar':'—','person('+(start+j)+','+i+')','secondary gi-num '+(v.rate===null?'':v.rate<.5?'gi-low':v.rate===1?'gi-high':'gi-mid'))}</td>`).join('')}
  <td>${b?audStateBadge(p,b):audGeneralStateBadge(p)}</td></tr>`).join('')}</tbody></table></div>
  ${!filtered.length?'<p>Sin personas para estos filtros.</p>':''}
  <div class="gi-line">${start?button('Anterior','page(-1)'):''}${filtered.length?start+1+'–'+Math.min(start+40,filtered.length)+' de '+filtered.length:''}${filtered.length>start+40?button('Siguiente','page(1)'):''}</div>`;
 }
 function refreshTable(){const el=document.getElementById('gi-list');if(el&&valid(s))el.innerHTML=table(current());}
  function classificationForm(p=null){
  const field=(key,label,values)=>`<label>${label}<select name="${key}">${options([['',p?'Sin clasificar':'No modificar'],...Object.keys(values).map(v=>[v,v])],p?.[key]||'')}</select></label>`;
  return `<form data-classification>
   ${field('authority','Poder · Capacidad de incidencia',AUD_AUTH)}
   ${field('position','Interés · Posicionamiento',AUD_POSITION)}
   <small>La matriz usa el posicionamiento como indicador de interés.</small>
   ${p?'<div data-quadrant>Cuadrante actual · '+(audQuadrant(p)||'Sin clasificar')+'</div>':'<small>«No modificar» conserva la categoría de cada integrante.</small>'}
   <button type="submit" class="primary">Guardar clasificación</button>
   <div role="status" data-result></div></form>`;
 }
 function bindClassification(el,people,bulk){
  const o=s,form=el.querySelector('[data-classification]'),ids=new Set(people.map(p=>p.id));
  form.onsubmit=run(el,async()=>{
   if(!valid(o)||!el.isConnected)return;
   const x=current(),rows=list(x.audiencePeople).filter(p=>ids.has(p.id));
   if(!ids.size||rows.length!==ids.size)throw Error('La selección cambió. Vuelve a abrir la clasificación.');
   const data=new FormData(form),changes={};
   for(const key of ['authority','position']){
    const value=data.get(key);
    if(value!==null&&(!bulk||value!=='')&&rows.some(p=>(p[key]||'')!==value))changes[key]=value;
   }
   if(!Object.keys(changes).length)throw Error('Elige una categoría diferente para guardar.');
   const changed=new Set(rows.filter(p=>Object.entries(changes).some(([k,v])=>(p[k]||'')!==v)).map(p=>p.id));
   const count=audApplyPersonChanges(x,changed,changes,bulk);
   save();if(bulk)o.selected.clear();refreshTable();
   if(bulk)form.querySelectorAll('select,button').forEach(v=>v.disabled=true);
   else form.querySelector('[data-quadrant]').textContent='Cuadrante actual · '+(audQuadrant(rows[0])||'Sin clasificar');
   const result=form.querySelector('[data-result]');
   result.textContent=count===1?'Clasificación actualizada para 1 persona.':'Clasificación actualizada para '+count+' personas.';
   let synced=false;
   try{synced=(await confirmCloudSave())?.ok;}catch{}
   if(!synced)result.textContent+=' Sincronización pendiente. Revisa el estado de guardado.';
  });
 }
 function bulkClassification(){
  const o=state(current()),people=list(o.filtered).map(m=>m.p).filter(p=>o.selected.has(String(p.id)));
  if(!people.length)return alert('Selecciona personas para clasificar.');
  const el=panel('Clasificar selección ('+people.length+')',fold('Ver selección',people.map(p=>'<div>'+esc(p.name)+'</div>').join(''))+classificationForm());
  bindClassification(el,people,true);
 }
 function bulkAdoption(index=null){
  const x=current(),o=state(x),visible=new Set(list(o.filtered).map(m=>String(m.p.id)));
  const single=index!==null,person=single?o.filtered?.[index]?.p:null;
  const selected=list(x.audiencePeople).filter(p=>(single?person&&String(p.id)===String(person.id):o.selected.has(String(p.id)))&&visible.has(String(p.id)));
  if(!selected.length)return alert('Selecciona las personas del filtro antes de cambiar su adopción.');
  const behaviors=audAdoptionBehaviors(x).filter(b=>selected.some(p=>audApplicable(b,p)));
  const action=list(x.actions).find((a,i)=>actionKey(a,i)===o.actionFilter),record=o.records.find(r=>String(r.id)===o.sessionFilter);
  const currentBehavior=audCurrentBehavior(x),target=behaviors.some(b=>b.id===currentBehavior?.id)?currentBehavior.id:AUD_GENERAL_ADOPTION;
  const source=action?'Acción: '+action.name+(record?' · '+record.data.title:''):'';
  const el=panel(single?'Actualizar adopción · '+person.name:'Actualizar adopción masivamente',`<p><strong>${selected.length} personas seleccionadas del filtro actual.</strong> La valoración se guardará para cada persona aplicable en su historial.</p>
   <form><label>Alcance<select name="target">${options([[AUD_GENERAL_ADOPTION,'Transversal · Estado general'],...behaviors.map(b=>[b.id,audBehaviorName(b)])],target)}</select></label>
   <div id="gi-adoption-eligible" role="status"></div>
   <label>Estado observado<select name="stage" required>${options([['','Selecciona el estado'],...Object.entries(AUD_ADOPTION_STAGES).map(([k,v])=>[k,v.label])],'')}</select></label>
   <small id="gi-adoption-help">La asistencia no demuestra por sí sola comprensión o ejecución.</small>
   <label>Fecha de la observación<input type="date" name="observedOn" required max="${today()}" value="${record?.data.date&&record.data.date<=today()?esc(record.data.date):today()}"></label>
   <label>Fuente<input name="source" required maxlength="300" value="${esc(source)}" placeholder="Ej. Ejercicio, pregunta de comprensión o comprobación"></label>
   <label>Evidencia observada<textarea name="evidence" required maxlength="1600" placeholder="¿Qué fue lo que demostraron o explicaron las personas?"></textarea></label>
   <label>Oportunidad de observar<select name="context">${options(Object.entries(AUD_ADOPTION_CONTEXTS),'observed')}</select></label>
   <label>Autonomía<select name="autonomy">${options([['','Sin registrar'],['supported','Con apoyo'],['independent','Sin ayuda']],'')}</select></label>
   ${single?'':'<label class="gi-line"><input type="checkbox" name="bulkEvidence" required> Confirmo que la evidencia aplica a todas las personas seleccionadas que correspondan a este alcance.</label>'}
   <button class="primary">Guardar valoración</button></form>`);
  const f=el.querySelector('form'),targetInput=f.elements.namedItem('target'),stage=f.elements.namedItem('stage'),eligible=el.querySelector('#gi-adoption-eligible'),help=el.querySelector('#gi-adoption-help');
  const targets=()=>{const b=behaviors.find(b=>String(b.id)===targetInput.value);return targetInput.value===AUD_GENERAL_ADOPTION?selected:selected.filter(p=>audApplicable(b,p));};
  function update(){eligible.textContent=targets().length+' aplicables de '+selected.length+' seleccionadas.';help.textContent=AUD_ADOPTION_STAGES[stage.value]?.help||'La asistencia no demuestra por sí sola comprensión o ejecución.';}
  targetInput.onchange=update;stage.onchange=update;update();
  f.onsubmit=run(el,async()=>{
   if(!valid(o)||!el.isConnected)return;
   const data=Object.fromEntries(new FormData(f)),general=data.target===AUD_GENERAL_ADOPTION;
   data.scope=general?'general':'behavior';data.behaviorId=general?'':behaviors.find(b=>String(b.id)===data.target)?.id;
   const levels=Object.keys(AUD_ADOPTION_STAGES),targetId=general?AUD_GENERAL_ADOPTION:data.behaviorId;
   const higher=targets().filter(p=>levels.indexOf(audLatestAdoption(p,targetId)?.stage)>levels.indexOf(data.stage)).length;
   if(higher&&!confirm(higher+' personas tienen un estado de adopción superior. ¿Registrar igualmente esta nueva observación?'))return;
   const result=audRecordAdoption(x,new Set(selected.map(p=>p.id)),data,!single);
   save();if(!single)o.selected.clear();refreshTable();f.querySelectorAll('input,textarea,select,button').forEach(v=>v.disabled=true);
   const msg=el.querySelector('.gi-message');msg.textContent=result.updated+' personas valoradas'+(result.skipped?' · '+result.skipped+' no aplicables, sin cambios':'')+'.';
   try{const synced=await confirmCloudSave();if(!synced?.ok)msg.textContent+=' Sincronización pendiente; revisa el estado de guardado.';}catch{msg.textContent+=' Sincronización pendiente; revisa el estado de guardado.';}
  });
 }
 function group(ids=[...s.selected]){
  const x=current();
  if(!ids.length)return alert('Selecciona personas primero.');
  const name=prompt('Nombre del grupo interaudiencias para '+ids.length+' personas')?.trim();
  if(!name)return;
  if(audGroups(x).some(g=>norm(g.name)===norm(name)))return alert('Ya existe un grupo con ese nombre.');
  x.audienceGroupsV1=[...audGroups(x),{id:crypto.randomUUID(),name,audienceId:'',personIds:ids}];
  save();dialog?.close();s.selected.clear();audUIRender();
 }
 function panel(title,body){
  dialog?.close();const el=document.createElement('dialog');dialog=el;el.className='gi gi-side';
  el.innerHTML=`<div class="gi-line"><h2>${esc(title)}</h2><button type="button" class="secondary" onclick="this.closest('dialog').close()">Cerrar</button></div><div role="status" class="gi-message"></div>${body}`;
  el.addEventListener('close',()=>el.remove(),{once:true});document.body.append(el);el.showModal();
  return el;
 }
 function run(el,fn){
  return async e=>{
   e?.preventDefault();if(el.dataset.busy||!valid(s))return;
   el.dataset.busy='1';const msg=el.querySelector('.gi-message');msg.textContent='Procesando…';
   try{await fn(e);if(msg.textContent==='Procesando…')msg.textContent='';}
   catch(err){msg.textContent=err.message;el.scrollTop=0;}finally{delete el.dataset.busy;}
  };
 }
 function fold(label,body,open=false){return `<details ${open?'open':''}><summary>${esc(label)}</summary>${body||'<p>Sin registros.</p>'}</details>`;}
 function line(date,title,detail){return `<article><small>${esc(date)}</small><strong>${esc(title)}</strong><div>${esc(detail)}</div></article>`;}
 function selectionActions(){
  return fold('Acciones y grupos','<div class="gi-line">'+button('Asignar acción','selectionAction(0)')+button('Crear intervención','selectionAction(1)')+button('Crear grupo','selectionAction(2)')+'</div>');
 }
 function selectionAction(action){
  const x=current(),ids=JSON.parse(dialog.dataset.targets||'[]');
  if(!ids.length||!ids.every(id=>list(x.audiencePeople).some(p=>String(p.id)===id)))return alert('Revisa la selección antes de continuar.');
  if(action===0)return session(null,true,ids);
  if(action===1)return intervention(x,ids);
  if(action===2)return group(ids);
 }
 function manageSelection(){
  const x=current(),o=state(x);
  const rows=[...new Map(list(o.filtered).filter(m=>o.selected.has(String(m.p.id))).map(m=>[String(m.p.id),m])).values()];
  if(!rows.length||rows.length!==o.selected.size)return alert('Revisa la selección actual.');
  if(rows.length===1)return person(o.filtered.indexOf(rows[0]));
  const people=rows.map(m=>m.p),ids=people.map(p=>String(p.id));
  const stats=labels.map((label,i)=>{
   const total=rows.reduce((a,m)=>a+m.stats[i].total,0),n=rows.reduce((a,m)=>a+m.stats[i].n,0);
   return {n,total,rate:total?n/total:null};
  });
  const el=panel('Gestionar selección ('+ids.length+')',`
   ${fold('Personas seleccionadas',rows.map(m=>'<div>'+esc(m.p.name)+' · '+(m.b?audStateBadge(m.p,m.b):audGeneralStateBadge(m.p))+'</div>').join(''))}
   <div class="gi-line">${button('Clasificar','bulkClassification()')}${button('Actualizar adopción','bulkAdoption()')}</div>
   <div class="gi-line"><button type="button" class="primary" id="gi-add">＋ Registrar gestión</button><button type="button" class="secondary" id="gi-ai">✦ Sugerir intervención con IA</button></div>
   <div id="gi-suggestion"></div><div id="gi-form"></div>
   ${selectionActions()}
   ${labels.map((l,i)=>fold(l,rows.map(m=>'<div>'+esc(m.p.name)+' · '+(m.stats[i].total?m.stats[i].n+'/'+m.stats[i].total:'Sin evaluar')+'</div>').join(''))).join('')}
   ${fold('Historial de gestión',rows.map(m=>fold(m.p.name,m.notes.map(r=>line(r.data.date,r.data.type,r.data.text)).join(''))).join(''))}`);
  el.dataset.targets=JSON.stringify(ids);
  bindManagement(el,x,{stats,b:audCurrentBehavior(x),notes:rows.flatMap(m=>m.notes),pending:rows.flatMap(m=>m.pending)},people);
 }
 async function saveSelectionNotes(o,el,x,ids,d){
  if(!valid(o)||!el.isConnected||!x._cloudId)throw Error('Vuelve a abrir la selección.');
  const people=list(current().audiencePeople).filter(p=>ids.includes(String(p.id)));
  if(people.length!==ids.length||!ids.every(id=>o.selected.has(id)))throw Error('La selección cambió. Revísala antes de guardar.');
  if(d.behavior&&!audAdoptionBehaviors(current()).some(b=>b.id===d.behavior&&people.every(p=>audApplicable(b,p))))throw Error('El comportamiento debe aplicar a toda la selección.');
  const records=ids.map(pid=>({initiative_id:x._cloudId,kind:'note',data:{...d,pid},revision:crypto.randomUUID()}));
  const res=await sb.from('gi_records').insert(records).select();
  if(res.error)throw Error(res.error.message);
  if(!valid(o))return;
  o.records=[...res.data,...o.records];refreshTable();
  el.querySelector('#gi-form').innerHTML='<p role="status">Gestión registrada para '+ids.length+' personas.</p>';
  el.querySelector('#gi-add').disabled=true;
 }
 function personAdoption(){
  const index=s.filtered.findIndex(m=>String(m.p.id)===dialog.dataset.personId);
  if(index<0)return alert('La persona ya no está en el filtro actual. Vuelve a buscarla.');
  bulkAdoption(index);
 }
 function person(index,opened=-1){
  const x=current(),m=s.filtered[index],p=m.p;
  const history=list(p.adoptionHistory).filter(r=>m.b?r.behaviorId===m.b.id:r.scope==='general').slice().sort((a,b)=>b.observedOn.localeCompare(a.observedOn));
  const el=panel(p.name,`<p>${esc(p.job)} · ${esc(audPersonAudienceLabel(x,p))}</p>
   ${fold('Clasificación · Poder e interés',classificationForm(p))}
   ${m.stats.map((v,i)=>fold(labels[i]+' · '+(v.total?v.n+' de '+v.total:'Sin evaluar'),v.items.map(z=>line(z.date,z.name,z.label)).join(''),opened===i)).join('')}
   ${fold('Evolución de la adopción · '+(m.b?audBehaviorName(m.b):'Transversal'),(m.b?audStateBadge(p,m.b):audGeneralStateBadge(p))+'<div class="gi-line">'+button('Actualizar adopción','personAdoption()','primary')+'</div>'+history.map(r=>line(r.observedOn,AUD_ADOPTION_STAGES[r.stage]?.label,r.evidence||'')).join(''),true)}
   ${fold('Historial de gestión · '+m.notes.length,m.notes.slice().sort((a,b)=>b.data.date.localeCompare(a.data.date)).map(r=>{
    const d=r.data;
    return line(d.date,d.type+' · '+d.dimension,d.text)+(d.task||d.due?line(d.due||'Sin fecha',d.closed?'Cerrado':'Compromiso',d.task)+(d.closed?'':`<button class="secondary" data-close="${esc(r.id)}">Marcar cumplido</button>`):'');
   }).join(''),opened===4)}
   <div class="gi-line"><button class="primary" id="gi-add">＋ Registrar gestión</button><button class="secondary" id="gi-ai">✦ Sugerir intervención con IA</button></div>
   <div id="gi-suggestion"></div><div id="gi-form"></div>${selectionActions()}`);
  el.dataset.personId=String(p.id);bindClassification(el,[p],false);
  el.querySelectorAll('[data-close]').forEach(btn=>btn.onclick=run(el,async()=>{
   const r=m.notes.find(n=>n.id===btn.dataset.close);await persist('note',{...r.data,closed:today()},r);el.close();
  }));
  el.dataset.targets=JSON.stringify([String(p.id)]);
  bindManagement(el,x,m,[p]);
 }
 function bindManagement(el,x,m,people){
  const o=s,p=people[0],many=people.length>1,ids=people.map(v=>String(v.id));
  const choices=audAdoptionBehaviors(x,p).filter(b=>people.every(v=>audApplicable(b,v)));
  const form=(proposed='')=>{
   const host=el.querySelector('#gi-form');
   host.innerHTML=`<form><label>Fecha<input type="date" required name="date" value="${today()}" max="${today()}"></label>
    <label>Tipo de gestión<select name="type">${['Conversación individual','Sensibilización','Acompañamiento','Retroalimentación','Refuerzo de aprendizaje','Observación conductual','Reconocimiento','Otro'].map(t=>'<option>'+t+'</option>').join('')}</select></label>
    <label>Dimensión<select name="dimension">${dims.map(d=>'<option>'+esc(d)+'</option>').join('')}</select></label>
    <label>Comportamiento opcional<select name="behavior"><option value="">Transversal</option>${options(choices.map(b=>[b.id,audBehaviorName(b)]),m.b?.id)}</select></label>
    <label>¿Qué ocurrió?<textarea name="text" required maxlength="1600" placeholder="Registra hechos concretos. Evita datos sensibles."></textarea></label>
    <label>Compromiso o siguiente acción<textarea name="task" maxlength="1500">${esc(proposed)}</textarea></label>
    <label>Fecha de seguimiento<input type="date" name="due"></label>${many?'<label><input type="checkbox" required> Esta gestión y su seguimiento aplican a las '+ids.length+' personas.</label>':''}<button class="primary">Guardar gestión</button></form>`;
   host.querySelector('form').onsubmit=run(el,async e=>{
    const d=Object.fromEntries(new FormData(e.target));
    if(!d.text.trim()||d.due&&d.due<d.date)throw Error('Revisa la descripción y la fecha de seguimiento.');
    if(many)return saveSelectionNotes(o,el,x,ids,d);
    await persist('note',{...d,pid:String(p.id)});el.close();
   });host.scrollIntoView();
  };
  el.querySelector('#gi-add').onclick=()=>form();
  el.querySelector('#gi-ai').onclick=run(el,async()=>{
   const area=el.querySelector('#gi-suggestion'),o=s;
   const stats=m.stats.map((v,i)=>labels[i]+' '+(v.total?v.n+'/'+v.total:'sin medir')).join(', ');
   const stage=many?Object.entries(AUD_ADOPTION_STAGES).map(([key,meta])=>meta.label+' '+people.filter(v=>(m.b?audAdoptionState(v,m.b):audGeneralAdoptionState(v))===key).length).join(', '):AUD_ADOPTION_STAGES[m.b?audAdoptionState(p,m.b):audGeneralAdoptionState(p)]?.label||'No aplica';
   const source=list(x.actions).findIndex(a=>{const members=new Set(scope(x,a));return people.every(v=>members.has(v));});
   if(!confirm('Se consultará la IA con los indicadores, tipos de gestión y contexto de la iniciativa. No se enviarán las notas privadas. ¿Continuar?'))return;
   const brief='Guía breve para el gestor de cambio en español claro. Propón una intervención '+(many?'grupal para '+ids.length+' personas':'individual')+' según COM-B. Incluye una hipótesis por validar, una pregunta para conversar y un siguiente paso medible. No diagnostiques ni inventes causas. Datos: '+stats+', adopción '+stage+', compromisos abiertos '+m.pending.length+', gestiones recientes '+m.notes.slice(0,4).map(r=>r.data.type).join(', ')+'.';
   const a=x.actions?.[source];
   const {data}=source<0?{}:await sb.functions.invoke('hacerlo-ai-gateway',{body:{action:'communication_design',payload:{initiative_id:x._cloudId,behavior_id:'__studio__',studio_kind:'guide',studio_action_index:source,studio_action_id:String(a?.id||''),studio_action_name:a?.name||'Gestión individual',studio_brief:brief}}});
   if(!valid(o)||!el.isConnected)return;
   const proposal=list(data?.studioResource?.sections).map(z=>z.heading+' · '+z.body).join('\n');
   const text=proposal|| (m.stats[0].total&&m.stats[0].rate<.5?'Pregunta qué ha dificultado asistir. Acuerda un horario de nivelación y revisa la participación en una semana.':'Pide un ejemplo de ejecución, identifica una barrera y acuerda una práctica observada con fecha de revisión.');
   area.innerHTML=line(stats,proposal?'Sugerencia de IA para revisar':'IA no disponible · orientación básica',text)+'<button class="secondary">Usar como seguimiento</button>';
   area.querySelector('button').onclick=()=>form(text.slice(0,1500));
   const create=document.createElement('button');create.className='secondary';create.textContent='Crear intervención';area.append(create);
   create.onclick=()=>intervention(x,ids,text,m.b);
   area.scrollIntoView();
  });
 }

 const GI_ACTIVATION_TYPES={communication:{label:'Comunicado',dimension:'Entendimiento'},video:{label:'Video',dimension:'Entendimiento'},learning:{label:'Actividad de aprendizaje',dimension:'Aprendizaje'},training:{label:'Entrenamiento',dimension:'Aprendizaje'}};
 function launchGroupAction(x,id,type){
  const active=current();if(csKey(active)!==csKey(x))return alert('La iniciativa cambió. Abre la acción desde el Plan de Cambio.');
  const index=list(active.actions).findIndex(a=>a.id===id);if(index<0)return alert('La acción ya no está disponible.');
  if(type==='communication'&&typeof cacChooseAction==='function'&&typeof cacStartDirect==='function'){
   if(go('Centro de activación')===false)return;cacChooseAction(index);
   if(cacAction(current())?.action?.id!==id)return alert('Selecciona la acción nueva en el Centro de activación.');
   cacStartDirect('comunicacion');return;
  }
  if(typeof csOpen==='function'&&csOpen(index)===true&&typeof csNew==='function')csNew(type==='video'?'video':type==='training'?'guide':'capsuleQuiz');
 }
 function intervention(x,ids,text='',behavior=null,preset=null){
  const o=state(x),chosen=new Set(ids.map(String));ids=list(x.audiencePeople).filter(p=>chosen.has(String(p.id))).map(p=>String(p.id));
  if(!ids.length)return alert('Selecciona personas primero.');
  const type=preset?.type&&GI_ACTIVATION_TYPES[preset.type]?preset.type:'communication',defaultDim=preset?GI_ACTIVATION_TYPES[type].dimension:dims[0];
  const name=preset?String(preset.title||'Seguimiento').slice(0,150):'';
  const el=panel('Crear intervención',`<p>Se creará un grupo de ${ids.length} persona(s) en la iniciativa y una acción pendiente. No se enviarán mensajes.</p>
   <form>${preset?`<label>Qué quieres preparar<select name="kind">${options(Object.entries(GI_ACTIVATION_TYPES).map(([k,v])=>[k,v.label]),type)}</select></label>`:''}<label>Nombre de la intervención<input required name="title" maxlength="150" value="${esc(name)}"></label>
   <label>Nombre del grupo de seguimiento<input required name="group" maxlength="100" value="${preset?esc((name+' · '+today()).slice(0,100)):''}"></label>
   <label>Dimensión<select name="dimension">${options(dims.map(d=>[d,d]),dims.includes(defaultDim)?defaultDim:dims[0])}</select></label>
   <label>Fecha<input type="date" name="start" required value="${today()}"></label>
   <label>Descripción para el plan compartido<textarea name="description" maxlength="1500">${esc(text.slice(0,1500))}</textarea></label>
   ${preset?'<small>Luego podrás continuar en el Centro de activación para preparar el recurso y revisar sus destinatarios.</small>':''}<button class="primary">Guardar en Intervenciones</button></form>`);
  const f=el.querySelector('form');if(preset)f.elements.namedItem('kind').onchange=v=>{const d=GI_ACTIVATION_TYPES[v.target.value]?.dimension;if(dims.includes(d))f.elements.namedItem('dimension').value=d;};
  f.onsubmit=run(el,async e=>{
   if(!valid(o)||!el.isConnected)return;
   const d=Object.fromEntries(new FormData(e.target)),name=d.group.trim();
   if(!name||!d.title.trim()||audGroups(x).some(g=>norm(g.name)===norm(name)))throw Error('Completa el título y usa un nombre de grupo nuevo.');
   const currentIds=list(x.audiencePeople).filter(p=>ids.includes(String(p.id))).map(p=>String(p.id));
   if(currentIds.length!==ids.length)throw Error('La lista de personas cambió. Vuelve a consultarla antes de guardar.');
   const audienceIds=[...new Set(x.audiencePeople.filter(p=>ids.includes(String(p.id))).flatMap(audPersonAudienceIds))];
   if(!audienceIds.length)throw Error('Vincula antes las personas a una audiencia.');
   const group={id:crypto.randomUUID(),name,audienceId:'',personIds:ids};
   const kind=GI_ACTIVATION_TYPES[d.kind]?d.kind:type,id=crypto.randomUUID(),description=preset?('Formato previsto: '+GI_ACTIVATION_TYPES[kind].label+'. '+d.description).slice(0,1500):d.description;
   x.audienceGroupsV1=[...audGroups(x),group];
   x.actions=[...list(x.actions),{id,name:d.title.trim(),dimension:d.dimension,start:d.start,end:d.start,description,status:'Pendiente',audienceGroupIds:[group.id],audienceIds,behaviorIds:behavior?[behavior.id]:[],mechanisms:preset&&kind==='communication'?['comunicacion']:['ninguno']}];
   save();o.selected.clear();audUIRender();
   if(!preset){el.close();const sync=await confirmCloudSave();if(!sync.ok)alert(sync.message||'Revisa la sincronización de la intervención.');return;}
   f.querySelectorAll('input,textarea,select,button').forEach(v=>v.disabled=true);
   let sync;try{sync=await confirmCloudSave();}catch{sync=null;}
   if(!valid(o)||!el.isConnected)return;
   const msg=el.querySelector('.gi-message');msg.textContent=sync?.ok?'Acción y grupo guardados. No se ha enviado contenido.':'Acción creada localmente; verifica la sincronización antes de continuar.';
   if(sync?.ok){const next=document.createElement('button');next.className='primary';next.type='button';next.textContent=kind==='communication'?'Preparar comunicado':kind==='video'?'Preparar video':kind==='training'?'Preparar guía de entrenamiento':'Preparar actividad de aprendizaje';el.append(next);next.onclick=()=>{el.close();launchGroupAction(x,id,kind);};}
  });
 }
 function matchEmails(input,people){
  const directory=new Map(),seen=new Set(),issues=[],indices=[];
  let repeats=0;
  people.forEach((p,i)=>{
   const key=String(p.email||p.correo||'').trim().toLowerCase();
   if(key)directory.set(key,directory.has(key)?-1:i);
  });
  const entries=input.replace(/([^,;\n\t<>]*)<([^<>]+)>/g,(_,prefix,email)=>' '+prefix.split(/\s+/).filter(v=>v.includes('@')).join(' ')+' '+email+' ').split(/[\s,;]+/).filter(Boolean);
  for(const raw of entries){
   const key=raw.toLowerCase().replace(/^mailto:/,'');
   if(seen.has(key)){repeats++;continue;}
   seen.add(key);
   const i=directory.get(key);
   if(!/^[^@\s<>]+@[^@\s<>]+\.[^@\s<>]+$/.test(key))issues.push(raw+' · formato inválido');
   else if(i===undefined)issues.push(raw+' · fuera de la lista');
   else if(i===-1)issues.push(raw+' · correo ambiguo');
   else indices.push(i);
  }
  return {indices,issues,repeats};
 }
 // Consulta local de la base autorizada de esta iniciativa: no registra asistencia ni escribe datos.
 function lookupEmails(x,input){
  const directory=list(x.audiencePeople).filter(p=>p.id!=null&&String(p.id)!=='');
  const result=matchEmails(String(input||''),directory);
  return {...result,ids:[...new Set(result.indices.map(i=>String(directory[i].id)))]};
 }
 function groupOverview(x,o,ids){
  const matched=new Set(ids.map(String)),people=[...new Map(list(x.audiencePeople).filter(p=>matched.has(String(p.id))).map(p=>[String(p.id),p])).values()];
  const allPeriod={...o,from:'',to:''},indicatorMap=actionIndicators(x),rows=people.map(p=>metrics(x,p,allPeriod,indicatorMap,null));
  const cohorts=new Map(),sessions=[],routeMap=new Map();
  const cohort=(key,label,values,preset=null)=>{const c={key,label,ids:[...new Set(values.map(String))].filter(id=>matched.has(id)),preset};cohorts.set(key,c);return c;};
  const idsOf=predicate=>rows.filter(predicate).map(m=>String(m.p.id));
  const coverage=['Asistencia confirmada','Sensibilización registrada','Aprendizaje registrado'].map((label,i)=>cohort('coverage:'+i,label,idsOf(m=>m.stats[i].n>0)));
  const stages=Object.entries(AUD_ADOPTION_STAGES).map(([key,value])=>cohort('stage:'+key,value.label,idsOf(m=>audGeneralAdoptionState(m.p)===key)));
  list(o.records).forEach((r,index)=>{
   if(r.kind!=='session'||!r.data?.attendance)return;
   const d=r.data,key='session:'+String(r.id||index),marks=people.map(p=>[String(p.id),d.marks?.[String(p.id)]]).filter(([,v])=>v&&v!=='out');
   if(!marks.length)return;
   const groups=Object.keys(states).filter(v=>v!=='out').map(v=>cohort(key+':'+v,states[v]+' · '+(d.title||'Sesión'),marks.filter(([,status])=>status===v).map(([id])=>id)));
   sessions.push({date:d.date,title:d.title||'Sesión',groups,invited:marks.length});
  });
  sessions.sort((a,b)=>String(b.date||'').localeCompare(String(a.date||'')));
  for(const r of list(o.routes)){
   const pid=String(r.pid);if(!matched.has(pid))continue;
   const key='route:'+String(r.id||r.title||'ruta');
   if(!routeMap.has(key))routeMap.set(key,{key,title:r.title||'Ruta de aprendizaje',started:new Set(),done:new Set(),videos:new Map()});
   const row=routeMap.get(key);row.started.add(pid);if(r.done)row.done.add(pid);
   list(r.videos).forEach((v,i)=>{
    const vk=String(i)+':'+String(v.title||'Video');if(!row.videos.has(vk))row.videos.set(vk,{key:vk,title:v.title||'Video',seen:new Set(),full:new Set(),answers:new Set(),question:false});
    const video=row.videos.get(vk),seconds=Number(v.seconds)||0,duration=Number(v.duration)||0;
    if(seconds>0)video.seen.add(pid);if(duration>0&&seconds>=duration)video.full.add(pid);if(v.question)video.question=true;if(v.question&&v.answered)video.answers.add(pid);
   });
  }
  const unfinished=new Set(),routes=[...routeMap.values()].map(r=>{
   const pending=[...r.started].filter(id=>!r.done.has(id));pending.forEach(id=>unfinished.add(id));
   return {title:r.title,started:cohort(r.key+':started','Iniciaron · '+r.title,[...r.started]),done:cohort(r.key+':done','Completaron · '+r.title,[...r.done]),pending:cohort(r.key+':pending','Ruta en curso · '+r.title,pending),videos:[...r.videos.values()].map(v=>({title:v.title,seen:cohort(r.key+':'+v.key+':seen','Vieron · '+v.title,[...v.seen]),full:cohort(r.key+':'+v.key+':full','Vieron completo · '+v.title,[...v.full]),answered:cohort(r.key+':'+v.key+':answers','Respondieron · '+v.title,[...v.answers]),question:v.question}))};
  });
  const suggestions=[
   cohort('gap:awareness','Sin participación de sensibilización registrada',idsOf(m=>m.stats[1].n===0),{type:'communication',title:'Contextualizar el cambio',description:'Revisar si las personas necesitan contexto, resolver dudas y preparar un comunicado o video introductorio. No hay participación de sensibilización completada registrada.'}),
   cohort('gap:attendance','Con alguna ausencia o participación parcial registrada',idsOf(m=>m.stats[0].items.some(v=>v.counted&&!v.done)),{type:'training',title:'Recuperar la sesión de cambio',description:'Confirmar qué faltó en la sesión e invitar al grupo a un espacio de recuperación, con oportunidad de practicar.'}),
   cohort('gap:learning','Sin aprendizaje completado registrado o con ruta en curso',idsOf(m=>m.stats[2].n===0||unfinished.has(String(m.p.id))),{type:'learning',title:'Reforzar el aprendizaje',description:'Revisar el avance de las rutas y preparar una actividad breve con una pregunta o práctica de comprobación.'}),
   cohort('gap:adoption','Sin evidencia suficiente de adopción transversal',idsOf(m=>audGeneralAdoptionState(m.p)==='unknown'),{type:'learning',title:'Verificar comprensión',description:'Recoger evidencia de comprensión mediante una pregunta o práctica. No concluir falta de comprensión solo por ausencia de registros.'}),
   cohort('gap:followup','Con compromisos de seguimiento abiertos',idsOf(m=>m.pending.length>0),{type:'training',title:'Dar seguimiento a compromisos',description:'Revisar los compromisos abiertos y acordar el siguiente paso con las personas seleccionadas.'})
  ].filter(c=>c.ids.length);
  return {people,coverage,stages,cohorts,sessions,routes,suggestions};
 }
 function groupReportHTML(report,query,focused,visible){
  const n=report.people.length,ratio=c=>c.ids.length+' de '+n;
  const viewGroup=(c,label='Ver '+c.ids.length)=>c.ids.length?button(label,'emailFocus('+audArgs(c.key)+')'):'';
  const issues=query.issues.length?fold('Ver '+query.issues.length+' entradas por revisar',query.issues.map(v=>'<div>'+esc(v.replace(' · fuera de la lista',' · sin persona registrada'))+'</div>').join('')):'';
  return `<section class="gi-group-report"><div class="gi-line"><h3>Grupo consultado · ${n} personas</h3>${button('Editar búsqueda','emailSearch()')}${button('Quitar búsqueda','clearEmailSearch()')}</div>
   <small>${query.repeats} repetidos · ${query.issues.length} descartados. Resumen de los registros disponibles de toda la iniciativa. Esta consulta no crea grupos ni envía contenido.</small>${issues}
   ${n?`<div class="gi-group-kpis">${report.coverage.map(c=>`<div><small>${esc(c.label)}</small><strong>${ratio(c)}</strong>${viewGroup(c,'Ver personas')}</div>`).join('')}</div><small>Personas con al menos un registro completado en cada dimensión.</small>
   <details><summary>Adopción actual · transversal</summary><div class="gi-line">${report.stages.map(c=>c.ids.length?viewGroup(c,c.label+' · '+c.ids.length):`<small>${esc(c.label)} · 0</small>`).join('')}</div></details>
   <details><summary>Sesiones y asistencias · ${report.sessions.length}</summary>${report.sessions.length?report.sessions.map(r=>`<article class="gi-group-row"><div><strong>${esc(r.title)}</strong><small>${esc(r.date)} · ${r.invited} convocados de este grupo</small></div><div class="gi-line">${r.groups.filter(c=>c.ids.length).map(c=>viewGroup(c,states[c.key.split(':').pop()]+' · '+c.ids.length)).join('')}</div></article>`).join(''):'<small>No hay registros de asistencia para este grupo.</small>'}</details>
   <details><summary>Rutas y videos con seguimiento · ${report.routes.length}</summary>${report.routes.length?report.routes.map(r=>`<article class="gi-group-row"><strong>${esc(r.title)}</strong><div class="gi-line">${viewGroup(r.started,'Iniciaron · '+r.started.ids.length)}${viewGroup(r.done,'Completaron · '+r.done.ids.length)}${viewGroup(r.pending,'En curso · '+r.pending.ids.length)}</div>${r.videos.map(v=>`<div><small>${esc(v.title)}</small><div class="gi-line">${v.seen.ids.length?viewGroup(v.seen,'Vieron · '+v.seen.ids.length):'<small>Sin reproducción registrada</small>'}${v.full.ids.length?viewGroup(v.full,'Completaron video · '+v.full.ids.length):''}${v.question&&v.answered.ids.length?viewGroup(v.answered,'Respondieron · '+v.answered.ids.length):''}</div></div>`).join('')}</article>`).join(''):'<small>No hay rutas o videos con seguimiento registrado para estas personas.</small>'}</details>
   <details><summary>Acciones sugeridas · ${report.suggestions.length}</summary>${report.suggestions.length?report.suggestions.map(c=>`<article class="gi-group-row"><div><strong>${esc(c.preset.title)}</strong><small>${c.ids.length} · ${esc(c.label)}</small></div><div class="gi-line">${viewGroup(c,'Ver personas')}${button('Preparar acción','prepareEmailAction('+audArgs(c.key)+')','primary')}</div></article>`).join(''):'<small>No se identifican estas necesidades con los datos disponibles. Revisa la evidencia antes de tomar decisiones.</small>'}</details>`:'<p>No se encontraron personas registradas con esa búsqueda.</p>'}
   <div class="gi-line"><strong>${visible} personas en el resultado${focused?' · '+esc(focused.label):''}</strong>${focused?button('Volver al grupo completo','emailFocus(\'\')'):''}${visible?button('Copiar correos del resultado','copyEmailResult()'):''}${visible?button('Preparar acción para el resultado','prepareEmailAction()','primary'):''}</div>
   <small>La falta de un registro no significa que la persona no haya visto un comunicado o no comprenda el cambio. Los videos y rutas solo aparecen si cuentan con seguimiento identificado.</small></section>`;
 }
 function clearSecondaryFilters(o){o.selected.clear();o.limits=['','',''];o.from=o.to=audBehaviorId='';o.actionFilter=o.sessionFilter=o.attendanceFilter='';o.tab=o.page=0;audClearPeopleFilters();}
 function emailSearch(){
  const x=current(),o=state(x),el=panel('Buscar personas',`<form><label>Buscar por<select name="mode"><option value="name">Nombre o apellido</option><option value="email">Correo electrónico</option></select></label><label>Nombre o correos<textarea name="emails" required>${esc(o.emailQuery==='@name-selection'?'':o.emailQuery||'')}</textarea></label><small>Busca en toda la iniciativa. No modifica asistencia ni adopción.</small><div id="gi-email-preview" role="status"></div><div id="gi-name-results"></div><button type="submit" class="primary">Consultar grupo</button></form>`);
  const f=el.querySelector('form'),mail=f.elements.namedItem('emails'),mode=f.elements.namedItem('mode'),preview=el.querySelector('#gi-email-preview'),results=el.querySelector('#gi-name-results');
  mode.value=o.emailQuery&&o.emailQuery!=='@name-selection'?'email':'name';
  const normalize=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
  let matches=[],issues=[],repeats=0,ambiguous=new Set();
  const update=()=>{mail.placeholder=mode.value==='name'?'Pega un nombre por línea o separados por punto y coma':'Pega uno o varios correos';results.innerHTML='';if(mode.value==='email'){const r=lookupEmails(x,mail.value);preview.textContent=mail.value.trim()?r.ids.length+' personas identificadas · '+r.issues.length+' descartados':'';return;}
   const names=mail.value.split(/[\r\n;\t]+/).map(v=>v.trim()).filter(Boolean),seen=new Set(),found=new Map(),confirmed=new Set();issues=[];repeats=0;
   for(const name of names){const key=normalize(name).replace(/\s+/g,' ');if(seen.has(key)){repeats++;continue;}seen.add(key);
    const terms=key.split(' '),directory=list(x.audiencePeople).filter(p=>p.id!=null&&String(p.id)!=='');
    const exact=directory.filter(p=>normalize(p.name||p.nombre).replace(/\s+/g,' ')===key);
    const hits=exact.length?exact:directory.filter(p=>terms.every(t=>normalize(p.name||p.nombre).includes(t)));
    if(!hits.length)issues.push(name+' · sin coincidencia');
    if(hits.length>1)issues.push(name+' · varias coincidencias, selecciona la persona');
    for(const p of hits){found.set(String(p.id),p);if(hits.length===1)confirmed.add(String(p.id));}
   }
   matches=[...found.values()];ambiguous=new Set(matches.filter(p=>!confirmed.has(String(p.id))).map(p=>String(p.id)));
   preview.textContent=matches.length+' coincidencias · '+issues.length+' por revisar · '+repeats+' repetidos';
   results.innerHTML=issues.map(v=>'<small>'+esc(v)+'</small>').join('')+matches.map((p,i)=>'<label><input type="checkbox" name="person" value="'+i+'" '+(ambiguous.has(String(p.id))?'':'checked')+'> '+esc(p.name||p.nombre)+' · '+esc(p.email||p.correo||'Sin correo')+' · '+esc(p.role||p.cargo||p.position||'')+'</label>').join('');
  };mail.oninput=update;mode.onchange=()=>{mail.value='';update();};update();
  f.onsubmit=e=>{e.preventDefault();if(!valid(o)||!mail.value.trim())return;if(mode.value==='name'){const chosen=[...results.querySelectorAll('input:checked')].map(v=>matches[Number(v.value)]).filter(Boolean);if(!chosen.length)return; o.emailQuery='';o.nameQueryIds=chosen.map(p=>String(p.id));o.nameQueryIssues=issues;o.nameQueryRepeats=repeats;o.emailQuery='@name-selection';}else{o.nameQueryIds=null;o.emailQuery=mail.value.trim();}o.emailFocus='';el.close();clearSecondaryFilters(o);};
 }
 function lookupPeople(x,o){return o.emailQuery==='@name-selection'?{ids:list(o.nameQueryIds).filter(id=>list(x.audiencePeople).some(p=>String(p.id)===id)),issues:list(o.nameQueryIssues),repeats:o.nameQueryRepeats||0}:lookupEmails(x,o.emailQuery);}
 function emailFocus(key){const o=s,x=current();if(!o.emailQuery)return;const report=groupOverview(x,o,lookupPeople(x,o).ids);if(key&&!report.cohorts.has(key))return;o.emailFocus=key;clearSecondaryFilters(o);}
 function openCell(ids,scope){
  const x=current(),o=state(x),validIds=new Set(list(x.audiencePeople).map(p=>String(p.id)));
  o.nameQueryIds=[...new Set(ids.map(String))].filter(id=>validIds.has(id));o.nameQueryIssues=[];o.nameQueryRepeats=0;o.emailQuery='@name-selection';o.emailFocus='';
  audienceTab='individual';clearSecondaryFilters(o);audBehaviorId=audAdoptionBehaviors(x).some(b=>b.id===scope)?scope:AUD_GENERAL_ADOPTION;audUIRender();
 }
 function clearEmailSearch(){s.emailQuery=null;s.emailFocus='';s.selected.clear();s.page=0;refreshTable();}
 function copyEmailResult(){
  const people=list(s.filtered).map(m=>m.p),emails=[...new Set(people.map(p=>String(p.email||p.correo||'').trim()).filter(Boolean))];
  if(!emails.length)return alert('No hay correos para copiar.');
  const el=panel('Correos del resultado',`<p>${emails.length} correos únicos. Copia la lista para usarla en los canales autorizados de tu organización.</p><textarea readonly>${esc(emails.join('; '))}</textarea><button class="primary" id="gi-copy-result">Copiar correos</button>`);
  const box=el.querySelector('textarea');el.querySelector('#gi-copy-result').onclick=async()=>{box.focus();box.select();try{await navigator.clipboard.writeText(box.value);el.querySelector('.gi-message').textContent='Correos copiados.';}catch{el.querySelector('.gi-message').textContent='Selecciona y copia la lista de correos.';}};
 }
 function prepareEmailAction(key){
  const x=current(),o=s;if(!o.emailQuery)return;
  const report=groupOverview(x,o,lookupPeople(x,o).ids),c=key?report.cohorts.get(key):null;
  const ids=key?(c?.ids||[]):list(o.filtered).map(m=>String(m.p.id));if(!ids.length)return alert('No hay personas en ese resultado.');
  const preset=c?.preset||{type:'communication',title:'Seguimiento al grupo consultado',description:''};
  intervention(x,ids,preset.description||'',null,preset);
 }
 // No reemplaza la convocatoria: actualiza únicamente las identidades reconocidas.
 function mergeBulkMarks(previous,ids,mode,invitees=[]){
  const marks=new Map(Object.entries(previous||{}));
  const matched=new Set(ids.map(String));
  let changed=0,already=0,conflicts=0,absent=0;
  const apply=(id,target)=>{
   const old=marks.get(id);
   if((target==='pending'&&old&&old!=='out')||old===target){already++;return;}
   if((target==='yes'&&['no','partial','excused'].includes(old))||(target==='no'&&['yes','partial','excused','qr'].includes(old)))conflicts++;
   marks.set(id,target);changed++;
  };
  for(const id of matched)apply(id,mode==='assign'?'pending':mode==='absent'?'no':'yes');
  if(mode==='attendance')for(const id of new Set(invitees.map(String))){
   if(matched.has(id))continue;
   absent++;apply(id,'no');
  }
  return {marks:Object.fromEntries(marks),changed,already,conflicts,absent};
 }
 // Usa las asociaciones reales de personas, no los totales estimados de las audiencias.
 function invitationCatalog(x){
  const people=list(x.audiencePeople).filter(p=>p.id!=null&&String(p.id)!==''),validIds=new Set(people.map(p=>String(p.id))),members=new Map();
  for(const p of people)for(const id of audPersonAudienceIds(p)){
   if(!members.has(id))members.set(id,new Set());members.get(id).add(String(p.id));
  }
  const audiences=list(x.audiences).filter(a=>a.id!=null&&String(a.id)!=='').map(a=>({id:String(a.id),name:a.name||'Audiencia sin nombre',ids:[...(members.get(String(a.id))||[])]}));
  const groups=audGroups(x).filter(g=>g.id!=null&&String(g.id)!=='').map(g=>({id:String(g.id),name:g.name||'Grupo sin nombre',detail:g.audienceId?audiences.find(a=>a.id===String(g.audienceId))?.name||'Audiencia no disponible':'Interaudiencias',ids:[...new Set(audGroupMembers(x,g).map(p=>String(p.id)).filter(id=>validIds.has(id)))]}));
  return {audiences,groups};
 }
 function invitationSelection(catalog,audienceIds,groupIds){
  const audiences=new Set(audienceIds.map(String)),groups=new Set(groupIds.map(String));
  return [...new Set([...catalog.audiences.filter(a=>audiences.has(a.id)),...catalog.groups.filter(g=>groups.has(g.id))].flatMap(v=>v.ids))];
 }
 async function bulk(mode='attendance'){
  const x=current(),o=state(x),actions=list(x.actions),assign=mode==='assign';
  if(!actions.length)return alert('Crea una acción en el Plan de Cambio para registrar participantes.');
  if(!list(x.audiencePeople).length)return alert('Registra primero las personas de la iniciativa.');
  const el=panel(assign?'Asignar acción por correos':'Registrar asistencia','<p>Consultando acciones y registros…</p>');
  await load(x);
  if(!valid(o)||!el.isConnected)return;
  el.querySelector('p').remove();
  if(o.error){el.querySelector('.gi-message').textContent=o.error;return;}
  el.insertAdjacentHTML('beforeend',`<form>${assign?'':'<label>Registrar los correos como<select id="gi-bulk-kind"><option value="attendance">Asistió</option><option value="absent">No asistió</option></select></label>'}<label>Correos de las personas<textarea id="gi-bulk-emails" required placeholder="Pega aquí los correos desde Excel, Teams o una lista"></textarea></label>
   <small>Busca en todas las personas de esta iniciativa, sin importar audiencia, grupo o filtro. Los correos sin coincidencia no crearán personas ni modificarán otros registros.</small>
   <div id="gi-bulk-matches" role="status" aria-live="polite"></div>
   <label>Acción del Plan de Cambio<select id="gi-bulk-action" required>${options([['','Selecciona la acción'],...actions.map((a,i)=>[i,(a.name||'Acción')+(a.dimension?' · '+a.dimension:'')+(a.start?' · '+a.start:'')])],'')}</select></label>
   <div id="gi-bulk-session" hidden><label>Sesión o actividad<select id="gi-bulk-record"></select></label><label id="gi-bulk-date-label">Fecha de la actividad<input id="gi-bulk-date" type="date" ${assign?'':`max="${today()}"`}></label></div>
   <small id="gi-bulk-indicators"></small>
   ${assign?'<small>Las personas nuevas quedarán pendientes de asistencia. Las ya asignadas conservarán su estado.</small>':`<section id="gi-bulk-complete" hidden><label class="gi-line"><input type="checkbox" id="gi-bulk-all"> Esta es la lista completa de asistentes: marcar al resto de invitados como No asistió</label><div id="gi-bulk-population-wrap" hidden><label>Población invitada<select id="gi-bulk-population"></select></label><div class="gi-population-options"><details id="gi-bulk-audiences-details"><summary id="gi-bulk-audiences-title">Audiencias</summary><div class="gi-population-list" id="gi-bulk-audiences"></div></details><details id="gi-bulk-groups-details"><summary id="gi-bulk-groups-title">Grupos</summary><div class="gi-population-list" id="gi-bulk-groups"></div></details><small>Selecciona las audiencias o grupos que fueron invitados. Las coincidencias entre ellos se cuentan una sola vez.</small></div><div id="gi-bulk-summary" role="status" aria-live="polite"></div><small>Solo la población elegida se marcará como No asistió. Fuera de ella se conservan los registros, salvo los correos de asistentes identificados.</small></div></section><small id="gi-bulk-hint">Los demás registros no se modificarán.</small>`}
   <div class="gi-line"><button type="submit" class="primary" disabled>${assign?'Asignar personas':'Registrar asistencia'}</button></div></form><div id="gi-bulk-result"></div>`);
  const f=el.querySelector('form'),mail=f.querySelector('textarea'),picker=f.querySelector('#gi-bulk-action'),sessionsHost=f.querySelector('#gi-bulk-session'),record=f.querySelector('#gi-bulk-record'),date=f.querySelector('#gi-bulk-date'),dateLabel=f.querySelector('#gi-bulk-date-label'),report=f.querySelector('#gi-bulk-matches'),submit=f.querySelector('button[type=submit]');
  const kind=f.querySelector('#gi-bulk-kind'),completeHost=f.querySelector('#gi-bulk-complete'),complete=f.querySelector('#gi-bulk-all'),populationWrap=f.querySelector('#gi-bulk-population-wrap'),population=f.querySelector('#gi-bulk-population'),summary=f.querySelector('#gi-bulk-summary'),hint=f.querySelector('#gi-bulk-hint'),indicatorHint=f.querySelector('#gi-bulk-indicators');
  const audList=f.querySelector('#gi-bulk-audiences'),groupList=f.querySelector('#gi-bulk-groups'),audTitle=f.querySelector('#gi-bulk-audiences-title'),groupTitle=f.querySelector('#gi-bulk-groups-title');
  const pickedAudiences=new Set(),pickedGroups=new Set();let catalog={audiences:[],groups:[]};
  let sessions=[],action=null,actionIndex=-1;
  const people=()=>list(x.audiencePeople).filter(p=>p.id!=null&&String(p.id)!=='');
  const match=()=>{const directory=people(),result=matchEmails(mail.value,directory);return {...result,ids:[...new Set(result.indices.map(i=>String(directory[i].id)))]};};
  const selectedRecord=()=>sessions.find(r=>r.id===record.value);
  const markMode=()=>assign?'assign':kind.value;
  const allIds=()=>[...new Set(people().map(p=>String(p.id)))];
  const invitationOptions=()=>{
   const all=people(),marks=selectedRecord()?.data?.marks||{};
   const existing=all.filter(p=>marks[String(p.id)]&&marks[String(p.id)]!=='out').map(p=>String(p.id));
   const targeted=action?scope(x,action).filter(p=>p.id!=null).map(p=>String(p.id)):[];
   return {existing:[...new Set(existing)],targeted:[...new Set(targeted)],all:allIds()};
  };
  const closing=()=>!!complete?.checked&&markMode()==='attendance'&&!!action;
  const invited=()=>closing()?population.value==='custom'?invitationSelection(invitationCatalog(x),[...pickedAudiences],[...pickedGroups]):invitationOptions()[population.value]||[]:[];
  const refreshTitles=()=>{if(assign)return;audTitle.textContent='Audiencias · '+(pickedAudiences.size?pickedAudiences.size+' seleccionadas de ':'')+catalog.audiences.length;groupTitle.textContent='Grupos · '+(pickedGroups.size?pickedGroups.size+' seleccionados de ':'')+catalog.groups.length;};
  const resetCustom=()=>{pickedAudiences.clear();pickedGroups.clear();if(!assign){populationWrap.querySelectorAll('.gi-population-list input').forEach(input=>input.checked=false);refreshTitles();}};
  const renderPopulationList=(target,rows,picked)=>{
   target.innerHTML=rows.length?rows.map(v=>`<label><input type="checkbox" value="${esc(v.id)}" ${picked.has(v.id)?'checked':''} ${v.ids.length?'':'disabled'}><span>${esc(v.name)}${v.detail?`<small>${esc(v.detail)}</small>`:''}</span><small class="gi-pop-count">${v.ids.length} ${v.ids.length===1?'persona':'personas'}</small></label>`).join(''):'<small>No hay elementos registrados.</small>';
   target.querySelectorAll('input').forEach(input=>input.onchange=()=>{if(input.checked)picked.add(input.value);else picked.delete(input.value);population.value='custom';refreshTitles();preview();});
  };
  const refreshPopulation=()=>{
   if(assign)return;
   const groups=invitationOptions(),chosen=population.value;catalog=invitationCatalog(x);
   const rows=[['','Selecciona quiénes fueron invitados'],['custom','Audiencias y grupos seleccionados'],['all','Transversal · Toda la iniciativa · '+groups.all.length],...(groups.existing.length?[['existing','Invitados ya registrados · '+groups.existing.length]]:[]),...(groups.targeted.length?[['targeted','Población asociada a la acción · '+groups.targeted.length]]:[])];
   population.innerHTML=options(rows,rows.some(([key])=>key===chosen)?chosen:'');
   renderPopulationList(audList,catalog.audiences,pickedAudiences);renderPopulationList(groupList,catalog.groups,pickedGroups);refreshTitles();
  };
  const preview=()=>{
   const result=match();
   report.textContent=mail.value.trim()?result.ids.length+' personas identificadas · '+result.issues.length+' correos descartados · '+result.repeats+' repetidos':'';
   if(result.issues.length)report.insertAdjacentHTML('beforeend',fold('Ver correos descartados',result.issues.map(v=>'<div>'+esc(v.replace(' · fuera de la lista',' · sin persona registrada'))+'</div>').join('')));
   const participants=invited(),isClosing=closing(),marked=new Set(result.ids),absent=participants.filter(id=>!marked.has(id)).length;
   if(!assign){
    completeHost.hidden=!(action&&markMode()==='attendance');populationWrap.hidden=!isClosing;population.disabled=!isClosing;population.required=isClosing;
    mail.required=!isClosing;
    const outside=result.ids.filter(id=>!participants.includes(id)).length;
    summary.textContent=isClosing&&population.value?(participants.length?participants.length+' invitados · '+participants.filter(id=>marked.has(id)).length+' asistieron · '+absent+' no asistieron'+(outside?' · '+outside+' asistentes fuera de esta población':''):'Selecciona al menos una audiencia o grupo con personas registradas.'):'';
    hint.textContent=isClosing?'Se cerrará la asistencia de la población seleccionada.':markMode()==='absent'?'Los correos identificados quedarán como No asistió (0). Los demás registros no se modificarán.':'Los correos identificados quedarán como Asistió. Los demás registros no se modificarán.';
   }
   indicatorHint.textContent=action?(actionFlags(action).awareness?'Se reflejará en Asistencia y Sensibilización.':actionFlags(action).learning?'Se reflejará en Asistencia y Aprendizaje como participación.':'Se reflejará en Asistencia.'):'';
   submit.disabled=(!result.ids.length&&(!isClosing||!participants.length||!!mail.value.trim()))||(isClosing&&!participants.length)||!action||!record.value||record.value==='new'&&!date.value;
   return {...result,participants,isClosing,absent};
  };
  const updateDate=()=>{
   const isNew=record.value==='new';
   dateLabel.style.display=isNew?'':'none';date.disabled=!isNew;date.required=isNew;
   refreshPopulation();preview();
  };
  const choose=()=>{
   actionIndex=picker.value===''?-1:Number(picker.value);action=actions[actionIndex]||null;
   sessionsHost.hidden=!action;record.disabled=!action;record.required=!!action;
   if(!assign){complete.checked=false;population.value='';resetCustom();}
   if(!action){record.innerHTML='';updateDate();return;}
   const keys=new Set([actionKey(action,actionIndex),csToken(action,actionIndex)]);
   sessions=o.records.filter(r=>r.kind==='session'&&keys.has(r.data.key)&&r.data.attendance);
   const rows=[...(sessions.length>1?[['','Selecciona una sesión']]:[]),...sessions.map(r=>[r.id,r.data.date+' · '+r.data.title]),['new','Nueva sesión o actividad']];
   record.innerHTML=options(rows,sessions.length===1?sessions[0].id:sessions.length?'':'new');
   const planned=String(action.start||'').slice(0,10);
   date.value=/^\d{4}-\d{2}-\d{2}$/.test(planned)&&(assign||planned<=today())?planned:today();
   updateDate();
  };
  mail.oninput=preview;picker.onchange=choose;record.onchange=()=>{if(!assign){complete.checked=false;population.value='';resetCustom();}updateDate();};date.oninput=preview;
  if(!assign){kind.onchange=()=>{if(markMode()!=='attendance')complete.checked=false;preview();};complete.onchange=preview;population.onchange=()=>{if(population.value!=='custom')resetCustom();else if(!pickedAudiences.size&&!pickedGroups.size){const first=catalog.audiences.some(a=>a.ids.length)?'#gi-bulk-audiences-details':'#gi-bulk-groups-details';f.querySelector(first).open=true;}preview();};}
  choose();
  f.onsubmit=run(el,async()=>{
   if(!valid(o)||!action||!record.value||!el.isConnected)return;
   const found=preview(),r=selectedRecord(),d=r?.data,isNew=record.value==='new';
   if(!found.ids.length&&(!found.isClosing||!found.participants.length||mail.value.trim()))throw Error('No hay correos identificados. Corrige la lista o déjala vacía si realmente nadie asistió.');
   if(found.isClosing&&!found.participants.length)throw Error('Selecciona la población invitada.');
   if(!isNew&&!r)throw Error('Selecciona una sesión válida.');
   const activityDate=d?.date||date.value;
   if(!activityDate||!assign&&activityDate>today())throw Error('Selecciona una fecha de asistencia válida que no sea futura.');
   if(isNew&&sessions.some(z=>z.data.date===activityDate&&norm(z.data.title)===norm(action.name)))throw Error('Ya existe ese registro para la fecha. Selecciónalo para actualizarlo.');
   const result=mergeBulkMarks(d?.marks,found.ids,markMode(),found.participants);
   if(found.isClosing&&!confirm('Se registrarán '+found.ids.length+' asistentes y '+result.absent+' ausentes de la población seleccionada.'+(found.issues.length?' Hay '+found.issues.length+' correos descartados; revísalos antes de confirmar.':'')+(result.conflicts?' Se modificarán '+result.conflicts+' estados previos.':'')+' ¿Confirmar la lista completa?'))return;
   if(!found.isClosing&&result.conflicts&&!confirm('Se actualizarán '+result.conflicts+' estados previos a '+(markMode()==='absent'?'No asistió':'Asistió')+'. ¿Continuar?'))return;
   let key=action.giKey||csToken(action,actionIndex);
   if(isNew&&!action.id&&!action.giKey&&!o.records.some(z=>z.kind==='session'&&z.data.key===key)){action.giKey=crypto.randomUUID();save();key=action.giKey;}
   if(action.giKey&&isNew){const saved=await confirmCloudSave();if(!saved?.ok)throw Error('Sincroniza la acción antes de guardar.');}
   if(!valid(o)||!el.isConnected)throw Error('La iniciativa cambió. Vuelve a abrir el registro.');
   const item=d?sessionIndicators({...d,marks:result.marks},actionFlags(action)):{key,title:action.name||'Acción',date:activityDate,behaviors:list(action.behaviorIds),...actionFlags(action),marks:result.marks};
   if(result.changed||d&&(!!d.awareness!==item.awareness||!!d.learning!==item.learning))await persist('session',item,r);
   if(!valid(o)||!el.isConnected)return;
   submit.hidden=true;f.querySelectorAll('input,textarea,select').forEach(v=>v.disabled=true);
   const done=el.querySelector('#gi-bulk-result');
   done.innerHTML=`<article><strong>${assign?'Asignación guardada':'Asistencia registrada'}</strong><div>${esc(action.name)} · ${esc(activityDate)}</div>${found.isClosing?`<div>${found.ids.length} asistentes · ${result.absent} ausentes</div>`:''}<div>${result.changed} ${assign?'asignadas':'actualizadas'} · ${result.already} sin cambios · ${found.issues.length} descartadas</div></article>`;
   if(!assign){const download=document.createElement('button');download.type='button';download.className='secondary';download.textContent=found.isClosing||markMode()==='absent'?'Descargar registro completo en Excel':'Descargar asistencia en Excel';download.onclick=()=>{try{exportAttendance(x,action,item,people(),found.isClosing||markMode()==='absent');}catch(err){el.querySelector('.gi-message').textContent=err.message;}};done.append(download);}
   done.scrollIntoView({block:'nearest'});
  });
 }
 // OOXML sin fórmulas ni conexión externa. Los textos y códigos se conservan como cadenas.
 function workbook(rows){
  const xml=t=>String(t??'').replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g,'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
  const ns='http://schemas.openxmlformats.org/',rel=ns+'officeDocument/2006/relationships',main=ns+'spreadsheetml/2006/main';
  const refs=(kind,to)=>`<Relationships xmlns="${ns}package/2006/relationships"><Relationship Id="rId1" Type="${rel}/${kind}" Target="${to}"/></Relationships>`;
  const files={
   '[Content_Types].xml':`<Types xmlns="${ns}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>`,
   '_rels/.rels':refs('officeDocument','xl/workbook.xml'),
   'xl/workbook.xml':`<workbook xmlns="${main}" xmlns:r="${rel}"><sheets><sheet name="Asistencia" sheetId="1" r:id="rId1"/></sheets></workbook>`,
   'xl/_rels/workbook.xml.rels':refs('worksheet','worksheets/sheet1.xml'),
   'xl/worksheets/sheet1.xml':`<worksheet xmlns="${main}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols><col min="1" max="9" width="30" customWidth="1"/></cols><sheetData>${rows.map((row,i)=>`<row r="${i+1}">${row.map((v,j)=>`<c r="${String.fromCharCode(65+j)}${i+1}" t="inlineStr"><is><t xml:space="preserve">${xml(v)}</t></is></c>`).join('')}</row>`).join('')}</sheetData><autoFilter ref="A1:I${rows.length}"/></worksheet>`
  };
  const encode=t=>new TextEncoder().encode(t),u16=n=>[n&255,(n>>>8)&255],u32=n=>[...u16(n),...u16(n>>>16)];
  const parts=[],central=[];let offset=0;
  for(const [name,value] of Object.entries(files)){
   const file=encode(name),bytes=encode(value);let crc=-1;
   for(const b of bytes){crc^=b;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}
   const header=[20,0,0,0,0,0,0,0,33,0,...u32(~crc),...u32(bytes.length),...u32(bytes.length),...u16(file.length),0,0];
   const local=new Uint8Array([80,75,3,4,...header,...file]);parts.push(local,bytes);
   central.push(80,75,1,2,20,0,...header,...Array(10).fill(0),...u32(offset),...file);
   offset+=local.length+bytes.length;
  }
  return new Blob([...parts,new Uint8Array(central),new Uint8Array([80,75,5,6,0,0,0,0,5,0,5,0,...u32(central.length),...u32(offset),0,0])],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
 }
 function exportAttendance(x,a,item,people,complete=false){
  const attendees=people.filter(p=>complete?item.marks[p.id]&&item.marks[p.id]!=='out':item.marks[p.id]==='yes');
  if(!attendees.length)throw Error('No hay registros para descargar.');
  const rows=[['Iniciativa','Acción','Sesión','Fecha','Código','Nombre','Correo','Cargo','Estado'],...attendees.map(p=>[x.name,a.name,item.title,item.date,p.code,p.name,p.email||p.correo,p.job,states[item.marks[p.id]]||''])];
  const link=document.createElement('a');link.href=URL.createObjectURL(workbook(rows));
  link.download='Asistencia_'+item.date+'_'+item.title.replace(/[^\p{L}\p{N}]+/gu,'_').slice(0,65)+'.xlsx';
  document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(link.href),60000);
 }

 function imported(rows,people){
  const marks=new Map(),tokens=new Map(Object.entries(states).map(([k,v])=>[norm(v),k]));
  for(const [v,k] of [['si','yes'],['no','no'],['completada','yes'],['sin completar','no'],['ausente','no'],['presente','yes']])tokens.set(v,k);
  for(const [i,row] of rows.entries()){
   const d=Object.fromEntries(Object.entries(row).map(([k,v])=>[norm(k),norm(v)]));
   const code=d.codigo,mail=d.correo||d.email;
   const hits=people.filter(p=>(code||mail)&&(!code||code===norm(p.code))&&(!mail||mail===norm(p.email)));
   const mark=tokens.get(d.estado||'asistio');
   if(hits.length!==1||!mark||mark==='qr'||marks.has(hits[0].id))throw Error('Fila '+(i+2)+' con código, correo o estado inválido, duplicado o fuera de convocatoria. No se aplicó el archivo.');
   marks.set(hits[0].id,mark);
  }
  return marks;
 }
 async function session(index=null,selected=false,targets=[...s.selected]){
  const x=current(),o=state(x),actions=list(x.actions);
  if(selected&&!targets.length)return alert('Selecciona personas primero.');
  if(!actions.length)return alert('Crea una acción en Intervenciones para registrar participantes.');
  const el=panel('Seguimiento de participantes','<p>Consultando sesiones…</p>');
  await load(x);
  if(!valid(o)||!el.isConnected)return;
  el.querySelector('p').remove();
  if(o.error){el.querySelector('.gi-message').textContent=o.error;return;}
  el.insertAdjacentHTML('beforeend',`<label>Acción del plan<select id="gi-action">${options(actions.map((a,i)=>[i,a.name]),index??0)}</select></label><div id="gi-dates"></div><div id="gi-edit"></div>`);
  const picker=el.querySelector('#gi-action'),dates=el.querySelector('#gi-dates'),edit=el.querySelector('#gi-edit');
  const choose=()=>{
   const i=Number(picker.value),a=actions[i],key=a.giKey||csToken(a,i);
   const sessions=o.records.filter(r=>r.kind==='session'&&r.data.key===key);
   dates.innerHTML=`<label>Registro<select>${options([['','＋ Nueva sesión o actividad'],...(selected?[]:sessions).map((r,j)=>[j,r.data.date+' · '+r.data.title])],selected||!sessions.length?'':0)}</select></label>`;
   const show=()=>{
    const r=selected?null:sessions[dates.querySelector('select').value],d=r?.data;
    let people=d?list(x.audiencePeople).filter(p=>Object.hasOwn(d.marks,p.id)):selected?list(x.audiencePeople).filter(p=>targets.includes(String(p.id))):scope(x,a);
    const manual=!d&&!selected&&!people.length&&!audGroupIds(a).length&&!list(a.audienceIds).length;
    if(manual)people=list(x.audiencePeople);
    const flags=d?sessionIndicators(d,actionFlags(a)):actionFlags(a);
    edit.innerHTML=`<form><div class="gi-line"><label>Nombre del espacio o actividad<input required maxlength="200" name="title" value="${esc(d?.title??a.name)}"></label><label>Fecha<input type="date" required name="date" value="${d?.date||today()}"></label></div>
    <div class="gi-line">${keys.map((k,j)=>`<label><input type="checkbox" name="${k}" ${flags[k]?'checked':''}> ${labels[j]}</label>`).join('')}</div>
    <small>Para contenidos asincrónicos desmarca Asistencia. No vuelvas a contar aquí rutas ya identificadas.</small>
    <h3>${people.length} participantes</h3>${!people.length?'<p>Sin convocatoria vinculada. Selecciona personas en Gestión individual y usa Asignar acción.</p>':''}
    <section id="gi-mail"><label>Confirmar asistencia por correos<textarea id="gi-emails" placeholder="Pega los correos separados por comas, espacios, punto y coma o saltos de línea"></textarea></label>
    <small>${manual?'Sin convocatoria previa. Solo se incluirán las personas que marques.':'Quienes no aparezcan en la lista conservarán su estado.'} No se envían mensajes.</small>
    <div role="status" id="gi-matches"></div>
    <div class="gi-line"><button type="button" class="secondary" id="gi-apply">Marcar coincidencias</button>
    <button type="submit" class="primary" value="excel">Guardar y descargar asistencia</button></div></section>
    <div class="gi-line"><button type="button" class="secondary" id="gi-all">Completar pendientes</button>
    <label>Importar Excel o CSV<input type="file" accept=".xlsx,.csv" id="gi-file"></label></div>
    <small>Columnas Código o Correo y Estado. Sin Estado se marca asistencia. Revisa antes de guardar.</small>
    <div class="gi-roster">${people.map((p,j)=>`<label>${esc(p.name)} · ${esc(p.code)}<select data-i="${j}"></select></label>`).join('')}</div>
    <div class="gi-line"><button class="primary" ${people.length?'':'disabled'}>Guardar</button><button type="submit" value="qr" class="secondary" ${people.length?'':'disabled'}>Guardar y generar QR</button></div></form><div id="gi-ticket"></div>`;
    const f=edit.querySelector('form'),fields=f.elements,boxes=[...f.querySelectorAll('[data-i]')];
    const update=()=>{
     const mode=fields.attendance.checked;
     boxes.forEach((box,j)=>{
      const value=box.value||d?.marks[people[j].id]||(manual?'out':'pending');
      const map=mode?states:{...states,yes:'Completada',no:'Sin completar'};
      box.innerHTML=options(Object.entries(map).filter(([k])=>k!=='qr'||value==='qr'),value);
     });
     f.querySelector('[value="qr"]').disabled=!mode||!people.length;
    };
    const mail=f.querySelector('#gi-emails'),report=f.querySelector('#gi-matches');
    const preview=()=>{
     const result=matchEmails(mail.value,people);
     report.textContent=mail.value.trim()?result.indices.length+' coincidencias · '+result.repeats+' repetidos · '+result.issues.length+' por revisar':'';
     if(result.issues.length)report.innerHTML+=fold('Revisar correos',result.issues.map(t=>'<div>'+esc(t)+'</div>').join(''));
     return result;
    };
    const apply=()=>{
     if(!fields.attendance.checked||!mail.value.trim())return true;
     const result=preview();
     if(!result.indices.length){report.prepend('No hay coincidencias. ');return false;}
     const changed=result.indices.filter(j=>['no','excused','partial'].includes(boxes[j].value)).length;
     if(changed&&!confirm('Se cambiarán '+changed+' registros previos a Asistió. ¿Continuar?'))return false;
     result.indices.forEach(j=>boxes[j].value='yes');
     mail.value='';report.prepend('Se marcaron '+result.indices.length+' asistentes. ');
     return true;
    };
    mail.oninput=preview;f.querySelector('#gi-apply').onclick=apply;
    fields.attendance.onchange=()=>{update();f.querySelector('#gi-mail').hidden=!fields.attendance.checked;};fields.attendance.onchange();
    f.querySelector('#gi-all').onclick=()=>boxes.forEach(box=>{if(box.value==='pending')box.value='yes';});
    f.querySelector('#gi-file').onchange=run(el,async e=>{
     const file=e.target.files[0];if(!file)return;
     const result=/\.xlsx$/i.test(file.name)?await eeReadXLSX(file):EE.records(EE.parseCSV(await file.text()));
     const marks=imported(result.rows,people);
     boxes.forEach((box,j)=>{if(marks.has(people[j].id))box.value=marks.get(people[j].id);});
     el.querySelector('.gi-message').textContent=marks.size+' coincidencias. Revisa y guarda.';
    });
    f.onsubmit=run(el,async e=>{
     const ticket=e.submitter?.value==='qr',download=e.submitter?.value==='excel';
     if(mail.value.trim()&&fields.attendance.checked&&preview().issues.length&&!confirm('Algunos correos requieren revisión. ¿Guardar solo los identificados y las marcas actuales?'))return;
     if(!apply())return;
     if(download&&!boxes.some(box=>box.value==='yes'))throw Error('No hay asistencias confirmadas.');
     if(!boxes.some(box=>box.value!=='out'))throw Error('Selecciona primero a los participantes.');
     if(!a.id&&!a.giKey){a.giKey=crypto.randomUUID();save();}
     if(a.giKey){const saved=await confirmCloudSave();if(!saved?.ok)throw Error('Sincroniza la acción antes de guardar.');}
     const item={key:a.giKey||key,title:fields.namedItem('title').value.trim(),date:fields.date.value,behaviors:d?.behaviors||list(a.behaviorIds),marks:Object.fromEntries(boxes.map((box,j)=>[people[j].id,box.value]))};
     keys.forEach(k=>item[k]=fields[k].checked);
     if(!item.title||!keys.some(k=>item[k])||!people.length)throw Error('Revisa el título, los indicadores y las personas.');
     if(!r&&sessions.some(z=>z.data.date===item.date&&norm(z.data.title)===norm(item.title)))throw Error('Ya existe esa sesión. Ábrela en Seguimiento de participantes o cambia su nombre.');
     if(ticket&&(!item.attendance||item.date!==today()))throw Error('El QR requiere una sesión de asistencia de hoy.');
     const qr=ticket?crypto.randomUUID():null;
     await persist('session',item,r,{qr,expires:qr?new Date(Date.now()+3600000).toISOString():null});
     if(download)exportAttendance(x,a,item,people);
     if(!ticket){el.close();return;}
     const url=location.origin+'/src/modules/diseno/asistencia.html#'+qr;
     edit.innerHTML=`<p>Sesión guardada. QR válido por una hora. Abre de nuevo la sesión para confirmar las solicitudes.</p><div id="gi-code"></div><a target="_blank" rel="noopener" href="${esc(url)}">Abrir registro de asistencia</a>`;
     if(!window.qrcode)await new Promise((resolve,reject)=>{
      const script=document.createElement('script');script.src='https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js';script.onload=resolve;script.onerror=()=>reject(Error('QR no disponible. Usa el enlace de registro.'));document.head.append(script);
     });
     const code=window.qrcode(0,'M');code.addData(url);code.make();edit.querySelector('#gi-code').innerHTML=code.createImgTag(5,20,'Asistencia');
    });
   };
   dates.querySelector('select').onchange=show;show();
  };
  picker.onchange=choose;choose();
 }
 function reset(){s.emailQuery=null;s.emailFocus='';clearSecondaryFilters(s);}
 return {view,manageSelection,selectionAction,person,personAdoption,session,bulk,bulkAdoption,bulkClassification,openCell,group,reset,create:()=>intervention(current(),[...s.selected]),metrics,scope,imported,matchEmails,lookupEmails,groupOverview,groupReportHTML,emailSearch,emailFocus,clearEmailSearch,copyEmailResult,prepareEmailAction,mergeBulkMarks,invitationCatalog,invitationSelection,actionFlags,actionRecords,actionMarks,workbook,
 filters:v=>s.filters=v,reload:()=>load(current()),tab:i=>{s.tab=i;s.page=0;refreshTable();},
 filter:(k,v)=>{s[k]=v;s.page=0;refreshTable();},limit:(i,v)=>{s.limits[i]=v;s.page=0;refreshTable();},
 page:d=>{s.page+=d;refreshTable();},sort:i=>{s.order=s.sort===i?-s.order:1;s.sort=i;refreshTable();},
 actionFilter:(k,v)=>{s[k]=v;if(k==='actionFilter'){s.sessionFilter='';s.attendanceFilter='';}s.selected.clear();s.tab=s.page=0;refreshTable();},
 selectAll:yes=>{s.selected.clear();if(yes)s.filtered.forEach(m=>s.selected.add(String(m.p.id)));refreshTable();},
 toggle:(i,v)=>{const id=String(s.filtered[i].p.id);if(v)s.selected.add(id);else s.selected.delete(id);refreshTable();}
 };
})();
