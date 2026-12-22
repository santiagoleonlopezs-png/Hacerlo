const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const read=p=>fs.readFileSync(p,'utf8');
const studio={routesOpen:true};let x={id:'one',audiences:[{id:'aa'},{id:'bb'}],actions:[
 {id:'a1',name:'Introducción',learningDesign:{topic:'Nexo',subtopics:['Configuración']},audienceIds:['aa'],contentStudioV1:[{kind:'capsule',content:{title:'Guía Nexo'}}]},
 {id:'a2',name:'Práctica',learningDesign:{topic:' nexo ',subtopics:['Validación']},audienceIds:['bb'],contentStudioV1:[{kind:'quiz',content:{title:'Evaluación Nexo'}}]},
 {id:'a3',name:'Afiliación',learningDesign:{topic:'Afiliación'},audienceIds:['aa'],contentStudioV1:[{kind:'capsule',content:{title:'Otro tema'}}]},
 {id:'a4',name:'Comunicado',dimension:'Comunicación',contentStudioV1:[]}
]};
const ctx=vm.createContext({csKey:v=>v.id,csGet:()=>studio,csRefresh(){},current:()=>x,csCanChange:()=>true,csCloseSimulation(){},csStopMedia(){},csRows:v=>v.actions.map((action,index)=>({action,index})),csResources:a=>a.contentStudioV1||[],confirm:()=>true,console});
vm.runInContext(read('src/modules/implementacion/rutas-aprendizaje.js'),ctx);
const topics=ctx.lrTopicCatalog(x),n=topics.findIndex(t=>t.key==='nexo'),t=topics[n];
assert.equal(topics.length,2);assert.equal(t.actionIds.join(','),'a1,a2');assert.equal(t.subtopics.join(','),'Configuración,Validación');
ctx.lrFilterTopic(n);ctx.lrEdit(-1);const state=ctx.lrGet(x),d=state.draft;
assert.equal(d.title,'Nexo');assert.equal(d.topic,'Nexo');assert.equal(d.sourceActionIds.join(','),'a1,a2');assert.equal(d.audienceIds.join(','),'aa,bb');
assert.equal(ctx.lrResources(x,d).map(r=>r.resource.content.title).join(','),'Guía Nexo,Evaluación Nexo');
assert.match(ctx.lrDesigner(x,state),/Vinculado al diseño/);assert.match(ctx.lrDesigner(x,state),/Guía Nexo/);assert.doesNotMatch(ctx.lrDesigner(x,state),/Otro tema/);
const old={topic:'NEXO'};assert.equal(ctx.lrMatches(old,t),true);
const renamed={...t,key:'nuevo',label:'Nuevo'};assert.equal(ctx.lrMatches(d,renamed),true);
state.routes=[{id:'old',status:'draft',definition:{title:'Ruta de afiliación',topic:'Afiliación',steps:[]},attempts:0,max_attempts:1},{id:'new',status:'draft',definition:{...d,title:'Ruta vinculada'},attempts:0,max_attempts:1}];
const html=ctx.lrRender(x);assert.match(html,/Ruta vinculada/);assert.doesNotMatch(html,/Ruta de afiliación/);assert.match(html,/lrEdit\(1\)/);
assert.match(ctx.lrDesignPanel(x),/lrOpenTopic/);assert.match(ctx.lrDesignPanel(x),/Nexo/);
ctx.lrPickTopic('manual');assert.equal(ctx.lrHasSource(d),false);assert.equal(ctx.lrResources(x,d).length,3);
x={id:'two',audiences:[],actions:[]};assert.equal(ctx.lrGet(x).routes.length,0);assert.equal(ctx.lrTopicCatalog(x).length,0);
const edge=read('supabase/functions/hacerlo-learning-routes/index.ts');
assert.match(edge,/sourceActionIds,sourceIdeaRefs,steps/);assert.match(edge,/d\.sourceActionIds\.some/);assert.match(edge,/d\.sourceIdeaRefs\.some/);
assert.match(read('src/modules/diseno/disenos-activacion.js'),/lrDesignPanel\(x\)/);
assert.match(read('src/modules/implementacion/estudio-contenidos.js'),/lrEnter\('center'\)/);
assert.match(read('src/modules/implementacion/centro-activacion.js'),/lrCanLeave/);
console.log('Rutas vinculadas: agrupación, audiencias, recursos, filtros, acceso directo y aislamiento.');
