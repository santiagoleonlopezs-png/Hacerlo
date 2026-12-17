/* Pruebas integradas de Acciones en el tiempo: portafolio y proyecto, dos vistas. */
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const code=fs.readFileSync('src/core/acciones-tiempo.js','utf8');
const app=fs.readFileSync('src/core/app.js','utf8'),home=fs.readFileSync('src/core/centro-inteligencia.js','utf8'),index=fs.readFileSync('index.html','utf8');
const initiatives=[
 {id:11,name:'Proyecto A',actions:[
  {name:'Preparar',start:'2026-11-02',end:'2026-11-09',status:'En ejecución',owner:'Ana'},
  {name:'Lanzamiento',start:'2026-11-12',end:'2026-11-12',status:'Pendiente'},
  {name:'Sin fecha',status:'Pendiente'}]},
 {id:22,name:'Proyecto B',actions:[
  {name:'Formar',start:'2026-11-03',end:'2026-11-15',status:'Pendiente',owner:'Luis'},
  {name:'Solo cierre',end:'2026-11-18',status:'Completada'}]}
];
const db={initiatives,selected:11};let page='',saves=0;
const ctx={db,console,Date,document:{getElementById:()=>null},save:()=>{saves++},go:v=>{page=v},current:()=>initiatives.find(i=>i.id===db.selected),
 safe:v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))};
vm.createContext(ctx);vm.runInContext(code,ctx);
assert.equal(ctx.atRows('all').length,4,'Sin fecha se omite');
assert.equal(ctx.atRows('initiative').length,2,'El proyecto solo consulta sus acciones');
assert.match(ctx.atGantt('all'),/Proyecto B/);
assert.match(ctx.atGantt('all'),/at-scale/);
assert.match(ctx.atGantt('all'),/data-at-index="0"/);
assert.match(ctx.atGantt('all'),/Inicio sin registrar/);
assert.doesNotMatch(ctx.atGantt('initiative'),/Proyecto B/);
assert.match(ctx.atPanel('all'),/Todas las iniciativas/);
assert.match(ctx.atPanel('initiative'),/Iniciativa seleccionada/);
assert.match(ctx.atPanel('all'),/data-at-tab="gantt" class="active"/,'Gantt seleccionado al inicio');
assert.match(ctx.atPanel('all'),/^<details/,'Desplegable cerrado por defecto');
assert.match(ctx.atPanel('all'),/Gantt/);assert.match(ctx.atPanel('all'),/Calendario/);
ctx.atView('all','calendar');
assert.match(ctx.atPanel('all'),/data-at-tab="calendar" class="active"/);
// The fixtures belong to November; the test must not depend on the month it runs.
vm.runInContext("atState.all.month='2026-11'",ctx);
ctx.atPick('all','2026-11-03');
const c=ctx.atCalendar('all');
assert.match(c,/Preparar/);assert.match(c,/Formar/);
assert.match(c,/Proyecto A/);assert.match(c,/Proyecto B/);
assert.match(c,/at-start/);
ctx.atMove('all',1);assert.equal(vm.runInContext('atState.all',ctx).month,'2026-12');
ctx.atToday('all');assert.equal(vm.runInContext('atState.all',ctx).day,null);
ctx.atOpen('22');assert.equal(db.selected,22);assert.equal(page,'Intervenciones');assert.equal(saves,0,'Consultar una acción no debe guardar datos');
assert.equal(ctx.atRows('initiative').length,2);
assert.match(index,/acciones-tiempo\.js/);
assert.match(index,/acciones-tiempo\.css/);
assert.match(home,/atPanel\('all'\)/);
assert.match(app,/atPanel\('initiative'\)/);
assert.match(app,/if\(page==='Intervenciones'\)/);
console.log('Acciones en el tiempo OK: portafolio, iniciativa, Gantt, calendario, navegación y estados.');

