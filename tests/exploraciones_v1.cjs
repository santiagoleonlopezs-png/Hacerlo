/* Connected exploration lifecycle using only synthetic initiative data, no API or external writes. */
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const copy=x=>JSON.parse(JSON.stringify(x));
let n=0,rendered=0,saved=0,activePage='Inteligencia integrada',navigation=[],alerts=[];
const crypto={randomUUID:()=>`exp-id-${++n}`,getRandomValues:a=>a.fill(0)};
let x={id:'i',name:'Piloto',behaviors:[{id:'b',name:'Registrar',scope:'specific',audienceIds:['u']},{id:'b2',name:'Otro',scope:'specific',audienceIds:['u2']}],
 audiences:[{id:'u',name:'Atención'},{id:'u2',name:'Operación'}],indicators:[{id:'k',name:'Adopción',behaviorIds:['b'],unit:'Porcentaje (%)',baseline:20,target:60}],
 actions:[],experiments:[],observations:[],modelRuns:[],integratedAIAnalysis:{generatedAt:'2026-01-01T00:00:00Z',system_reading:'Lectura de prueba',strategic_analysis:{status:'validar_primero',attention:{title:'Oportunidad'}},hypotheses:[{title:'La ausencia de guías limita registrar',rationale:'Registros parciales',validation:'Observar el proceso',evidence_limit:'Una fuente',evidence_refs:['E0001']}],strategicEvidence:[{ref:'E0001',source:'Diagnóstico',label:'Guías',detail:'Falta guía'},{ref:'E0002',source:'Otro',label:'No citado'}]}};
const safe=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ctx=vm.createContext({console,crypto,Date,Map,Set,WeakMap,WeakSet,JSON,Math,safe,current:()=>x,save:()=>saved++,render:()=>rendered++,alert:m=>alerts.push(m),go:p=>{activePage=p;ctx.page=p;navigation.push(p);},page:activePage,document:{querySelector:()=>({scrollIntoView(){}})},normalizedStatus:v=>v,hcxHero:()=>'',abmV2BehaviorKey:b=>b.id,
 FormData:class{constructor(v){this.v=v}*[Symbol.iterator](){yield*Object.entries(this.v)}getAll(k){return this.v[k]||[]}},
 confirmCloudSave:async()=>({ok:true}),cloudSaveVersion:0,confirm:()=>true,AbortController,setTimeout,clearTimeout});
