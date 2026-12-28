/* HACERLO · Inteligencia entrenable y evaluación causal v1.
 * Todo el cálculo se realiza en la iniciativa activa. No exporta datos personales,
 * no entrena entre organizaciones, no ejecuta decisiones ni activa predicciones.
 */
const BIA_ML=(()=>{
 const {arr,id,num,date,today,find,catalog,behaviorRefs,audienceRefs}=BIA;
 const days=(a,b)=>(Date.parse(b)-Date.parse(a))/86400000;
 const text=v=>String(v??'').trim();
 const key=(...v)=>JSON.stringify(v);
 const sigmoid=z=>1/(1+Math.exp(-Math.max(-40,Math.min(40,z))));
 const mean=a=>a.reduce((s,v)=>s+v,0)/a.length;
 const variance=a=>a.length>1?a.reduce((s,v)=>s+(v-mean(a))**2,0)/(a.length-1):0;
 const state=x=>x.behavioralLearningV1||{models:[],trials:[]};
 const write=x=>x.behavioralLearningV1||=( {models:[],trials:[]} );
 const metric=k=>JSON.stringify([text(k.unit),text(k.measureType),text(k.definition),text(k.scale),text(k.scaleMin),text(k.scaleMax)]);
 const rowScope=r=>key(r.behaviorId,r.indicatorId,r.metricSignature,r.direction);
 const features=r=>[r.baseline,r.expected-r.baseline,days(r.start,r.end)+1];
 const reached=(r)=>r.direction==='increase'?r.observed>=r.expected:r.direction==='decrease'?r.observed<=r.expected:r.observed===r.expected;
 function dataset(x){
  const rows=[],rejected={retrospective:0,invalid:0,overlap:0};
  const candidates=BIA.evidence(x).slice().sort((a,b)=>String(a.end).localeCompare(String(b.end))||id(a.id).localeCompare(id(b.id)));
  for(const o of candidates){
   const e=find(x.experiments,o.experimentId);
   if(e?.designTiming!=='prospective'||!date(e.createdAt)||date(e.createdAt)>=e.start){rejected.retrospective++;continue}
   if(!id(o.id)||!id(o.actionId)||!date(o.baselineDate)||!date(o.observedDate)||o.baselineDate>=o.start||o.observedDate<o.start||o.observedDate>o.end||num(o.baseline)===null||num(o.expected)===null||num(o.observed)===null||num(e.expected)!==num(o.expected)||!text(o.source)){rejected.invalid++;continue}
   const r={id:id(o.id),experimentId:id(o.experimentId),behaviorId:id(o.behaviorId),audienceId:id(o.audienceId),actionId:id(o.actionId),indicatorId:id(o.indicatorId),
    metricSignature:o.metricSignature,direction:o.direction,start:o.start,end:o.end,baselineDate:o.baselineDate,observedDate:o.observedDate,
    baseline:num(o.baseline),expected:num(o.expected),observed:num(o.observed),unit:o.unit,recordedAt:o.recordedAt};
   r.label=Number(reached(r));r.scope=rowScope(r);
   // Una audiencia e indicador no pueden generar filas independientes con ventanas solapadas.
   if(rows.some(p=>p.scope===r.scope&&p.audienceId===r.audienceId&&r.baselineDate<=p.observedDate&&p.baselineDate<=r.observedDate)){rejected.overlap++;continue}
   rows.push(r);
  }
  const by=new Map();
  for(const r of rows){if(!by.has(r.scope))by.set(r.scope,[]);by.get(r.scope).push(r)}
  return {rows,groups:[...by].map(([scope,rows])=>({scope,rows,behaviorId:rows[0].behaviorId,indicatorId:rows[0].indicatorId,direction:rows[0].direction})),rejected};
 }
 function split(rows){
  const sorted=rows.slice().sort((a,b)=>a.start.localeCompare(b.start)||a.end.localeCompare(b.end));
  // Corte temporal congelado: datos posteriores al corte no intervienen en el ajuste.
  const cut=sorted[Math.floor(sorted.length*.7)]?.start;
  const train=sorted.filter(r=>r.end<cut),test=sorted.filter(r=>r.start>=cut&&r.baselineDate>=cut);
  return {train,test,cut,excluded:sorted.length-train.length-test.length};
 }
 function hash(rows){let h=2166136261;const str=JSON.stringify(rows.map(r=>[r.id,r.start,r.end,r.baseline,r.expected,r.observed,r.label,r.recordedAt]));for(let i=0;i<str.length;i++){h^=str.charCodeAt(i);h=Math.imul(h,16777619)}return (h>>>0).toString(16)}
 function classCounts(rows){return [rows.filter(r=>!r.label).length,rows.filter(r=>r.label).length]}
 function fit(rows){
  const raw=rows.map(features),center=[0,1,2].map(i=>mean(raw.map(v=>v[i]))),spread=[0,1,2].map(i=>Math.sqrt(mean(raw.map(v=>(v[i]-center[i])**2)))||1);
  const lower=[0,1,2].map(i=>Math.min(...raw.map(v=>v[i]))),upper=[0,1,2].map(i=>Math.max(...raw.map(v=>v[i])));
  const input=raw.map(v=>[1,...v.map((n,i)=>(n-center[i])/spread[i])]),weights=[0,0,0,0];
  for(let step=0;step<800;step++){
   const grad=[0,0,0,0];for(let i=0;i<input.length;i++){const z=input[i].reduce((sum,v,j)=>sum+v*weights[j],0),error=sigmoid(z)-rows[i].label;for(let j=0;j<4;j++)grad[j]+=error*input[i][j]}
   for(let j=0;j<4;j++)weights[j]-=.12*(grad[j]/input.length+(j?0.08*weights[j]:0));
  }
  return {weights,center,spread,lower,upper};
 }
 function predict(model,row){const v=features(row);return sigmoid(model.weights[0]+v.reduce((a,n,i)=>a+(n-model.center[i])/model.spread[i]*model.weights[i+1],0))}
 function metrics(rows,fn){const y=rows.map(r=>r.label),p=rows.map(fn);return {n:y.length,brier:mean(y.map((v,i)=>(v-p[i])**2)),accuracy:mean(y.map((v,i)=>Number((p[i]>=.5)===!!v))),
   logLoss:mean(y.map((v,i)=>-(v*Math.log(Math.max(p[i],1e-12))+(1-v)*Math.log(Math.max(1-p[i],1e-12)))))}}
 function trainRows(rows,{synthetic=false}={}){
  const {train,test,cut,excluded}=split(rows),trainCounts=classCounts(train),testCounts=classCounts(test);
  // Umbral inicial de ingeniería, no garantía estadística. Evita ajustar sobre pocas observaciones.
  if(train.length<24||test.length<12||Math.min(...trainCounts)<5||Math.min(...testCounts)<3)return {status:'insufficient',train:train.length,test:test.length,trainCounts,testCounts,excluded,cut,synthetic};
  const model=fit(train),baseRate=mean(train.map(r=>r.label)),evaluation=metrics(test,r=>predict(model,r)),baseline=metrics(test,()=>baseRate);
  return {status:evaluation.brier<baseline.brier&&evaluation.logLoss<baseline.logLoss?'evaluated':'baseline-better',synthetic,model,evaluation,baseline,train:train.length,test:test.length,
   trainCounts,testCounts,excluded,cut,trainedThrough:train.at(-1)?.end||cut,evaluatedThrough:test.reduce((d,r)=>r.end>d?r.end:d,''),fingerprint:hash(rows),scope:rows[0].scope,sourceIds:rows.map(r=>r.id),features:['Línea base','Brecha hacia la meta','Duración prevista'],baseRate};
 }
 function train(x,scope){
  const group=dataset(x).groups.find(g=>g.scope===scope);
  if(!group)throw Error('No hay observaciones elegibles para este ámbito.');
  const result=trainRows(group.rows);
  if(result.status==='insufficient')return result;
  const version={...result,id:crypto.randomUUID(),createdAt:new Date().toISOString(),algorithm:'logistic-l2-v1',mode:'shadow',behaviorId:group.behaviorId,indicatorId:group.indicatorId,direction:group.direction};
  const s=write(x);s.models=[...arr(s.models),version].slice(-20);return version;
 }
 function demo(){
  const rows=[],start=new Date('2023-01-01T00:00:00Z'),rnd=(()=>{let x=2017;return ()=>{x=(Math.imul(x,1664525)+1013904223)>>>0;return x/4294967296}})();
  for(let i=0;i<100;i++){
   const d=new Date(+start+i*9*86400000).toISOString().slice(0,10),end=new Date(Date.parse(d)+5*86400000).toISOString().slice(0,10),baseDate=new Date(Date.parse(d)-86400000).toISOString().slice(0,10);
   const baseline=20+60*rnd(),gap=5+15*rnd(),p=sigmoid((baseline-50)/11-(gap-12)/8),label=Number(rnd()<p);
   rows.push({id:'synthetic-'+i,scope:'synthetic',start:d,end,baselineDate:baseDate,baseline,expected:baseline+gap,observed:baseline+gap+(label?2:-2),label});
  }
  return trainRows(rows,{synthetic:true});
 }
 function monitor(x,v){
  const g=dataset(x).groups.find(g=>g.scope===v.scope);
  if(!g)return {state:'sin datos compatibles',newN:0};
  const fresh=g.rows.filter(r=>r.start>v.evaluatedThrough&&r.baselineDate>v.evaluatedThrough&&!v.sourceIds.includes(r.id));
  const old=g.rows.filter(r=>v.sourceIds.includes(r.id));
  if(hash(old)!==v.fingerprint)return {state:'fuente histórica cambió; revisar y recalibrar',newN:fresh.length};
  if(fresh.length<12||Math.min(...classCounts(fresh))<3)return {state:'en observación',newN:fresh.length};
  const observed=metrics(fresh,r=>predict(v.model,r)),baseline=metrics(fresh,()=>v.baseRate);
  return {state:observed.brier>=baseline.brier?'recalibración recomendada':'continúa en evaluación',newN:fresh.length,observed,baseline};
 }
 function score(x,modelId,experimentId,baseline){
  const v=find(state(x).models,modelId),e=find(x.experiments,experimentId);baseline=num(baseline);
  if(!v||v.status!=='evaluated'||v.synthetic||v.mode!=='shadow'||!e||e.version!=='bia1'||e.designTiming!=='prospective'||e.start<=v.evaluatedThrough||baseline===null||rowScope(e)!==v.scope)throw Error('Selecciona un modelo evaluado y un experimento futuro compatible.');
  if(monitor(x,v).state!=='en observación'&&monitor(x,v).state!=='continúa en evaluación')throw Error('La fuente o el desempeño del modelo requiere revisión.');
  const k=find(x.indicators,e.indicatorId),a=find(x.actions,e.actionId),b=find(x.behaviors,e.behaviorId),u=find(x.audiences,e.audienceId);
  if(!k||!a||!b||!u||metric(k)!==e.metricSignature||!validValue(k,baseline)||!behaviorRefs(x,a).includes(id(b.id))||!audienceRefs(x,a).includes(id(u.id)))throw Error('El caso o su indicador ya no es compatible.');
  const f=features({...e,baseline});
  if(f.some((n,i)=>!Number.isFinite(n)||n<v.model.lower[i]||n>v.model.upper[i]))throw Error('Caso fuera del rango de entrenamiento; no se emite estimación.');
  if(e.start<=today()||arr(x.observations).some(o=>o.experimentId===e.id))throw Error('Solo se evalúan experimentos futuros sin contraste.');
  return predict(v.model,{...e,baseline});
 }
 function validValue(k,n){
  if(n===null||!Number.isFinite(n))return false;
  if(k.unit==='Porcentaje (%)')return n>=0&&n<=100;
  if(k.unit==='Escala'){
   const range=k.scale==='Personalizada'?[num(k.scaleMin),num(k.scaleMax)]:text(k.scale).split('-').map(num);
   if(range.length===2&&range.every(v=>v!==null))return n>=range[0]&&n<=range[1];
  }
  return true;
 }
 function trialCreate(x,form,{now=new Date().toISOString(),rand=()=>crypto.getRandomValues(new Uint32Array(1))[0]/2**32,uuid=()=>crypto.randomUUID()}={}){
  const c=catalog(x),b=find(c.behavior,form.behaviorId),k=find(c.indicator,form.indicatorId),a=find(c.action,form.actionId),start=date(form.start),end=date(form.end),cut=date(now),uids=[...new Set(arr(form.audienceIds).map(id))];
  if(!b||!k||!a||!text(k.unit)||!behaviorRefs(x,k,true).includes(id(b.id))||!behaviorRefs(x,a).includes(id(b.id)))throw Error('Selecciona una intervención e indicador vinculados al comportamiento.');
  if(!text(form.name)||!text(form.hypothesis)||!text(form.control)||!['increase','decrease'].includes(form.direction)||!start||!end||start<=cut||end<start)throw Error('Define nombre, hipótesis, comparador, dirección y periodo futuro.');
  if(uids.length<8||uids.length>16||uids.some(u=>!find(c.audience,u)||!audienceRefs(x,b,true).includes(u)))throw Error('Selecciona de 8 a 16 audiencias independientes y compatibles (al menos 4 por brazo).');
  if(!uids.every(u=>audienceRefs(x,a).includes(u)))throw Error('La intervención debe estar disponible para todas las audiencias elegibles antes de la asignación.');
  if(form.attest!=='yes')throw Error('Confirma que las audiencias no se solapan y pueden recibir tratamientos independientes.');
  // Comprueba solapamientos que consten en los registros: la ausencia de datos no demuestra independencia.
  for(const p of arr(x.audiencePeople)){
   const linked=typeof audPersonAudienceIds==='function'?audPersonAudienceIds(p):[p.audienceId,...arr(p.audienceIds)].map(id);
   if(uids.filter(u=>linked.map(id).includes(u)).length>1)throw Error('Una persona registrada pertenece a más de una audiencia seleccionada. Revisa el diseño.');
  }
  const active=arr(state(x).trials);
  if(active.some(t=>t.behaviorId===id(b.id)&&t.indicatorId===id(k.id)&&t.start<=end&&start<=t.end&&t.units.some(u=>uids.includes(u.audienceId))))throw Error('Ya hay una prueba solapada para estas audiencias, indicador y periodo.');
  const shuffled=uids.slice();for(let i=shuffled.length-1;i>0;i--){const j=Math.floor(rand()*(i+1));[shuffled[i],shuffled[j]]=[shuffled[j],shuffled[i]]}
  const t={id:uuid(),version:'bia-trial-v1',name:text(form.name),hypothesis:text(form.hypothesis),behaviorId:id(b.id),indicatorId:id(k.id),actionId:id(a.id),direction:form.direction,
    metricSignature:metric(k),unit:k.unit,start,end,control:text(form.control),assignedAt:now,attested:true,
    units:shuffled.map((u,i)=>({audienceId:u,arm:i<Math.floor(shuffled.length/2)?'intervention':'control'})),results:[]};
  write(x).trials=[...active,t];return t;
 }
 function trialRecord(x,form,now=new Date().toISOString()){
  const t=find(state(x).trials,form.trialId),c=catalog(x),k=t&&find(c.indicator,t.indicatorId),u=t?.units.find(v=>v.audienceId===id(form.audienceId));
  if(!t||!u||!k||metric(k)!==t.metricSignature)throw Error('La prueba, audiencia o definición del indicador no está disponible.');
  if(t.end>date(now)||arr(t.results).some(r=>r.audienceId===u.audienceId))throw Error('El periodo debe finalizar y cada audiencia se registra una sola vez.');
  const base=num(form.baseline),post=num(form.observed),bd=date(form.baselineDate),pd=date(form.observedDate);
  if(!validValue(k,base)||!validValue(k,post)||!bd||!pd||bd>=date(t.assignedAt)||bd>=t.start||pd<t.start||pd>t.end||!text(form.source))throw Error('Usa valores válidos, línea base anterior a la asignación, medición dentro del periodo y fuente verificable.');
  const r={audienceId:u.audienceId,baseline:base,observed:post,baselineDate:bd,observedDate:pd,source:text(form.source),deviation:text(form.deviation),recordedAt:now};
  t.results.push(r);return r;
 }
 function trialEffect(t){
  const units=arr(t.units),results=arr(t.results),matched=units.map(u=>({...u,result:results.find(r=>r.audienceId===u.audienceId)}));
  const observed=matched.filter(u=>u.result).length;
  if(observed!==units.length||units.length<8||results.length!==units.length)return {status:'incomplete',observed,total:units.length};
  const oriented=u=>(u.result.observed-u.result.baseline)*(t.direction==='decrease'?-1:1),a=matched.filter(u=>u.arm==='intervention').map(oriented),b=matched.filter(u=>u.arm==='control').map(oriented);
  if(a.length<4||b.length<4)return {status:'incomplete',observed,total:units.length};
  const effect=mean(a)-mean(b),all=[...a,...b],sum=all.reduce((n,v)=>n+v,0);let perm=0,extreme=0;
  // Prueba exacta de aleatorización a nivel de audiencia, bilateral, sin pseudorreplicar personas.
  function visit(i,n,s){if(n===a.length){const d=s/n-(sum-s)/b.length;perm++;if(Math.abs(d)+1e-12>=Math.abs(effect))extreme++;return}if(i>=all.length||all.length-i<a.length-n)return;visit(i+1,n+1,s+all[i]);visit(i+1,n,s)}
  visit(0,0,0);
  return {status:'complete',observed,total:units.length,nA:a.length,nB:b.length,meanA:mean(a),meanB:mean(b),effect,p:extreme/perm,permutations:perm,
   standardError:Math.sqrt(variance(a)/a.length+variance(b)/b.length),deviations:results.filter(r=>text(r.deviation)).length};
 }
 function clusters(rows){
  if(rows.length<12)return null;
  const raw=rows.map(features),center=[0,1,2].map(i=>mean(raw.map(v=>v[i]))),spread=[0,1,2].map(i=>Math.sqrt(mean(raw.map(v=>(v[i]-center[i])**2)))||1),z=raw.map(v=>v.map((n,i)=>(n-center[i])/spread[i]));
  const d=(a,b)=>a.reduce((s,v,i)=>s+(v-b[i])**2,0);
  // Tres centroides deterministas con inicialización de punto más alejado.
  const centers=[z[0].slice()];while(centers.length<3){const ranked=z.map((v,i)=>[i,Math.min(...centers.map(c=>d(c,v)))]).sort((a,b)=>b[1]-a[1]);if(ranked[0][1]<1e-10)return null;centers.push(z[ranked[0][0]].slice())}
  let assignment=[];
  for(let step=0;step<40;step++){
   const next=z.map(v=>centers.reduce((best,c,i)=>d(v,c)<d(v,centers[best])?i:best,0));
   if(assignment.length&&next.every((v,i)=>v===assignment[i]))break;
   assignment=next;
   for(let k=0;k<3;k++){const members=z.filter((_,i)=>assignment[i]===k);if(members.length)centers[k]=[0,1,2].map(i=>mean(members.map(v=>v[i])))}
  }
  return centers.map((_,k)=>{const members=raw.filter((_,i)=>assignment[i]===k);return members.length>=3?{n:members.length,baseline:mean(members.map(v=>v[0])),gap:mean(members.map(v=>v[1])),duration:mean(members.map(v=>v[2]))}:null}).filter(Boolean);
 }
 function policies(x){
  const by=new Map();
  for(const r of dataset(x).rows){
   // Estratos comparables: audiencia, misma métrica y dirección, meta y duración.
   const stratum=key(r.scope,r.audienceId,r.expected,days(r.start,r.end)+1);
   if(!by.has(stratum))by.set(stratum,new Map());
   const actions=by.get(stratum);if(!actions.has(r.actionId))actions.set(r.actionId,{actionId:r.actionId,audienceId:r.audienceId,behaviorId:r.behaviorId,indicatorId:r.indicatorId,expected:r.expected,duration:days(r.start,r.end)+1,wins:0,n:0});
   const p=actions.get(r.actionId);p.n++;p.wins+=r.label;
  }
  return [...by.entries()].map(([scope,actions])=>({scope,actions:[...actions.values()].map(p=>({...p,posterior:(p.wins+1)/(p.n+2),alpha:p.wins+1,beta:p.n-p.wins+1})).sort((a,b)=>b.posterior-a.posterior||b.n-a.n)}));
 }
 function optimizationSignals(x){
  const out=[];
  for(const p of policies(x)){
   const a=p.actions[0],b=p.actions[1];if(!a||!b||a.n<3||b.n<3||a.posterior===b.posterior)continue;
   const action=find(x.actions,a.actionId),aud=find(x.audiences,a.audienceId);
   out.push({key:'ml-policy:'+p.scope,source:'Aprendizaje adaptativo · Evidencia observacional',rank:3,title:'Contrastar '+BIA.name(action)+' como alternativa',detail:'Audiencia: '+BIA.name(aud)+'. '+a.wins+'/'+a.n+' metas alcanzadas vs '+b.wins+'/'+b.n+' en otra intervención comparable. Sugerencia para revisión, no efecto causal.',target:'Inteligencia integrada'});
  }
  for(const t of arr(state(x).trials)){
   const effect=trialEffect(t);
   const k=find(x.indicators,t.indicatorId);
   if(effect.status!=='complete'||!k||metric(k)!==t.metricSignature)continue;
   const action=find(x.actions,t.actionId);
   const direction=effect.effect>0?'favorable':effect.effect<0?'desfavorable':'sin diferencia';
   out.push({key:'ml-trial:'+t.id,source:'Experimentación · Prueba aleatorizada',rank:2,title:'Revisar prueba: '+t.name,detail:'Cambio diferencial '+direction+' ('+effect.effect.toFixed(2)+' '+t.unit+'; p bilateral '+effect.p.toFixed(3)+'). '+(effect.deviations?'Se declararon desviaciones: revisar protocolo.':'Contrastar validez e independencia antes de decidir.')+' No se ejecutan acciones automáticamente.',target:'Inteligencia integrada'});
  }
  return out;
 }
 return Object.freeze({state,dataset,split,trainRows,train,demo,monitor,score,trialCreate,trialRecord,trialEffect,clusters,policies,optimizationSignals,features,rowScope});
})();
