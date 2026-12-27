/* Pulso del cambio: acciones originales, reacciones por publicación/versión.
   No se almacenan respuestas individuales en app_state ni se infieren emociones. */
const CP_REACTIONS=['Muy negativa','Algo negativa','Neutral','Algo positiva','Muy positiva'];
const CP_CHANNEL_COLORS=['#42d6c5','#8ab8ff','#bd9af5','#f2c078','#ec99b2','#a8d88b'];
const CP_UNASSIGNED='__sin_indicar__';
const CP_MAX_MOMENT=999;
let cpUI=null;
function cpState(x){
 const key=ddKey(x,'pulse');
 if(cpUI?.key!==key)cpUI={key,group:'',mode:'plan',detail:'',audience:'',behavior:'',channel:'',moment:null,scale:1,offset:0,pubs:[],responses:[],diagnosticRows:{},lastPull:0,loaded:false,loading:false,error:'',publishing:false};
 return cpUI;
}
function cpData(x){return x.communicationPulseV1&&typeof x.communicationPulseV1==='object'?x.communicationPulseV1:{};}
function cpWrite(x){if(!x.communicationPulseV1||typeof x.communicationPulseV1!=='object')x.communicationPulseV1={};return x.communicationPulseV1;}
function cpNum(v,fallback=0){const n=Number(v);return Number.isInteger(n)&&n>0&&n<=CP_MAX_MOMENT?n:fallback;}
function cpMomentName(x,n){return ddRows(cpData(x).names).find(v=>v.number===n)?.name||'';}
function cpDay(v){const raw=String(v||'');if(/^\d{4}-\d{2}-\d{2}$/.test(raw))return Number.isFinite(Date.parse(raw))&&new Date(raw).toISOString().startsWith(raw)?raw:'';const d=new Date(raw);if(!raw||!Number.isFinite(+d))return '';return d.toLocaleDateString('sv-SE',{timeZone:'America/Bogota'});}
function cpActionDate(a){
 // Prefer actual execution, then the confirmed schedule, otherwise the plan date.
 const manual=cpDay(a.communicationExecutionV1?.date);if(manual)return manual;
 const dates=ddCommunicationSteps(a).filter(s=>['sent','partial','scheduled'].includes(s.status)).map(s=>cpDay(s.scheduledFor||s.activatedAt)).filter(Boolean).sort();
 return dates[0]||cpDay(a.start)||'';
}
function cpAudienceScope(x,a){
 const all=ddRows(x.audiences).map(v=>ddId(v.id));
 const ids=typeof ddRecordAudienceIds==='function'?ddRecordAudienceIds(x,a):ddAudienceIds(a);
 return ids.includes('__transversal__')?all:ids.filter(id=>all.includes(id));
}
function cpBehaviorScope(x,a){
 const ids=ddRows(a.behaviorIds).map(ddId);
 return ids.includes('__transversal__')?ddRows(x.behaviors).map(b=>ddId(b.id)):ids;
}
function cpActionId(a){return ddId(a?.id);}
function cpLocalId(a,version){return 'pulse:v1:'+cpActionId(a)+':'+ddId(version);}
function cpSnapshot(x,a,version,extra=[]){
 const scope=new Set([...cpAudienceScope(x,a),...extra.map(ddId)]),groups=ddRows(x.audiences).filter(v=>scope.has(ddId(v.id))).map(v=>({id:ddId(v.id),name:String(v.name||'Audiencia')}));
 if(groups.length)groups.push({id:CP_UNASSIGNED,name:'Prefiero no indicar mi audiencia'});
 return {id:cpLocalId(a,version),title:'Tu opinión cuenta · '+String(a.name||'Comunicación').slice(0,110),kind:'Libre',version:1,
  description:'Cuéntanos cómo recibiste esta comunicación. Tu respuesta es voluntaria y nos ayuda a mejorar el acompañamiento al cambio.',
  communicationPulseV1:{actionId:cpActionId(a),versionId:ddId(version)},anonymous:true,
  audienceId:'',audienceIds:groups.map(g=>g.id),audiences:groups,collectAudience:groups.length>0,
  wave:'Reacción',waveMode:'Reacción',applicationStart:null,applicationEnd:null,
  questions:[{id:'reaction',label:'¿Cómo fue tu reacción emocional a esta comunicación?',type:'choice',required:true,options:[...CP_REACTIONS]},
   {id:'usefulness',label:'¿Qué tan útil fue esta comunicación para ti?',type:'scale',min:1,max:5,minLabel:'Nada útil',maxLabel:'Muy útil',required:false}]};
}
function cpPublicationMatches(p,a,version){
 const m=p.snapshot?.communicationPulseV1;
 return !!m&&m.actionId===cpActionId(a)&&(!version||m.versionId===ddId(version))&&p.survey_local_id===cpLocalId(a,m.versionId);
}
function cpEmotionScore(value,min=1,max=5,reverse=false){
 if(typeof value!=='number'||!Number.isFinite(value)||!Number.isFinite(min)||!Number.isFinite(max)||max<=min||value<min||value>max)return null;
 const score=(value-min)/(max-min)*200-100;
 return reverse?-score:score;
}
function cpStats(state,a,audience=''){
 const publications=state.pubs.filter(p=>{
  if(!cpPublicationMatches(p,a))return false;
  if(!state.group)return true;
  const v=ddCommunicationSteps(a).find(step=>ddId(step.id)===ddId(p.snapshot.communicationPulseV1.versionId));
  if(!v||ddRows(v.contactIds).length||v.manualEmail||ddRows(v.audienceIds).length)return false;
  const groups=ddGroupIds(v.groupOverride||!ddGroupIds(a).length?v:a);
  return groups.length===1&&groups[0]===state.group;
 }),ids=new Set(publications.map(p=>p.id));
 const rows=state.responses.filter(r=>ids.has(r.publication_id)&&(!audience||r.audience_id===audience));
 const counts=CP_REACTIONS.map(()=>0),values=[];let sum=0,n=0;
 for(const r of rows){const i=CP_REACTIONS.indexOf(r.answers?.reaction);if(i<0)continue;counts[i]++;n++;sum+=cpEmotionScore(i+1);const v=r.answers?.usefulness;if(typeof v==='number'&&Number.isFinite(v)&&v>=1&&v<=5)values.push(v);}
 return {n,counts,mean:n?sum/n:null,total:sum,usefulness:values.length?values.reduce((a,b)=>a+b,0)/values.length:null,usefulnessN:values.length,pubs:publications};
}
function cpModel(x,state=cpState(x)){
 const today=cpDay(new Date());
 const all=ddCommunicationRows(x).map(row=>({...row,execution:cpExecution(row.action,state.group,today,state.logs),date:cpActionDate(row.action),channel:row.action.communicationExecutionV1?.channel||ddPlanChannel(row.action),audiences:cpAudienceScope(x,row.action),behaviors:cpBehaviorScope(x,row.action)}));
 const dates=[...new Set(all.map(r=>r.date).filter(Boolean))].sort();
 const rows=all.map(r=>({...r,moment:cpNum(r.action.communicationMomentV1,r.date?dates.indexOf(r.date)+1:0)}));
 const count=Math.max(cpNum(cpData(x).count),dates.length,...rows.map(r=>r.moment),...ddRows(cpData(x).names).map(v=>cpNum(v.number)),...ddRows(cpData(x).diagnosticLinks).map(v=>cpNum(v.moment)),0);
 const visible=rows.filter(r=>cpGroupMatch(r.action,state.group)&&(!state.audience||r.audiences.includes(state.audience)||cpStats(state,r.action,state.audience).n>0)&&(!state.behavior||r.behaviors.includes(state.behavior))&&(!state.channel||r.channel===state.channel)).map(r=>({...r,stats:cpStats(state,r.action,state.audience)}));
 const moments=Array.from({length:count},(_,i)=>({number:i+1,name:cpMomentName(x,i+1),date:dates[i]||'',rows:visible.filter(r=>r.moment===i+1)}));
 if(rows.some(r=>!r.moment))moments.push({number:0,name:'Sin momento',date:'',rows:visible.filter(r=>!r.moment)});
 for(const m of moments){
  const ds=[...new Set(rows.filter(r=>r.moment===m.number).map(r=>r.date).filter(Boolean))];
  m.date=ds.length===1?ds[0]:'';
  const n=m.rows.reduce((t,r)=>t+r.stats.n,0),sum=m.rows.reduce((t,r)=>t+r.stats.total,0);
  m.stats={n,mean:n?sum/n:null};m.diagnostics=state.group?[]:cpDiagnosticPoints(x,state,rows,m.number);
 }
 return {all:rows,rows:visible,moments,channels:[...new Set(all.map(r=>r.channel))],count};
}
function cpChannelColor(model,channel){return CP_CHANNEL_COLORS[Math.max(0,model.channels.indexOf(channel))%CP_CHANNEL_COLORS.length];}
function cpDateLabel(date){return date?date.slice(8,10)+'/'+date.slice(5,7)+'/'+date.slice(0,4):'';}
function cpScoreLabel(v){
 if(v==null||!Number.isFinite(v))return '';
 const n=Math.round(v*10)/10;
 return (n>0?'+':'')+n.toLocaleString('es-CO',{maximumFractionDigits:1});
}
function cpValence(v){const score=cpScoreLabel(v);return score?score+' puntos':'Sin respuestas';}
// Keep labels in separate horizontal slots: a measurement may coincide in value
// with another survey or a communication reaction without covering either.
function cpChartLayout(m){
 const measured=m.diagnostics.filter(d=>d.mean!=null&&Number.isFinite(d.mean)),actionWidth=m.rows.length?Math.max(170,m.rows.length*132+24):0;
 return {measured,actionWidth,size:Math.max(170,actionWidth+measured.length*150+(measured.length?16:0))};
}
function cpChart(x,model,s){
 const list=model.moments,layouts=list.map(cpChartLayout),width=Math.max(560,110+layouts.reduce((sum,m)=>sum+m.size,0)),height=365,base=155,high=85,max=Math.max(1,...list.map(m=>m.rows.length)),emotionCenter=263,emotionScale=44/100;
 let left=102,segments=[],controls=[],emotions=[],stageData=[],prev=null;
 for(const [mi,m] of list.entries()){
  const {size,measured,actionWidth}=layouts[mi],k=m.rows.length,cx=left+(actionWidth||size)/2,top=base-k/max*high;
  const label=m.number?'Momento '+m.number:'Sin momento',title=m.name||label;
  controls.push('<button type="button" class="cp-moment" style="left:'+left+'px;width:'+size+'px" title="'+safe(title)+'" '+(m.number?'onclick="cpChooseMoment('+m.number+')"':'disabled')+'><span>'+safe(label)+'</span>'+(m.name&&m.number?'<small>'+safe(m.name)+'</small>':m.date?'<small>'+cpDateLabel(m.date)+'</small>':'')+'</button>');
  if(k&&m.number)controls.push('<button type="button" class="cp-day" style="left:'+cx+'px;top:'+top+'px;width:38px;height:'+(base-top+13)+'px" aria-label="Detalle del momento '+m.number+'" onclick="cpChooseMoment('+m.number+')"></button>');
  if(k)segments.push('<path '+(m.rows.every(r=>r.execution.done)?'':'stroke-dasharray="5 4" ')+'d="M '+(left+5)+' '+base+' H '+(cx-22)+' L '+(cx-12)+' '+(base-7)+' L '+(cx-6)+' '+base+' L '+cx+' '+top+' L '+(cx+7)+' '+(base+12)+' L '+(cx+15)+' '+base+' H '+(left+size-5)+'" fill="none" stroke="#42d6c5" stroke-width="2.5" stroke-linejoin="round"/>');
  else segments.push('<line x1="'+(left+5)+'" y1="'+base+'" x2="'+(left+size-5)+'" y2="'+base+'" stroke="#42d6c5" opacity=".45" stroke-dasharray="4 5"/>');
  stageData.push('<line x1="'+left+'" x2="'+left+'" y1="42" y2="327" stroke="currentColor" opacity=".07" stroke-dasharray="3 5"/>');
  m.rows.forEach((r,i)=>{
   const px=cx+(i-(k-1)/2)*132,color=cpChannelColor(model,r.channel),stats=r.stats,name=String(r.action.name||'Comunicación'),tip=[name,r.channel,cpStatusLabel(r),stats.n?stats.n+' valoraciones · '+cpValence(stats.mean):'Sin valoraciones'].filter(Boolean).join(' · ');
   controls.push('<button type="button" class="cp-action" style="left:'+(px-64)+'px;top:'+(top-29)+'px;--cp-color:'+color+'" onclick="ddOpenCommunicationRow('+r.index+')" title="'+safe(tip)+'" aria-label="'+safe(tip)+'"><i aria-hidden="true"></i><span>'+safe(name)+'</span></button>');
   if(stats.n){const py=emotionCenter-stats.mean*emotionScale;emotions.push('<circle cx="'+px+'" cy="'+py+'" r="3.5" fill="'+color+'" opacity=".85"><title>'+safe(r.action.name+' · '+cpValence(stats.mean)+' · n='+stats.n)+'</title></circle>');}
  });
  if(!m.number)prev=null;
  if(m.stats.n){const y=emotionCenter-m.stats.mean*emotionScale;
   if(prev)emotions.unshift('<path d="M '+prev.x+' '+prev.y+' C '+(prev.x+cx)/2+' '+prev.y+' '+(prev.x+cx)/2+' '+y+' '+cx+' '+y+'" fill="none" stroke="#bba0f3" stroke-width="2.5"/>');
   emotions.push('<circle cx="'+cx+'" cy="'+y+'" r="6" fill="#bba0f3" stroke="#102d39" stroke-width="1.5"><title>'+safe(label+' · '+cpValence(m.stats.mean)+' · n='+m.stats.n)+'</title></circle><text x="'+cx+'" y="'+(y-10)+'" fill="#bba0f3" font-size="10" text-anchor="middle">n='+m.stats.n+'</text>');prev={x:cx,y};
  }else{prev=null;}
  measured.forEach((d,i)=>{
   const px=left+actionWidth+i*150+16,py=emotionCenter-d.mean*emotionScale,tip=d.label+' · '+cpValence(d.mean)+' · n='+d.n;
   emotions.push('<path d="M '+px+' '+(py-6)+' L '+(px+6)+' '+py+' L '+px+' '+(py+6)+' L '+(px-6)+' '+py+' Z" fill="#f2c078" stroke="#102d39" stroke-width="1.2"><title>'+safe(tip)+'</title></path>');
   controls.push('<span class="cp-survey-label" style="left:'+(px+11)+'px;top:'+(py-9)+'px" tabindex="0" title="'+safe(tip)+'" aria-label="'+safe(tip)+'"><strong>'+safe(cpScoreLabel(d.mean))+'</strong><small>'+safe(d.surveyName+(d.wave?' · '+d.wave:''))+'</small></span>');
  });
  left+=size;
 }
 let grid='';for(const y of [70,112,155,219,263,307])grid+='<line x1="81" x2="'+(width-12)+'" y1="'+y+'" y2="'+y+'" stroke="currentColor" opacity=".075" stroke-dasharray="4 5"/>';
 const svg='<svg width="'+width+'" height="'+height+'" viewBox="0 0 '+width+' '+height+'" aria-label="Acciones por momento y evolución de reacción emocional">'+grid+stageData.join('')+
 '<g font-size="10" fill="currentColor" opacity=".7"><text x="12" y="68">'+max+' acción'+(max===1?'':'es')+'</text><text x="12" y="154">0</text><text x="12" y="222">+100 Positiva</text><text x="12" y="266">0 Neutral</text><text x="12" y="310">−100 Negativa</text></g>'+
 '<line x1="80" x2="'+(width-10)+'" y1="263" y2="263" stroke="#bba0f3" opacity=".25" stroke-dasharray="4 5"/>'+segments.join('')+emotions.join('')+'</svg>';
 return '<div class="cp-viewport" data-cp-viewport tabindex="0" aria-label="Explora el pulso desplazándote horizontalmente"><div class="cp-world" data-cp-world style="width:'+width+'px;height:'+height+'px">'+svg+controls.join('')+'</div></div>';
}
function cpOption(rows,value,label){return '<option value="">'+label+'</option>'+rows.map(v=>'<option value="'+safe(v.id)+'" '+(String(value)===String(v.id)?'selected':'')+'>'+safe(v.name)+'</option>').join('');}
function cpStepsForGroup(a,group){
 return ddCommunicationSteps(a).filter(v=>!group||ddGroupIds(v.groupOverride||!ddGroupIds(a).length?v:a).includes(group));
}
function cpGroupMatch(a,group){
 return !group||ddGroupIds(a).includes(group)||cpStepsForGroup(a,group).length>0;
}
// A plan checkmark confirms completion, but its planned date is not an execution date.
function cpExecution(a,group,today,logs){
 const direct=!group||ddGroupIds(a).includes(group);
 const manual=direct&&cpDay(a.communicationExecutionV1?.date);
 if(manual&&manual<=today)return {done:true,date:manual,label:'Registrada fuera de HACERLO'};
 const confirmed=[];
 for(const v of cpStepsForGroup(a,group)){
  const log=(v.logId&&logs?.get('log:'+v.logId))||(v.id&&logs?.get('step:'+v.id));
  const status=log?.status||v.status;
  const delivered=log&&[log.delivered_count,log.opened_count,log.clicked_count].some(n=>Number(n)>0);
  if(log&&!(log.accepted_count>0))continue;
  if(!['sent','partial'].includes(status)&&!(status==='scheduled'&&delivered))continue;
  // A scheduled submission timestamp records queueing, not delivery.
  const scheduled=log?.scheduled_for||v.scheduledFor;
  const date=cpDay(v.sentAt||scheduled||(status==='scheduled'?'':log?.submitted_at||v.activatedAt));
  if(date&&date>today)continue;
  confirmed.push({done:true,date,label:status==='partial'?'Envío parcial':delivered?'Entrega registrada':'Aceptada para envío'});
 }
 if(confirmed.length)return confirmed.sort((a,b)=>(a.date||'9999').localeCompare(b.date||'9999'))[0];
 const done=direct&&(typeof atPlanStatus==='function'?atPlanStatus(a)==='done':['Completada','Completado'].includes(a.status));
 return {done,date:'',label:done?'Completada en el Plan de Cambio':ddPlanStatus(a)};
}
function cpExecuted(a,group,today,logs){return cpExecution(a,group,today,logs).date;}
function cpStatusLabel(r){
 const e=r.execution;
 return e.label+(e.date?' · '+e.date:e.done?' · Sin fecha de ejecución':'');
}
async function cpSendLogs(x){
 const logs=new Map();
 if(!ddCommunicationRows(x).some(r=>ddCommunicationSteps(r.action).length))return logs;
 for(let i=0;;i+=500){
  const {data,error}=await sb.from('activation_sends')
   .select('id,sequence_id,status,accepted_count,submitted_at,scheduled_for,delivered_count,opened_count,clicked_count')
   .eq('initiative_id',x._cloudId).eq('organization_id',cloudOrgId)
   .order('submitted_at',{ascending:false}).order('id').range(i,i+499);
  if(error||!data)throw Error();
  for(const row of data){
   logs.set('log:'+row.id,row);
   if(!row.sequence_id||!(row.accepted_count>0))continue;
   const k='step:'+row.sequence_id;
   if(!logs.has(k))logs.set(k,row);
  }
  if(data.length<500)return logs;
 }
}
function cpTimeline(x,model,s,today=cpDay(new Date())){
 const days=new Map();
 function day(date){
  if(!days.has(date))days.set(date,{date,rows:[],n:0,total:0,diagnostics:[]});
  return days.get(date);
 }
 for(const r of model.rows){
  const date=cpExecuted(r.action,s.group,today,s.logs);
  if(!date)continue;
  const d=day(date);d.rows.push(r);d.n+=r.stats.n;d.total+=r.stats.total;
 }
 for(const m of model.moments){
  const dates=[...new Set(m.rows.map(r=>cpExecuted(r.action,s.group,today,s.logs)).filter(Boolean))];
  if(dates.length===1)day(dates[0]).diagnostics.push(...m.diagnostics.filter(v=>v.mean!=null));
 }
 const group=ddRows(x.audienceGroupsV1).find(g=>ddId(g.id)===s.group);
 const people=s.group?(group?audGroupMembers(x,group):[]):ddRows(x.audiencePeople);
 const behavior=ddRows(x.behaviors).find(b=>ddId(b.id)===s.behavior);
 const events=[];
 for(const p of people){
  if(!p.id||(s.audience&&!audPersonAudienceIds(p).includes(s.audience))||(behavior&&!audApplicable(behavior,p)))continue;
  for(const r of audAdoptionRecords(p,s.behavior||'__general__')){
   const date=cpDay(r.observedOn);
   if(date&&date<=today&&['unknown','understands','tries','performs','sustains'].includes(r.stage))events.push({date,id:p.id,stage:r.stage,at:String(r.recordedAt||'')});
  }
 }
 const latest=new Map(),counts={understands:0,tries:0,performs:0,sustains:0};
 for(const e of events.sort((a,b)=>a.date.localeCompare(b.date)||a.at.localeCompare(b.at))){
  const prev=latest.get(e.id);
  if(prev&&prev!=='unknown')counts[prev]--;
  latest.set(e.id,e.stage);
  if(e.stage!=='unknown')counts[e.stage]++;
  const evaluated=Object.values(counts).reduce((a,b)=>a+b,0);
  day(e.date).adoption={...counts,evaluated,percent:evaluated?Math.round(100*(counts.performs+counts.sustains)/evaluated):null};
 }
 return [...days.values()].sort((a,b)=>a.date.localeCompare(b.date));
}
function cpMomentDetail(x,model,s,days){
 const d=days.find(v=>v.date===s.detail),m=model.moments.find(v=>v.number===s.moment);
 if(!d&&!m)return '';
 const a=d?.adoption;
 return `<section class="cp-reading"><div class="cp-heading"><strong>${safe(d?.date||m.name||'Momento '+m.number)}</strong><button type="button" class="secondary" onclick="cpCloseMoment()">Cerrar</button></div>
 ${a?`<p>${a.evaluated} con evidencia · Reconoce y comprende ${a.understands} · Prueba ${a.tries} · Realiza ${a.performs} · Sostiene ${a.sustains}</p>`:''}
 ${(d||m).rows.map(r=>{
  const design=ddDesignForAction(x,r.action);
  const names=(list,ids)=>ddRows(list).filter(v=>ids.includes(ddId(v.id))).map(v=>v.name).join(', ');
  return `<article><button type="button" class="secondary" onclick="ddOpenCommunicationRow(${r.index})">${safe(r.action.name||'Abrir acción')} ↗</button>
   <p>${safe([cpStatusLabel(r),r.action.communicationExecutionV1?.channel||r.channel,ddAudienceTarget(x,r.action)?.name||names(x.audiences,r.audiences)].filter(Boolean).join(' · '))}</p>
   ${[cpMomentName(x,r.moment)||design?.purpose||design?.momentLabel,r.action.communicationExecutionV1?.message||ddPlanMessage(x,r.action),names(x.behaviors,r.behaviors)].map((v,i)=>v?`<p>${['Intención','Mensaje','Comportamiento'][i]} · ${safe(v)}</p>`:'').join('')}
   <p>${r.stats.n?safe(cpValence(r.stats.mean))+' · '+r.stats.n+' valoraciones':'Sin valoraciones registradas'}</p></article>`;
 }).join('')}
 ${(d||m).diagnostics.filter(v=>v.mean!=null).map(v=>`<p>◆ ${safe(v.label)} · ${safe(cpValence(v.mean))} · n=${v.n}</p>`).join('')}</section>`;
}
function cpPickDay(date){
 if(typeof hcxPrepareNavigation==='function'&&!hcxPrepareNavigation())return;
 const s=cpState(current());s.detail=date;s.moment=null;render();
}
function cpEvolution(days,s){
 if(!days.length)return '<div class="cp-empty">No hay ejecuciones ni observaciones con fecha para esta selección.</div>';
 const today=cpDay(new Date()),start=Date.parse(days[0].date),span=Math.max(86400000,Date.parse(today)-start);
 const w=Math.max(760,Math.min(16000,span/86400000*32+170)),pos=date=>106+(Date.parse(date)-start)/span*(w-162);
 const max=Math.max(...days.map(d=>d.rows.length),1);
 let gapInAdoption=true,last=-100,marks='',buttons='',reaction='',adoption='',previous=86;
 for(const [i,d] of days.entries()){
  const x=pos(d.date),k=d.rows.length,y=122-68*k/max,ay=d.adoption?.percent,ry=211-(d.n?d.total/d.n:0)*38/100;
  const title=[d.date,k+' acciones',d.n?cpValence(d.total/d.n)+' · n='+d.n:'',ay!=null?'Adopción '+ay+'% · n='+d.adoption.evaluated:''].filter(Boolean).join(' · ');
  const gap=Math.min(x-previous,days[i+1]?pos(days[i+1].date)-x:40),b=Math.min(11,gap*.4);
  previous=x;
  marks+=`<path d="M${x} 32V326" stroke="currentColor" opacity=".13" stroke-dasharray="3 4"/>`;
  if(k)marks+=`<path d="M${x-b} 122l${b*.4} -5L${x-b*.3} 122L${x} ${y}L${x+b*.42} 132L${x+b} 122" fill="none" stroke="#42d6c5" stroke-width="2.5"/><circle cx="${x}" cy="${y}" r="4" fill="#42d6c5"/>`;
  if(d.n){reaction+=`${reaction?'L':'M'}${x} ${ry}`;marks+=`<circle cx="${x}" cy="${ry}" r="5" fill="#bba0f3"/>`;}
  if(d.diagnostics.length)marks+=`<path d="M${x} 144l6 6 -6 6 -6 -6Z" fill="#f2c078"/>`;
  if(ay!=null){const py=321-ay*.5;adoption+=`${gapInAdoption?'M':'L'}${x} ${py}`;gapInAdoption=false;marks+=`<circle cx="${x}" cy="${py}" r="5" fill="#6ee3a7"/>`;}
  else if(d.adoption)gapInAdoption=true;
  if(x-last>80){marks+=`<text x="${x}" y="347" text-anchor="middle">${safe(d.date)}</text>`;last=x;}
  buttons+=`<button type="button" class="cp-day" style="left:${x}px;width:${Math.min(36,gap)}px" aria-pressed="${s.detail===d.date}" title="${safe(title)}" aria-label="${safe(title)}" onclick="cpPickDay('${d.date}')"></button>`;
 }
 const t=pos(today);
 return `<div class="cp-viewport" data-cp-viewport tabindex="0"><div class="cp-world" data-cp-world style="width:${w}px;height:365px"><svg width="${w}" height="365" fill="currentColor" font-size="11">
 <path d="M86 122H${w-20}" stroke="#42d6c5" opacity=".4"/><path d="M86 211H${w-20}M86 321H${w-20}" stroke="currentColor" opacity=".25" stroke-dasharray="4 5"/>
 <text x="9" y="54">${max} acc.</text><text x="9" y="122">0</text><text x="9" y="175">+100</text><text x="9" y="215">0</text><text x="9" y="250">−100</text><text x="9" y="274">100%</text><text x="9" y="321">0%</text>
 <path d="M${t} 26V325" stroke="currentColor" stroke-dasharray="3 4"/><text x="${t}" y="19" text-anchor="middle">Hoy</text>
 <path d="${reaction}" stroke="#bba0f3" fill="none" stroke-width="2"/><path d="${adoption}" stroke="#6ee3a7" fill="none" stroke-width="2"/>${marks}</svg>${buttons}</div></div>`;
}
function cpAggregate(days){
 return JSON.stringify(days.slice(-60).map(d=>({fecha:d.date,acciones:d.rows.length,n:d.n,reaccion:d.n?Math.round(d.total/d.n):null,adopcion:d.adoption?.percent??null,evaluados:d.adoption?.evaluated??null})));
}
async function cpInterpret(){
 const x=current(),s=cpState(x),data=cpAggregate(cpTimeline(x,cpModel(x,s),s));
 if(s.busy||data==='[]')return;
 const task={data};s.busy=task;s.reading=null;cpPaint(x);
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),72000);
 try{
  const {data:{session}}=await sb.auth.getSession();
  if(!session?.access_token)throw Error();
  const res=await fetch(SUPABASE_URL+'/functions/v1/hacerlo-ai-gateway',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+session.access_token,apikey:SUPABASE_PUBLISHABLE_KEY},body:JSON.stringify({action:'interpret',payload:{pulse:{dias:JSON.parse(data)}}}),signal:controller.signal});
  const result=await res.json();
  if(!res.ok||typeof result.lectura!=='string'||typeof result.siguiente!=='string')throw Error();
  task.text=result.lectura+' '+result.siguiente;
 }catch{task.text='No se pudo interpretar el pulso. Intenta de nuevo en unos minutos.';}
 finally{
  clearTimeout(timer);
  if(s.busy===task){s.busy=null;s.reading=task;if(current()===x)cpPaint(x);}
 }
}
function cpModes(s){
 return `<div class="cp-tools">${['Planificación','Evolución'].map((label,i)=>`<button type="button" class="${(s.mode==='history')===!!i?'primary':'secondary'}" aria-pressed="${(s.mode==='history')===!!i}" onclick="cpFilter('mode','${i?'history':'plan'}')">${label}</button>`).join('')}</div>`;
}
function cpHistoryTools(s,days){
 if(!days.length)return '';
 return `<div class="cp-filters"><select aria-label="Detalle por fecha" onchange="cpPickDay(this.value)">${cpOption(days.map(d=>({id:d.date,name:d.date+' · '+d.rows.length+' acciones'})),s.detail,'Ver detalle por fecha')}</select>
 <button type="button" class="secondary" onclick="cpInterpret()" ${s.busy?'disabled':''}>${s.busy?'Interpretando…':'✦ Interpretar pulso con IA'}</button></div>
 ${days.length>60?'<small>La IA analiza las últimas 60 fechas con datos.</small>':''}
 ${s.reading?.data===cpAggregate(days)?`<p role="status">${safe(s.reading.text)}</p>`:''}`;
}

