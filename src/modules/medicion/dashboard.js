/* Lecturas por iniciativa. Los filtros nunca escriben en los registros originales. */
const medBoard=(()=>{
 const list=medArray, id=r=>String(r.id), pct=(n,d)=>d?medValue(100*n/d)+' %':null;
 const tabs=['Resultados','Predicción','Gestión'], all='__transversal__';
 const blank=()=>({aud:[],beh:[],group:[],wave:'',from:'',to:''});
 let state;
 function groups(x,f){
  return list(x.audienceGroupsV1).filter(g=>!f.aud.length||audGroupScope(x,[id(g)]).some(k=>f.aud.includes(k)));
 }
 function build(x,f,data={},scope=null){
  const items=[[],[],[]], segment=f.aud.length||f.group.length, scoped=segment||f.beh.length;
  const dated=f.from||f.to, filtered=scoped||dated||f.wave;
  const within=value=>{
   if(!dated)return true;
   const d=medDateKey(value);
   return !!d&&(!f.from||d>=f.from)&&(!f.to||d<=f.to);
  };
  const wave=v=>!f.wave||String(v||'Base').toLowerCase().startsWith(f.wave.toLowerCase());
  const matches=(filter,ids)=>!filter.length||ids.includes(all)||ids.some(i=>filter.includes(String(i)));
  const target=(r,keys=medActionKeys(x,r))=>matches(f.beh,keys)&&matches(f.aud,ddRecordAudienceIds(x,r))&&matches(f.group,ddGroupIds(r));
  const include=r=>target(r)&&within(r.date||r.createdAt||r.start)&&(!f.wave||r.wave&&wave(r.wave));
  const activeGroups=groups(x,f).filter(g=>matches(f.group,[id(g)]));
  const memberIds=new Set(audGroupPeople(x,f.group).map(id));
  const auds=list(x.audiences).filter(a=>matches(f.aud,[id(a)])&&(!f.group.length||audGroupScope(x,f.group).includes(id(a))));
  const behaviors=list(x.behaviors).filter((b,i)=>matches(f.beh,[medKey(b,i)])&&(!segment||b.scope!=='specific'||list(b.audienceIds).some(k=>auds.some(a=>id(a)===String(k)))));
  const people=list(x.audiencePeople).filter(p=>matches(f.aud,audPersonAudienceIds(p))&&(!f.group.length||memberIds.has(id(p)))&&(!f.beh.length||behaviors.some(b=>b.scope!=='specific'||matches(audPersonAudienceIds(p),list(b.audienceIds)))))
   .map(p=>({...p,adoptionHistory:list(p.adoptionHistory).filter(h=>within(h.observedOn)&&(!f.wave||h.wave&&wave(h.wave)))}));
  function add(t,section,label,value,source,detail='',bar=null){
   const item={section,label,value,source,detail,bar};items[t].push(item);return item;
  }
  function count(section,label,rows,source,available=true){
   const names=list(rows).map(r=>r?.name||r?.title||r?.factor||r?.text||r?.label).filter(Boolean);
   add(2,section,label,available&&rows&&(!filtered||rows.length)?rows.length:null,source,names.length?'<ul>'+names.slice(0,50).map(n=>'<li>'+safe(n)+'</li>').join('')+'</ul>':'');
  }
  const surveys=list(x.surveys).map(s=>{
   const dates=new Map();
   function surveyDay(r){const w=r.wave||"Base";if(!dated)return "";if(!dates.has(w))dates.set(w,medSurveyMeasurementDate(s,w));return dates.get(w)||r.date;}
   const linked=matches(f.beh,medSurveyKeys(x,s).concat(ddBehaviorIds(s)));
   return {...s,responses:linked?list(s.responses).filter(r=>wave(r.wave)&&within(surveyDay(r))&&matches(f.aud,[r.audienceId])&&matches(f.group,ddGroupIds(r).concat(r.groupId||[]))):[]};
  });
  const applied=surveys.filter(s=>s.responses.length);
  const view={...x,surveys,audiencePeople:people,metrics:{...x.metrics},metricHistory:{...x.metricHistory}};
  const indicators=[];
  if(scope)medView.audience=f.aud.length===1?f.aud[0]:'';

  for(const [key,label] of [['cnps','CNPS'],['ins_personas','INS personas'],['ins_proceso','INS proceso']]){
   const m=medCoreSeries(view,key),manual=m.kind==='manual';
   const rows=m.rows.filter(r=>within(r.date)&&(!f.wave||r.period&&wave(r.period)));
   const allowed=!manual||!scoped&&!f.wave;
   const v=allowed?(filtered?rows.at(-1)?.value:m.current):null;
   if(manual&&filtered){
    view.metricHistory[key]=allowed?rows:[];
    view.metrics[key]=v??null;
   }
   add(0,'Indicadores consolidados',label,v,m.label+(manual?' · Registro de iniciativa':' · '+(rows.at(-1)?.n||0)+' respuestas'),
    (allowed&&rows.length?medSeriesChart(rows):'')+medSourceControl(x,key,m));
  }
  const evidence=(bs,ids)=>bs.reduce((sum,b)=>{
   const e=abmV2EvidenceSummary(view,b,ids);
   return [sum[0]+e.confirmed,sum[1]+e.measured,sum[2]+e.eligible];
  },[0,0,0]);
  function adoption(section,name,bs,ids){
   const [yes,n,total]=evidence(bs,ids);
   add(0,section,name,n?pct(yes,total):null,yes+' de '+total+' pares persona y comportamiento con estado Realiza o Sostiene. '+(total-n)+' sin evaluar. Se toma el último estado por persona y comportamiento.', scope&&bs.length===1&&section==='Por comportamiento'?medAdoption(view,bs[0]):'',n?100*yes/total:null);
  }
  adoption('Indicadores consolidados','Adopción observada',behaviors,f.aud.length?f.aud:null);
  for(const b of behaviors)adoption('Por comportamiento',b.name,[b],f.aud.length?f.aud:null);
  for(const a of auds)adoption('Por audiencia',a.name,behaviors,[id(a)]);
  const measured=[];
  for(const r of list(x.indicators)){
   if(!target(r,medIndicatorKeys(x,r)))continue;
   const history=medHistory(r.history).filter(h=>within(h.date)&&(!f.wave||h.period&&wave(h.period)));
   const row={...r,history,value:dated||f.wave?history.at(-1)?.value:r.value};
   const t=({Resultados:0,Predictivos:1,'Gestión':2})[indicatorGroupKey(r.type)]??2;
   if(!t&&['met','pending'].includes(medIndicatorState(row)))measured.push(row);
   indicators.push(row);
   const metric=add(t,'Indicadores registrados',r.name,medNumber(row.value)==null?null:medValue(row.value)+' '+indicatorUnitLabel(row),r.type,medIndicatorCard(view,row));
   const base=medNumber(row.baseline),goal=medNumber(row.target),now=medNumber(row.value);
   if(base!==null&&goal!==null&&now!==null){
    if(goal!==base)metric.progress=100*(now-base)/(goal-base);
    else if(now===goal)metric.progress=100;
   }
  }
  const met=measured.filter(r=>medIndicatorState(r)==='met').length;
  add(0,'Indicadores consolidados','Metas alcanzadas',pct(met,measured.length),met+' de '+measured.length+' indicadores de resultados con base, meta y medición.').progress=measured.length?100*met/measured.length:null;
  const runs=list(x.modelRuns).filter(r=>!f.group.length&&!f.wave&&within(r.date)&&matches(f.beh,[r.behaviorId])&&(!f.aud.length||r.settings?.selectedAudienceIds?.length&&r.settings.selectedAudienceIds.every(k=>f.aud.includes(String(k)))));
  for(const r of runs.slice().reverse()){
   const v=medNumber(r.result?.final?.intervention?.mean);
   add(1,'Proyecciones del modelo',r.behavior||'Escenario',v===null?null:medValue(v*100)+' %',medDate(r.date)+' · '+(r.scenario||'Simulación')+' · Adopción simulada', '<ul>'+medModelRuns({modelRuns:[r]})+'</ul>',v===null?null:v*100);
  }
  if(!runs.length)add(1,'Proyecciones del modelo','Adopción simulada',null,'Simulación de agentes');
  const comm=new Set(ddCommunicationRows(x).map(r=>r.action));
  const category=a=>a.designOrigin?.kind==='learning'||a.dimension==='Aprendizaje'?'Aprendizaje':comm.has(a)?'Comunicación':'Cambio';
  const actions=[...new Map(list(x.actions).map(a=>[a.id??a,a])).values()].filter(a=>target(a)&&within(a.start||a.createdAt)&&(!f.wave||a.wave&&wave(a.wave)));
  const done=a=>a.status==='Completada',today=cpDay(new Date()),late=a=>!done(a)&&a.end&&a.end<today;
  function plan(section,rows){
   const executed=rows.filter(done), n=rows.length;
   const stat=(name,s)=>add(2,section,name,n||!filtered?s.length:null,'Plan de cambio · Se agrupa por fecha de inicio. Cada acción cuenta una vez.',medActionList(s));
   stat('Planificadas',rows);stat('Ejecutadas',executed);
   add(2,section,'Cumplimiento',pct(executed.length,n),executed.length+' completadas de '+n+' planificadas','',n?100*executed.length/n:null).progress=n?100*executed.length/n:null;
   stat('En ejecución',rows.filter(a=>!late(a)&&a.status==='En ejecución'));
   stat('Pendientes',rows.filter(a=>!late(a)&&normalizedStatus(a.status)==='Pendiente'));
   stat('Vencidas',rows.filter(late));
  }
  plan('Plan de cambio · Total',actions);
  for(const k of ['Cambio','Comunicación','Aprendizaje'])plan(k==='Cambio'?'Otras acciones de cambio':k,actions.filter(a=>category(a)===k));
  plan('Reconocimiento · Incluido en el total',actions.filter(a=>ddCommKind(a)==='reconocimiento'||list(a.mechanisms).includes('reconocimiento')));
  const diag='Diagnóstico conductual',factors=Object.values(x.behaviorDiagnosis||{}).filter(r=>r&&include(r)),barriers=factors.filter(r=>r.role==='Barrera');
  count(diag,'Encuestas aplicadas',applied,'Instrumentos con al menos una respuesta');
  count(diag,'Respuestas recibidas',applied.flatMap(s=>s.responses.map(()=>({}))),'Encuestas');
  count(diag,'Hallazgos',list(x.diagnosisFindings).filter(include),'Diagnóstico');
  count(diag,'Barreras',barriers,'Factores identificados');
  count(diag,'Facilitadores',factors.filter(r=>r.role==='Facilitador'),'Factores identificados');
  for(const d of ['Capacidad','Oportunidad','Motivación']){
   const n=barriers.filter(r=>String(r.dimension).startsWith(d)||d==='Oportunidad'&&r.dimension==='Entorno').length;
   add(2,'Barreras por dimensión COM-B',d,barriers.length||!filtered?n:null,'Sobre '+barriers.length+' barreras identificadas','',barriers.length?100*n/barriers.length:null);
  }
  const design='Diseño y audiencias';
  count(design,'Comportamientos',behaviors,'Diseño · Alcance actual');
  count(design,'Audiencias',auds,'Audiencias del filtro');
  count(design,'Grupos',activeGroups,'Grupos del filtro');
  count(design,'Personas caracterizadas',people.map(()=>({})),'Personas del alcance actual');
  const biases=a=>[...ddBiasIds(a.communicationDesign),...list(a.activationSequence).flatMap(ddBiasIds)];
  count(design,'Sesgos diseñados',[...new Set(actions.flatMap(biases))],'Sesgos distintos en las acciones');
  count(design,'Sesgos en acciones ejecutadas',[...new Set(actions.filter(done).flatMap(biases))],'Sesgos distintos en acciones completadas. No mide su efecto.');
  const analysis='Análisis y modelamiento';
  const models=Object.entries(x.systemDynamicsV1?.models||{}).filter(([k,m])=>m?.variables?.length&&!segment&&!dated&&!f.wave&&(!f.beh.length||k.startsWith('behavior:')&&f.beh.includes(k.slice(9)))).map(([,m])=>m);
  const loops=models.map(m=>sdxCycles(m,100));
  const nodes=list(x.nodes).filter(include);
  count(analysis,'Grafos',nodes.length?[{}]:[],'Grafo de adopción con nodos');
  count(analysis,'Nodos',nodes,'Grafo de adopción');
  count(analysis,'Relaciones',list(x.edges).filter(include),'Grafo de adopción');
  count(analysis,'Variables',models.flatMap(m=>m.variables),'Pensamiento sistémico');
  count(analysis,'Vínculos',models.flatMap(m=>list(m.links)),'Pensamiento sistémico');
  count(analysis,'Bucles',loops.flatMap(v=>v.cycles),loops.some(v=>v.truncated)?'Conteo parcial · límite de detección':'Bucles detectados');
  count(analysis,'Simulaciones guardadas',runs,'Histórico disponible');
  count(analysis,'Escenarios distintos',[...new Set(runs.map(r=>r.scenario).filter(Boolean))],'Escenarios de simulación');
  for(const [kind,title] of [['communication','Mensajes diseñados'],['learning','Temas de aprendizaje']])
   count(design,title,ddRecords(x,kind).filter(include),'Diseño');
  const allActions=list(x.actions).concat(list(x.openProductionsV1)),linked=new Map(),tokens=new Map();
  allActions.forEach((a,i)=>{
   for(const k of [csToken(a,i),a.giKey,a.id])if(k)tokens.set(String(k),a);
   for(const step of list(a.activationSequence))if(step.logId)linked.set(step.logId,{a,step});
  });
  const selected=new Set(people.map(id)), inBehavior=a=>!f.beh.length||a&&matches(f.beh,medActionKeys(x,a));
  const mail=data.mail?.filter(m=>{
   const {a,step}=linked.get(m.id)||{};
   if(f.wave||!inBehavior(a)||!within(m.scheduled_for||m.submitted_at)||cpDay(m.scheduled_for||m.submitted_at)>today||!['sent','partial','scheduled'].includes(m.status)||!(m.accepted_count>0)||m.status==='scheduled'&&!m.delivered_count&&!m.opened_count&&!m.clicked_count)return false;
   if(!segment)return true;
   if(m.manual_email_count)return false;
   const ids=list(m.audience_ids),contacts=list(m.contact_ids),gs=ddGroupIds(step);
   if(contacts.some(k=>!selected.has(String(k))))return false;
   if(ids.length)return !f.group.length&&ids.every(k=>f.aud.includes(String(k)));
   if(gs.length)return gs.every(k=>activeGroups.some(g=>id(g)===k)&&audGroupScope(x,[k]).every(aid=>matches(f.aud,[aid])));
   return contacts.length===Number(m.recipient_count)&&contacts.length>0;
  });
  const tracked=list(mail).filter(m=>m.delivered_count>0&&m.opened_count!=null);
  const sum=(arr,k)=>arr.reduce((s,m)=>s+Number(m[k]||0),0);
  const rate=(section,label,n,d,source)=>add(1,section,label,d&&n<=d?pct(n,d):null,source+' · '+n+' de '+d,'',d&&n<=d?100*n/d:null);
  const com='Respuesta a comunicaciones',learn='Respuesta al aprendizaje';
  rate(com,'Apertura',sum(tracked,'opened_count'),sum(tracked,'delivered_count'),'Aperturas sobre entregas con seguimiento');
  rate(com,'Interacción',sum(tracked,'clicked_count'),sum(tracked,'delivered_count'),'Clics sobre entregas con seguimiento');
  const learningMail=m=>m.kind==='aprendizaje'||category(linked.get(m.id)?.a||{})==='Aprendizaje';
  count('Envíos','Comunicados enviados',mail?.filter(m=>m.kind==='comunicacion'&&!learningMail(m)),'Envíos aceptados');
  count('Envíos','Acciones de aprendizaje enviadas',mail?.filter(learningMail),'Envíos aceptados');
  count('Envíos','Reconocimientos enviados',mail?.filter(m=>m.kind==='reconocimiento'),'Envíos aceptados');
  const recognized=new Set(actions.filter(done).flatMap(a=>list(a.communicationDesign?.recognizedPersonIds).concat(list(a.activationSequence).flatMap(v=>list(v.recognizedPersonIds)))).map(String).filter(k=>selected.has(k)));
  add(2,'Envíos','Personas reconocidas',recognized.size||null,'Destinatarios identificados en acciones completadas');
  const lookup=new Map();
  for(const p of list(x.audiencePeople))for(const [mode,v] of [['account',p.email||p.correo],['code',p.code]]){
   if(!v)continue;
   const k=mode+':'+String(v).toLowerCase().trim();
   lookup.set(k,lookup.has(k)?null:id(p));
  }
  const routes=data.routes?.filter(r=>!f.wave&&(!f.beh.length||list(r.definition?.sourceActionIds).some(k=>inBehavior(tokens.get(String(k)))))).map(r=>({...r,rows:list(r.rows).filter(e=>within(e.started_at)&&(!segment||selected.has(lookup.get(r.definition?.identityMode+':'+String(e.participant).trim().toLowerCase()))))}));
  const sessions=data.sessions?.filter(r=>!f.wave&&within(r.data?.date)&&inBehavior(tokens.get(r.data?.key)));
  const stats=activationDashboard.summarize(view,{mail,routes,sessions},{from:f.from,to:f.to});
  const [reach,attendance,score]=stats.cards.slice(1);
  const [,starts,finishes,passed]=stats.learn;
  add(2,'Activación','Personas alcanzadas',reach[1]||null,'Personas únicas identificables por asistencia, entrega o inicio de ruta.');
  for(const [name,v] of stats.comm.slice(0,4))add(2,'Envíos',name,filtered&&!mail?.length?null:v,'Seguimiento del Centro de Activación');
  count('Activación','Sesiones con asistencia',stats.events.filter(e=>e.type===1&&e.detail.includes('asistencias')),'Sesiones evaluadas',!!sessions);
  count('Activación','Rutas publicadas',routes?.filter(r=>within(r.published_at)&&(!segment||r.rows.length)),'Rutas de aprendizaje');
  count('Activación','Contenidos de rutas',routes?.filter(r=>within(r.published_at)&&(!segment||r.rows.length)).flatMap(r=>list(r.definition?.steps)),'Pasos publicados');
  for(const [label,value,source] of [attendance,['Promedio de aciertos',score[1],'Evaluaciones calificadas de rutas finalizadas'],starts,finishes,passed])add(1,learn,label,filtered&&!value?null:value,source||'Rutas de aprendizaje');
  rate(learn,'Finalización',finishes[1],starts[1],'Rutas finalizadas entre las iniciadas en el periodo');
  const videos=list(routes).flatMap(r=>list(r.definition?.steps).flatMap((s,i)=>s.kind==='video'?r.rows.map(e=>e.video_progress?.[i]||{}):[]));
  rate(learn,'Visualización de videos',videos.filter(v=>v.watchedSeconds>0).length,videos.length,'Videos iniciados por inscripción');
  rate(learn,'Videos completados',videos.filter(v=>v.completed).length,videos.length,'Umbral definido en cada video');
  const pulses=[],pubs=new Set();
  const responses=list(data.responses).filter(r=>matches(f.aud,[r.audience_id])&&within(r.created_at)&&(!f.wave||r.wave&&wave(r.wave)));
  for(const a of allActions.filter(inBehavior))for(const group of f.group.length?f.group:['']){
   const p=cpStats({group,pubs:list(data.pubs),responses},a);
   for(const v of p.pubs)if(!filtered||responses.some(r=>r.publication_id===v.id))pubs.add(v.id);
   if(p.n)pulses.push({date:cpActionDate(a),value:p.mean,n:p.n,total:p.total,source:a.name});
  }
  const n=sum(pulses,'n'),pulse='Pulso del cambio';
  add(1,pulse,'Pulso consolidado',n?medValue(sum(pulses,'total')/n):null,'Escala de −100 a +100 · '+n+' respuestas',pulses.length?medSeriesChart(pulses):'');
  for(const p of pulses.sort((a,b)=>a.date.localeCompare(b.date)))add(1,pulse,p.source,medValue(p.value),medDate(p.date)+' · '+p.n+' respuestas','',(p.value+100)/2);
  count('Medición','Pulsos publicados',data.pubs?[...pubs]:null,'Publicaciones vinculadas. Con filtros se requieren respuestas asociadas.');
  add(2,'Medición','Respuestas al pulso',data.responses&&(n||!filtered)?n:null,'Reacciones válidas');
  count('Medición','Mediciones de indicadores',list(x.indicators).filter(r=>target(r,medIndicatorKeys(x,r))).flatMap(r=>list(r.history).filter(h=>within(h.date)&&(!f.wave||h.period&&wave(h.period)))),'Históricos de indicadores');
  const labs=data.lab?.filter(r=>!f.wave&&within(r.captured_at)&&target(r.data||{}));
  count('Arena de práctica','Resultados registrados',labs,'Experiencias guardadas');
  add(2,'Arena de práctica','Participaciones',labs?.length?sum(labs,'sample_size'):null,'Suma de muestras, puede incluir repeticiones');
  if(scope)Object.assign(scope,{view,behaviors,filtered,actions,indicators,runs,reviewable:f.aud.length<=1&&!f.group.length});
  return items;
 }
 async function pages(query){
  const rows=[];
  for(let i=0;;i+=500){
   const {data,error}=await query().order('id').range(i,i+499);
   if(error||!data)throw Error();
   rows.push(...data);
   if(data.length<500)return rows;
  }
 }
 async function refresh(){
  const s=state,x=s.x;
  if(s.busy||!x._cloudId||!cloudReady||!cloudOrgId)return;
  s.task=null;s.busy=true;s.errors=[];s.data={};s.ai='';paint();
  const query=(table,fields)=>sb.from(table).select(fields).eq('organization_id',cloudOrgId).eq('initiative_id',x._cloudId);
  async function source(label,fn){try{await fn();}catch{s.errors.push(label);}}
  await Promise.all([
   source('Envíos',async()=>s.data.mail=await activationDashboard.readMail(x)),
   source('Arena de práctica',async()=>s.data.lab=await pages(()=>query('lab_experience_results','id,sample_size,captured_at,data'))),
   source('Asistencia',async()=>{
    const {data,error}=await sb.rpc('gi_overview',{iid:x._cloudId});
    if(error||!data?.records)throw Error();
    s.data.sessions=data.records.filter(r=>r.kind==='session');
   }),
   source('Rutas',async()=>s.data.routes=await activationDashboard.readRoutes(x,{errors:s.errors,active:()=>s===state})),
   source('Pulso',async()=>{
    const pubs=await pages(()=>query('ee_publications','id,survey_local_id,snapshot').like('survey_local_id','pulse:v1:%'));
    const responses=[];
    for(let i=0;i<pubs.length;i+=25)responses.push(...await pages(()=>sb.from('ee_submissions').select('id,publication_id,answers,audience_id,created_at,wave').in('publication_id',pubs.slice(i,i+25).map(id))));
    Object.assign(s.data,{pubs,responses});
   })
  ]);
  s.busy=false;if(state===s)paint();
 }
 function valid(s){return !(s.f.from&&s.f.to&&s.f.from>s.f.to);}
 function controls(s){
  const {x,f}=s;
  function multi(k,label,options){
   const ids=f[k],names=options.filter(([v])=>ids.includes(v)).map(o=>o[1]);
   return '<details><summary><span>'+label+'</span><b>'+safe(names.join(', ')||'Todos')+'</b></summary><div>'+options.map(([v,n])=>'<label><input type="checkbox" data-key="'+k+'" value="'+safe(v)+'" '+(ids.includes(v)?'checked':'')+'>'+safe(n)+'</label>').join('')+(options.length?'':'Sin opciones')+'</div></details>';
  }
  const option=r=>[id(r),r.name];
  return multi('aud','Audiencia',list(x.audiences).map(option))+multi('beh','Comportamiento',list(x.behaviors).map((b,i)=>[medKey(b,i),b.name]))+multi('group','Grupo',groups(x,f).map(option))+
   '<label>Momento<select data-key="wave">'+['','Base','Durante','Después'].map(w=>'<option value="'+w+'" '+(w===f.wave?'selected':'')+'>'+(w||'Todos')+'</option>').join('')+'</select></label>'+
   ['from','to'].map((v,i)=>'<label>'+(i?'Hasta':'Desde')+'<input type="date" data-key="'+v+'" value="'+safe(f[v])+'"></label>').join('');
 }
 function visual(s){
  const rows=s.rows[s.tab];
  if(s.tab===2){
   const sections=['Otras acciones de cambio','Comunicación','Aprendizaje'];
   const pairs=sections.map(k=>rows.filter(r=>r.section===k).slice(0,2).map(r=>r.value));
   const max=Math.max(1,...pairs.flat());
   return '<figure><figcaption>Planificadas y ejecutadas</figcaption>'+pairs.map(([n,v],i)=>
    '<div class="mb-line"><span>'+sections[i]+'</span><div><i style="width:'+100*n/max+'%"></i><i style="width:'+100*v/max+'%"></i></div><b>'+(n==null?'—':v+' de '+n)+'</b></div>').join('')+'</figure>';
  }
  const series=rows.filter(r=>r.section===(s.tab?'Pulso del cambio':'Indicadores consolidados')&&r.detail.includes('<svg')).slice(0,s.tab?1:3);
  return series.length?'<div class="mb-grid">'+series.map(r=>'<figure><figcaption>'+safe(r.label)+' · Evolución</figcaption>'+r.detail.match(/<svg[\s\S]*?<\/svg>/)[0]+'</figure>').join('')+'</div>':'';
 }
 function status(r){
  if(r.value==null)return ['none',''];
  const p=r.progress;
  if(Number.isFinite(p)){
   if(p>=100)return ['green',r.label==='Cumplimiento'?'Completo':'Meta alcanzada'];
   if(p>=70)return ['blue','Avance alto'];
   if(p>=30)return ['yellow','En progreso'];
   return ['red',p<0?'Retroceso':'Avance inicial'];
  }
  if(r.section!=='Indicadores registrados'&&r.label==='Vencidas'&&r.value>0)return ['red','Revisar'];
  if(r.section==='Pulso del cambio'){
   const v=Number(String(r.value).replace(',','.'));
   if(Number.isFinite(v))return v>0?['green','Positivo']:v<0?['red','Negativo']:['blue','Neutral'];
  }
  return ['info',''];
 }
 function card(r){
  const [tone,label]=status(r);
  const score=Number.isFinite(r.progress)?r.progress:r.bar;
  const width=Number.isFinite(score)?Math.min(100,Math.max(0,score)):null;
  return '<details data-tone="'+tone+'" class="mb-card'+(r.value==null?' mb-missing':'')+'"><summary><span>'+safe(r.label)+'</span><strong>'+safe(r.value??'Sin datos asociados')+'</strong>'+
   (width==null?'':'<span class="mb-track" aria-hidden="true"><i style="width:'+width+'%"></i></span>')+
   (label?'<small class="mb-tag">'+label+(r.section==='Indicadores registrados'&&Number.isFinite(score)?' · '+medValue(score)+' % del recorrido':'')+'</small>':'')+
   '</summary><div><small>'+safe(r.source)+'</small>'+r.detail+'</div></details>';
 }
 function compare(){
  const panel=document.querySelector('#mb-root [data-tool="compare"]');
  if(!panel)return;
  panel.open=true;
  panel.querySelector('summary').focus({preventScroll:true});
  panel.scrollIntoView({block:'start'});
 }
 function remember(el){
  const key=el.dataset.tool;
  if(el.open)state.open=key;
  else if(state.open===key)state.open='';
 }
 function canLeave(){
  return typeof hcxPrepareNavigation!=='function'||hcxPrepareNavigation();
 }
 function paint(reset=false){
  const root=document.getElementById('mb-root'),s=state;
  if(!root||s.x!==current()||s.key!==medExternalKey(s.x))return;
  const filters=root.querySelector('.mb-filters');
  if(reset){
   const open=[...filters.querySelectorAll('details')].findIndex(d=>d.open);
   filters.innerHTML=controls(s);
   if(open>=0)filters.querySelectorAll('details')[open].open=true;
  }
  const chosen=Object.values(s.f).reduce((total,v)=>total+(Array.isArray(v)?v.length:Number(!!v)),0);
  root.querySelector('.mb-scope').textContent=chosen?chosen+(chosen===1?' selección':' selecciones'):'Toda la iniciativa';
  root.querySelector('.mb-clear').hidden=!chosen;
  root.querySelectorAll('nav button').forEach((b,i)=>b.setAttribute('aria-pressed',s.tab===i));
  root.querySelectorAll('header button').forEach(b=>b.disabled=s.busy||!valid(s));
  const scope={open:s.open};
  s.rows=valid(s)?build(s.x,s.f,s.data,scope):[[],[],[]];
  const tools=root.querySelector('.mb-tools');
  root.querySelector('.mb-compare').hidden=s.tab!==0||!valid(s);
  const signature=JSON.stringify([s.tab,s.f]);
  if(tools.dataset.signature!==signature){
   tools.dataset.signature=signature;
   tools.innerHTML=valid(s)?renderMeasurementPage(s.x,true,s.tab,scope):'';
  }
  const sections=new Map();
  for(const r of s.rows[s.tab]){
   if(!sections.has(r.section))sections.set(r.section,[]);
   sections.get(r.section).push(r);
  }
  const msg=!valid(s)?'Revisa el rango de fechas.':s.busy?'Actualizando fuentes conectadas…':s.errors.length?'Datos parciales · '+s.errors.join(' · '):!s.x._cloudId||!cloudReady?'Solo registros locales. Sincroniza para consultar las fuentes conectadas.':'';
  root.querySelector('.mb-out').innerHTML='<p role="status">'+safe(msg)+'</p><p>'+safe(s.ai)+'</p>'+visual(s)+
   [...sections].map(([section,rows],i)=>'<details class="mb-block" '+(i<2||s.tab===1?'open':'')+'><summary>'+safe(section)+'</summary><div class="mb-grid">'+rows.map(card).join('')+'</div></details>').join('');
 }
 function change(el){
  const s=state,k=el.dataset.key;
  if(!k)return;
  if(!canLeave()){paint(true);return;}
  if(Array.isArray(s.f[k]))s.f[k]=el.checked?[...s.f[k],el.value]:s.f[k].filter(v=>v!==el.value);
  else s.f[k]=el.value;
  if(k==='aud')s.f.group=s.f.group.filter(v=>groups(s.x,s.f).some(g=>id(g)===v));
  s.task=null;s.ai='';paint(true);
 }
 function reset(){if(!canLeave())return;state.task=null;state.f=blank();state.ai='';paint(true);}
 function select(i){if(i===state.tab||!canLeave())return;state.tab=i;state.open='';paint();}
 function table(s){
  return s.rows.flatMap((rows,i)=>rows.map(r=>[tabs[i],r.section,r.label,r.value??'Sin datos asociados',r.source]));
 }
 function download(){
  const s=state,f=s.f;
  const filters=[list(s.x.audiences),list(s.x.behaviors),groups(s.x,f)].map((rs,i)=>rs.filter((r,j)=>f[['aud','beh','group'][i]].includes(i===1?medKey(r,j):id(r))).map(r=>r.name).join(', ')||'Todos');
  const lines=[['Iniciativa','Audiencia','Comportamiento','Grupo','Momento','Desde','Hasta','Dimensión','Bloque','Indicador','Valor','Fuente'],...table(s).map(r=>[s.x.name,...filters,f.wave,f.from,f.to,...r])];
  const csv=lines.map(row=>row.map(v=>'"'+String(v??'').replace(/^([\s]*[=+@-])/,"'$1").replaceAll('"','""')+'"').join(';')).join('\r\n');
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff',csv],{type:'text/csv;charset=utf-8'}));a.download='Medicion-HACERLO.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
 }
 async function insight(){
  const s=state,signature=JSON.stringify(s.f),task={};s.task=task;s.ai='Analizando las tres dimensiones…';paint();
  let answer;
  try{
   const {data:{session}}=await sb.auth.getSession();
   const payload={initiative:{name:'Medición de la iniciativa',results:{dashboard:table(s).filter(r=>r[3]!=='Sin datos asociados').slice(0,180)}},methodological_rules:['Analiza solo los agregados filtrados. Distingue resultados, señales anticipatorias, simulaciones y gestión. Identifica brechas y sugiere una decisión. Evita inferencias causales.']};
   const res=await fetch(SUPABASE_URL+'/functions/v1/hacerlo-ai-gateway',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+session.access_token,apikey:SUPABASE_PUBLISHABLE_KEY},body:JSON.stringify({action:'interpret',payload}),signal:AbortSignal.timeout(72000)});
   const r=await res.json();if(!res.ok||!r.system_reading)throw Error();
   answer=r.system_reading;
  }catch{answer='No se pudo obtener el análisis. Revisa la sesión y vuelve a intentarlo.';}
  if(state===s&&task===s.task&&signature===JSON.stringify(s.f)){s.ai=answer;paint();}
 }
 function renderBoard(x){
  const key=medExternalKey(x);
  if(state?.x!==x||state.key!==key)state={x,key,tab:0,f:blank(),data:{},errors:[],ai:''};
  const s=state;
  queueMicrotask(()=>{if(state!==s||current()!==x)return;paint(true);if(!s.loaded&&cloudReady&&x._cloudId){s.loaded=true;void refresh();}});
  return `<section class="med-page panel" id="mb-root">
   <header><h2>Resultados de la iniciativa</h2><button class="secondary" onclick="medBoard.refresh()">Actualizar</button><button class="secondary" onclick="medBoard.insight()">✦ Analizar con IA</button><button class="secondary" onclick="medBoard.download()">Exportar CSV</button></header>
   <nav class="med-tabs" aria-label="Dimensiones de medición">${tabs.map((t,i)=>'<button onclick="medBoard.select('+i+')">'+t+'</button>').join('')}</nav>
   <div class="mb-toolbar">
    <details class="mb-options"><summary><svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M2 6h5m4 0h7M2 14h9m4 0h3"/><circle cx="9" cy="6" r="2"/><circle cx="13" cy="14" r="2"/></svg>Filtros <span class="mb-scope">Toda la iniciativa</span></summary>
     <div class="mb-filters" onchange="medBoard.change(event.target)"></div>
    </details>
    <button class="mb-compare secondary" onclick="medBoard.compare()">Comparar mediciones</button>
    <button class="mb-clear" hidden onclick="medBoard.reset()">Limpiar filtros</button>
   </div>
   <div class="mb-out"></div><div class="mb-tools"></div>
   <details class="mb-guide"><summary>Cómo leer los indicadores</summary><small>Abre una tarjeta para consultar su fuente. Los colores muestran el avance hacia la meta. Rojo por debajo del 30 %, amarillo desde el 30 %, azul desde el 70 % y verde al alcanzar el 100 %. El avance se calcula desde la línea base, también para metas de reducción. Los conteos sin meta son informativos. El pulso muestra el signo de la valoración. Cada filtro incluye solo registros vinculados a tu selección. El momento se aplica a datos con una ola de medición. Diseño refleja la configuración actual.</small></details></section>`;
 }
 return {renderBoard,build,compare,remember,refresh,insight,download,change,reset,select};
})();
