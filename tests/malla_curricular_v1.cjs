const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),crypto=require('node:crypto');
const x={id:'init',audiences:[{id:'a',name:'Líderes'},{id:'b',name:'Operaciones'},{id:'c',name:'Comercial'}],behaviors:[{id:'one',name:'Registrar'},{id:'two',name:'Acompañar'}],learningDesignV1:[
 {id:'d1',audienceIds:['a','b'],behaviorId:'one',topics:['Introducción','Entrenar uso','Verificar datos']},
 {id:'d2',audienceId:'c',behaviorId:'two',topics:['Introducción','Conversación']},
 {id:'d3',audienceIds:['__transversal__'],behaviorId:'__transversal__',topics:['Cierre']}
],actions:[{id:'a1',name:'Práctica con casos',designOrigin:{kind:'learning',id:'d1'},learningDesign:{topic:'Introducción',format:'Práctica'}},{id:'a2',name:'Práctica con casos',designOrigin:{kind:'learning',id:'d2'},learningDesign:{topic:'Introducción'}},{id:'a3',name:'Cierre',designOrigin:{kind:'learning',id:'d3'},learningDesign:{topic:'Cierre'}},{id:'a4',name:'Acción sin vínculos',dimension:'Aprendizaje'},{id:'comm',name:'Comunicado',dimension:'Entendimiento'}]};
let saved=0,rendered=0;
const ctx={console,crypto,Date,current:()=>x,save:()=>saved++,render:()=>rendered++,safe:v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),hcxHero:t=>'<h1>'+t+'</h1>',document:{querySelector:()=>null},alert:m=>{throw Error(m)},confirm:()=>true,hcxPrepareNavigation:()=>true,go:()=>{},labAdaptiveGet:()=>({}),atDate:v=>/^\d{4}-\d{2}-\d{2}$/.test(v)};
vm.createContext(ctx);
for(const p of ['src/modules/diseno/disenos-activacion.js','src/modules/diseno/malla-curricular.js','src/core/personas-audiencias.js','src/modules/analisis/grafos.js'])vm.runInContext(fs.readFileSync(p,'utf8'),ctx);
const original=JSON.stringify(x);let a=ctx.lcModel(x,'audience'),b=ctx.lcModel(x,'behavior');
assert.equal(a.count,1);assert.equal(a.routes.length,4);assert.equal(b.routes.length,3);assert.equal(a.nodes.length,4);
assert.equal(a.nodes.filter(n=>n.title==='Práctica con casos').length,2,'Dos sesiones del mismo tema nunca se fusionan');
assert.equal(a.nodes[0].routes.join(','),'a,b');assert.equal(a.nodes[1].routes.join(','),'c');assert.equal(a.nodes[2].routes.length,3);
assert.equal(b.nodes[0].routes.join(','),'one');assert.equal(b.nodes[1].routes.join(','),'two');
assert.equal(a.nodes[3].routes[0],'__missing__');assert.equal(ctx.ddSessionIdeas(x).length,3);
assert.equal(JSON.stringify(x),original,'Leer la malla no crea acciones ni cambia datos');
const r=x.learningDesignV1[0],oldActions=x.actions.map(a=>JSON.stringify(a));
ctx.lcUpdatePlacement(x,ctx.lcRef(r,'Introducción'),{moment:3});
a=ctx.lcModel(x,'audience');assert.equal(a.nodes[0].moment,3,'Se respeta el momento anterior sin migrar datos');
assert.equal(ctx.lcRelocate(x,a.nodes[0],5),true);
a=ctx.lcModel(x,'audience');assert.equal(a.nodes[0].moment,5);assert.equal(a.nodes[1].moment,1);assert.equal(x.actions[0].id,'a1');
assert.equal(x.actions[0].learningDesign.topic,'Introducción');assert.equal(JSON.stringify(x.actions[1]),oldActions[1]);assert.equal(saved,1);
ctx.lcSaveMoment({preventDefault(){},target:{elements:{name:{value:'Práctica real'}}}},5);assert.equal(ctx.lcMomentName(x,5),'Práctica real');
ctx.lcAddMoment();assert.equal(ctx.lcModel(x,'audience').count,6);ctx.lcRemoveMoment(6);assert.equal(ctx.lcModel(x,'audience').count,5);
x.audiences.push({id:'d',name:'Nuevos'});assert.equal(ctx.lcModel(x,'audience').nodes.find(n=>n.title==='Cierre').routes.length,4);
x.behaviors.push({id:'three',name:'Nuevo comportamiento'});assert.equal(ctx.lcModel(x,'behavior').nodes.find(n=>n.title==='Cierre').routes.length,3);
for(const view of ['audience','behavior','group'])for(const direction of ['horizontal','vertical']){
 const model=ctx.lcModel(x,view),layout=ctx.lcLayout(model,direction);assert.equal(layout.nodes.length,model.nodes.length);
 for(const n of layout.nodes){assert.ok(n.x-n.w/2>=0&&n.y-n.h/2>=0&&n.x+n.w/2<=layout.width&&n.y+n.h/2<=layout.height);for(const other of layout.nodes.filter(v=>v!==n))assert.ok(Math.abs(n.x-other.x)>=(n.w+other.w)/2||Math.abs(n.y-other.y)>=(n.h+other.h)/2,'Las acciones no deben superponerse');}
 assert.ok(ctx.lcPath(layout).every(p=>!p.d.includes('NaN')));
}
// Dos recorridos hacia la misma acción no se deben pintar uno encima del otro.
// Incluye índices separados por 5 (el offset anterior se repetía) y un tramo
// diagonal pronunciado desde una acción transversal hasta una específica.
const sharedFixture={id:'rutas-compartidas',audiences:Array.from({length:12},(_,i)=>({id:'aud'+i,name:i===0?'Miembro de Equipo':i===5?'Invitado':'Audiencia '+i})),behaviors:[],actions:[
 {id:'intro',name:'Inducción al panel',audienceIds:['__transversal__'],learningDesign:{moment:1}},
 {id:'nexus',name:'NeXos - Admisiones',audienceIds:['aud0','aud5'],learningDesign:{moment:2}},
 {id:'end',name:'Cierre general',audienceIds:['__transversal__'],learningDesign:{moment:3}},
 {id:'follow',name:'Seguimiento general',audienceIds:['__transversal__'],learningDesign:{moment:4}}
]};
const rawShared=JSON.stringify(sharedFixture),sharedModel=ctx.lcModel(sharedFixture);
function pathPoints(d){return Array.from(d.matchAll(/[ML] (-?[\d.]+) (-?[\d.]+)/g),m=>[Number(m[1]),Number(m[2])]);}
function assertSeparated(a,b){
 const first=pathPoints(a.d),second=pathPoints(b.d);
 assert.equal(first.length,second.length);assert.ok(first.length>=32);
 assert.ok(first.every((p,i)=>Math.hypot(p[0]-second[i][0],p[1]-second[i][1])>=8.95),'Dos trayectos compartidos deben mantener un espacio visible incluso en curvas');
}
for(const direction of ['horizontal','vertical']){
 const layout=ctx.lcLayout(sharedModel,direction),paths=ctx.lcPath(layout),routePaths=id=>paths.filter(p=>p.route===id);
 const member=routePaths('aud0'),guest=routePaths('aud5');
 assert.equal(member.length,4);assert.equal(guest.length,4);assert.notEqual(member[1].color,guest[1].color);assertSeparated(member[1],guest[1]);assertSeparated(member[2],guest[2]);
 for(let i=0;i<11;i++)assertSeparated(routePaths('aud'+i).at(-1),routePaths('aud'+(i+1)).at(-1));
 const nexus=layout.nodes.find(n=>n.title==='NeXos - Admisiones');assert.equal(nexus.routes.length,2);
 assert.equal(layout.nodes.length,4,'Una acción compartida sigue siendo una única estación');
 for(const n of layout.nodes)assert.ok(n.x-n.w/2>=0&&n.y-n.h/2>=0&&n.x+n.w/2<=layout.width&&n.y+n.h/2<=layout.height);
 const diagram=ctx.lcDiagram(sharedFixture,sharedModel,layout,{moment:null,node:null,route:null});
 for(const p of [member[1],guest[1]])assert.ok(diagram.includes('d="'+p.d+'" stroke="'+p.color+'" opacity=".83"'),'Se muestran ambos colores en el lienzo');
 const focused=ctx.lcDiagram(sharedFixture,sharedModel,layout,{moment:null,node:null,route:'aud0'});assert.ok(focused.includes('d="'+member[1].d+'" stroke="'+member[1].color+'" opacity=".83"'));assert.ok(focused.includes('d="'+guest[1].d+'" stroke="'+guest[1].color+'" opacity=".13"'));
}
assert.equal(JSON.stringify(sharedFixture),rawShared,'Separar las líneas no edita la iniciativa');
console.log('Líneas paralelas: NeXos, dos audiencias compartidas, 12 líneas, curvas separadas, horizontal y vertical OK.');
let markup=ctx.ddDesignPage(x,'learning');assert.match(markup,/Acciones de aprendizaje/);assert.match(markup,/Ideas sin acción/);assert.doesNotMatch(markup,/Gestionar diseños|Temas de entrenamiento|Editar enfoque/);assert.equal((markup.match(/class="dd-session-card"/g)||[]).length,4);
const state=ctx.ddState(x,'learning');const s=ctx.lcState(x);assert.ok(markup.indexOf('lc-panel')<markup.indexOf('dd-session-accordion'),'La malla se muestra antes de las acciones');assert.doesNotMatch(markup,/dd-session-tabs|ddSessionView/);assert.match(markup,/dd-session-accordion"  ontoggle/);state.actionsOpen=true;s.node=ctx.ddSessionRef(x.actions[0],0);
markup=ctx.ddDesignPage(x,'learning');for(const label of ['Líneas de aprendizaje','Por audiencia','Por comportamiento','Momento 5','Práctica real','data-lc-node','Practicar con IA','Práctica con casos'])assert.ok(markup.includes(label),label);
assert.equal((markup.match(/class="dd-session-card(?: dd-session-selected)?"/g)||[]).length,4,'Una sola ficha por acción debajo de la malla');assert.equal((markup.match(/class="dd-session-card dd-session-selected"/g)||[]).length,1,'El punto resalta su ficha existente');assert.match(markup,/dd-session-accordion" open ontoggle/);
state.sessionMode='edit';state.sessionRef=s.node;markup=ctx.ddDesignPage(x,'learning');assert.equal((markup.match(/class="dd-session-form"/g)||[]).length,1);assert.doesNotMatch(markup,/name="instructionObjective"/);assert.match(markup,/Formato de aprendizaje/);assert.doesNotMatch(markup,/<details class="dd-session-fold[^"]*"[^>]*\bopen\b/,'Todos los apartados de edición comienzan cerrados');
const plan=ctx.ddInstructionPlan({objective:'Aplicar el proceso',steps:[{title:'Demostración',activity:'Explorar',minutes:'15',resources:'Guía'},{title:'Práctica',activity:'Caso',minutes:'30'},{title:'Cierre'}]});
assert.equal(ctx.ddInstructionSummary(plan),'3 pasos · 45 min asignados');assert.throws(()=>ctx.ddInstructionPlan({steps:[{title:'Error',minutes:'-3'}]}),/duración/);
assert.match(ctx.ddInstructionFields({steps:[{title:'<img src=x>',activity:'<script>texto</script>'}]}),/&lt;img src=x&gt;/);assert.doesNotMatch(ctx.ddInstructionFields({steps:[{title:'<img src=x>'}]}),/<img/);
const guideRef=ctx.lcRef(r,'Entrenar uso');ctx.lcUpdatePlacement(x,guideRef,{moment:7,method:'Metodología propia',evidence:'Demostración',instructionalDesignV1:plan});
const idea=ctx.ddSessionIdeas(x).find(i=>i.ref===guideRef),prefill=ctx.ddSessionFromIdea(x,idea);assert.equal(prefill.name,'Entrenar uso');assert.equal(prefill.learningDesign.moment,7);assert.equal(prefill.learningDesign.instructionalDesignV1.steps.length,3);
const fields={name:'Práctica con casos',topic:'Introducción',audienceIds:['a','b'],behaviorIds:['one','three'],moment:5,instructionalDesignV1:plan};
const standalone=ctx.ddSessionBuild(x,fields);assert.equal(standalone.status,'Pendiente');assert.equal(standalone.designOrigin.id,standalone.id);assert.equal(standalone.learningDesign.topic,'Introducción');assert.notEqual(standalone.id,'a1');
assert.equal(ctx.ddSessionBuild(x,{name:'Solo nombre'}).name,'Solo nombre');assert.throws(()=>ctx.ddSessionBuild(x,{name:'Error',moment:1000}),/momento/);
const existing=x.actions[0];existing.status='Completada';existing.results={score:95};existing.activationSequence=[{id:'old',status:'completed'}];const edited=ctx.ddSessionBuild(x,{...fields,audienceIds:['c'],moment:4},existing);assert.equal(edited.id,existing.id);assert.equal(edited.results.score,95);assert.equal(edited.activationSequence[0].id,'old');assert.equal(edited.audienceIds.join(','),'c');
standalone.learningDesign.instructionalDesignV1.steps[0].title='Otro';assert.equal(plan.steps[0].title,'Demostración');
assert.equal(ctx.ddSessionIdeas(x).length,3);ctx.ddSessionIdeaHandled(x,guideRef);assert.equal(ctx.ddSessionIdeas(x).length,2);
ctx.ddSessionDelete(ctx.ddSessionRef(existing,0));assert.ok(!x.actions.some(a=>a.id==='a1'));assert.ok(x.actions.some(a=>a.id==='a2'));assert.ok(!ctx.ddSessionIdeas(x).some(i=>i.ref===ctx.lcRef(r,'Introducción')),'Una acción eliminada no reaparece como idea');
assert.equal(ctx.lcState({...x,id:'otra'}).node,null);assert.equal(ctx.graphClampPosition({x:-900,y:8500}).x,-900);const gv=ctx.graphFitView([{graphPosition:{x:-900,y:8500}}]);assert.ok(gv[0]<-900&&gv[1]+gv[3]>8500);
console.log('Malla de acciones reales: títulos iguales independientes, multiámbito, secuencia, transversales, conservación de temas, geometría, edición única, eliminación y grafo ampliado OK.');

// Los subtemas viven en la misma acción: edición, copia y recuperación de ideas antiguas.
const subtopicAction=ctx.ddSessionBuild(x,{name:'Entrenamiento',topic:'Tema principal',subtopics:'Escuchar\nPreguntar\nescuchar'});
assert.equal(subtopicAction.learningDesign.subtopics.join(','),'Escuchar,Preguntar');
assert.equal(subtopicAction.learningDesign.topic,'Tema principal');assert.equal(ctx.ddSessionSubtopics(subtopicAction).length,2);
const previous=ctx.ddSessionPriorSubtopics(x,{designOrigin:{kind:'learning',id:'d1'},learningDesign:{topic:'Introducción',subtopics:['Entrenar uso']}});
assert.equal(previous.join(','),'Verificar datos');assert.throws(()=>ctx.ddSessionNormalizeSubtopics('x'.repeat(181)),/180 caracteres/);
console.log('Subtemas editables: conservación, normalización y recuperación de temas previos OK.');