function cpRender(x){
 const s=cpState(x),model=cpModel(x,s);
 const aud=ddRows(x.audiences),beh=ddRows(x.behaviors),history=s.mode==='history',days=history?cpTimeline(x,model,s):[];
 const undated=model.rows.filter(r=>r.execution.done&&!r.execution.date);
 const shown=history?model.rows.filter(r=>r.execution.done):model.rows,n=shown.reduce((sum,r)=>sum+r.stats.n,0);
 return '<section class="panel cp-panel"><div class="cp-heading"><div><h2><span class="cp-mark">⌁</span> Pulso del cambio</h2><p class="dd-note">'+shown.length+(history?' acciones realizadas · ':' acciones · ')+(s.loaded?n+' valoraciones':'Valoraciones pendientes de consultar')+'</p></div><button class="secondary" type="button" onclick="cpRefresh(true)" '+(s.loading?'disabled':'')+'>'+ (s.loading?'Consultando…':'↻ Actualizar')+'</button></div>'+
 cpModes(s)+'<div class="cp-filters"><select aria-label="Audiencia" onchange="cpFilter(\'audience\',this.value)">'+cpOption(aud,s.audience,'Todas las audiencias')+'</select><select aria-label="Grupo" onchange="cpFilter(\'group\',this.value)">'+cpOption(ddRows(x.audienceGroupsV1),s.group,'Todos los grupos')+'</select><select aria-label="Comportamiento" onchange="cpFilter(\'behavior\',this.value)">'+cpOption(beh,s.behavior,'Todos los comportamientos')+'</select><select aria-label="Canal" onchange="cpFilter(\'channel\',this.value)">'+cpOption(model.channels.map(c=>({id:c,name:c})),s.channel,'Todos los canales')+'</select></div>'+
 '<div class="cp-heading cp-chart-head"><span><i class="cp-line"></i> '+(history?'Acciones realizadas por día':'Acciones por momento')+' <i class="cp-line cp-emotion"></i> Reacción del comunicado (−100 a +100) <i class="cp-diagnostic-mark"></i> Encuesta de diagnóstico '+(history?'<i class="cp-line" style="border-color:#6ee3a7;background:#6ee3a7"></i> Adopción':'')+'</span><div class="cp-tools"><button type="button" class="secondary" onclick="cpZoom(.8)" aria-label="Alejar">−</button><button type="button" class="secondary" onclick="cpZoom(1.25)" aria-label="Acercar">+</button><button type="button" class="secondary" onclick="cpFit()">Ver pulso</button><button type="button" class="secondary" onclick="cpAddMoment()" '+(history?'hidden':'')+' '+(model.count>=CP_MAX_MOMENT?'disabled':'')+'>＋ Momento</button></div></div>'+
 (history?cpEvolution(days,s):model.moments.length?cpChart(x,model,s):'<div class="cp-empty">Crea acciones de comunicación para comenzar a visualizar su ritmo.</div>')+
 (history?'<p class="dd-note">Adopción '+(s.behavior?'del comportamiento':'transversal')+' · Realiza o Sostiene entre quienes tienen evidencia a cada fecha. Los filtros de canal solo afectan comunicaciones. Los rombos indican encuestas vinculadas al momento.</p>'+cpHistoryTools(s,days):
  '<div class="cp-legend">'+model.channels.map(c=>'<span><i style="background:'+cpChannelColor(model,c)+'"></i>'+safe(c)+'</span>').join('')+'</div><p class="dd-note">Trazo continuo para momentos realizados. Trazo discontinuo si quedan acciones por realizar. Selecciona un momento para ver el detalle.</p>')+
 (history&&undated.length?'<details class="cp-reading"><summary>Realizadas sin fecha de ejecución · '+undated.length+'</summary>'+undated.map(r=>'<p><button type="button" class="secondary" onclick="ddOpenCommunicationRow('+r.index+')">'+safe(r.action.name||'Comunicación')+' ↗</button> · '+safe(r.execution.label)+'</p>').join('')+'</details>':'')+
 cpMomentDetail(x,model,s,days)+
  (s.error?'<p class="notice" role="status">'+safe(s.error)+'</p>':'')+
 cpDiagnosticUI(x,null)+(s.moment!==null?'<form class="cp-moment-form" onsubmit="cpSaveMoment(event,'+s.moment+')"><label>Momento '+s.moment+' · Intención estratégica<input name="momentName" maxlength="80" value="'+safe(cpMomentName(x,s.moment))+'"></label><button type="submit" class="primary">Guardar</button><button type="button" class="secondary" onclick="cpCloseMoment()">Cancelar</button></form>':'')+'</section>';
}
function cpMount(root,x){
 const s=cpState(x),viewport=root.querySelector('[data-cp-viewport]');
 if(viewport){
  const world=viewport.querySelector('[data-cp-world]');
  const apply=()=>{world.style.transform='scale('+s.scale+')';viewport.style.setProperty('--cp-world-height',String((world.offsetHeight||365)*s.scale)+'px');viewport.style.setProperty('--cp-world-width',String(world.offsetWidth*s.scale)+'px');viewport.scrollLeft=Math.max(0,s.offset);};
  viewport.cpApply=apply;apply();
  viewport.addEventListener('scroll',()=>{s.offset=viewport.scrollLeft;});
  let drag=null;viewport.addEventListener('pointerdown',e=>{if(e.button!==0||e.target.closest('button'))return;drag={id:e.pointerId,x:e.clientX,left:viewport.scrollLeft};viewport.setPointerCapture?.(e.pointerId);viewport.classList.add('cp-dragging');});
  viewport.addEventListener('pointermove',e=>{if(drag?.id===e.pointerId)viewport.scrollLeft=drag.left-(e.clientX-drag.x);});
  const stop=()=>{drag=null;viewport.classList.remove('cp-dragging');};['pointerup','pointercancel','lostpointercapture'].forEach(t=>viewport.addEventListener(t,stop));
 }
 if(!s.loading&&(!s.loaded||Date.now()-s.lastPull>60000))void cpRefresh(s.loaded);
}
function cpFilter(field,value){const s=cpState(current());if(!['audience','behavior','channel','group','mode'].includes(field))return;if(typeof hcxPrepareNavigation==='function'&&!hcxPrepareNavigation())return;s[field]=value;s.offset=0;s.scale=1;s.detail='';s.moment=null;s.reading=null;s.busy=null;render();}
function cpZoom(f){const s=cpState(current()),v=document.querySelector('[data-cp-viewport]');if(!v)return;s.scale=Math.max(.35,Math.min(1.5,s.scale*f));v.cpApply?.();}
function cpFit(){const s=cpState(current()),v=document.querySelector('[data-cp-viewport]'),w=v?.querySelector('[data-cp-world]');if(!w)return;s.scale=Math.max(.15,Math.min(1,v.clientWidth/w.offsetWidth));s.offset=0;v.cpApply?.();}
function cpChooseMoment(n){if(typeof hcxPrepareNavigation==='function'&&!hcxPrepareNavigation())return;cpState(current()).moment=n;render();}
function cpCloseMoment(){if(typeof hcxPrepareNavigation==='function'&&!hcxPrepareNavigation())return;cpState(current()).moment=null;cpState(current()).detail='';render();}
function cpAddMoment(){const x=current(),s=cpState(x),n=cpModel(x,s).count;if(n>=CP_MAX_MOMENT||(typeof hcxPrepareNavigation==='function'&&!hcxPrepareNavigation()))return;cpWrite(x).count=n+1;s.moment=n+1;save();render();}
function cpSaveMoment(e,n){e.preventDefault();if(!ddOtherFormsOK(e.target))return;const x=current(),d=cpWrite(x),name=ddClean(e.target.elements.momentName.value,80);d.names=ddRows(d.names).filter(v=>v.number!==n);if(name)d.names.push({number:n,name});d.count=Math.max(cpNum(d.count),n);cpState(x).moment=null;save();render();}
function cpMoveAction(e,index){e.preventDefault();if(!ddOtherFormsOK(e.target))return;const x=current(),a=x?.actions?.[index],n=cpNum(e.target.elements.moment.value);if(!a)return;if(n){a.communicationMomentV1=n;cpWrite(x).count=Math.max(cpNum(cpData(x).count),n);}else delete a.communicationMomentV1;save();render();}
function cpDetail(x,a,index){
 const s=cpState(x),r=cpModel(x,s).all.find(r=>r.index===index),stats=cpStats(s,a,s.audience),pubs=stats.pubs;
 const statsHTML=stats.n?'<div class="cp-feedback-stats"><strong>'+stats.n+' respuestas</strong><span>Reacción '+cpValence(stats.mean)+'</span><span>Utilidad '+(stats.usefulness==null?'—':stats.usefulness.toFixed(1)+'/5 · n='+stats.usefulnessN)+'</span></div><div class="cp-distribution">'+stats.counts.map((n,i)=>'<div title="'+safe(CP_REACTIONS[i])+': '+n+'"><span>'+safe(CP_REACTIONS[i])+'</span><div><i style="width:'+Math.round(n/stats.n*100)+'%;background:'+['#ed93ae','#f2c078','#8ca5b4','#8ab8ff','#42d6c5'][i]+'"></i></div><b>'+n+'</b></div>').join('')+'</div>':'<p class="dd-note">'+(s.loaded?'Todavía no hay reacciones registradas.':s.error||'Consultando valoraciones…')+'</p>';
 return '<section class="cp-detail"><div class="cp-heading"><h3>Valoración de esta comunicación</h3><button type="button" class="secondary" onclick="cpRefresh(true)" '+(s.loading?'disabled':'')+'>Actualizar</button></div>'+statsHTML+
 '<p class="dd-note">Las respuestas son voluntarias, sin nombre ni correo. Reacción: −100 a +100; utilidad: 1 a 5. Se cuentan respuestas, no personas únicas.</p>'+
 (pubs.length?'<details class="cp-links"><summary>Enlaces de valoración ('+pubs.length+')</summary>'+pubs.map(p=>'<div class="cp-link"><span>'+safe(p.snapshot.communicationPulseV1.versionId==='external'?'Otros canales':(ddCommunicationSteps(a).find(v=>ddId(v.id)===p.snapshot.communicationPulseV1.versionId)?.title||'Versión del correo'))+' · '+cpStats({...s,pubs:[p]},a,s.audience).n+' respuestas · '+cpValence(cpStats({...s,pubs:[p]},a,s.audience).mean)+'</span>'+(p.active?'<input readonly value="'+safe(cpURL(p.token))+'" aria-label="Enlace de valoración"><button type="button" class="secondary" onclick="cpCopy(this)">Copiar</button><a href="'+safe(cpURL(p.token))+'" target="_blank" rel="noopener">Abrir</a><button type="button" class="secondary" onclick="cpCloseLink(\''+safe(p.id)+'\')">Cerrar</button>':'<small>Enlace cerrado · respuestas conservadas</small>')+'</div>').join('')+'</details>':'')+
 '<button class="secondary" type="button" onclick="cpPublishExternal('+index+')" '+(s.publishing?'disabled':'')+'>＋ Enlace para Teams, WhatsApp u otro canal</button><form class="cp-moment-form" onsubmit="cpMoveAction(event,'+index+')"><label>Momento de comunicación<input type="number" min="0" max="'+CP_MAX_MOMENT+'" name="moment" value="'+(a.communicationMomentV1||r?.moment||0)+'" title="0 = orden automático según fecha"></label><button type="submit" class="secondary">Guardar momento</button><small>0 = según fecha</small></form>'+cpDiagnosticUI(x,a)+'</section>';
}
function cpURL(token){return 'https://app.hacerlofc.com/responder.html?t='+encodeURIComponent(String(token));}
async function cpCopy(button){const input=button.closest('.cp-link')?.querySelector('input');if(!input)return;try{await navigator.clipboard.writeText(input.value);button.textContent='Copiado';}catch{input.select();}}
function cpPaint(x){
 if(current()!==x||typeof page!=='undefined'&&page!=='Diseño comunicacional')return;
 const board=document.getElementById('cp-board'),detail=document.getElementById('cp-feedback-box');
 // Do not replace an in-progress moment form or other user edits on a background fetch.
 if(board&&!board.querySelector('form:focus-within')&&!(typeof hcxPendingForms==='function'&&hcxPendingForms().some(f=>board.contains(f)))){const open=board.querySelector('.cp-diagnostics')?.open;board.innerHTML=cpRender(x);if(open)board.querySelector('.cp-diagnostics').open=true;cpMount(board,x);}
 if(detail&&!detail.querySelector('form:focus-within')&&!(typeof hcxPendingForms==='function'&&hcxPendingForms().some(f=>detail.contains(f)))){const index=Number(detail.dataset.actionIndex),a=x.actions?.[index];if(a){const open=detail.querySelector('.cp-diagnostics')?.open,links=detail.querySelector('.cp-links')?.open;detail.innerHTML=cpDetail(x,a,index);if(open)detail.querySelector('.cp-diagnostics').open=true;if(links&&detail.querySelector('.cp-links'))detail.querySelector('.cp-links').open=true;}}
}
async function cpRefresh(force=false){
 const x=current();if(!x)return;const s=cpState(x);if(s.loading||(!force&&s.loaded))return;
 if(!cloudReady||!x._cloudId){s.loaded=true;s.lastPull=Date.now();s.error='Sincroniza la iniciativa para consultar valoraciones.';cpPaint(x);return;}
 s.loading=true;s.error='';
 const sends=cpSendLogs(x).catch(()=>null);
 try{
  const pubs=[];for(let offset=0;;offset+=250){
   const {data,error}=await sb.from('ee_publications').select('id,token,survey_local_id,snapshot,active').eq('initiative_id',x._cloudId).eq('organization_id',cloudOrgId).like('survey_local_id','pulse:v1:%').order('id').range(offset,offset+249);
   if(error)throw error;pubs.push(...(data||[]));if((data||[]).length<250)break;if(offset>=10000)throw Error('Demasiadas publicaciones; filtra por iniciativa.');
  }
  const rows=[];for(let start=0;start<pubs.length;start+=25){
   const ids=pubs.slice(start,start+25).map(p=>p.id);for(let offset=0;;offset+=500){
    const {data,error}=await sb.from('ee_submissions').select('id,publication_id,answers,audience_id').in('publication_id',ids).order('id').range(offset,offset+499);
    if(error)throw error;rows.push(...(data||[]));if((data||[]).length<500)break;if(offset>=100000)throw Error('Demasiadas respuestas para esta vista.');
   }
  }
  const diagnosticRows={};
  for(const survey of cpSurveys(x).filter(v=>v.publication?.id&&ddRows(cpData(x).diagnosticLinks).some(l=>l.surveyId===ddId(v.id)))){
   const result=[];for(let offset=0;;offset+=500){
    const {data,error}=await sb.from('ee_submissions').select('id,answers,audience_id,wave').eq('publication_id',survey.publication.id).order('id').range(offset,offset+499);
    if(error)throw error;result.push(...(data||[]));if((data||[]).length<500)break;if(offset>=100000)throw Error('Demasiadas respuestas de diagnóstico.');
   }diagnosticRows[ddId(survey.id)]=result;
  }
  s.pubs=pubs;s.responses=[...new Map(rows.map(r=>[r.id,r])).values()];s.diagnosticRows=diagnosticRows;s.loaded=true;
 }catch(err){s.error='No se pudieron recuperar las valoraciones: '+String(err?.message||err);s.loaded=true;}
 finally{
  const logs=await sends;
  if(logs)s.logs=logs;
  else s.error=[s.error,'No se pudieron actualizar los envíos del Centro de Activación.'].filter(Boolean).join(' ');
  s.loading=false;s.lastPull=Date.now();cpPaint(x);
 }
}
async function cpStableUUID(key){
 const bytes=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(key))).slice(0,16);
 bytes[6]=(bytes[6]&15)|80;bytes[8]=(bytes[8]&63)|128;const h=Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
 return h.slice(0,8)+'-'+h.slice(8,12)+'-'+h.slice(12,16)+'-'+h.slice(16,20)+'-'+h.slice(20);
}
async function cpEnsurePublication(x,a,version,extra=[]){
 if(!cloudReady||!x?._cloudId||!cloudOrgId)throw Error('Sincroniza la iniciativa antes de crear el enlace.');
 const {data:allowed,error:permError}=await sb.rpc('can_edit_org',{p_org:cloudOrgId});
 if(permError||allowed!==true)throw Error('Necesitas permiso de edición para habilitar valoraciones.');
 if(!cpActionId(a)){a.id=crypto.randomUUID();save();}
 const synced=await confirmCloudSave();if(!synced?.ok)throw Error(synced?.message||'No se pudo sincronizar la acción.');
 const key=cpLocalId(a,version),id=await cpStableUUID(x._cloudId+'|'+key),snapshot=cpSnapshot(x,a,version,extra);
 if(typeof EE!=='undefined')EE.validateQuestions(snapshot.questions);
 const lookup=()=>sb.from('ee_publications').select('id,token,survey_local_id,snapshot,active').eq('id',id).eq('initiative_id',x._cloudId).eq('organization_id',cloudOrgId).maybeSingle();
 let {data:pub,error}=await lookup();if(error)throw error;
 if(pub&&!cpPublicationMatches(pub,a,version))throw Error('El enlace no coincide con esta comunicación.');
 if(!pub){
  const result=await sb.from('ee_publications').insert({id,initiative_id:x._cloudId,organization_id:cloudOrgId,survey_local_id:key,snapshot,active:true}).select('id,token,survey_local_id,snapshot,active').single();
  if(result.error?.code==='23505'){const retry=await lookup();if(retry.error||!retry.data||!cpPublicationMatches(retry.data,a,version))throw Error('No se pudo recuperar el enlace existente.');pub=retry.data;}
  else if(result.error)throw result.error;else pub=result.data;
 }
 if(!pub.active){const {data,error}=await sb.from('ee_publications').update({active:true}).eq('id',pub.id).eq('initiative_id',x._cloudId).eq('organization_id',cloudOrgId).select('id,token,survey_local_id,snapshot,active').single();if(error)throw error;pub=data;}
 if(current()===x){const s=cpState(x);s.pubs=[...s.pubs.filter(p=>p.id!==pub.id),pub];}return pub;
}
async function cpPublishExternal(index){
 const x=current(),a=x?.actions?.[index],s=cpState(x);if(!a||s.publishing)return;
 if(!confirm('Crear un enlace público de valoración para «'+a.name+'». Solo se mostrará el nombre de la comunicación y dos preguntas. No se enviará ningún mensaje. ¿Continuar?'))return;
 s.publishing=true;try{await cpEnsurePublication(x,a,'external');s.loaded=false;if(current()===x)void cpRefresh(true);}catch(err){alert('No se pudo crear el enlace: '+err.message);}finally{s.publishing=false;cpPaint(x);}
}
async function cpCloseLink(id){
 const x=current(),s=cpState(x),p=s.pubs.find(p=>p.id===id);if(!p||!p.active||!confirm('¿Cerrar el enlace para nuevas respuestas? Las valoraciones anteriores se conservarán.'))return;
 try{const {data:allowed,error:check}=await sb.rpc('can_edit_org',{p_org:cloudOrgId});if(check||allowed!==true)throw Error('Necesitas permiso de edición.');
  const {data,error}=await sb.from('ee_publications').update({active:false}).eq('id',id).eq('initiative_id',x._cloudId).eq('organization_id',cloudOrgId).select('id');if(error||!data?.length)throw error||Error('El servidor no confirmó el cierre.');p.active=false;cpPaint(x);
 }catch(err){alert('No se pudo cerrar: '+err.message);}
}

