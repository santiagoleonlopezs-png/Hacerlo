/* HACERLO V2: prueba sin navegador de los scripts científicos modulares. */
const fs=require('node:fs');
const vm=require('node:vm');
const assert=require('node:assert/strict');

const evidence=fs.readFileSync('src/modules/analisis/agentes-evidencia-v2.js','utf8');
const sim=fs.readFileSync('src/modules/analisis/agentes-abm.js','utf8');
const research=fs.readFileSync('src/modules/analisis/agentes-calibracion.js','utf8');
const guided=fs.readFileSync('src/modules/analisis/agentes-experiencia.js','utf8');
const context={safe:(v)=>String(v??'').replace(/&/g,'&amp;').replace(/</g,'&lt;'),
  console};
vm.createContext(context);
vm.runInContext(fs.readFileSync('src/core/personas-audiencias.js','utf8')+'\n'+evidence+'\n'+sim+'\n'+research+'\n'+guided,context);
const project={
  behaviors:[{name:'Registrar interacciones',scope:'specific',audienceIds:['aud-1']}],
  audiences:[
    {id:'aud-1',name:'Asesores',population:80},
    {id:'aud-2',name:'Operaciones',population:20}],
  nodes:[],edges:[],modelRuns:[],abmSettings:{}
};
let html=context.renderAgentSimulationPage(project);
assert.match(html,/Laboratorio de agentes/);
assert.match(html,/Contrastar con evidencia/);
assert.match(html,/Simula mecanismos/);
assert.match(html,/Sensibilidad/);
assert.match(html,/abm-observation-csv/);
assert.match(html,/Registrar interacciones/);
assert.match(html,/Usar parámetros calibrados/);
assert.equal(context.parseABMObservations(
  'periodo,adoptados,poblacion_elegible,fuente\n0,5,50,Base\n1,8,50,P1\n2,9,50,P2\n3,11,50,P3\n4,14,50,P4\n5,18,50,P5'
).length,6);
project.abmCalibration={behaviorKey:'0',result:{
  parameters:{threshold_mean:.6,peer_weight:.2,adoption_rate:.28},
  training_mae_pp:3,holdout_mae_pp:4,naive_holdout_mae_pp:5,
  near_optimal_candidates:3,searched_candidates:16,fit_runs:12,evaluation_runs:32,
  number_of_agents:80,better_than_naive:true,series:[],limitations:[]
}};
html=context.renderAgentSimulationPage(project);
assert.match(html,/Error reservado/);
assert.match(html,/Menor error/);
assert.match(html,/abm-target-effect/);
const weaker=context.renderABMCalibrationResult({
  ...project.abmCalibration.result,model_version:'abm-1.2',
  trend_holdout_mae_pp:0,better_than_simple_references:false
});
assert.match(weaker,/no supera ambas referencias/);
assert.doesNotMatch(weaker,/Menor error/);
assert.match(weaker,/tendencia previa: 0.00 pp/);
assert.throws(()=>context.verifyABMModelVersion({model_version:'abm-1.1'}),/requiere actualización/);
assert.throws(()=>context.verifyABMModelVersion({}),/requiere actualización/);
assert.equal(context.verifyABMModelVersion({model_version:'abm-1.2'}).model_version,'abm-1.2');
let visual=context.renderABMExperiencePage(project);
assert.match(visual,/¿Qué pasaría si/);
assert.match(visual,/Elige una acción/);
assert.equal((visual.match(/data-abm-scenario=/g)||[]).length,4);
assert.match(visual,/abm-initial-track/);
assert.match(visual,/abm-tech-settings/);
assert.match(visual,/abm-science-drawer/);
assert.match(visual,/render/gi);
assert.match(visual,/Registrar interacciones/);
const sample={
 scenario:'friction',periods:5,runs:8,seed:12,agent_count:50,edge_count:10,
 mode:'synthetic',parameter_origin:'hypothetical_defaults',
 final:{baseline:{mean:.22,p10:.2,p90:.25},intervention:{mean:.33,p10:.28,p90:.36},difference:{mean:.11,p10:.08,p90:.15}},
 series:[{period:0,baseline:{mean:.1},intervention:{mean:.1}},
 {period:1,baseline:{mean:.2},intervention:{mean:.3}}],audiences:[],limitations:[]
};
const shown=context.renderABMVisualResult(sample);
assert.match(shown,/11.0/);
assert.match(shown,/22.0%/);
assert.match(shown,/33.0%/);
assert.match(shown,/No predicción|no predicción|no es un pronóstico/);
assert.match(shown,/Cómo podría evolucionar/);

// The new results section uses only actual per-agent trace data and gracefully
// handles older saved runs (no inferred individual states).
assert.match(shown,/Esta corrida no contiene trayectorias individuales/);
const withTrace={...sample,agent_count:3,audiences:[{id:'a',name:'Asesores'},{id:'b',name:'Operaciones'}],
 trace:{version:1,repetition:1,audience_ids:['a','a','b'],edges:[[0,1],[1,2]],
 baseline:[0,null,3],intervention:[0,2,1]}};
const traceHtml=context.renderABMVisualResult(withTrace);
assert.match(traceHtml,/class="abm-trace"/);
assert.match(traceHtml,/Una repetición apareada/);
assert.ok(traceHtml.indexOf('Cómo podría evolucionar')<traceHtml.indexOf('Visualización 3D'));
assert.ok(traceHtml.indexOf('Visualización 3D')<traceHtml.indexOf('Ver resultados por audiencia'));
assert.match(traceHtml,/data-trace-control="time"/);
assert.equal(context.abmTrace3DData({...withTrace,trace:{...withTrace.trace,edges:[[0,3]]}}),null);
assert.equal(context.abmTrace3DData({...withTrace,trace:{...withTrace.trace,baseline:[0,6,1]}}),null);

