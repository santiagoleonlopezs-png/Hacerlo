const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),crypto=require('node:crypto');
const x={id:'init',audiences:[{id:'a',name:'Líderes'},{id:'b',name:'Operaciones'},{id:'c',name:'Comercial'}],behaviors:[{id:'one',name:'Registrar'},{id:'two',name:'Acompañar'}],learningDesignV1:[
 {id:'d1',audienceIds:['a','b'],behaviorId:'one',topics:['Introducción','Entrenar uso','Verificar datos']},
 {id:'d2',audienceId:'c',behaviorId:'two',topics:['introducción','Conversación','Verificar datos']},
 {id:'d3',audienceIds:['__transversal__'],behaviorId:'__transversal__',topics:['Cierre']}
],actions:[{name:'Actividad original',designOrigin:{kind:'learning',id:'d1'},learningDesign:{topic:'Introducción',format:'Práctica'}}]};
let saved=0,rendered=0;
const ctx={console,crypto,Date,current:()=>x,save:()=>saved++,render:()=>rendered++,safe:v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),hcxHero:t=>'<h1>'+t+'</h1>',document:{querySelector:()=>null},alert:m=>{throw Error(m)},hcxPrepareNavigation:()=>true,go:()=>{},labAdaptiveGet:()=>({})};
vm.createContext(ctx);
for(const p of ['src/modules/diseno/disenos-activacion.js','src/modules/diseno/malla-curricular.js','src/modules/analisis/grafos.js'])vm.runInContext(fs.readFileSync(p,'utf8'),ctx);
let a=ctx.lcModel(x,'audience'),b=ctx.lcModel(x,'behavior');
assert.equal(a.count,3);assert.equal(a.routes.length,3);assert.equal(b.routes.length,2);
assert.equal(a.nodes.length,5);assert.equal(a.nodes.find(n=>n.title==='Introducción').routes.length,3);
assert.equal(b.nodes.find(n=>n.title==='Introducción').routes.length,2);
assert.equal(a.nodes.find(n=>n.title==='Cierre').routes.length,3);
const old=JSON.stringify(x.learningDesignV1),oldActions=JSON.stringify(x.actions);
const intro=a.nodes.find(n=>n.title==='Introducción');ctx.lcRelocate(x,intro,5);
assert.equal(ctx.lcModel(x,'behavior').count,5);
assert.equal(ctx.lcModel(x,'behavior').nodes.find(n=>n.title==='Introducción').moment,5);
assert.equal(JSON.stringify(x.learningDesignV1),old);assert.equal(JSON.stringify(x.actions),oldActions);
assert.equal(saved,1);
ctx.lcUpdatePlacement(x,intro.refs[1].ref,{separate:true,method:'Metodología propia',evidence:'Caso'});
a=ctx.lcModel(x,'audience');assert.equal(a.nodes.filter(n=>n.moment===5).length,2);
ctx.lcUpdatePlacement(x,intro.refs[1].ref,{separate:false});assert.equal(ctx.lcModel(x,'audience').nodes.filter(n=>n.moment===5).length,1);
ctx.lcSaveMoment({preventDefault(){},target:{elements:{name:{value:'Práctica real'}}}},5);
assert.equal(ctx.lcMomentName(x,5),'Práctica real');
ctx.lcAddMoment();assert.equal(ctx.lcModel(x,'audience').count,6);assert.equal(ctx.lcMomentName(x,6),'');
ctx.lcRemoveMoment(6);assert.equal(ctx.lcModel(x,'audience').count,5);
const before=JSON.stringify(x.learningCurriculumV1);ctx.lcModel(x);assert.equal(JSON.stringify(x.learningCurriculumV1),before);
x.audiences.push({id:'d',name:'Nuevos'});assert.equal(ctx.lcModel(x,'audience').nodes.find(n=>n.title==='Cierre').routes.length,4);
x.behaviors.push({id:'three',name:'Nuevo comportamiento'});assert.equal(ctx.lcModel(x,'behavior').nodes.find(n=>n.title==='Cierre').routes.length,3);
for(const view of ['audience','behavior'])for(const direction of ['horizontal','vertical']){
 const model=ctx.lcModel(x,view),layout=ctx.lcLayout(model,direction);
 assert.equal(layout.nodes.length,model.nodes.length);
 for(const n of layout.nodes){
  assert.ok(n.x-n.w/2>=0&&n.y-n.h/2>=0&&n.x+n.w/2<=layout.width&&n.y+n.h/2<=layout.height);
  for(const other of layout.nodes.filter(v=>v!==n))assert.ok(Math.abs(n.x-other.x)>=(n.w+other.w)/2||Math.abs(n.y-other.y)>=(n.h+other.h)/2,'Los temas no deben superponerse');
 }
 assert.ok(ctx.lcPath(layout).every(p=>!p.d.includes('NaN')));
}
const s=ctx.lcState(x);s.node=intro.refs[0].ref;s.moment=null;
let markup=ctx.ddDesignPage(x,'learning');
for(const label of ['Líneas de aprendizaje','Por audiencia','Por comportamiento','Momento 5','Práctica real','data-lc-node','Mover al momento','Diseño instruccional','Gestionar diseños','Practicar con IA','Actividad original'])assert.ok(markup.includes(label),label);
assert.doesNotMatch(markup,/Kolb|Experimentación|Conceptualización|Trenes de formación/);
assert.match(ctx.ddActionUI(x,'learning',x.learningDesignV1[0],0,'Introducción',{method:'Método libre',evidence:'Evidencia libre'}),/value="Método libre"/);
assert.doesNotMatch(ctx.ddActionUI(x,'learning',x.learningDesignV1[0],0,'Entrenar uso'),/Actividad original/);
// Guía del tema: libre, ordenada, duración opcional y copia independiente por sesión.
const plan=ctx.ddInstructionPlan({objective:'Aplicar el proceso',steps:[{title:'Demostración',activity:'Explorar el caso',minutes:'15',resources:'Guía'},{title:'Práctica',activity:'Resolver en equipo',minutes:'30'},{title:'Cierre',activity:'Retroalimentar'},{title:'',activity:'',minutes:''}]});
assert.equal(plan.steps.length,3);assert.equal(plan.steps[2].minutes,null);assert.equal(ctx.ddInstructionSummary(plan),'3 pasos · 45 min asignados');
assert.throws(()=>ctx.ddInstructionPlan({steps:[{title:'Error',minutes:'-3'}]}),/duración/);
assert.equal(ctx.ddInstructionPlan({steps:[{minutes:'10'}]}).steps[0].minutes,10,'Se puede completar un paso en cualquier orden');
assert.match(ctx.ddInstructionFields({steps:[{title:'<img src=x>',activity:'<script>texto</script>'}]}),/&lt;img src=x&gt;/);
assert.doesNotMatch(ctx.ddInstructionFields({steps:[{title:'<img src=x>',activity:'<script>texto</script>'}]}),/<img|<script>/);
const guideRef=ctx.lcRef(x.learningDesignV1[0],'Entrenar uso');ctx.lcUpdatePlacement(x,guideRef,{method:'Metodología de la empresa',evidence:'Demostración',instructionalDesignV1:plan});
assert.doesNotThrow(()=>ctx.ddMakeRecord(x,'learning',{audienceIds:['a','b'],behaviorId:'one',topics:'Introducción\nVerificar datos'},x.learningDesignV1[0]));assert.equal(ctx.lcPlace(x,guideRef).instructionalDesignV1.steps.length,3,'Guías previas se preservan en los datos');
const first=ctx.ddBuildAction(x,'learning',x.learningDesignV1[0],{name:'Sesión 1',learningTopic:'Entrenar uso'}),second=ctx.ddBuildAction(x,'learning',x.learningDesignV1[0],{name:'Sesión 2',learningTopic:'Entrenar uso',format:'Otro método'});
assert.equal(first.learningDesign.format,'Metodología de la empresa');assert.equal(second.learningDesign.format,'Otro método');assert.equal(first.measurement,'Demostración');
assert.equal(first.learningDesign.instructionalDesignV1.steps.length,3);first.learningDesign.instructionalDesignV1.steps[0].title='Adaptado';
assert.equal(second.learningDesign.instructionalDesignV1.steps[0].title,'Demostración');assert.equal(ctx.lcPlace(x,guideRef).instructionalDesignV1.steps[0].title,'Demostración');
x.actions.push(first,second);s.node=guideRef;
assert.match(ctx.ddDesignPage(x,'learning'),/Diseño instruccional \(opcional\)/);assert.match(ctx.ddDesignPage(x,'learning'),/3 pasos · 45 min asignados/);assert.doesNotMatch(ctx.ddDesignPage(x,'learning'),/lc-instruction|dd-instruction-session/);
const nameOnly=ctx.ddBuildAction(x,'learning',x.learningDesignV1[0],{name:'Pendiente de diseñar'});assert.equal(nameOnly.learningDesign.topic,'');assert.equal(nameOnly.status,'Pendiente');assert.equal(nameOnly.name,'Pendiente de diseñar');
const noTopics={...x.learningDesignV1[0],id:'no-topics',topics:[]};assert.match(ctx.ddActionUI(x,'learning',noTopics,0),/Crear actividad de aprendizaje/);assert.doesNotThrow(()=>ctx.ddBuildAction(x,'learning',noTopics,{name:'Solo nombre'}));
const required=Array.from(ctx.ddLearningActionForm(x,x.learningDesignV1[0],0,'Entrenar uso').matchAll(/<[^>]*\brequired\b[^>]*>/g),v=>v[0]);assert.equal(required.length,1);assert.match(required[0],/name="name"/);
ctx.lcRelocate(x,ctx.lcModel(x,'audience').nodes.find(n=>n.refs.some(o=>o.ref===guideRef)),2===ctx.lcPlace(x,guideRef).moment?3:4);
assert.equal(ctx.lcPlace(x,guideRef).instructionalDesignV1.steps.length,3,'Mover el tema conserva su guía');
assert.equal(ctx.lcPlace(x,intro.refs[1].ref).instructionalDesignV1,undefined,'Los diseños compartidos no se mezclan');