// Plan de cambio: las dimensiones conservan su orden, pero la lista usa todo
// el ancho. Cambiar grupo, consultar todo o filtrar nunca guarda una acción.
vm.runInContext("const dims=['Entendimiento','Disposición','Aprendizaje','Habilitación','Apropiación','Institucionalización']",ctx);
const css=fs.readFileSync('assets/css/acciones-tiempo.css','utf8');
const originalActions=JSON.stringify(initiatives);
const project=initiatives[0];
project.actions=[
 {name:'Comunicación inicial y contexto para todos los colaboradores',dimension:'Entendimiento',status:'En ejecución'},
 {name:'Acompañamiento a líderes',dimension:'entendimiento',status:'Completada'},
 {name:'Medir nuevos hábitos y establecer institucionalización en equipos con nombres extensos',dimension:'Institucionalización',status:'Pendiente'},
 {name:'Intervención sin clasificar',status:'Pendiente'},
 {name:'<Acción histórica>',dimension:'Otra dimensión',status:'Completado'}
];
db.selected=11;
let model=ctx.atPlanModel(project);
assert.equal(model.groups.length,8,'Se conservan las seis dimensiones y los grupos adicionales');
assert.equal(model.groups[0].dimension,'Entendimiento');
assert.equal(model.groups[0].rows.length,2,'Se normalizan tildes y mayúsculas');
assert.equal(model.groups[0].counts.running,1);
assert.equal(model.groups[0].counts.done,1);
assert.equal(model.selected.id,'Entendimiento');
let panelHTML=ctx.atChangePlanPanel(project);
assert.match(panelHTML,/Institucionalización/);
assert.match(panelHTML,/Ver todas las acciones/);
assert.match(panelHTML,/Comunicación inicial y contexto/);
assert.doesNotMatch(panelHTML,/Medir nuevos hábitos/,'No apila las acciones de las seis dimensiones en columnas estrechas');
const fakeClass=()=>({toggle(){}});
const makeGroup=(id,all=false)=>({dataset:all?{atPlanAll:'true'}:{atPlanGroup:id},classList:fakeClass(),setAttribute(k,v){this[k]=v;},closest(){return panel;}});
const detail={innerHTML:''};
const first=makeGroup('Entendimiento'),last=makeGroup('Institucionalización'),all=makeGroup('',true);
const panel={dataset:{atFiltered:'false',atPlanInitiative:'11'},querySelectorAll(){return [first,last,all]},querySelector(){return detail}};
const before=JSON.stringify(project.actions),beforeSaves=saves;
ctx.atPlanPick(last);
assert.match(detail.innerHTML,/Medir nuevos hábitos/);
assert.match(detail.innerHTML,/data-at-index="2"/);
assert.doesNotMatch(detail.innerHTML,/Acompañamiento a líderes/);
assert.equal(last['aria-pressed'],'true');
assert.equal(first['aria-pressed'],'false');
assert.match(ctx.atChangePlanPanel(project),/Medir nuevos hábitos/,'Se conserva grupo al remontar el panel');
ctx.atPlanPick(all);
assert.match(detail.innerHTML,/Acompañamiento a líderes/);
assert.match(detail.innerHTML,/Medir nuevos hábitos/);
assert.match(detail.innerHTML,/Intervención sin clasificar/);
assert.match(detail.innerHTML,/&lt;Acción histórica&gt;/);
assert.equal(all['aria-pressed'],'true');
assert.equal(JSON.stringify(project.actions),before);
assert.equal(saves,beforeSaves);
assert.match(css,/repeat\(auto-fit,minmax\(min\(100%,230px\),1fr\)\)/);
assert.match(css,/@container at-plan \(max-width:430px\)/);
assert.doesNotMatch(css,/--at-plan-columns/);
assert.match(css,/grid-template-columns:minmax\(0,1fr\) auto 14px/);
console.log('Plan por dimensiones OK: grupos completos, lista amplia, estados, selección, vista global y navegación sin modificar datos.');
