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
for(const label of ['Líneas de aprendizaje','Por audiencia','Por comportamiento','Momento 5','Práctica real','data-lc-node','Mover al momento','Metodología y evidencia','Gestionar diseños','Practicar con IA','Actividad original'])assert.ok(markup.includes(label),label);
assert.doesNotMatch(markup,/Kolb|Experimentación|Conceptualización|Trenes de formación/);
assert.match(ctx.ddActionUI(x,'learning',x.learningDesignV1[0],0,'Introducción',{method:'Método libre',evidence:'Evidencia libre'}),/value="Método libre"/);
assert.doesNotMatch(ctx.ddActionUI(x,'learning',x.learningDesignV1[0],0,'Entrenar uso'),/Actividad original/);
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