for(const p of ['motor-adaptativo.js','motor-adaptativo-ui.js','aprendizaje-adaptativo.js','aprendizaje-adaptativo-ui.js','exploraciones.js','orientacion.js','ia.js'])vm.runInContext(fs.readFileSync('src/modules/inteligencia/'+p,'utf8'),ctx);
const H=vm.runInContext('HEXP',ctx),B=vm.runInContext('BIA',ctx),session=()=>ctx.intelGuideState(x),form=v=>({preventDefault(){},target:v});
assert.match(ctx.renderLocalAIResult(x.integratedAIAnalysis),/Llevar a exploración/);
assert.match(ctx.renderLocalAIResult({hypotheses:[{title:'Informe anterior'}]}),/Llevar a exploración/);
const before=JSON.stringify(x);assert.match(ctx.explorationPortfolio(x),/Nueva exploración/);assert.equal(JSON.stringify(x),before);
ctx.explorationFromAI(0);const e=x.explorationsV1[0];
assert.equal(session().question,'anticipate');assert.equal(ctx.explorationCurrent(x).id,e.id);assert.match(e.hypothesis,/ausencia de guías/);assert.equal(e.origin.evidence.length,1);
ctx.explorationFromAI(0);assert.equal(x.explorationsV1.length,1,'Importar una hipótesis dos veces abre la misma exploración');
assert.match(ctx.explorationPortfolio(x),/Falta guía/);assert.match(ctx.explorationPortfolio(x),/Simular escenario/);assert.match(ctx.explorationPortfolio(x),/Planear observación/);assert.match(ctx.explorationPortfolio(x),/Diseñar experimento/);
assert.throws(()=>H.setScope(x,e,{behaviorId:'b',audienceId:'u2'}),/ámbito compatible/);
H.setScope(x,e,{behaviorId:'b',audienceId:'u',indicatorId:'k'});
ctx.explorationMethod('simulation');assert.equal(navigation.at(-1),'Simulación de agentes');assert.equal(x.abmSettings.behaviorIndex,0);assert.equal(x.abmAudienceSelection.b[0],'u');assert.match(ctx.explorationSimulationBanner(x),/Exploración vinculada/);
assert.throws(()=>ctx.explorationSimulationBefore(x,x.behaviors[1],[x.audiences[1]]),/comportamiento/);
assert.throws(()=>ctx.explorationSimulationBefore(x,x.behaviors[0],[x.audiences[0],x.audiences[1]]),/audiencia/);
const run={date:'2026-01-02T00:00:00Z',behaviorId:'b',behavior:'Registrar',scenario:'friction',settings:{selectedAudienceIds:['u'],periods:5},result:{final:{difference:{mean:0.25}}}};
ctx.explorationSimulationAttach(x,ctx.explorationSimulationBefore(x,x.behaviors[0],[x.audiences[0]]),run);
assert.equal(run.explorationId,e.id);assert.equal(e.simulations[0].runId,run.id);
assert.throws(()=>H.review(x,e,{assessment:'supported',learning:'Parece funcionar',limit:'Modelo'},'2026-01-02T00:00:00Z'),/simulación no permite/);
H.review(x,e,{assessment:'exploratory',learning:'Hipótesis útil',limit:'Supuestos'},'2026-01-02T00:00:00Z');
assert.equal(H.status(x,e),'Revisada');assert.equal(ctx.explorationAIEvidenceRows(x).length,0,'La IA no recibe su antigua hipótesis ni una simulación como evidencia');
ctx.explorationSelect(e.id,'anticipate');assert.equal(navigation.at(-1),'Inteligencia integrada');assert.equal(ctx.explorationSimulationContext(x),undefined);
const action=H.prepareAction(x,e,{name:'Crear la guía',behaviorId:'b',audienceId:'u',indicatorId:'k'},()=> 'a','2026-01-02T00:00:00Z');
assert.equal(action.explorationId,e.id);assert.equal(action.status,'Pendiente');assert.equal(H.prepareAction(x,e,{name:'Crear la guía',behaviorId:'b',audienceId:'u',indicatorId:'k'}).id,'a');
ctx.explorationMethod('experiment');const html=ctx.biaExperimentForm(x,B.catalog(x));assert.match(html,/name="explorationId" value="exp-id-/);assert.match(html,/La ausencia de guías/);assert.match(html,/value="u" selected/);assert.match(html,/value="a" selected/);assert.match(html,/value="k" selected/);
const v={name:'Prueba guía',assumption:e.hypothesis,behaviorId:'b',audienceId:'u',actionId:'a',indicatorId:'k',start:'2026-01-10',end:'2026-01-20',direction:'increase',expected:60,explorationId:e.id};
const design=B.create(x,v,()=> 't','2026-01-02T00:00:00Z');
ctx.explorationLinkedExperiment(x,ctx.explorationBeforeExperiment(x,v,'experiment'),design,'experiment');
assert.equal(design.explorationId,e.id);assert.equal(session().question,'act');assert.match(ctx.explorationActPanel(x),/Prueba guía/);
assert.equal(H.status(x,e),'Por contrastar');
ctx.explorationSelect(e.id,'learn');ctx.explorationOpenContrast('t');assert.match(ctx.biaObservationForm(x,[design]),/value="t" selected/);
B.observe(x,{experimentId:'t',baseline:20,baselineDate:'2026-01-09',observed:65,observedDate:'2026-01-20',source:'Registro',learning:'Aumentó el uso'},()=> 'o','2026-01-21T00:00:00Z');
assert.equal(H.activity(x,e).contrasts.length,1);assert.equal(H.status(x,e),'Con resultados por revisar');assert.match(ctx.explorationLearnPanel(x),/Aumentó el uso/);
assert.equal(e.reviews.length,1,'No concluye automáticamente al alcanzar una meta');
const plan=H.planObservation(x,e,{question:'Cómo consultan la guía',method:'Observación estructurada',start:'2026-01-21',end:'2026-01-25'},()=> 'p','2026-01-20T00:00:00Z');
assert.throws(()=>H.recordObservation(x,e,'p',{date:'2026-01-20',result:'Consulta',source:'Registro',limits:'Una sesión'},'2026-01-25T00:00:00Z'),/periodo/);
H.recordObservation(x,e,plan.id,{date:'2026-01-22',result:'Consultaron el paso 2',source:'Diario de observación',limits:'Una sesión'},'2026-01-25T00:00:00Z');
H.review(x,e,{assessment:'supported',learning:'Respaldada en este contexto',limit:'No hay control'},'2026-01-26T00:00:00Z');
assert.equal(H.status(x,e),'Revisada');const observed=ctx.explorationAIEvidenceRows(x);assert.equal(observed.length,2);assert.match(JSON.stringify(observed),/Consultaron el paso 2/);assert.match(JSON.stringify(observed),/No hay control/);
assert.throws(()=>H.setScope(x,e,{behaviorId:'b2',audienceId:'u2'}),/actividades vinculadas/);
const manual=H.create(x,{title:'¿Qué pasaría si cambiamos un canal?'},{kind:'Identificación propia'});assert.equal(manual.hypothesis,'');assert.equal(x.explorationsV1.length,2);
const restored=copy(x);assert.equal(H.get(restored,e.id).origin.evidence[0].ref,'E0001');assert.equal(H.activity(restored,H.get(restored,e.id)).experiments.length,1);
const prior=x;x={id:'other',name:'Otra iniciativa'};assert.equal(H.all(x).length,0);assert.equal(ctx.explorationCurrent(x),undefined);assert.doesNotMatch(ctx.explorationPortfolio(x),/ausencia de guías/);assert.throws(()=>H.check(x,e.id,v,'experiment'),/no está disponible/);
x=prior;assert.equal(alerts.length,0);assert.ok(saved>=2);assert.ok(rendered>0);
console.log('Exploraciones: origen y evidencia, deduplicación, simulación vinculada, borrador de intervención, experimento y observación, revisión humana, aislamiento y persistencia OK.');
