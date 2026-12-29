/* HACERLO: prueba DOM de la nueva vista orientativa, con el motor real y sin llamadas externas. */
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {JSDOM}=require('jsdom');
const read=p=>fs.readFileSync(p,'utf8');
const dom=new JSDOM('<!doctype html><html><body><main><div id="app"></div></main></body></html>',{runScripts:'dangerously',url:'https://app.hacerlofc.test'});
const w=dom.window,context=dom.getInternalVMContext(),doc=w.document,app=doc.getElementById('app');
const safe=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let x={id:'fixture-a',name:'Iniciativa de prueba',behaviors:[{id:'b',name:'Reportar',scope:'specific',audienceIds:['u']}],
 audiences:[{id:'u',name:'Equipo'}],nodes:[{id:'n'}],edges:[],systemVariables:[{name:'Variable'}],systemLinks:[],
 actions:[{id:'a',name:'Acompañamiento',behaviorIds:['b'],audienceIds:['u'],status:'Completada'}],
 indicators:[{id:'i',name:'Oportunidad',unit:'Porcentaje (%)',behaviorIds:['b'],baseline:20,target:80},
 {id:'j',name:'<img src=x onerror=alert(1)>',behaviorIds:['b'],unit:'%'}],
 experiments:[],observations:[],diagnosisFindings:[{id:'f',role:'Barrera',text:'Falta claridad',behaviorIds:['b']}]};
let navigated=[],mutations=0;
Object.assign(w,{safe,current:()=>x,normalizedStatus:s=>s,audQuadrant:()=>null,go:p=>navigated.push(p),
 save:()=>mutations++,hcxHero:(name,x)=>'<header class="hcx-hero"><h1>'+safe(name)+'</h1><p>'+safe(x.name)+'</p></header>',
 integratedAIBlock:()=>'<section data-original-ai><button onclick="runIntegratedAI()">Interpretar iniciativa con IA</button><button>Descargar informe</button></section>',
 labBridgeIntegratedPanel:()=>'<section data-original-lab>Experiencias sugeridas</section>'});
