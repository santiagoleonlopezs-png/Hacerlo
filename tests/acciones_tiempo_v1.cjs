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

// Plan de cambio: todas las dimensiones y sus acciones, en columnas compactas.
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
let panelHTML=ctx.atChangePlanPanel(project);
assert.match(panelHTML,/Institucionalización/);
assert.match(panelHTML,/Comunicación inicial y contexto/);
assert.match(panelHTML,/Medir nuevos hábitos/);
assert.match(panelHTML,/Acompañamiento a líderes/);
assert.match(panelHTML,/Intervención sin clasificar/);
assert.match(panelHTML,/&lt;Acción histórica&gt;/);
assert.match(panelHTML,/data-at-index="2"/);
assert.equal((panelHTML.match(/class="at-plan-column"/g)||[]).length,8,'Cada dimensión está visible, incluidas las vacías y adicionales');
assert.equal((panelHTML.match(/class="at-plan-action"/g)||[]).length,5,'Todas las acciones visibles exactamente una vez');
assert.doesNotMatch(panelHTML,/Ver todas las acciones|at-plan-detail|onclick="atPlanPick/);
assert.equal(saves,0,'La vista no modifica datos');
assert.match(css,/repeat\(6,minmax\(0,1fr\)\)/);
assert.match(css,/repeat\(3,minmax\(0,1fr\)\)/);
assert.match(css,/repeat\(2,minmax\(0,1fr\)\)/);
console.log('Plan por dimensiones OK: columnas simultáneas, acciones completas, estados y adaptación por ancho.');
