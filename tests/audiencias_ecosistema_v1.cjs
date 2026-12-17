/* HACERLO · Ecosistema de audiencias: representación fiel y navegación existente. */
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const read=p=>fs.readFileSync(p,'utf8');
const project={id:'eco-1',
 audiences:[{id:'a',name:'Líderes',kind:'Grupo',population:'12'},{id:'b',name:'Operaciones',kind:'Grupo',population:'0'},{id:'c',name:'Audiencia sin registro',kind:'Grupo',population:15},{id:'d',name:'Persona anterior',kind:'Persona'}],
 behaviors:[{id:'all',name:'Comportamiento general',scope:'all'},{id:'specific',name:'Aplicar módulo',scope:'specific',audienceIds:['a']}],
 audiencePeople:[{id:'p1',name:'Persona 1',audienceId:'a',additionalAudienceIds:['b','a'],adoptionHistory:[
  {scope:'general',stage:'tries',observedOn:'2026-04-01',recordedAt:'2026-04-01T12:00:00'},
  {scope:'general',stage:'performs',observedOn:'2026-04-02',recordedAt:'2026-04-02T12:00:00'},
  {scope:'behavior',behaviorId:'specific',stage:'sustains',observedOn:'2026-04-02',recordedAt:'2026-04-02T12:00:00'}
 ]},{id:'p2',name:'Persona 2',audienceId:'b',adoptionHistory:[]}]};
let html='',saveCount=0;
const doc={getElementById:()=>null,querySelector:()=>null,querySelectorAll:()=>[]};
const ctx={console,Date,Intl,document:doc,current:()=>project,save:()=>saveCount++,hcxHero:()=>'',scrollY:0,scrollTo(){},
 safe:v=>String(v??'').replace(/[&<>"']/g,s=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[s])),
 render:()=>{html=ctx.audienceManagementPage(project);}};
ctx.window=ctx;vm.createContext(ctx);
vm.runInContext(read('src/core/personas-audiencias.js'),ctx);
vm.runInContext(read('src/modules/diseno/audiencias.js'),ctx);
vm.runInContext(read('src/modules/diseno/audiencias-home.js'),ctx);
const evalIn=code=>vm.runInContext(code,ctx);
const rows=ctx.audEcoModel(project,'__general__');
const by=id=>rows.find(r=>r.id===id);
assert.equal(by('a').population,12);
assert.equal(by('a').assigned,1);
assert.equal(by('a').total,1,'No extrapolar a 12 personas declaradas');
assert.equal(by('a').counts.performs,1,'Usar únicamente el estado más reciente');
assert.equal(by('a').counts.tries,0);
assert.equal(by('b').assigned,2,'Aceptar pertenencia múltiple sin duplicar una persona en un grupo');
assert.equal(by('b').population,2);
assert.equal(by('b').counts.unknown,1);
assert.equal(by('b').counts.performs,1);
assert.equal(by('c').population,15);
assert.equal(by('c').assigned,0);
assert.equal(by('c').total,0,'Sin registros no hay distribución inventada');
assert.equal(by('d').population,1);
const specific=ctx.audEcoModel(project,'specific');
assert.equal(specific[0].counts.sustains,1);
assert.equal(specific[1].applies,false,'No adjudicar adopción de otro grupo por una pertenencia múltiple');
assert.equal(specific[1].total,0);
assert.equal(specific[0].behaviors.length,2);
assert.equal(specific[1].behaviors.length,1);
for(const n of [0,1,2,5,8,9,10,11,20,24,25,36]){
 const data=Array.from({length:n},(_,i)=>({population:i*7,id:String(i)}));
 const layout=ctx.audEcoLayout(data);
 assert.equal(layout.nodes.length,n);
 if(n>0&&n<=10)assert.equal(layout.orbits.length,1,'Hasta diez audiencias orbitan juntas');
 for(const node of layout.nodes){
  assert.ok(node.x-node.radius>=0&&node.y-node.radius>=0);
  assert.ok(node.x+node.radius<=layout.size&&node.y+node.radius+35<=layout.size);
 }
 for(let i=0;i<layout.nodes.length;i++)for(let j=i+1;j<layout.nodes.length;j++){
  const a=layout.nodes[i],b=layout.nodes[j];
  assert.ok(Math.hypot(a.x-b.x,a.y-b.y)>=a.radius+b.radius+10,'Círculos sin solapamiento');
 }
 if(n>1)assert.ok(layout.nodes[0].radius<layout.nodes.at(-1).radius,'Tamaño según población');
}
ctx.render();
assert.equal(evalIn('audienceTab'),'ecosistema');
assert.match(html,/Ecosistema de audiencias/);
assert.equal((html.match(/class="ae-node(?: |")/g)||[]).length,4);
assert.match(html,/Mapa estratégico/);assert.match(html,/Importar Excel/);
assert.match(html,/ae-node-ring-empty/);assert.match(html,/ae-node-segment/);
assert.doesNotMatch(html,/class="ah-audience-card"/,'Eliminar las tarjetas del inicio');
assert.doesNotMatch(html,/id="ah-aud-setup"/,'No desplegar el formulario en el mapa');
ctx.audEcoSelect('a');
assert.match(html,/id="ae-detail"/);
assert.match(html,/Aplicar módulo/);assert.match(html,/Editar audiencia/);
ctx.audEcoScope('specific');
assert.match(html,/No aplica/);
assert.match(html,/Sostiene/);
ctx.audEcoPeople('a');
assert.equal(evalIn('audienceTab'),'registro');
assert.equal(evalIn('audPersonFilters.audienceId'),'a');
assert.equal(evalIn('audBehaviorId'),'specific');
assert.match(html,/id="ah-aud-setup"/);
assert.match(html,/Personas asignadas a audiencias/);
ctx.audHomeTab('ecosistema');
ctx.audEcoAdoption('a');
assert.equal(evalIn('audienceTab'),'mapa');
assert.equal(evalIn('audDistributionView'),'adoption');
assert.match(html,/Adopción por comportamiento/);
ctx.audEcoStrategic();
assert.equal(evalIn('audDistributionView'),'strategic');
assert.match(html,/Distribución de personas/);
ctx.audHomeTab('ecosistema');
ctx.audEcoSearch('sin registro');ctx.render();
assert.equal((html.match(/class="ae-node(?: |")/g)||[]).length,1);
ctx.audEcoClearSearch();
assert.equal((html.match(/class="ae-node(?: |")/g)||[]).length,4);
project.id='eco-2';project.audiences=[];project.audiencePeople=[];project.behaviors=[];
ctx.render();
assert.equal(evalIn('audienceTab'),'ecosistema');
assert.match(html,/Tu ecosistema comienza aquí/);
assert.doesNotMatch(html,/Líderes/,'No conservar datos de otra iniciativa');
assert.equal(saveCount,0,'La visualización no modifica datos ni valoraciones');
console.log('Ecosistema OK: grupos, pertenencias, estados reales, órbitas, ficha y navegación.');