const scripts=['motor-adaptativo.js','motor-adaptativo-ui.js','aprendizaje-adaptativo.js','aprendizaje-adaptativo-ui.js','orientacion.js','integrada.js'];
for(const f of scripts)vm.runInContext(read('src/modules/inteligencia/'+f),context);
const B=vm.runInContext('BIA',context);
const exp=B.create(x,{name:'Enero',assumption:'Practicar',behaviorId:'b',audienceId:'u',actionId:'a',indicatorId:'i',start:'2026-01-01',end:'2026-01-15',direction:'increase',expected:60},()=> 'e','2025-12-31T00:00:00Z');
B.observe(x,{experimentId:exp.id,baseline:20,baselineDate:'2025-12-31',observed:65,observedDate:'2026-01-15',source:'Informe de equipo',learning:'Consolidar la práctica'},()=> 'o','2026-01-16T00:00:00Z');
function render(){app.innerHTML=w.intelligencePage(x)}
w.render=render;
const before=JSON.stringify(x);render();
const q=k=>doc.querySelector('[data-intel-question="'+k+'"]'),p=k=>doc.querySelector('[data-intel-view="'+k+'"]'),adv=()=>doc.querySelector('[data-intel-advanced]');
assert.equal(JSON.stringify(x),before,'La visualización no modifica la iniciativa');
assert.equal(mutations,0);
assert.equal(doc.querySelectorAll('[data-intel-question]').length,4);
for(const [k,title] of [['understand','¿Qué está pasando?'],['anticipate','¿Qué podría pasar?'],['act','¿Qué podemos hacer?'],['learn','¿Qué hemos aprendido?']]){
 assert.ok(q(k).textContent.includes(title));assert.equal(q(k).getAttribute('aria-expanded'),'false');assert.equal(p(k).hidden,true);
}
assert.equal(adv().open,false,'El motor científico inicia plegado');
assert.match(doc.querySelector('.intel-guide-priority').textContent,/Definir línea base/);
assert.equal(doc.querySelector('.intel-guide-priority img'),null,'Los textos de origen se escapan');
assert.equal(doc.querySelectorAll('[data-bia-section]').length,8,'Se conservan las ocho capacidades');
for(const k of ['memory','decisions','experiments','adaptation','training','prediction','causal','optimization'])assert.ok(adv().querySelector('[data-bia-section="'+k+'"]'),k);
q('understand').click();
assert.equal(p('understand').hidden,false);assert.equal(p('act').hidden,true);assert.equal(q('understand').getAttribute('aria-expanded'),'true');
assert.ok(p('understand').querySelector('[data-original-ai]'),'Se conserva IA y exportación existentes');
assert.match(p('understand').textContent,/Falta claridad/);
assert.match(p('understand').textContent,/Nodos/,'Se conserva el resumen de fuentes');
q('anticipate').click();
assert.equal(p('understand').hidden,true);assert.equal(p('anticipate').hidden,false);
assert.match(p('anticipate').textContent,/Aún no hay modelos reales entrenados/);
p('anticipate').querySelector('[data-intel-open="experiments"]').click();
assert.equal(adv().open,true);assert.equal(adv().querySelector('[data-bia-section="experiments"]').open,true);
assert.equal(adv().querySelector('[data-bia-section="memory"]').open,false);
const form=doc.querySelector('#bia-experiment-form');form.elements.name.value='Borrador sin guardar';
q('learn').click();
assert.equal(p('learn').hidden,false);assert.equal(p('anticipate').hidden,true);
assert.equal(form.elements.name.value,'Borrador sin guardar','Cambiar de pregunta no reconstruye formularios');
assert.match(p('learn').textContent,/Consolidar la práctica/);
p('learn').querySelector('[onclick="go(\'Analítica\')"]').click();
assert.equal(navigated.at(-1),'Analítica');
q('act').click();assert.equal(p('act').hidden,false);
assert.ok(p('act').querySelector('[data-original-lab]'),'Se conserva vínculo del laboratorio');
assert.match(p('act').textContent,/Definir línea base/);
render();
assert.equal(p('act').hidden,false,'La pregunta permanece tras render del motor');
assert.equal(adv().open,true,'El acceso avanzado permanece abierto tras guardar o render');
assert.equal(adv().querySelector('[data-bia-section="experiments"]').open,true);
q('act').click();assert.equal(p('act').hidden,true,'Se puede cerrar el detalle');
adv().open=false;w.intelGuideAdvancedToggle(adv());render();assert.equal(adv().open,false);
assert.equal(JSON.stringify(x),before,'No se han guardado decisiones ni alterado datos');
assert.equal(mutations,0);
x={id:'fixture-b',name:'Otra iniciativa',behaviors:[],audiences:[],actions:[],indicators:[],experiments:[],observations:[]};
render();
assert.match(doc.querySelector('.intel-guide-priority').textContent,/Sin señales priorizadas todavía/);
assert.equal(adv().open,false);
assert.equal(doc.querySelectorAll('[data-intel-view]:not([hidden])').length,0,'La selección no se filtra entre iniciativas');
assert.equal(doc.querySelectorAll('[data-bia-section]').length,8);
const html=read('index.html');
assert.ok(html.includes('assets/css/inteligencia-orientativa.css'));
assert.ok(html.indexOf('motor-adaptativo-ui.js')<html.indexOf('inteligencia/orientacion.js'));
assert.ok(html.indexOf('inteligencia/orientacion.js')<html.indexOf('inteligencia/integrada.js'));
dom.window.close();
console.log('Inteligencia orientativa: cuatro preguntas, ocho capacidades, datos reales, navegación, formularios, aislamiento y estados vacíos OK.');
