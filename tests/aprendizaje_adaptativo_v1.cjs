const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const ctx=vm.createContext({console,Date,crypto:require('node:crypto').webcrypto,normalizedStatus:s=>s,safe:v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))});
for(const path of ['src/modules/inteligencia/motor-adaptativo.js','src/modules/inteligencia/motor-adaptativo-ui.js','src/modules/inteligencia/aprendizaje-adaptativo.js','src/modules/inteligencia/aprendizaje-adaptativo-ui.js'])vm.runInContext(fs.readFileSync(path,'utf8'),ctx);
const [B,M]=vm.runInContext('[BIA,BIA_ML]',ctx),x={name:'Iniciativa',behaviors:[{id:'b',name:'Usar proceso',scope:'all'}],audiences:Array.from({length:8},(_,i)=>({id:'u'+i,name:'Equipo '+i})),actions:[{id:'a',name:'Capacitación',behaviorIds:['b'],audienceIds:['__transversal__']},{id:'b2',name:'Acompañamiento',behaviorIds:['b'],audienceIds:['__transversal__']}],indicators:[{id:'i',name:'Adopción agregada',unit:'Porcentaje (%)',behaviorIds:['b'],definition:'Porcentaje de uso'}],experiments:[],observations:[]};
const iso=(d)=>new Date(d).toISOString().slice(0,10),date0=Date.parse('2022-01-01'),day=86400000;
assert.equal(M.dataset(x).rows.length,0);assert.equal(M.demo().synthetic,true);assert.notEqual(M.demo().status,'insufficient');assert.equal(M.state(x).models.length,0,'Demo no persiste datos');
for(let i=0;i<100;i++){
 const start=iso(date0+i*9*day),end=iso(Date.parse(start)+5*day),baselineDate=iso(Date.parse(start)-day),base=i%2===0?25:70;
 const e=B.create(x,{name:'Caso '+i,assumption:'Prueba',behaviorId:'b',audienceId:'u0',actionId:i%4<2?'a':'b2',indicatorId:'i',start,end,direction:'increase',expected:80},()=> 'e'+i,baselineDate+'T00:00:00Z');
 B.observe(x,{experimentId:e.id,baseline:base,baselineDate,observed:base===70?85:50,observedDate:end,source:'Fuente independiente',learning:'Dato agregado'},()=> 'o'+i,end+'T12:00:00Z');
}
const d=M.dataset(x);assert.equal(d.rows.length,100);assert.equal(d.groups.length,1);assert.equal(d.rows[0].label,0);assert.equal(d.rows[1].label,1);
const split=M.split(d.rows);assert.ok(split.train.every(r=>r.end<split.cut));assert.ok(split.test.every(r=>r.start>=split.cut&&r.baselineDate>=split.cut));
const v=M.train(x,d.groups[0].scope);assert.equal(v.status,'evaluated');assert.ok(v.evaluation.brier<v.baseline.brier);assert.equal(v.mode,'shadow');assert.equal(v.synthetic,false);assert.equal(M.state(x).models.length,1);assert.equal(M.monitor(x,v).state,'en observación');
const saved=JSON.parse(JSON.stringify(x));assert.equal(M.state(saved).models[0].id,v.id);assert.equal(M.monitor(saved,v).state,'en observación');
assert.equal(M.dataset({...x,observations:[]}).rows.length,0);
assert.throws(()=>M.train({experiments:[],observations:[]},d.groups[0].scope),/No hay/);
const future=iso(Date.now()+30*day),futureEnd=iso(Date.parse(future)+5*day);
const e=B.create(x,{name:'Futuro',assumption:'Evaluar',behaviorId:'b',audienceId:'u0',actionId:'a',indicatorId:'i',start:future,end:futureEnd,direction:'increase',expected:80});
assert.ok(M.score(x,v.id,e.id,70)>M.score(x,v.id,e.id,25));assert.throws(()=>M.score(x,v.id,e.id,10),/fuera del rango/);
const policy=M.policies(x);assert.equal(policy.length,1);assert.equal(policy[0].actions.length,2);
const clusterRows=d.rows.map((r,i)=>({...r,baseline:i%3===0?10:i%3===1?35:70,expected:90}));assert.equal(M.clusters(clusterRows).length,3);
const options={name:'Control',hypothesis:'Mayor uso',behaviorId:'b',indicatorId:'i',actionId:'a',audienceIds:x.audiences.map(a=>a.id),start:'2026-03-01',end:'2026-03-15',direction:'increase',control:'Práctica habitual',attest:'yes'};
const at={now:'2026-02-01T00:00:00Z',rand:()=>.5,uuid:()=> 'trial'};
assert.throws(()=>M.trialCreate(x,{...options,audienceIds:['u0','u1']},at),/8 a 16/);
assert.throws(()=>M.trialCreate({...x,audiencePeople:[{audienceIds:['u0','u1']}]},options,at),/más de una audiencia/);
const trial=M.trialCreate(x,options,at);assert.equal(trial.units.filter(u=>u.arm==='intervention').length,4);assert.equal(new Set(trial.units.map(u=>u.audienceId)).size,8);assert.equal(M.trialEffect(trial).status,'incomplete');
assert.throws(()=>M.trialCreate(x,options,at),/solapada/);
for(const u of trial.units){const form={trialId:trial.id,audienceId:u.audienceId,baseline:20,baselineDate:'2026-01-31',observed:u.arm==='intervention'?60:30,observedDate:'2026-03-15',source:'Medición declarada'};
 assert.throws(()=>M.trialRecord(x,form,'2026-03-10T00:00:00Z'),/finalizar/);M.trialRecord(x,form,'2026-03-16T00:00:00Z');}
const effect=M.trialEffect(trial);assert.equal(effect.status,'complete');assert.equal(effect.effect,30);assert.equal(effect.permutations,70);assert.ok(Math.abs(effect.p-2/70)<1e-10);assert.ok(B.decisions(x).some(s=>s.source==='Experimentación · Prueba aleatorizada'));
const html=ctx.biaAdvancedPanel(x);for(const title of ['Infraestructura de aprendizaje','Motor predictivo','Motor causal','Optimización adaptativa','Modo de evaluación','Prueba'])assert.ok(html.includes(title),title);
const loaded=JSON.parse(JSON.stringify(x));assert.equal(M.trialEffect(M.state(loaded).trials[0]).effect,30);
loaded.indicators[0].definition='Cambió';assert.equal(M.dataset(loaded).rows.length,0);assert.equal(M.monitor(loaded,v).state,'sin datos compatibles');
const index=fs.readFileSync('index.html','utf8');assert.ok(index.indexOf('motor-adaptativo.js')<index.indexOf('aprendizaje-adaptativo.js'));assert.ok(index.indexOf('aprendizaje-adaptativo.js')<index.indexOf('aprendizaje-adaptativo-ui.js'));
console.log('Aprendizaje adaptativo: entrenamiento real etiquetado, split temporal, demo aislada, modelo versionado, clustering, prueba causal exacta y adaptación OK.');
