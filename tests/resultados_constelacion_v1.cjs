/* Regresión de la lectura de Resultados: sin Supabase ni cambios en los datos reales. */
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const core=fs.readFileSync('src/core/app.js','utf8'),css=fs.readFileSync('assets/css/experiencia-ui.css','utf8');
const x={id:'test',description:'Descripción anterior',objectiveBehavior:{
 actor:'Los colaboradores de la Cámara',action:'Apropian el rediseño del proceso. '.repeat(14)+'Última frase visible.',
 context:'En sus actividades diarias',evidence:'Registros de operación',frequency:'Semanal',condition:'',observeFrom:'2027-03-30'
},globalResult:{verb:'Incrementar',complement:'el uso del aplicativo',measureType:'Porcentaje de adopción',unit:'Porcentaje (%)',baseline:0,target:80,dueDate:'2027-03-01'}};
let saves=0,renders=0,alerts=[];
const ctx={safe:s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),
 current:()=>x,save:()=>saves++,render:()=>renders++,alert:m=>alerts.push(m),FormData:class{constructor(form){return Object.entries(form)}}};
vm.createContext(ctx);vm.runInContext(core.slice(core.indexOf('const RESULT_TYPES='),core.indexOf('function stageCard(')),ctx);
const before=JSON.stringify(x),html=ctx.objectivePanel(x);
assert.equal(JSON.stringify(x),before,'La lectura no muta los datos');
for(const token of ['hcx-value-constellation','hcx-constellation-symbol--behavior','hcx-constellation-symbol--hypothesis','hcx-constellation-symbol--result','SI → ENTONCES','Generada automáticamente','Última frase visible.','Contexto y evidencia','Registros de operación','Editar comportamiento','Revisa las fechas','01/03/2027','30/03/2027'])assert.ok(html.includes(token),token);
assert.equal((html.match(/hcx-constellation-link--/g)||[]).length,2);
assert.equal((html.match(/>HIPÓTESIS DE VALOR</g)||[]).length,1);
assert.doesNotMatch(html,/>RESULTADOS</);
assert.ok(html.includes(ctx.safe(ctx.resultValueHypothesis(x))));
assert.doesNotMatch(css.match(/\.hcx-hypothesis-action-preview\{[^}]+\}/)[0],/line-clamp|overflow:hidden/);
let global=ctx.resultGlobalPanel(x);
for(const token of ['hcx-result-trajectory','hcx-constellation-symbol--result','0 %','80 %','Fecha meta: 01/03/2027','Editar resultado','Porcentaje de adopción','Porcentaje (%)','M0 20','100 20'])assert.ok(global.includes(token),token);
assert.match(global,/onsubmit="saveGlobalResult\(event\)"/);
assert.match(html,/onsubmit="saveObjectiveBehavior\(event\)"/);
const submit=(data)=>({preventDefault(){},target:data});
for(const [verb,baseline,target] of [['Reducir',80,20],['Mantener',95,95],['Incrementar',0,80]]){
 ctx.saveGlobalResult(submit({...x.globalResult,verb,baseline,target,dueDate:'2027-04-01',scaleMin:1,scaleMax:5}));
 assert.equal(x.globalResult.target,target);
 assert.equal(x.description,ctx.resultValueHypothesis(x));
 assert.ok(ctx.resultGlobalPanel(x).includes('M0 20 C22 20 30 35 50 20 S78 20 100 20'),'Trayectoria neutral para cualquier meta');
 assert.doesNotMatch(ctx.objectivePanel(x),/hcx-hypothesis-date-alert/,'Sin alerta si las fechas son coherentes');
}
assert.equal(x.descriptionBeforeHypothesis,'Descripción anterior');
ctx.saveObjectiveBehavior(submit({...x.objectiveBehavior,action:'Registran la información <prueba>'}));
assert.ok(ctx.resultValueHypothesis(x).includes('registran la información <prueba>'));
assert.match(ctx.objectivePanel(x),/&lt;prueba&gt;/);
assert.equal(x.description,ctx.resultValueHypothesis(x));
assert.equal(saves,4);assert.equal(renders,4);assert.deepEqual(alerts,[]);
ctx.saveGlobalResult(submit({...x.globalResult,verb:'Reducir',baseline:20,target:80}));
assert.equal(saves,4);assert.equal(alerts.length,1);
const pending=ctx.objectivePanel({...x,id:'pending',globalResult:null});
assert.match(pending,/Define el resultado global para construir la hipótesis de valor completa/);
assert.doesNotMatch(pending,/Generada automáticamente|hcx-hypothesis-date-alert/);
assert.match(ctx.resultGlobalPanel({id:'legacy',expected:'Resultado histórico'}),/Resultado histórico/);
assert.match(ctx.objectivePanel({id:'legacy',objective:'Conducta histórica'}),/Conducta histórica/);
console.log('Resultados: constelación, hipótesis automática, alertas, trayectoria neutral y formularios OK.');