assert.throws(()=>ctx.ddMakeRecord(x,'learning',{audienceIds:['a','b'],behaviorId:'one',topics:'Entrenar uso'},x.learningDesignV1[0]),/Conserva los temas/);
assert.equal(ctx.lcState({...x,id:'otra'}).node,null);
assert.equal(ctx.graphClampPosition({x:-900,y:8500}).x,-900);
const gv=ctx.graphFitView([{graphPosition:{x:-900,y:8500}}]);
assert.ok(gv[0]<-900&&gv[1]+gv[3]>8500);
console.log('Malla curricular: secuencia, traslado, cruces y separación, momentos libres, transversal, dos vistas, geometría, acciones originales y grafo ampliado OK.');

const multiProject={id:'multi',audiences:[{id:'a',name:'Equipo'}],behaviors:[{id:'one',name:'Uno'},{id:'two',name:'Dos'},{id:'three',name:'Tres'}],actions:[],learningDesignV1:[{id:'r',audienceIds:['a'],behaviorId:'one',behaviorIds:['one','three'],topics:['Tema común']}]};
const multiModel=ctx.lcModel(multiProject,'behavior');
assert.equal(multiModel.nodes.length,1);assert.deepEqual(Array.from(multiModel.nodes[0].routes),['one','three']);
assert.equal(multiModel.routes.length,2);assert.equal(ctx.lcModel(multiProject,'audience').nodes.length,1);
multiProject.behaviors.push({id:'four',name:'Cuatro'});
assert.equal(ctx.lcModel(multiProject,'behavior').routes.length,2,'El vínculo explícito no se amplía sin selección');
multiProject.learningDesignV1[0].behaviorIds=['__transversal__'];
assert.equal(ctx.lcModel(multiProject,'behavior').routes.length,4,'Transversal incluye cambios futuros');
console.log('Malla por múltiples comportamientos: una estación compartida, líneas explícitas y futuras OK.');

// El editor general del enfoque proporciona acceso directo a sus diseños de acción.
const editState=ctx.ddState(x,'learning');editState.edit=x.learningDesignV1[0].id;editState.editor=true;
const editHtml=ctx.ddFormUI(x,'learning');
assert.match(editHtml,/dd-design-linked-actions/);
assert.match(editHtml,/Editar diseño instruccional/);
editState.learningEditKey=ctx.ddLearningEditKey(first,x.actions.indexOf(first),null);
const edited=ctx.ddFormUI(x,'learning');
assert.match(edited,/dd-learning-action-optional" open/);
assert.match(edited,/Agregar paso/);
assert.equal((ctx.ddDesignPage(x,'learning').match(/class="dd-learning-action-editor"/g)||[]).length,1,'No duplica el editor de sesión');
console.log('Acceso directo al diseño instruccional desde Editar diseño: sección visible y única.');
