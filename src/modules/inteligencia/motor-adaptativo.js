/* HACERLO · Motor de inteligencia comportamental adaptativa v1.
 * Capa local, por iniciativa. No genera datos, no llama a proveedores ni ejecuta acciones.
 * La fuente de verdad sigue siendo app_state de la iniciativa.
 */
const BIA=(()=>{
 const arr=v=>Array.isArray(v)?v:[];
 const id=v=>v==null?'':String(v).trim();
 const num=v=>v==null||String(v).trim()===''||!Number.isFinite(Number(v))?null:Number(v);
 const date=v=>{const s=String(v||'').slice(0,10);return /^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s?s:''};
 const today=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')};
 const unique=a=>[...new Set(a.map(id).filter(Boolean))];
 const text=(v)=>String(v??'').trim();
 const name=r=>text(r?.name||r?.title)||'Sin nombre';
 const find=(rows,key)=>{const r=arr(rows).filter(v=>id(v.id)&&id(v.id)===id(key));return r.length===1?r[0]:null};
 const catalog=x=>({behavior:arr(x.behaviors),audience:arr(x.audiences),action:arr(x.actions),indicator:arr(x.indicators)});
 const guid=()=>crypto.randomUUID();
 function assignIds(x,newId=guid){
  let count=0;
  for(const rows of Object.values(catalog(x)))for(const r of rows)if(!id(r.id)){r.id=newId();count++}
  return count;
 }
 function refs(rows,raw){
  const ids=unique(raw);
  return ids.includes('__transversal__')?unique(arr(rows).filter(r=>find(rows,r.id)).map(r=>r.id)):ids.filter(v=>find(rows,v));
 }
 function behaviorRefs(x,r,legacy=false){
  if(Array.isArray(r.behaviorIds))return refs(x.behaviors,r.behaviorIds);
  if(id(r.behaviorId))return refs(x.behaviors,[r.behaviorId]);
  if(legacy&&text(r.behavior)){
   const matches=arr(x.behaviors).filter(b=>b.name===r.behavior&&find(x.behaviors,b.id));
   if(matches.length===1)return [id(matches[0].id)];
  }
  return [];
 }
 function audienceRefs(x,r,behavior=false){
  if(behavior&&r.scope!=='specific')return refs(x.audiences,['__transversal__']);
  return refs(x.audiences,Array.isArray(r.audienceIds)?r.audienceIds:[r.audienceId]);
 }
 function linked(x,a,b,k,u){
  return !!(a&&b&&k&&u&&behaviorRefs(x,a).includes(id(b.id))&&behaviorRefs(x,k,true).includes(id(b.id))&&
   audienceRefs(x,a).includes(id(u.id))&&audienceRefs(x,b,true).includes(id(u.id)));
 }
 function memory(x){
  const c=catalog(x),missing=Object.values(c).flat().filter(r=>!id(r.id)).length;
  const duplicates=Object.values(c).reduce((n,rs)=>n+rs.filter(r=>id(r.id)&&!find(rs,r.id)).length,0);
  const rows=c.behavior.filter(b=>find(c.behavior,b.id)).map(b=>({
   id:id(b.id),name:name(b),audiences:audienceRefs(x,b,true),
   actions:c.action.filter(a=>find(c.action,a.id)&&behaviorRefs(x,a).includes(id(b.id))).map(a=>id(a.id)),
   indicators:c.indicator.filter(k=>find(c.indicator,k.id)&&behaviorRefs(x,k,true).includes(id(b.id))).map(k=>id(k.id)),
   findings:arr(x.diagnosisFindings).filter(f=>refs(c.behavior,arr(f.behaviorIds)).includes(id(b.id))).map(f=>id(f.id)).filter(Boolean),
   scopedFactors:typeof diagScopeFactorRows==='function'?diagScopeFactorRows(x).filter(r=>r.role!=='Por explorar'&&diagScopeUsable(x,r.scopeV1,r.behaviorIds)&&r.behaviorIds.some(v=>v==='__transversal__'||v===id(b.id))).map(r=>({key:r.key,id:r.id,role:r.role,scopeV1:r.scopeV1})):[],
   runs:arr(x.modelRuns).filter(r=>id(r.behaviorId)===id(b.id)).length,
   historyCount:c.indicator.filter(k=>behaviorRefs(x,k,true).includes(id(b.id))).reduce((n,k)=>n+arr(k.history).filter(h=>num(h.value)!==null).length,0),
   measurements:arr(x.measurements).filter(r=>id(r.behaviorId)===id(b.id)||c.indicator.some(k=>id(k.id)&&id(k.id)===id(r.indicatorId)&&behaviorRefs(x,k,true).includes(id(b.id)))).length
  }));
  return {rows,missing,duplicates,unlinkedActions:c.action.filter(a=>!behaviorRefs(x,a).length||!audienceRefs(x,a).length).length,
   unlinkedIndicators:c.indicator.filter(k=>!behaviorRefs(x,k,true).length).length,legacyFindings:arr(x.diagnosisFindings).filter(f=>arr(f.behaviors).length&&!arr(f.behaviorIds).length).length};
 }
 function validExperiment(x,e){
  const c=catalog(x),b=find(c.behavior,e.behaviorId),u=find(c.audience,e.audienceId),a=find(c.action,e.actionId),k=find(c.indicator,e.indicatorId);
  if(!linked(x,a,b,k,u))throw Error('Selecciona un comportamiento, audiencia, intervención e indicador vinculados entre sí en sus módulos de origen.');
  if(!text(k.unit))throw Error('Define la unidad del indicador en Resultados.');
  if(!date(e.start)||!date(e.end)||date(e.start)>date(e.end))throw Error('Define un periodo válido.');
  if(!text(e.name)||!text(e.assumption)||!['increase','decrease','maintain'].includes(e.direction)||num(e.expected)===null)throw Error('Completa el nombre, hipótesis, dirección y valor esperado.');
  if(arr(x.experiments).some(p=>p.version==='bia1'&&p.id!==e.id&&[p.behaviorId,p.audienceId,p.actionId,p.indicatorId,p.start,p.end].every((v,i)=>id(v)===id([e.behaviorId,e.audienceId,e.actionId,e.indicatorId,e.start,e.end][i]))))throw Error('Ya existe un experimento para esta intervención, audiencia, indicador y periodo.');
  return {b,u,a,k};
 }
 function metricValid(k,value){
  if(value===null)return false;
  if(text(k.unit)==='Porcentaje (%)')return value>=0&&value<=100;
  if(text(k.unit)==='Escala'){
   const limits=k.scale==='Personalizada'?[num(k.scaleMin),num(k.scaleMax)]:text(k.scale).split('-').map(num);
   if(limits.length===2&&limits.every(v=>v!==null))return value>=limits[0]&&value<=limits[1];
  }
  return true;
 }
 function metricSignature(k){return JSON.stringify([text(k.unit),text(k.measureType),text(k.definition),text(k.scale),text(k.scaleMin),text(k.scaleMax)])}
 function create(x,form,newId=guid,now=new Date().toISOString()){
  const e={version:'bia1',id:newId(),name:text(form.name),assumption:text(form.assumption),behaviorId:id(form.behaviorId),audienceId:id(form.audienceId),
   actionId:id(form.actionId),indicatorId:id(form.indicatorId),start:date(form.start),end:date(form.end),direction:form.direction,expected:num(form.expected),date:date(now),createdAt:now};
  const {b,u,a,k}=validExperiment(x,e);
  if(!metricValid(k,e.expected))throw Error('El valor esperado queda fuera de la unidad o escala del indicador.');
  e.designTiming=e.date<e.start?'prospective':'retrospective';
  Object.assign(e,{behavior:name(b),audience:name(u),intervention:name(a),indicator:name(k),unit:text(k.unit),metricSignature:metricSignature(k)});
  (x.experiments||=[]).push(e);return e;
 }
 function observe(x,form,newId=guid,now=new Date().toISOString()){
  const e=find(x.experiments,form.experimentId);
  if(!e||e.version!=='bia1')throw Error('El experimento ya no existe.');
  const {k}=validExperiment(x,e);
  if(metricSignature(k)!==e.metricSignature)throw Error('El indicador cambió de definición o unidad. Registra un nuevo experimento con la definición actual.');
  if(arr(x.observations).some(o=>o.version==='bia1'&&id(o.experimentId)===id(e.id)))throw Error('Este experimento ya tiene un contraste registrado.');
  const base=num(form.baseline),post=num(form.observed),baseDate=date(form.baselineDate),postDate=date(form.observedDate),cutoff=date(now);
  if(base===null||post===null||!baseDate||!postDate||baseDate>=e.start||postDate<e.start||postDate>e.end||e.end>cutoff)throw Error('Registra valores numéricos reales, línea base anterior al inicio y medición dentro del periodo finalizado.');
  if(!metricValid(k,base)||!metricValid(k,post))throw Error('Los valores quedan fuera de la unidad o escala del indicador.');
  if(!text(form.source)||!text(form.learning))throw Error('Identifica la fuente de medición y el aprendizaje observado.');
  if((e.direction==='increase'&&e.expected<base)||(e.direction==='decrease'&&e.expected>base)||(e.direction==='maintain'&&e.expected!==base))throw Error('El valor esperado no es coherente con la línea base y la dirección definida.');
  const signed=e.direction==='increase'?post-base:e.direction==='decrease'?base-post:-Math.abs(post-base);
  const reached=e.direction==='increase'?post>=e.expected:e.direction==='decrease'?post<=e.expected:post===e.expected;
  const outcome=reached?'target':signed>0?'progress':signed<0?'regression':'no-change';
  const o={version:'bia1',id:newId(),experimentId:e.id,behaviorId:e.behaviorId,audienceId:e.audienceId,actionId:e.actionId,indicatorId:e.indicatorId,
   scenario:e.name,indicator:e.indicator,unit:e.unit,metricSignature:e.metricSignature,direction:e.direction,start:e.start,end:e.end,
   date:cutoff,baseline:base,baselineDate:baseDate,expected:e.expected,observed:post,observedDate:postDate,delta:post-base,outcome,
   source:text(form.source),learning:text(form.learning),evidenceKind:'declared_observation',designTiming:e.designTiming,recordedAt:now};
  (x.observations||=[]).push(o);return o;
 }
 function scopedReadings(x,e){
  const k=find(x.indicators,e.indicatorId);
  if(!k||metricSignature(k)!==e.metricSignature)return null;
  const rows=arr(x.measurements).filter(r=>id(r.indicatorId)===e.indicatorId&&id(r.audienceId)===e.audienceId&&
   id(r.behaviorId)===e.behaviorId&&!!date(r.date)&&metricValid(k,num(r.value))&&text(r.source)&&text(r.unit)===e.unit)
   .map(r=>({date:date(r.date),value:num(r.value),source:text(r.source)})).sort((a,b)=>b.date.localeCompare(a.date));
  const baseline=rows.find(r=>r.date<e.start),observed=rows.find(r=>r.date>=e.start&&r.date<=e.end);
  return baseline&&observed?{baseline,observed}:null;
 }
 function evidence(x){
  return arr(x.observations).filter(o=>{
   const e=find(x.experiments,o.experimentId);
   if(o.version!=='bia1'||!e||e.version!=='bia1'||!['target','progress','regression','no-change'].includes(o.outcome))return false;
   try{const {k}=validExperiment(x,e);return metricSignature(k)===e.metricSignature&&['behaviorId','audienceId','actionId','indicatorId','metricSignature','direction','start','end'].every(key=>o[key]===e[key])&&num(o.baseline)!==null&&num(o.observed)!==null&&!!date(o.baselineDate)&&!!date(o.observedDate)&&!!text(o.source)}catch{return false}
  }).sort((a,b)=>b.end.localeCompare(a.end)||String(b.recordedAt).localeCompare(String(a.recordedAt)));
 }
 function adaptations(x){
  const groups=new Map();
  for(const o of evidence(x)){
   const key=JSON.stringify([o.behaviorId,o.audienceId,o.actionId,o.indicatorId,o.metricSignature,o.direction]);
   if(!groups.has(key))groups.set(key,[]);
   const rows=groups.get(key);
   // Las ventanas solapadas no cuentan como repeticiones independientes.
   if(!rows.some(p=>o.baselineDate<=p.observedDate&&p.baselineDate<=o.observedDate))rows.push(o);
  }
  return [...groups.values()].map(rows=>{
   const latest=rows[0],positive=rows.filter(o=>['target','progress'].includes(o.outcome)).length,negative=rows.length-positive;
   const recommendation=latest.outcome==='regression'||latest.outcome==='no-change'?'Revisar la intervención y sus barreras antes de repetirla.':
    negative?'Contrastar resultados mixtos antes de ampliar.':'Mantener como hipótesis prometedora y confirmar en otro periodo.';
   return {latest,count:rows.length,positive,negative,recommendation,confidence:rows.length===1?'Un contraste': 'Contrastes no solapados',sourceIds:rows.map(o=>o.id)};
  });
 }
 function decisions(x,at=today()){
  const out=[],push=(s)=>{if(!out.some(p=>p.key===s.key))out.push(s)},c=catalog(x);
  for(const k of c.indicator){
   if(!find(c.indicator,k.id))continue;
   if(num(k.baseline)===null)push({key:'baseline:'+id(k.id),source:'Resultados · Indicadores',rank:0,title:'Definir línea base: '+name(k),detail:'No hay una línea base numérica registrada.',target:'Indicadores'});
  }
  for(const a of c.action){
   if(!find(c.action,a.id))continue;
   const end=date(a.end),status=typeof normalizedStatus==='function'?normalizedStatus(a.status):a.status;
   if(end&&end<at&&status!=='Completada')push({key:'overdue:'+id(a.id),source:'Implementación · Plan',rank:0,title:'Revisar acción vencida: '+name(a),detail:'Fecha de fin: '+end+'. El estado no figura como completado.',target:'Intervenciones'});
   if(typeof cacSignalModel==='function'){
    const bs=behaviorRefs(x,a),hasAudience=audienceRefs(x,a).length>0;
    // Reutilizar el motor existente; evitar una señal segmentada sobre indicadores globales.
    if(bs.length&&hasAudience){
     const model=cacSignalModel({...x,indicators:c.indicator.filter(k=>find(c.indicator,k.id)&&behaviorRefs(x,k,true).some(b=>bs.includes(b)))},{action:a});
     const p=model?.suggested;
     if(p)push({key:'activation:'+id(a.id),source:'Centro de activación',rank:2,title:p.label+': '+name(a),detail:p.evidence+' Alcance: iniciativa/comportamiento; no implica efecto en una audiencia específica.',target:'Centro de activación'});
    }
   }
  }
  if(typeof diagScopeDecisionSignals==='function')for(const signal of diagScopeDecisionSignals(x))push(signal);
  else for(const f of arr(x.diagnosisFindings))if(text(f.role)==='Barrera'&&id(f.id))push({key:'finding:'+id(f.id),source:'Diagnóstico',rank:2,title:'Revisar barrera registrada',detail:text(f.text).slice(0,500)||'Barrera por revisar.',target:'Diagnóstico'});
  for(const p of arr(x.actionExplorationsV1))if(text(p.name))push({key:'exploration:'+id(p.id||p.name),source:p.origin==='graph'?'Grafo de adopción':'Pensamiento sistémico',rank:3,title:text(p.name),detail:text(p.expected||p.measurement)||'Propuesta por contrastar.',target:p.origin==='graph'?'Grafo de adopción':'Pensamiento sistémico'});
  for(const p of (typeof labRecommendedExperiences==='function'?labRecommendedExperiences(x):[]))push({key:'lab:'+p.id,source:'Laboratorio conductual',rank:3,title:p.title,detail:p.focus+' · Sugerencia orientativa.',target:'Laboratorio'});
  const ai=x.integratedAIAnalysis;
  if(ai&&typeof aiSourceFingerprint==='function'&&ai.sourceFingerprint===aiSourceFingerprint(x))for(const p of arr(ai.interventions))if(text(p.name))push({key:'ai:'+text(p.name),source:'Interpretación IA',rank:3,title:text(p.name),detail:text(p.why)||'Hipótesis generativa por contrastar.',target:'Inteligencia integrada'});
  for(const v of adaptations(x)){
   const o=v.latest,a=find(c.action,o.actionId);
   push({key:'adapt:'+JSON.stringify([o.actionId,o.audienceId,o.indicatorId,o.behaviorId,o.direction]),source:'Medición · Evidencia acumulada',
    rank:v.negative?1:2,title:name(a)+': '+v.recommendation,detail:v.count+' contraste(s) no solapado(s) · '+o.indicator+' · '+o.scenario+'. No demuestra causalidad.',target:'Inteligencia integrada'});
  }
  if(typeof BIA_ML!=='undefined')for(const v of BIA_ML.optimizationSignals(x))push(v);
  return out.sort((a,b)=>a.rank-b.rank||a.title.localeCompare(b.title,'es'));
 }
 return Object.freeze({arr,id,num,date,today,name,find,catalog,assignIds,behaviorRefs,audienceRefs,memory,create,observe,scopedReadings,evidence,adaptations,decisions});
})();
