require("./identidad_visual_v1.cjs");
require("./resultados_constelacion_v1.cjs");
/* HACERLO V2.18: Inicio no duplica el portafolio; RDAIM y alertas basadas en registros. */
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const read=p=>fs.readFileSync(p,'utf8');
const code=read('src/core/centro-inteligencia.js');
const app=read('src/core/app.js');
const portfolio=read('src/core/iniciativas-home.js');
const ops=read('src/modules/implementacion/operaciones.js');
const index=read('index.html');
const items=[
 {id:1,name:'Piloto de adopción',behaviors:[{name:'Uso semanal'}],audiences:[{id:'a'}],
  actions:[{name:'Formar líderes',end:'2020-05-01',owner:'Equipo',status:'Pendiente'},{name:'Ejecutar piloto',status:'En ejecución'}],
  indicators:[{name:'Adopción',baseline:'',history:[]},{name:'Cumplimiento',baseline:0,history:[{value:50},{value:65}]}],
  diagnosisFindings:[{text:'Observación'}],behaviorDiagnosis:{a:{role:'Barrera'},b:{role:'Facilitador'}}},
 {id:2,name:'Programa transversal',actions:[],behaviors:[],audiences:[],
  indicators:[{name:'Experiencia',baseline:1,value:24,history:[]}],diagnosisFindings:[],behaviorDiagnosis:{}}
];
const db={initiatives:items,selected:null};
let route='',saved=0,openedForm=false;
const c={console,db,phase:0,expandedNavStep:null,
 safe:s=>String(s??'').replace(/[&<>"']/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[k])),
 normalizedStatus:s=>s==='Completada'?'Completada':s==='En ejecución'?'En ejecución':'Pendiente',
 pfIcon:()=>'<svg></svg>',
 save:()=>saved++,go:next=>{route=next},
 pfToggleCreate:()=>{openedForm=true},
 eeHomeMetric:(i,k)=>i.id===1&&k==='cnps'?{value:24,note:'Base 2026'}:null
};
vm.createContext(c);
vm.runInContext(code,c);
const home=c.renderIntelligenceHome();
assert.equal((home.match(/class="ci-stage ci-stage-/g)||[]).length,5);
for(const stage of ['Resultados','Diseño','Análisis','Implementación','Medición'])assert.ok(home.includes(stage),'Falta etapa '+stage);
assert.match(home,/RDAIM/);assert.match(home,/ciOpenStage\(4\)/);
assert.match(home,/Formar líderes/);assert.match(home,/Falta línea base/);
assert.match(home,/Comportamientos objetivo/);assert.match(home,/Hallazgos registrados/);
assert.match(home,/Barreras/);assert.match(home,/Facilitadores/);
assert.match(home,/Acciones en curso/);
assert.match(home,/EJECUCIÓN · PORTAFOLIO/);
assert.match(home,/No hay acciones en curso registradas para hoy/,'Un estado sin fecha de inicio no demuestra ejecución iniciada');
assert.doesNotMatch(home,/Matriz de priorización del portafolio|Consolidado por iniciativa|Seguimiento de indicadores · Portafolio/);
assert.equal(c.ciSignals().length,2,'Acción vencida e indicador sin línea base; línea base 0 es válida');
assert.equal(c.ciEvidence().series,1,'Cuenta solo indicadores con al menos dos registros válidos');
c.ciOpenStage(2);
assert.equal(c.phase,2);assert.equal(route,'RDAIM');assert.equal(db.selected,1);
c.ciOpenSignal({getAttribute:key=>key==='data-ci-id'?'2':'Indicadores'});
assert.equal(db.selected,2);assert.equal(route,'Indicadores');
const temp=db.initiatives;db.initiatives=[];
c.ciOpenStage(0);
assert.equal(route,'Iniciativas');assert.equal(openedForm,true);
db.initiatives=temp;
const metricSource=ops.slice(0,ops.indexOf('const coreMetricNames='));
assert.ok(metricSource.includes('function portfolioMetricSummary()'));
vm.runInContext(metricSource,c);
const metrics=c.portfolioMetricSummary();
assert.match(metrics,/Seguimiento de indicadores/);
assert.match(metrics,/INS personas/);assert.match(metrics,/INS proceso/);assert.match(metrics,/CNPS/);
assert.match(metrics,/Base 2026/);
assert.equal((metrics.match(/data-portfolio-metric-id=/g)||[]).length,2,'Una fila por iniciativa');
assert.match(metrics,/Los valores mantienen sus escalas originales/);
assert.match(app,/if\(page==='Inicio'\)\{showIntelligenceHome\(a\);return\}/);
assert.match(app,/if\(page==='Analítica'\)\{a.innerHTML=renderMeasurementPage\(x\)/);
assert.match(fs.readFileSync('src/modules/medicion/integrada.js','utf8'),/portfolioMetricSummary\(\)/);
assert.match(app,/container\.innerHTML=renderIntelligenceHome\(\)/);
assert.match(index,/src="src\/core\/centro-inteligencia\.js\?v=[^"]+"/);
assert.match(index,/centro-inteligencia\.css\?v=2\.19\.0/);
assert.match(index,/<div class="hero"><h1>HACERLO<\/h1>/,'Banner general intacto');
assert.match(portfolio,/portfolioPriority\(true\)/,'Matriz en Iniciativas');
console.log('Inicio V2 OK: RDAIM, señales verificables, evidencia y medición del portafolio.');

// El progreso es exclusivo de los tres espacios de Resultados.
{
 const stage={safe:String,indicatorTable:()=>'<table></table>',atPanel:()=>'<details>Calendario</details>',
  renderMeasurementPage:()=>'<div>Analítica por audiencia</div>'};
 vm.createContext(stage);
 vm.runInContext(app.split('\n')[0]+'\n'+read('src/core/experiencia-ui.js')+'\n'+app.slice(app.indexOf('function stageCard(')),stage);
 const data={indicators:[{}],audiencePeople:[{id:1},{id:1},{id:2}],audiences:[{}],actions:[{status:'Completada'}],
  systemDynamicsV1:{models:{a:{variables:[{},{}],links:[{}]}}},systemVariables:[{}]};
 const before=JSON.stringify(data);
 const homes=[0,1,2,3,4].map(i=>stage.stageHome(data,i));
 homes.forEach((html,i)=>{
  assert.equal((html.match(/class="results-home-card-action"/g)||[]).length,[3,4,4,3,3][i]);
  assert.match(html,/aria-label="Abrir /);
  if(i)assert.doesNotMatch(html,/role="progressbar"|Pendiente|results-home-state/);
 });
 assert.match(homes[0],/aria-valuenow="0"/);
 assert.match(stage.stageHome({globalResult:{target:0},objectiveBehavior:{action:'Revisar'},diagnosisFactors:[{}]},0),/aria-valuenow="3"/);
 assert.match(homes[1],/1 audiencia · 2 personas/);
 assert.equal(homes[1].split('Punto de partida').length-1,2);
 assert.match(homes[2],/2 variables · 1 relación/);
 assert.match(homes[3],/go\('Laboratorio'\)/);
 assert.match(homes[3],/go\('Centro de activación'\)/);
 assert.match(homes[3],/go\('Intervenciones'\)/);
 assert.match(homes[3],/Calendario/);
 assert.match(homes[4],/go\('Analítica'\)/);
 assert.match(homes[4],/Tablero de medición/);
 assert.match(homes[4],/Analítica por audiencia/);
 assert.equal(JSON.stringify(data),before);
}
