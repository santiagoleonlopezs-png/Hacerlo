const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const ctx=vm.createContext({console,Date,crypto:require('node:crypto').webcrypto,normalizedStatus:s=>s,
 safe:s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),
 cacSignalModel:(x,row)=>({suggested:{label:'Revisar',evidence:'Dato existente'}}),labRecommendedExperiences:()=>[{id:'lab',title:'Experiencia sugerida',focus:'Práctica'}]});
for(const path of ['src/modules/inteligencia/motor-adaptativo.js','src/modules/inteligencia/motor-adaptativo-ui.js'])vm.runInContext(fs.readFileSync(path,'utf8'),ctx);
const B=vm.runInContext('BIA',ctx),x={name:'Iniciativa',behaviors:[{id:'b',name:'Reportar',scope:'specific',audienceIds:['u']}],
 audiences:[{id:'u',name:'Equipo A'},{id:'v',name:'Equipo B'}],
 actions:[{id:'a',name:'Acompañamiento',behaviorIds:['b'],audienceIds:['u'],end:'2026-01-14',status:'En ejecución'}, {name:'Sin ID'}],
 indicators:[{id:'i',name:'Oportunidad',unit:'Porcentaje (%)',behaviorIds:['b'],baseline:20,target:80,history:[{date:'2025-12-30',value:20}]},{id:'j',name:'Sin base',behaviorIds:['b'],unit:'%'}],
 experiments:[{name:'Histórico',assumption:'Hipótesis anterior'}],observations:[{scenario:'Histórico'}],measurements:[],
 diagnosisFindings:[{id:'f1',role:'Barrera',text:'Instrucciones poco claras',behaviorIds:['b']}],actionExplorationsV1:[{id:'p',name:'Propuesta de red',origin:'graph'}]};
const clone=JSON.parse(JSON.stringify(x));
assert.equal(B.memory(x).missing,1);assert.equal(B.memory(x).rows[0].historyCount,1);
assert.equal(B.memory(x).rows[0].findings.length,1);assert.deepEqual(x,clone,'La lectura no modifica registros');
assert.equal(B.assignIds(x,()=> 'a2'),1);assert.equal(B.assignIds(x,()=> 'unused'),0);assert.equal(x.actions[1].id,'a2');
const input={name:'Enero',assumption:'Facilitar práctica',behaviorId:'b',audienceId:'u',actionId:'a',indicatorId:'i',start:'2026-01-01',end:'2026-01-15',direction:'increase',expected:60};
const create=(fields={},key='e')=>B.create(x,{...input,...fields},()=>key,'2025-12-31T00:00:00Z');
assert.throws(()=>create({audienceId:'v'}),/vinculados/);assert.throws(()=>create({expected:120}),/escala/);
const e=create();assert.equal(e.designTiming,'prospective');assert.equal(x.experiments[0].name,'Histórico');
assert.throws(()=>create({},'duplicate'),/Ya existe/);
const result={experimentId:e.id,baseline:20,baselineDate:'2025-12-31',observed:50,observedDate:'2026-01-15',source:'Registro de equipo A',learning:'Se observó aumento'};
assert.throws(()=>B.observe(x,{...result,baseline:''}),/numéricos/);assert.throws(()=>B.observe(x,{...result,baselineDate:'2026-01-01'}),/anterior/);
assert.throws(()=>B.observe(x,{...result,source:''}),/fuente/);
assert.throws(()=>B.observe(x,result,()=> 'future','2026-01-12T00:00:00Z'),/finalizado/);
assert.equal(B.scopedReadings(x,e),null);
x.measurements.push({indicatorId:'i',behaviorId:'b',audienceId:'v',date:'2025-12-30',value:1,unit:e.unit,source:'Otro equipo'});
assert.equal(B.scopedReadings(x,e),null);
x.measurements.push({indicatorId:'i',behaviorId:'b',audienceId:'u',date:'2025-12-30',value:20,unit:e.unit,source:'Informe A'},{indicatorId:'i',behaviorId:'b',audienceId:'u',date:'2026-01-15',value:50,unit:e.unit,source:'Informe B'});
assert.equal(B.scopedReadings(x,e).observed.value,50);
const o=B.observe(x,result,()=> 'o','2026-01-16T00:00:00Z');assert.equal(o.delta,30);assert.equal(o.outcome,'progress');
assert.throws(()=>B.observe(x,result),/ya tiene/);
assert.equal(B.adaptations(x).length,1);assert.match(B.adaptations(x)[0].recommendation,/prometedora/);
const e2=create({name:'Febrero',start:'2026-02-01',end:'2026-02-15'},'e2');
B.observe(x,{...result,experimentId:e2.id,baselineDate:'2026-01-31',observedDate:'2026-02-15',baseline:50,observed:40},()=> 'o2','2026-02-16T00:00:00Z');
assert.equal(B.adaptations(x)[0].count,2);assert.match(B.adaptations(x)[0].recommendation,/Revisar/);
const ds=B.decisions(x,'2026-03-01');assert.equal(ds[0].rank,0);
for(const source of ['Resultados · Indicadores','Implementación · Plan','Centro de activación','Diagnóstico','Grafo de adopción','Laboratorio conductual','Medición · Evidencia acumulada'])assert.ok(ds.some(d=>d.source===source),source);
assert.equal(B.decisions({}).length,1,'Solo la recomendación simulada del laboratorio puede aparecer en vacío');
const html=ctx.biaMotorPanel(x);for(const title of ['Memoria comportamental','Decisión','Experimentación','Adaptación','Escenarios anteriores','Comparaciones descriptivas'])assert.ok(html.includes(title),title);
const other={behaviors:[],audiences:[],actions:[],indicators:[],experiments:[],observations:[]};assert.equal(B.evidence(other).length,0);
const restored=JSON.parse(JSON.stringify(x));assert.equal(B.evidence(restored).length,2);
restored.indicators[0].unit='Otra unidad';assert.equal(B.evidence(restored).length,0);
const index=fs.readFileSync('index.html','utf8');assert.ok(index.indexOf('motor-adaptativo.js')<index.indexOf('motor-adaptativo-ui.js'));assert.ok(index.indexOf('motor-adaptativo-ui.js')<index.indexOf('inteligencia/integrada.js'));
console.log('Motor adaptativo: memoria estable, señales trazables, experimentos, contraste, adaptación, aislamiento y carga OK.');
