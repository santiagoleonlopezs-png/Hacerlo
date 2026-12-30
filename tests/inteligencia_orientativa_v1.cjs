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
const scripts=['motor-adaptativo.js','motor-adaptativo-ui.js','aprendizaje-adaptativo.js','aprendizaje-adaptativo-ui.js','exploraciones.js','orientacion.js','integrada.js'];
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
assert.equal(doc.querySelectorAll('[data-intel-question]').length,5);
const layout=()=>doc.querySelector('[data-intel-layout]'),workspace=()=>doc.querySelector('[data-intel-workspace]'),tablist=()=>doc.querySelector('[role="tablist"]');
assert.equal(layout().firstElementChild,tablist(),'Las pestañas se muestran arriba');
assert.equal(tablist().nextElementSibling,workspace(),'El contenido se muestra debajo de las pestañas');
assert.equal(doc.querySelector('[data-intel-expand]'),null,'No existe botón de ampliación');
assert.equal(doc.querySelector('.intel-guide-toolbar'),null,'No hay una segunda barra de navegación');
assert.equal(q('interpretation').getAttribute('aria-selected'),'true');
assert.equal(q('interpretation').tabIndex,0);
const cardContents=[['interpretation','Interpretación con IA','Obtén una lectura integral de tu iniciativa.'],['understand','¿Qué está pasando?','Comprende las señales y barreras del cambio.'],['anticipate','¿Qué podría pasar?','Explora posibles escenarios y resultados.'],['act','¿Qué podemos hacer?','Identifica las intervenciones más pertinentes.'],['learn','¿Qué hemos aprendido?','Descubre qué ajustar a partir de los resultados.']];
for(const [k,title,description] of cardContents){
 const card=q(k),heading=card.querySelector('.intel-guide-question-copy strong'),subtitle=card.querySelector('.intel-guide-question-copy small');
 assert.equal(heading.textContent,title);assert.equal(subtitle.textContent,description);
 assert.equal(card.getAttribute('aria-labelledby'),heading.id);assert.equal(card.getAttribute('aria-describedby'),subtitle.id);
 assert.ok(card.querySelector('.intel-guide-question-icon svg'),'Cada tarjeta conserva su ícono');
}
assert.equal(new Set(cardContents.map(([k])=>q(k).querySelector('svg').innerHTML)).size,5,'Los cinco íconos son diferentes');
assert.equal(p('interpretation').hidden,false,'La interpretación con IA es la vista inicial');
assert.ok(p('interpretation').querySelector('[data-original-ai]'),'Se conserva IA y exportación existentes');
assert.equal(doc.querySelectorAll('[data-original-ai]').length,1,'No se duplica la interpretación');
for(const [k,title] of [['understand','¿Qué está pasando?'],['anticipate','¿Qué podría pasar?'],['act','¿Qué podemos hacer?'],['learn','¿Qué hemos aprendido?']]){
 assert.equal(q(k).querySelector('strong').textContent,title);assert.equal(q(k).getAttribute('aria-selected'),'false');assert.equal(q(k).tabIndex,-1);assert.equal(p(k).hidden,true);assert.ok(workspace().contains(p(k)),'Cada opción se abre en el panel inferior');
 assert.equal(q(k).getAttribute('aria-controls'),p(k).id);assert.equal(p(k).getAttribute('aria-labelledby'),q(k).id);
}
assert.equal(adv().open,false,'El motor científico inicia plegado');
assert.equal(layout().nextElementSibling,adv(),'Las capacidades avanzadas quedan debajo de la vista seleccionada');
assert.equal(adv().querySelector('summary').querySelector('strong').textContent,'Capacidades avanzadas');
assert.equal(adv().querySelector('summary').querySelector('small'),null,'El encabezado plegado solo muestra el nombre');
assert.match(doc.querySelector('.intel-guide-priority').textContent,/Definir línea base/);
assert.equal(doc.querySelector('.intel-guide-priority img'),null,'Los textos de origen se escapan');
assert.equal(doc.querySelectorAll('[data-bia-section]').length,8,'Se conservan las ocho capacidades');
for(const k of ['memory','decisions','experiments','adaptation','training','prediction','causal','optimization'])assert.ok(adv().querySelector('[data-bia-section="'+k+'"]'),k);
q('understand').click();
assert.equal(p('understand').hidden,false);assert.equal(p('act').hidden,true);assert.equal(q('understand').getAttribute('aria-selected'),'true');
assert.equal(p('interpretation').hidden,true);
assert.equal(doc.querySelectorAll('[data-intel-view]:not([hidden])').length,1);
assert.match(p('understand').textContent,/Falta claridad/);
assert.match(p('understand').textContent,/Nodos/,'Se conserva el resumen de fuentes');
render();assert.equal(p('understand').hidden,false,'Se conserva la pestaña activa al regenerar el contenido');
q('understand').focus();q('understand').dispatchEvent(new w.KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true,cancelable:true}));
assert.equal(doc.activeElement,q('anticipate'),'Navegación con teclado');assert.equal(q('anticipate').getAttribute('aria-selected'),'true');
assert.equal(p('understand').hidden,true);assert.equal(p('anticipate').hidden,false);
assert.match(p('anticipate').textContent,/Aún no hay modelos reales entrenados/);
assert.ok(p('anticipate').querySelector('.hexp'));
assert.match(p('anticipate').textContent,/Nueva exploración/);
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
q('act').click();assert.equal(p('act').hidden,false,'Volver a pulsar la opción no deja vacío el panel');
q('interpretation').click();assert.equal(p('interpretation').hidden,false);assert.equal(p('act').hidden,true);assert.ok(p('interpretation').querySelector('[data-original-ai]'));
const source=doc.createElement('div');source.innerHTML=w.intelGuideSourceButton({target:'Inteligencia integrada',source:'Interpretación IA'});p('act').append(source);
q('act').click();source.querySelector('button').click();assert.equal(p('interpretation').hidden,false,'Consultar interpretación abre la vista de IA');
adv().open=false;w.intelGuideAdvancedToggle(adv());render();assert.equal(adv().open,false);
assert.equal(JSON.stringify(x),before,'No se han guardado decisiones ni alterado datos');
assert.equal(mutations,0);
x={id:'fixture-b',name:'Otra iniciativa',behaviors:[],audiences:[],actions:[],indicators:[],experiments:[],observations:[]};
render();
assert.match(doc.querySelector('.intel-guide-priority').textContent,/Sin señales priorizadas todavía/);
assert.equal(adv().open,false);
assert.equal(doc.querySelectorAll('[data-intel-view]:not([hidden])').length,1,'Solo existe una vista activa');
assert.equal(p('interpretation').hidden,false,'Cada iniciativa nueva empieza por la interpretación');
assert.equal(doc.querySelectorAll('[data-bia-section]').length,8);
const html=read('index.html');
assert.ok(html.includes('assets/css/inteligencia-orientativa.css'));
assert.ok(html.indexOf('motor-adaptativo-ui.js')<html.indexOf('inteligencia/orientacion.js'));
assert.ok(html.indexOf('inteligencia/orientacion.js')<html.indexOf('inteligencia/integrada.js'));
x={id:'fixture-c',name:'Otra prueba',behaviors:[],audiences:[],actions:[],indicators:[],experiments:[],observations:[]};
render();q('anticipate').click();p('anticipate').querySelector('button[onclick="explorationMode(\'new\')"]').click();
let ef=p('anticipate').querySelector('form[onsubmit="explorationNew(event)"]');assert.ok(ef);
ef.elements.title.value='¿Cómo responderá el equipo?';ef.dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));
assert.equal(x.explorationsV1.length,1);assert.equal(p('anticipate').hidden,false);assert.match(p('anticipate').textContent,/Cómo responderá el equipo/);
assert.equal(doc.querySelectorAll('[data-intel-question]').length,5);assert.equal(doc.querySelectorAll('[data-bia-section]').length,8);
const lab=()=>p('anticipate').querySelector('.hexp-lab'),node=key=>lab().querySelector('[data-exploration-node="'+key+'"]');
assert.match(lab().querySelector('h2').textContent,/Laboratorio de exploración/);
assert.equal(lab().querySelectorAll('[data-exploration-node]').length,7);
assert.equal(node('modeled').classList.contains('is-lit'),false);
assert.equal(node('observed').classList.contains('is-lit'),false);
const priorData=JSON.stringify(x),priorWrites=mutations;
node('simulation').click();assert.match(lab().querySelector('.hexp-workbench').textContent,/Simular escenario/);
node('observation').click();assert.match(lab().querySelector('.hexp-workbench').textContent,/Planear observación/);
node('experiment').click();assert.match(lab().querySelector('.hexp-workbench').textContent,/Diseñar prueba con comparador/);
lab().querySelector('[aria-label="Acercar lienzo"]').click();assert.equal(lab().querySelector('[data-exploration-zoom]').textContent,'115%');
lab().querySelector('[data-exploration-expand]').click();assert.ok(lab().classList.contains('is-expanded'));
lab().dispatchEvent(new w.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));assert.equal(lab().classList.contains('is-expanded'),false);
assert.equal(JSON.stringify(x),priorData,'El lienzo no crea pruebas ni resultados al navegar');assert.equal(mutations,priorWrites);
node('learning').click();assert.match(lab().querySelector('.hexp-workbench').textContent,/No se ha registrado una revisión/);
dom.window.close();
console.log('Inteligencia orientativa: cinco tarjetas superiores con íconos y subtítulos, interpretación inicial, panel a todo el ancho, navegación por teclado, ocho capacidades plegadas, formularios, aislamiento y estados vacíos OK.');