function cpSurveys(x){return ddRows(x.surveys).filter(s=>ddRows(s.questions).some(q=>q.type==='scale'&&Number.isFinite(q.min)&&Number.isFinite(q.max)&&q.max>q.min));}
function cpSurveyRows(s,state){
 const remote=state.diagnosticRows[ddId(s.id)],local=ddRows(s.responses);
 if(!remote)return local;
 return [...new Map([...local.filter(r=>r.source!=='public'),...remote.map(r=>({id:r.id,answers:r.answers,audienceId:r.audience_id,wave:r.wave,source:'public'}))].map(r=>[ddId(r.id),r])).values()];
}
function cpDiagnosticPoints(x,state,all,number){
 const result=[];
 if(state.group)return result;
 for(const link of ddRows(cpData(x).diagnosticLinks)){
  const bound=link.actionId?all.find(r=>cpActionId(r.action)===link.actionId):null;
  if(link.actionId&&!bound)continue;
  if((bound?bound.moment:link.moment)!==number)continue;
  // General diagnosis is not specific to one channel or behavior.
  if(state.channel&&(!bound||bound.channel!==state.channel))continue;
  if(state.behavior&&(!bound||!bound.behaviors.includes(state.behavior)))continue;
  const survey=cpSurveys(x).find(s=>ddId(s.id)===link.surveyId),q=survey?.questions.find(v=>v.id===link.questionId&&v.type==='scale');
  if(!survey||!q||!(q.max>q.min))continue;
  const values=cpSurveyRows(survey,state).filter(r=>(!state.audience||ddId(r.audienceId)===state.audience)&&(!link.wave||String(r.wave||survey.wave||'')===link.wave)).map(r=>r.answers?.[q.id]).filter(v=>typeof v==='number'&&Number.isFinite(v)&&v>=q.min&&v<=q.max).map(v=>cpEmotionScore(v,q.min,q.max,link.reverse));
  const surveyName=String(survey.title||'Encuesta de diagnóstico');
  result.push({id:link.id,surveyName,wave:link.wave||'',label:surveyName+' · '+q.label+(link.wave?' · '+link.wave:''),n:values.length,mean:values.length?values.reduce((a,b)=>a+b,0)/values.length:null});
 }
 return result;
}
function cpDiagnosticOptions(select){
 const x=current(),survey=cpSurveys(x).find(v=>ddId(v.id)===select.value),form=select.form;
 const qs=survey?ddRows(survey.questions).filter(q=>q.type==='scale'&&Number.isFinite(q.min)&&Number.isFinite(q.max)&&q.max>q.min):[];
 form.elements.questionId.innerHTML='<option value="">Selecciona la pregunta emocional</option>'+qs.map(q=>'<option value="'+safe(q.id)+'">'+safe(q.label)+' ('+q.min+'–'+q.max+')</option>').join('');
 const waves=survey?[...new Set([survey.wave,...ddRows(survey.responses).map(r=>r.wave),...ddRows(cpState(x).diagnosticRows[ddId(survey.id)]).map(r=>r.wave),...(typeof eeResponseWaves==='function'?eeResponseWaves(survey):survey.waveMode==='Todas'?['Antes','Durante','Después']:[])].filter(Boolean))]:[];
 form.elements.wave.innerHTML='<option value="">Todas las respuestas del instrumento</option>'+waves.map(w=>'<option value="'+safe(w)+'">'+safe(w)+'</option>').join('');
}
function cpDiagnosticUI(x,a){
 const s=cpState(x),surveys=cpSurveys(x),model=cpModel(x,s),links=ddRows(cpData(x).diagnosticLinks).filter(l=>a?l.actionId===cpActionId(a):true);
 const items=links.map(l=>{
  const survey=surveys.find(v=>ddId(v.id)===l.surveyId),q=survey?.questions.find(v=>v.id===l.questionId),bound=l.actionId?model.all.find(r=>cpActionId(r.action)===l.actionId):null,n=bound?bound.moment:l.moment;
  const point=cpDiagnosticPoints(x,s,model.all,n).find(d=>d.id===l.id);
  return '<div class="cp-diagnostic-row"><div><strong>'+safe(survey?.title||'Encuesta no disponible')+'</strong><small>'+safe(q?.label||'Pregunta no disponible')+' · '+(n?'Momento '+n:'Sin momento')+' · '+safe(l.wave||'Todas las respuestas')+'</small><small>'+(point?.n?cpValence(point.mean)+' · n='+point.n:'Sin datos en esta vista')+'</small></div><button class="secondary" type="button" onclick="cpUnlinkDiagnosticAt('+ddRows(cpData(x).diagnosticLinks).indexOf(l)+')">Desvincular</button></div>';
 }).join('');
 return '<details class="cp-diagnostics"><summary>Encuestas de diagnóstico vinculadas ('+links.length+')</summary>'+items+'<div class="dd-button-row"><button class="secondary" type="button" onclick="cpCreateEmotionSurvey()">＋ Crear encuesta de emocionalidad</button></div>'+(surveys.length?'<form onsubmit="cpLinkDiagnostic(event,'+(a?model.all.find(r=>r.action===a)?.index??-1:-1)+')"><label>Encuesta de HACERLO<select name="surveyId" onchange="cpDiagnosticOptions(this)" required><option value="">Selecciona una encuesta</option>'+surveys.map(v=>'<option value="'+safe(v.id)+'">'+safe(v.title)+'</option>').join('')+'</select></label><label>Pregunta que mide la emoción<select name="questionId" required><option value="">Selecciona la encuesta</option></select></label><label>Momento de la encuesta (ola)<select name="wave"><option value="">Todas las respuestas del instrumento</option></select></label>'+(a?'':'<label>Momento del pulso<input name="moment" required type="number" min="1" max="'+CP_MAX_MOMENT+'" value="'+(s.moment||1)+'"></label>')+'<label>Sentido de la escala<select name="direction"><option value="positive">Más alto = reacción más positiva</option><option value="negative">Más alto = reacción más negativa</option></select></label><p class="dd-note">Selecciona una pregunta realmente emocional. La escala se convierte linealmente de −100 a +100 sin cambiar sus datos originales (en 1–5: −100, −50, 0, +50, +100). Se conserva separada de las reacciones a los comunicados.</p><button class="primary" type="submit">Vincular encuesta</button></form>':'<p class="dd-note">Crea en Encuestas y experiencias una pregunta de escala sobre la emoción del cambio para vincularla aquí.</p>')+'</details>';
}
function cpLinkDiagnostic(e,index){
 e.preventDefault();if(!ddOtherFormsOK(e.target))return;const x=current(),f=e.target.elements,survey=cpSurveys(x).find(v=>ddId(v.id)===f.surveyId.value),q=survey?.questions.find(v=>v.id===f.questionId.value&&v.type==='scale');
 if(!q)return alert('Selecciona una pregunta de escala emocional.');
 const a=index>=0?x.actions[index]:null,n=a?0:cpNum(f.moment?.value);if(!a&&!n)return;
 if(a&&!a.id)a.id=crypto.randomUUID();
 const d=cpWrite(x),link={id:crypto.randomUUID(),surveyId:ddId(survey.id),questionId:q.id,wave:f.wave.value||'',moment:n,actionId:a?cpActionId(a):'',reverse:f.direction.value==='negative'};
 d.diagnosticLinks=ddRows(d.diagnosticLinks);
 if(d.diagnosticLinks.some(l=>l.surveyId===link.surveyId&&l.questionId===link.questionId&&l.wave===link.wave&&l.moment===link.moment&&l.actionId===link.actionId))return alert('Esta encuesta y pregunta ya están vinculadas a ese momento o acción.');
 d.diagnosticLinks.push(link);save();cpState(x).loaded=false;render();
}
function cpUnlinkDiagnosticAt(i){const link=ddRows(cpData(current()).diagnosticLinks)[i];if(link)cpUnlinkDiagnostic(link.id);}
function cpUnlinkDiagnostic(id){if(typeof hcxPrepareNavigation==='function'&&!hcxPrepareNavigation())return;if(!confirm('¿Quitar este vínculo del pulso? La encuesta y sus respuestas se conservarán.'))return;const x=current(),d=cpWrite(x);d.diagnosticLinks=ddRows(d.diagnosticLinks).filter(l=>l.id!==id);save();render();}

