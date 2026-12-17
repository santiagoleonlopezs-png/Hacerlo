/* HACERLO: Acciones en el tiempo — vistas Gantt y calendario mensual */
const atState={all:{view:'gantt',month:null,day:null},initiative:{view:'gantt',month:null,day:null}};
function atDate(v){const s=String(v||'').slice(0,10);if(!/^\d{4}-\d{2}-\d{2}$/.test(s))return '';const d=new Date(s+'T12:00:00');return !isNaN(d.getTime())&&d.getFullYear()===+s.slice(0,4)&&d.getMonth()+1===+s.slice(5,7)&&d.getDate()===+s.slice(8)?s:''}
function atMonth(){const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')}
function atRows(scope,filtered=false){return (scope==='all'?(db.initiatives||[]):[current()].filter(Boolean)).flatMap(i=>(filtered&&scope==='initiative'&&typeof ivRows==='function'?ivRows(i):((i.actions||[]).map((action,index)=>({action,index})))).flatMap(({action:a,index:actionIndex})=>{const s=atDate(a.start),e=atDate(a.end);if(!s&&!e)return [];const from=s||e;return [{id:String(i.id),actionIndex,initiative:String(i.name||''),name:String(a.name||'Acción'),owner:String(a.owner||''),status:String(a.status||'Pendiente'),start:from,end:e&&e>=from?e:from,hasStart:!!s}]}))}
function atLabel(s){return new Intl.DateTimeFormat('es-CO',{day:'numeric',month:'short',year:'numeric'}).format(new Date(s+'T12:00:00'))}
function atOpen(id,index){
 const initiative=(db.initiatives||[]).find(item=>String(item.id)===String(id));if(!initiative)return;
 if(typeof hcxPrepareNavigation==='function'&&!hcxPrepareNavigation())return;
 const previous=db.selected;db.selected=initiative.id;
 if(index!==undefined&&typeof ivEnsureVisible==='function')ivEnsureVisible(initiative,Number(index));
 if(go('Intervenciones')===false){db.selected=previous;return;}
 const actionIndex=Number(index);
 if(index===undefined||!Number.isInteger(actionIndex)||!initiative.actions?.[actionIndex])return;
 const card=document.querySelector?.('[data-action-index="'+actionIndex+'"]');
 if(card){card.classList.add('at-action-focus');card.scrollIntoView({block:'center',behavior:'instant'});card.focus({preventScroll:true});}
}
function atGantt(scope,filtered=false){
 const rows=atRows(scope,filtered).sort((a,b)=>a.start.localeCompare(b.start));
 if(!rows.length)return '<p class="at-empty">No hay acciones con fechas registradas.</p>';
 const lo=rows.reduce((v,r)=>r.start<v?r.start:v,rows[0].start),hi=rows.reduce((v,r)=>r.end>v?r.end:v,rows[0].end);
 const base=new Date(lo+'T12:00:00'),total=Math.max(1,Math.round((new Date(hi+'T12:00:00')-base)/86400000)+1);
 const count=Math.min(5,total),grid=Array.from({length:count},(_,index)=>'<span class="at-gridline" style="left:'+((count===1?0:Math.round((total-1)*index/(count-1)))/total*100)+'%" aria-hidden="true"></span>').join(''),ticks=Array.from({length:count},(_,index)=>{
  const offset=count===1?0:Math.round((total-1)*index/(count-1)),date=new Date(+base+offset*86400000);
  const label=new Intl.DateTimeFormat('es-CO',{day:'numeric',month:'short'}).format(date);
  return '<span style="left:'+(offset/total*100)+'%">'+safe(label)+'</span>';
 }).join('');
 return '<div class="at-gantt-scroll" role="region" aria-label="Cronograma de acciones" tabindex="0"><div class="at-gantt"><div class="at-gantt-head"><strong>Acción e iniciativa</strong><span class="at-scale" aria-label="'+atLabel(lo)+' a '+atLabel(hi)+'">'+ticks+'</span></div>'+rows.map(r=>{
  const start=Math.round((new Date(r.start+'T12:00:00')-base)/86400000),days=Math.round((new Date(r.end+'T12:00:00')-new Date(r.start+'T12:00:00'))/86400000)+1;
  const dates=r.hasStart?atLabel(r.start)+(r.end!==r.start?' — '+atLabel(r.end):''):'Cierre: '+atLabel(r.end)+' · Inicio sin registrar';
  return '<button class="at-gantt-row" type="button" data-at-id="'+safe(r.id)+'" data-at-index="'+r.actionIndex+'" onclick="atOpen(this.dataset.atId,this.dataset.atIndex)" aria-label="'+safe(r.name+' · '+r.initiative+' · '+dates+' · '+r.status)+'"><span><strong>'+safe(r.name)+'</strong><small>'+safe(r.initiative)+' · '+safe(r.status)+'</small><small class="at-dates">'+safe(dates)+'</small></span><span class="at-track">'+grid+'<i class="'+(r.status==='Completada'?'at-done':'')+'" style="left:'+(start/total*100)+'%;width:'+(days/total*100)+'%" title="'+safe(dates)+'"></i></span></button>';
 }).join('')+'</div></div><p class="at-note">Cada segmento muestra las fechas programadas de la acción.</p>';
}
function atCalendar(scope,filtered=false){
 const state=atState[scope],month=state.month||atMonth(),year=+month.slice(0,4),m=+month.slice(5)-1,first=new Date(year,m,1),gap=(first.getDay()+6)%7,days=new Date(year,m+1,0).getDate(),rows=atRows(scope,filtered);
 const now=new Date(),today=now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0')+'-'+String(now.getDate()).padStart(2,'0');
 const day=state.day?.slice(0,7)===month?state.day:(today.slice(0,7)===month?today:'');
 const cells=Array(gap).fill('<span></span>').join('')+Array.from({length:days},(_,i)=>{
 const date=month+'-'+String(i+1).padStart(2,'0'),active=rows.filter(a=>a.start<=date&&a.end>=date),starts=active.filter(a=>a.hasStart&&a.start===date).length;
 return '<button type="button" class="at-day '+(starts?'at-start ':'')+(date===today?'at-today ':'')+(date===day?'at-selected':'')+'" onclick="atPick(\''+scope+'\',\''+date+'\')" aria-pressed="'+(date===day)+'" aria-label="'+atLabel(date)+': '+starts+' inicios, '+active.length+' acciones"><span>'+(i+1)+'</span>'+(active.length?'<i class="'+(starts?'':'at-soft')+'"></i>':'')+'</button>'}).join('');
 const agenda=day?rows.filter(r=>r.start<=day&&r.end>=day):[];
 return '<div class="at-month-head"><strong>'+safe(new Intl.DateTimeFormat('es-CO',{month:'long',year:'numeric'}).format(first))+'</strong><div><button type="button" aria-label="Mes anterior" onclick="atMove(\''+scope+'\',-1)">‹</button><button type="button" onclick="atToday(\''+scope+'\')">Hoy</button><button type="button" aria-label="Mes siguiente" onclick="atMove(\''+scope+'\',1)">›</button></div></div><div class="at-week">'+['L','M','M','J','V','S','D'].map(x=>'<span>'+x+'</span>').join('')+'</div><div class="at-grid">'+cells+'</div><p class="at-note">● Verde: inicio de acción · Punto claro: periodo programado.</p><div class="at-agenda">'+(day?'<h4>'+atLabel(day)+'</h4>'+(agenda.length?agenda.map(r=>'<button type="button" class="at-event" data-at-id="'+safe(r.id)+'" data-at-index="'+r.actionIndex+'" onclick="atOpen(this.dataset.atId,this.dataset.atIndex)"><span><strong>'+safe(r.name)+'</strong><small>'+(scope==='all'?safe(r.initiative)+' · ':'')+(r.hasStart&&r.start===day?'Inicia · ':'Programada · ')+safe(r.status)+(r.owner?' · '+safe(r.owner):'')+'</small></span><span>↗</span></button>').join(''):'<p>No hay acciones programadas en este día.</p>'):'<p>Selecciona un día para explorar sus acciones.</p>')+'</div>';
}
function atPanel(scope,filtered=false){const label=scope==='all'?'Todas las iniciativas':'Iniciativa seleccionada';return '<details class="at-panel" data-at-filtered="'+(filtered?'true':'false')+'"><summary><span class="at-icon">▦</span><span><strong>Acciones en el tiempo</strong><small>'+label+' · Consulta fechas y duración de las acciones</small></span><span class="at-chevron">⌄</span></summary><div class="at-body"><div class="at-tabs" role="group" aria-label="Forma de visualizar acciones"><button type="button" data-at-tab="gantt" class="'+(atState[scope].view==='gantt'?'active':'')+'" aria-pressed="'+(atState[scope].view==='gantt')+'" onclick="atView(\''+scope+'\',\'gantt\')">▤ Gantt</button><button type="button" data-at-tab="calendar" class="'+(atState[scope].view==='calendar'?'active':'')+'" aria-pressed="'+(atState[scope].view==='calendar')+'" onclick="atView(\''+scope+'\',\'calendar\')">▦ Calendario</button></div><div id="at-content-'+scope+'">'+atContent(scope,filtered)+'</div></div></details>'}
function atContent(scope,filtered=false){return atState[scope].view==='gantt'?atGantt(scope,filtered):atCalendar(scope,filtered)}
function atRefresh(scope){const root=document.getElementById('at-content-'+scope);const panel=root?.closest('.at-panel');if(root)root.innerHTML=atContent(scope,panel?.dataset?.atFiltered==='true');panel?.querySelectorAll('[data-at-tab]').forEach(b=>{const active=b.dataset.atTab===atState[scope].view;b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active))})}
function atView(scope,view){if(!['gantt','calendar'].includes(view))return;atState[scope].view=view;atRefresh(scope)}
function atMove(scope,delta){const s=atState[scope],m=s.month||atMonth(),d=new Date(+m.slice(0,4),+m.slice(5)-1+delta,1);s.month=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0');s.day=null;atRefresh(scope)}
function atToday(scope){atState[scope].month=atMonth();atState[scope].day=null;atRefresh(scope)}
function atPick(scope,day){atState[scope].day=day;atRefresh(scope)}


/* Plan de cambio: vista de las mismas acciones, agrupadas por dimensión. */
function atChangePlanGroups(x){
 const dimensions=Array.from(new Set(dims));
 const normalize=value=>String(value||'').trim().normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('es');
 const canonical=new Map(dimensions.map(d=>[normalize(d),d]));
 const groups=new Map(dimensions.map(d=>[d,[]]));
 (x.actions||[]).forEach((action,index)=>{
  const raw=String(action.dimension||'').trim();
  const key=canonical.get(normalize(raw))||raw||'Sin dimensión';
  if(!groups.has(key))groups.set(key,[]);
  groups.get(key).push({action,index});
 });
 return [...groups].map(([dimension,rows])=>({dimension,rows}));
}
/* El selector de grupos no modifica los filtros, los datos ni el tablero. */
const atPlanSelections=new Map();
const atPlanStatuses=[
 {key:'pending',label:'Pendiente'},
 {key:'running',label:'En ejecución'},
 {key:'done',label:'Completada'}
];
function atPlanStatus(action){
 const status=String(action.status||'Pendiente');
 return status==='Completada'||status==='Completado'?'done':status==='En ejecución'?'running':'pending';
}
function atPlanModel(x,filtered=false){
 const group=filtered&&typeof ivState==='function'?ivState(x).group:'dimension';
 const raw=filtered&&typeof ivGroup==='function'?ivGroup(x,group,true):atChangePlanGroups(x);
 const total=filtered&&typeof ivRows==='function'?ivRows(x).length:(x.actions||[]).length;
 const label=group==='audience'?'audiencias':group==='behavior'?'comportamientos':'dimensiones';
 const groups=raw.map(g=>{
  const counts={pending:0,running:0,done:0};
  g.rows.forEach(row=>counts[atPlanStatus(row.action)]++);
  return {...g,id:String(g.id??g.dimension),counts};
 });
 const initiative=typeof ivKey==='function'?ivKey(x):String(x._cloudId||x.id);
 const key=JSON.stringify([initiative,group,filtered]);
 const saved=atPlanSelections.get(key);
 const selected=saved?.all?{all:true}:groups.some(g=>g.id===saved?.id)?saved:
  {id:(groups.find(g=>g.rows.length)||groups[0])?.id??null};
 return {x,group,groups,total,label,key,selected};
}
function atPlanTrack(g){
 return '<span class="at-plan-track" aria-hidden="true">'+atPlanStatuses.filter(s=>g.counts[s.key]).map(s=>'<i class="at-plan-'+s.key+'" style="flex:'+g.counts[s.key]+'"></i>').join('')+'</span>';
}
function atPlanGroupButton(g,selected){
 const total=g.rows.length,count=total+(total===1?' acción':' acciones');
 const status=atPlanStatuses.map(s=>s.label+': '+g.counts[s.key]).join(' · ');
 return '<button type="button" class="at-plan-group'+(selected?' is-selected':'')+'" data-at-plan-group="'+safe(g.id)+'" aria-pressed="'+selected+'" aria-controls="at-plan-detail" aria-label="'+safe(g.dimension+' · '+count+' · '+status)+'" onclick="atPlanPick(this)">'+
 '<span class="at-plan-group-head"><strong>'+safe(g.dimension)+'</strong><span class="at-plan-count">'+total+'</span></span>'+
 atPlanTrack(g)+'<span class="at-plan-group-foot">'+(total?g.counts.done+' de '+total+' completadas':'Sin acciones')+'</span></button>';
}
function atPlanActionRow(x,row){
 const {action:a,index}=row,status=String(a.status||'Pendiente'),tone=atPlanStatus(a);
 return '<li><button type="button" class="at-plan-action" data-at-id="'+safe(x.id)+'" data-at-index="'+index+'" onclick="atOpen(this.dataset.atId,this.dataset.atIndex)" aria-label="'+safe((a.name||'Acción sin nombre')+' · '+status+' · Abrir en intervenciones')+'"><span class="at-plan-name">'+safe(a.name||'Acción sin nombre')+'</span><small class="at-plan-action-status at-state-'+tone+'"><i aria-hidden="true"></i>'+safe(status)+'</small><span class="at-plan-open" aria-hidden="true">↗</span></button></li>';
}
function atPlanGroupDetail(x,g){
 return '<section class="at-plan-group-detail"><div class="at-plan-detail-heading"><h4>'+safe(g.dimension)+'</h4><small>'+g.rows.length+(g.rows.length===1?' acción':' acciones')+'</small></div>'+
 (g.rows.length?'<ul class="at-plan-actions">'+g.rows.map(row=>atPlanActionRow(x,row)).join('')+'</ul>':'<p class="at-plan-empty">No hay acciones en este grupo.</p>')+'</section>';
}
function atPlanDetail(model){
 if(model.selected.all){
  const active=model.groups.filter(g=>g.rows.length);
  return active.length?active.map(g=>atPlanGroupDetail(model.x,g)).join(''):'<p class="at-plan-empty">No hay acciones para estos filtros.</p>';
 }
 const g=model.groups.find(g=>g.id===model.selected.id);
 return g?atPlanGroupDetail(model.x,g):'<p class="at-plan-empty">No hay acciones para estos filtros.</p>';
}
function atPlanPick(button){
 const panel=button.closest('.at-change-plan'),x=current();
 if(!panel||!x||String(x.id)!==panel.dataset.atPlanInitiative)return;
 const model=atPlanModel(x,panel.dataset.atFiltered==='true'),all=button.dataset.atPlanAll==='true';
 if(!all&&!model.groups.some(g=>g.id===button.dataset.atPlanGroup))return;
 model.selected=all?{all:true}:{id:button.dataset.atPlanGroup};
 atPlanSelections.set(model.key,model.selected);
 panel.querySelectorAll('[data-at-plan-group],[data-at-plan-all]').forEach(el=>{
  const selected=all?el.dataset.atPlanAll==='true':el.dataset.atPlanGroup===model.selected.id;
  el.classList.toggle('is-selected',selected);el.setAttribute('aria-pressed',String(selected));
 });
 const detail=panel.querySelector('#at-plan-detail');if(detail)detail.innerHTML=atPlanDetail(model);
}
function atChangePlanPanel(x,filtered=false){
 if(!x)return '';
 const model=atPlanModel(x,filtered),{group,groups,total,label,selected}=model;
 const overview=groups.map(g=>atPlanGroupButton(g,!selected.all&&selected.id===g.id)).join('');
 const legend=atPlanStatuses.map(s=>'<span><i class="at-plan-'+s.key+'" aria-hidden="true"></i>'+s.label+'</span>').join('');
 return '<details class="at-panel at-change-plan" data-at-filtered="'+filtered+'" data-at-plan-initiative="'+safe(x.id)+'"><summary><span class="at-icon" aria-hidden="true">▤</span><span><strong>Plan de cambio por '+label+'</strong><small>Iniciativa seleccionada · '+total+' '+(total===1?'acción única':'acciones únicas')+'</small></span><span class="at-chevron" aria-hidden="true">⌄</span></summary>'+
 '<div class="at-body"><div class="at-plan-content">'+(filtered&&typeof ivGroupTabs==='function'?ivGroupTabs(x):'')+
 (groups.length?'<div class="at-plan-grid" role="group" aria-label="Explorar '+label+'">'+overview+'</div><div class="at-plan-footer"><div class="at-plan-legend">'+legend+'</div><button type="button" class="at-plan-all'+(selected.all?' is-selected':'')+'" data-at-plan-all="true" aria-pressed="'+Boolean(selected.all)+'" aria-controls="at-plan-detail" onclick="atPlanPick(this)">Ver todas las acciones</button></div>':'')+
 (group!=='dimension'?'<p class="at-plan-scope-note">Una acción vinculada a varios grupos puede aparecer en más de un grupo.</p>':'')+
 '<div id="at-plan-detail" class="at-plan-detail" aria-live="polite">'+atPlanDetail(model)+'</div></div></div></details>';
}
