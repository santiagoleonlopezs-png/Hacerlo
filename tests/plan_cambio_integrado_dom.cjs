/* Regression: the presentation is additive, isolated and loaded on demand. No production records. */
const {JSDOM}=require('jsdom'),fs=require('node:fs'),assert=require('node:assert/strict');
const dom=new JSDOM('<!doctype html><div id="app"></div>',{runScripts:'dangerously',url:'https://fixture.invalid/'}),w=dom.window,d=w.document;
const fixture={id:1,name:'Iniciativa de prueba',audiences:[{id:'a1',name:'Operaciones'},{id:'a2',name:'Líderes'}],behaviors:[{id:'b1',name:'Registrar eventos'}],audienceGroupsV1:[{id:'g1',name:'Grupo uno',audienceId:'a1',personIds:[]},{id:'g2',name:'Grupo dos',audienceId:'a2',personIds:[]}],actions:[
 {name:'Práctica',dimension:'Aprendizaje',status:'Pendiente',audienceIds:['a1'],audienceGroupIds:['g1'],behaviorIds:['b1'],start:'2026-12-02',end:'2026-12-08'},
 {name:'Comunicar',dimension:'Entendimiento',status:'En ejecución',audienceIds:['a2'],audienceGroupIds:['g2'],start:'2026-12-09',end:'2026-12-15'},
 {name:'Acción general',dimension:'Habilitación',status:'Completada',start:'2026-12-16',end:'2026-12-20'}
],indicators:[]};
let saves=0;const errors=[];
w.current=()=>fixture;w.db={initiatives:[fixture],selected:fixture.id};w.dims=['Entendimiento','Disposición','Aprendizaje','Habilitación','Apropiación','Institucionalización'];
w.safe=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
w.hcxHero=title=>'<h1>'+title+'</h1>';w.actionLinksEditor=()=>'';w.actionMechanismsEditor=()=>'';w.save=()=>saves++;w.addEventListener('error',e=>errors.push(e.error));w.fetch=()=>{throw Error('No network in UI tests');};
function load(code){const el=d.createElement('script');el.textContent=code;d.body.append(el);}
for(const path of ['src/core/personas-audiencias.js','src/modules/medicion/paneles.js','src/modules/implementacion/filtros-intervenciones.js','src/core/acciones-tiempo.js','src/modules/implementacion/plan-ejecutivo.js','src/modules/implementacion/plan-narrativa.js'])load(fs.readFileSync(path,'utf8'));
// Execute the actual Plan de cambio render branch, not a recreation of the page.
const appBranch=fs.readFileSync('src/core/app.js','utf8').split('\n').find(l=>l.startsWith("if(page==='Intervenciones'){"));
assert.ok(appBranch);
load("function render(){const x=current(),a=document.getElementById('app'),page='Intervenciones';"+appBranch+"}");
const original=JSON.stringify(fixture);
const q=s=>d.querySelector(s),qa=s=>[...d.querySelectorAll(s)];
const groupSelect=()=>q('[data-iv-filter="groupFilter"]');
const open=(el)=>{el.open=true;el.dispatchEvent(new w.Event('toggle'));};
const expectedSections=['Acciones en el tiempo','Plan de cambio por dimensiones','Presentación del plan'];
const sectionLabels=()=>qa('#app .at-panel>summary strong').map(el=>el.textContent);
w.render();
assert.deepEqual(sectionLabels(),expectedSections);
assert.deepEqual(qa('[data-iv-filter]').map(el=>el.dataset.ivFilter),['audience','behavior','dimension','groupFilter']);
assert.equal(qa('.kanban .task').length,3);
assert.equal(q('#plan-presentation-panel').open,false);
assert.equal(q('[data-plan-preview]').innerHTML,'','Presentation not generated until opened');
open(q('.iv-filters'));open(q('#iv-board .at-panel:not(.at-change-plan)'));open(q('.at-change-plan'));
assert.deepEqual(qa('.iv-group-tabs button').map(el=>el.textContent),['Dimensión','Audiencia','Comportamiento','Grupo de audiencia']);
assert.equal(qa('.at-gantt-row').length,3);
q('[data-at-tab="calendar"]').click();assert.ok(q('.at-grid'));assert.ok(q('.at-day'));assert.equal(q('[data-at-tab="calendar"]').getAttribute('aria-pressed'),'true');
qa('.iv-group-tabs button').at(-1).click();
assert.match(q('.at-change-plan summary').textContent,/grupos de audiencia/);
assert.ok(q('.at-change-plan').open);assert.ok(q('#iv-board .at-panel:not(.at-change-plan)').open);
groupSelect().value='g1';groupSelect().dispatchEvent(new w.Event('change',{bubbles:true}));
assert.equal(qa('.kanban .task').length,1);
assert.equal(q('.task-title').textContent,'Práctica');
assert.equal(qa('.at-plan-column').length,1);
assert.match(q('.at-plan-column').textContent,/Grupo uno/);
assert.ok(q('.at-grid'));assert.ok(q('.at-change-plan').open);
q('[data-at-tab="gantt"]').click();
assert.equal(qa('.at-gantt-row').length,1);
w.ivResetFilters();assert.equal(qa('.kanban .task').length,3);assert.equal(qa('.at-gantt-row').length,3);
open(q('#plan-presentation-panel'));
assert.ok(q('.plan-exec-actions'));assert.ok(qa('.plan-thumb').length>0);
assert.equal(q('#iv-board').nextElementSibling.id,'plan-presentation-panel');
assert.equal(qa('.kanban .task').length,3);
w.render();assert.ok(q('.at-change-plan').open);assert.ok(q('#iv-board .at-panel:not(.at-change-plan)').open);assert.ok(q('#plan-presentation-panel').open);
const makeSlides=w.planExecMakeSlides;w.planExecMakeSlides=()=>{throw Error('Simulated failure in slide preview');};
w.render();
assert.equal(qa('.kanban .task').length,3);assert.equal(qa('.at-gantt-row').length,3);
assert.ok(q('.iv-filters'));assert.match(q('#plan-presentation-panel').textContent,/Tu plan de cambio y sus acciones siguen disponibles/);
w.planExecMakeSlides=makeSlides;q('#plan-presentation-panel button').click();assert.ok(q('.plan-exec-actions'));
assert.equal(saves,0);assert.equal(JSON.stringify(fixture),original,'Explorar, filtrar y presentar no escribe datos');
assert.equal(errors.length,0,errors.map(String).join('\n'));w.close();
console.log('Plan de cambio DOM OK: filtros originales + grupos, tablero, Gantt, calendario, agrupaciones y presentación independiente.');