function cpFromSurvey(){
 const x=current(),survey=typeof eeSurvey==='function'?eeSurvey():null;if(!survey||!cpSurveys(x).some(v=>v.id===survey.id))return;
 if(typeof hcxPrepareNavigation==='function'&&!hcxPrepareNavigation())return;
 ddGoCommunication('plan');
 if(typeof page!=='undefined'&&page!=='Diseño comunicacional')return;
 const details=document.querySelector('#cp-board .cp-diagnostics'),select=details?.querySelector('select[name="surveyId"]');
 if(details&&select){details.open=true;select.value=ddId(survey.id);cpDiagnosticOptions(select);details.scrollIntoView({block:'nearest',behavior:'smooth'});select.focus();}
}

function cpCreateEmotionSurvey(){
 const x=current();if(!x||typeof EE==='undefined'||typeof eeOpen!=='function')return;
 if(go('Encuestas y experiencias')===false)return;
 const s=EE.create('Libre','Emocionalidad del cambio');s.anonymous=true;s.description='Queremos conocer cómo te sientes frente a este cambio en este momento. Puedes adaptar estas preguntas al espacio o iniciativa.';
 s.questions=[{id:'reaccion_emocional',label:'¿Cómo te sientes frente a este cambio en este momento?',type:'scale',min:1,max:5,minLabel:'Muy negativamente',maxLabel:'Muy positivamente',dimension:'Emocionalidad',required:true},{id:'contexto_emocional',label:'¿Qué explica cómo te sientes? (Opcional)',type:'text',required:false}];
 EE.init(x).push(s);save();eeOpen(s.id);
}
