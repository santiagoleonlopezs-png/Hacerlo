/* Resultados del Centro. Sumarios en memoria, sin modificar la iniciativa. */
const activationDashboard=(()=>{
 const list=v=>Array.isArray(v)?v:[], norm=v=>String(v??'').trim().toLowerCase(), esc=v=>cacSafe(v);
 const clock=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Bogota',year:'numeric',month:'2-digit',day:'2-digit'});
 function day(v){if(!v)return '';if(/^\d{4}-\d\d-\d\d$/.test(v))return v;const d=new Date(v);return Number.isFinite(+d)?clock.format(d):'';}
 const pct=(n,d)=>d?Math.round(100*n/d)+' %':null;
 function summarize(x,data,f={},now=new Date()){
  const people=list(x.audiencePeople),group=list(x.audienceGroupsV1).find(g=>String(g.id)===f.group);
  const members=new Set(group?audGroupMembers(x,group).map(p=>String(p.id)):[]);
  const scoped=!!(f.group||f.audience),today=day(now);
  const allowed=new Set(people.filter(p=>(!f.group||members.has(String(p.id)))&&(!f.audience||audPersonAudienceIds(p).includes(f.audience))).map(p=>String(p.id)));
  const within=d=>d&&d<=today&&(!f.from||d>=f.from)&&(!f.to||d<=f.to);
  const lookup=new Map(),reached=new Set(),invited=new Set(),events=[],scores=[],starts=new Set(),finishes=new Set();
  const learning=new Set(),steps=new Map();
  list(x.actions).concat(list(x.openProductionsV1)).forEach((a,i)=>{
   if(norm(a?.dimension)==='aprendizaje'){learning.add(csToken(a,i));if(a.giKey)learning.add(a.giKey);}
   for(const step of list(a?.activationSequence))if(step.logId)steps.set(step.logId,step);
  });
  for(const p of people)for(const [k,v] of [['code',p.code],['account',p.email||p.correo]]){
   if(!norm(v))continue;const key=k+':'+norm(v);
   lookup.set(key,lookup.has(key)?null:String(p.id));
  }
  let openSends=0,accepted=0,delivered=0,opened=0,clicked=0,recognized=0,tracked=0,sent=0,attended=0,assessed=0,passed=0,excluded=0,unknown=false;
  for(const m of list(data.mail)){
   const d=day(m.scheduled_for||m.submitted_at);
   if(!within(d)||!['sent','partial','scheduled'].includes(m.status)||!(m.accepted_count>0))continue;
   if(m.status==='scheduled'&&!m.delivered_count&&!m.opened_count&&!m.clicked_count)continue;
   const contacts=list(m.contact_ids).map(String),aud=list(m.audience_ids).map(String);
   const targeted=(!f.audience||aud.includes(f.audience))&&(!f.group||list(steps.get(m.id)?.audienceGroupIds).map(String).includes(f.group));
   if(scoped&&!targeted&&(m.manual_email_count||aud.length||!contacts.length||!contacts.every(id=>allowed.has(id)))){excluded++;continue;}
   // El origen del envío es histórico, incluso si después se vinculó la pieza.
   const open=m.action_index===2147483647;
   if(open)openSends++;
   sent++;accepted+=Number(m.accepted_count);
   if(m.kind==='reconocimiento')recognized++;
   if(m.event_updated_at||m.delivery_check_at||m.delivered_count||m.opened_count||m.clicked_count)tracked++;
   delivered+=Number(m.delivered_count||0);opened+=Number(m.opened_count||0);clicked+=Number(m.clicked_count||0);
   if(contacts.length&&!aud.length&&!m.manual_email_count&&contacts.length===Number(m.recipient_count)&&contacts.length===Number(m.delivered_count)){
    contacts.filter(id=>!scoped||allowed.has(id)).forEach(id=>reached.add(id));
   }else if(!m.delivery_check_at||m.delivered_count)unknown=true;
   events.push({d,type:0,title:m.subject||'Mensaje',detail:(open?'Producción abierta · ':'')+m.accepted_count+' aceptados'});
  }
  for(const r of list(data.sessions)){
   const a=r.data,d=day(a?.date);
   if(r.kind!=='session'||!within(d)||!(a.learning||a.attendance&&learning.has(a.key)))continue;
   let n=0,yes=0;
   for(const [id,v] of Object.entries(a.marks||{})){
    if(!allowed.has(id)||!v||v==='out')continue;
    invited.add(id);
    if(!['yes','no','partial'].includes(v))continue;
    n++;if(v==='yes'){yes++;reached.add(id);}
   }
   if(n){assessed+=n;attended+=yes;events.push({d,type:1,title:a.title||'Sesión',detail:yes+' de '+n+' asistencias'});}
  }
  for(const r of list(data.routes)){
   const def=r.definition||{},d=day(r.published_at);
   let matched=false;
   for(const e of list(r.rows)){
    const pid=lookup.get(def.identityMode+':'+norm(e.participant));
    if(scoped&&!allowed.has(pid))continue;
    matched=true;
    if(!within(day(e.started_at)))continue;
    const key=r.id+':'+(pid||e.participant_user_id||e.id);
    starts.add(key);
    if(pid)reached.add(pid);else unknown=true;
    if(!e.finished_at)continue;
    finishes.add(key);
    const answers=list(e.answers).filter(a=>a.kind==='quiz'&&typeof a.correct==='boolean');
    if(!answers.length)continue;
    const score=100*answers.filter(a=>a.correct).length/answers.length;
    scores.push(score);if(score>=Number(def.passing??70))passed++;
   }
   if(within(d)&&(!scoped||matched||(!f.group&&list(def.audienceIds).map(String).includes(f.audience))))
    events.push({d,type:1,title:def.title||'Ruta',detail:'Ruta publicada'});
  }
  events.sort((a,b)=>b.d.localeCompare(a.d));
  const months=new Map();
  for(const e of events){const k=e.d.slice(0,7);if(!months.has(k))months.set(k,[0,0]);months.get(k)[e.type]++;}
  const avg=scores.length?Math.round(scores.reduce((a,b)=>a+b,0)/scores.length)+' %':null;
  const mail=v=>data.mail?v:null,route=v=>data.routes?v:null,session=v=>data.sessions?v:null;
  return {events,months,excluded,unknown,
   cards:[['Activaciones realizadas',data.mail||data.routes||data.sessions?events.length:null,'Envíos, sesiones y rutas publicadas'],
    ['Personas alcanzadas',reached.size||(!unknown&&data.mail&&data.routes&&data.sessions?0:null),'Personas únicas identificadas'],
    ['Participación',pct(attended,assessed),assessed?attended+' de '+assessed+' asistencias':'Sesiones de aprendizaje'],
    ['Aprendizaje',avg,'Promedio de aciertos']],
   comm:[['Mensajes aceptados',mail(accepted)],['Entregados',tracked||!sent?mail(delivered):null],['Aperturas',tracked||!sent?mail(opened):null],['Clics',tracked||!sent?mail(clicked):null],['Reconocimientos enviados',mail(recognized)],['Envíos de producción abierta',mail(openSends)]],
   learn:[['Personas convocadas a sesiones',session(invited.size)],['Rutas iniciadas',route(starts.size)],['Rutas finalizadas',route(finishes.size)],['Evaluaciones aprobadas',scores.length?passed:null],['Promedio de aciertos',avg]]};
 }
 const value=v=>v??'—';
 function bars(title,rows){
  const max=Math.max(1,...rows.map(([,v])=>typeof v==='number'?v:0));
  return '<article><h4>'+title+'</h4>'+rows.map(([label,v])=>`<div class="ad-line"><span>${label}</span><b>${value(v)}</b></div><div class="ad-track"><i style="width:${typeof v==='string'?parseInt(v):100*v/max}%"></i></div>`).join('')+'</article>';
 }
 function results(x,s){
  const f=s.filters;
  if(f.from&&f.to&&f.from>f.to)return 'La fecha inicial debe ser anterior o igual a la final.';
  if(s.busy)return 'Consultando resultados…';
  const m=summarize(x,s.data,f);
  const max=Math.max(1,...[...m.months.values()].flat());
  const chart=[...m.months].reverse().map(([k,p])=>`<div class="ad-month"><span>${k.slice(5)}/${k.slice(0,4)}</span><div>${p.map((v,i)=>`<div class="ad-series"><i class="ad-s${i}" style="width:${v*88/max}%"></i>${v}</div>`).join('')}</div></div>`).join('');
  return `<div class="ad-info">${s.errors.map(esc).join(' · ')}</div>
  <div class="ad-cards">${m.cards.map(([title,v,sub])=>`<article><span>${title}</span><strong>${value(v)}</strong><small>${sub}</small></article>`).join('')}</div>
  ${m.unknown||s.errors.length?'<small>Datos parciales. El alcance solo incluye personas identificables.</small>':''}
  ${m.excluded?'<small>Se excluyeron '+m.excluded+' envíos sin atribución exclusiva al segmento.</small>':''}
  <div class="ad-pair">${bars('Comunicaciones y reconocimientos',m.comm)}${bars('Aprendizaje',m.learn)}</div>
  <article><h4>Evolución de las activaciones</h4>${chart?'<div class="ad-legend"><span>● Comunicaciones y reconocimientos</span> <span>● Aprendizaje</span></div><div class="ad-chart">'+chart+'</div>':'Sin activaciones registradas para esta selección.'}</article>
  <details><summary>Actividad reciente · ${Math.min(10,m.events.length)}</summary>${m.events.slice(0,10).map(e=>`<div class="ad-line"><span>${e.d} · ${esc(e.title)}</span><small>${e.detail}</small></div>`).join('')||'Sin actividad registrada.'}</details>
  <details><summary>Cómo se calculan los resultados</summary>
  <p>Cada envío aceptado cuenta una vez, igual que cada sesión con asistencia evaluada y cada publicación de ruta. La gráfica muestra los meses con actividad. Los envíos futuros y borradores se excluyen.</p>
  <p>El alcance reúne asistentes, participantes vinculados por código o correo y contactos individuales con entrega confirmada. Cada persona cuenta una vez. Los totales de correo incluyen envíos dirigidos al segmento completo, sin repartir aperturas ni clics entre personas.</p>
  <p>Participación divide las asistencias completas entre asistencias completas, parciales y ausencias sin justificar en sesiones de aprendizaje. Cada convocatoria evaluada cuenta una vez por persona y sesión.</p>
  <p>Las rutas se agrupan por fecha de inicio de cada participante y muestran su avance actual. Cada evaluación finalizada con preguntas calificadas aporta un porcentaje de aciertos y usa el mínimo de aprobación de su ruta. Un guion indica que faltan datos para calcular el valor.</p></details>`;
 }
 async function readMail(x){
  const rows=[];
  for(let i=0;;i+=500){
   const {data,error}=await sb.from('activation_sends').select('id,action_index,subject,kind,status,recipient_count,accepted_count,submitted_at,scheduled_for,delivered_count,opened_count,clicked_count,event_updated_at,delivery_check_at,contact_ids,manual_email_count,audience_ids').eq('initiative_id',x._cloudId).order('submitted_at',{ascending:false}).order('id').range(i,i+499);
   if(error||!data)throw Error();
   rows.push(...data);if(data.length<500)return rows;
  }
 }
 async function readRoutes(x,s){
  const {routes}=await lrRequest(x,{action:'list'});
  const rows=routes.filter(r=>r.published_at&&r.status!=='draft');
  let clipped=routes.length>=100,failed=false;
  for(let i=0;i<rows.length;i+=3){
   if(s.active?!s.active():state!==s)return [];
   await Promise.all(rows.slice(i,i+3).map(async r=>{
    try{
     const {enrollments}=await lrRequest(x,{action:'results',routeId:r.id});
     r.rows=enrollments;if(enrollments.length>=100)clipped=true;
    }catch{failed=true;}
   }));
  }
  if(clipped)s.errors.push('Se alcanzó el límite de consulta de rutas o participantes');
  if(failed&&rows.every(r=>!r.rows))throw Error();
  if(failed)s.errors.push('Faltan resultados de algunas rutas');
  return rows;
 }
 let state,serial=0;
 function update(s){
  const el=document.getElementById('ad-'+s.id);
  if(state!==s||!el||current()?._cloudId!==s.key)return;
  el.querySelector('[data-output]').innerHTML=results(current(),s);
  el.querySelector('button').disabled=s.busy;
 }
 async function refresh(){
  const x=current(),s=state;
  if(!s||s.busy||s.key!==x?._cloudId)return;
  s.busy=true;s.errors=[];s.data={};update(s);
  if(!x._cloudId||!cloudReady)s.errors.push('Sincroniza la iniciativa para ver resultados');
  else await Promise.all([
   readMail(x).then(v=>s.data.mail=v).catch(()=>s.errors.push('Envíos no disponibles')),
   readRoutes(x,s).then(v=>s.data.routes=v).catch(()=>s.errors.push('Rutas no disponibles')),
   Promise.resolve().then(()=>sb.rpc('gi_overview',{iid:x._cloudId})).then(({data,error})=>{
    if(error||!Array.isArray(data?.records))throw Error();
    s.data.sessions=data.records.filter(r=>r.kind==='session');
   }).catch(()=>s.errors.push('Sesiones no disponibles'))
  ]);
  s.busy=false;update(s);
 }
 function filter(el){state.filters[el.name]=el.value;update(state);}
 function render(x){
  const key=x._cloudId;
  const filters=key&&state?.key===key?state.filters:{};
  const s=state={id:++serial,key,filters,data:{},errors:[]};
  const input=(name,title,items)=>`<label>${title}${items?`<select name="${name}" onchange="activationDashboard.filter(this)"><option value="">${name==='group'?'Todos':'Todas'}</option>${items.map(i=>`<option value="${esc(i.id)}" ${String(i.id)===filters[name]?'selected':''}>${esc(i.name)}</option>`).join('')}</select>`:`<input type="date" name="${name}" value="${esc(filters[name]||'')}" onchange="activationDashboard.filter(this)">`}</label>`;
  queueMicrotask(()=>{if(state===s&&document.getElementById('ad-'+s.id))void refresh();});
  return `<section class="ad-board" id="ad-${s.id}"><div class="ad-line"><h3>Resultados de tu activación</h3><button type="button" class="secondary cs-small" onclick="activationDashboard.refresh()">Actualizar</button></div>
   <div class="ad-filters">${input('from','Desde')}${input('to','Hasta')}${input('audience','Audiencia',list(x.audiences))}${input('group','Grupo',list(x.audienceGroupsV1))}</div>
   <div data-output aria-live="polite">Consultando resultados…</div></section>`;
 }
 return {render,filter,refresh,summarize,readMail,readRoutes};
})();