const compareBase={
  behavior:'Registrar interacciones',mode:'synthetic',initial_adoption:.1,
  periods:5,runs:8,sample_size:50,seed:2026,
  audiences:[{id:'aud-1',name:'Asesores',population:80,capability:.5,opportunity:.5,motivation:.5}],
  agents:[],edges:[]
};
const a=context.abmScenarioFingerprint({...compareBase,scenario:'training'});
const b=context.abmScenarioFingerprint({...compareBase,scenario:'friction'});
const c=context.abmScenarioFingerprint({...compareBase,initial_adoption:.9,scenario:'friction'});
assert.equal(a,b,'La palanca no altera los supuestos de comparación');
assert.notEqual(a,c,'Cambiar el punto de partida invalida la comparación');
const baseRun={engine:'abm-v1',modelFingerprint:a,behaviorId:'b-test',scenario:'training',
  result:{...sample,scenario:'training'}};
const secondRun={...baseRun,scenario:'friction',result:{...sample,scenario:'friction'}};
project.modelRuns=[baseRun,secondRun,{...secondRun,modelFingerprint:c}];
const comparison=context.renderABMScenarioComparison(project,secondRun);
assert.match(comparison,/Comparación de tus decisiones/);
assert.match(comparison,/Ayudar a aprender/);
assert.match(comparison,/Quitar obstáculos/);
assert.equal((comparison.match(/class="abm-past-scenario/g)||[]).length,2,
  'No comparar corridas con supuestos distintos');
const noOthers=context.renderABMScenarioComparison(project,{...secondRun,
  modelFingerprint:'otra-red'});
assert.match(noOthers,/Elige otra tarjeta/);


const testNodes=new Map();
const node=id=>{
 if(!testNodes.has(id))testNodes.set(id,{innerHTML:'',textContent:'',value:'',dataset:{},
   style:{setProperty(){}},querySelector:()=>null});
 return testNodes.get(id);
};
const buttons=['training','friction','incentives','ambassadors'].map(id=>{
 const marker={textContent:'○'};
 return {dataset:{abmScenario:id},state:{},marker,
   setAttribute(k,v){this.state[k]=v},classList:{toggle(){}},
   querySelector:()=>marker};
});
const form={
 elements:{scenario:{value:'friction'},initialPct:{value:'10',dataset:{}}},
 querySelectorAll:()=>buttons
};
const output=node('abm-output');
output.querySelector=sel=>sel==='.abm-outcome-ready'?{}:null;
output.innerHTML='<div class="abm-outcome-ready"></div>';
context.document={getElementById:id=>id==='abm-form'?form:node(id)};
context.abmScenarioSelect('training');
assert.equal(form.elements.scenario.value,'training');
assert.equal(buttons[0].state['aria-pressed'],'true');
assert.equal(buttons[1].state['aria-pressed'],'false');
assert.equal(buttons[0].marker.textContent,'✓');
assert.match(output.innerHTML,/Cambi[ea]ste una decisión|Cambi[ea]ste una/);
context.abmSyncAdoptionPreview(35);
assert.equal(form.elements.initialPct.value,'35');
assert.equal(form.elements.initialPct.dataset.source,'manual_hypothesis');
assert.equal(node('abm-initial-value').textContent,'35%');
context.abmScenarioSelect('unrecognized');
assert.equal(form.elements.scenario.value,'training');

console.log('ABM browser contract smoke checks: OK');


// Interactive contract without a browser binary: deterministic controls and drawing.
const traceControls=new Map();
for(const k of ['scenario','audience','count','period','time','play','reset','speed','minus','plus','home','expand']){
  traceControls.set(k,{value:k==='scenario'?'intervention':k==='speed'?'1':'',append(){},setAttribute(){},textContent:''});
}
let circles=0,raf=0;
const canvasContext={setTransform(){},clearRect(){},beginPath(){},moveTo(){},lineTo(){},stroke(){},fill(){},arc(){circles++;},createRadialGradient(){return {addColorStop(){}};}};
const canvas={clientWidth:350,clientHeight:270,width:0,height:0,getContext:()=>canvasContext,setPointerCapture(){}};
const traceRoot={open:true,isConnected:true,dataset:{trace:encodeURIComponent(JSON.stringify(context.abmTrace3DData(withTrace)))},
  querySelector(sel){return sel==='canvas'?canvas:traceControls.get(sel.match(/"([^"]+)"/)[1]);}};
context.document={createElement:()=>({})};context.window={devicePixelRatio:1};
context.ResizeObserver=class{observe(){} disconnect(){}};
context.requestAnimationFrame=()=>++raf;context.cancelAnimationFrame=()=>{};
context.abmTraceToggle(traceRoot);
assert.ok(circles>=3);assert.match(traceControls.get('count').textContent,/1 \/ 3/);
traceControls.get('time').oninput({target:{value:'2'}});
assert.match(traceControls.get('count').textContent,/3 \/ 3/);
traceControls.get('scenario').value='baseline';traceControls.get('scenario').onchange();
assert.match(traceControls.get('count').textContent,/1 \/ 3/);
traceControls.get('audience').value='a';traceControls.get('audience').onchange();
assert.match(traceControls.get('count').textContent,/1 \/ 2/);
traceControls.get('play').onclick();assert.equal(traceControls.get('play').textContent,'Pausar');
traceControls.get('reset').onclick();assert.equal(traceControls.get('play').textContent,'Reproducir');
traceRoot.open=false;context.abmTraceToggle(traceRoot);
console.log('ABM 3D trace controls: OK');
