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
// Selector: collapse, search without clearing selections, explicit transverse exclusivity.
x.audiences=[{id:'aa',name:'Administración'},{id:'bb',name:'Miembro de Equipo'},{id:'cc',name:'Invitado <x>'}];
assert.match(ctx.lrAudiencePicker(x,d),/<details class="lr-audience-picker">/);
assert.doesNotMatch(ctx.lrAudiencePicker(x,d),/<select multiple/);
assert.match(ctx.lrAudiencePicker(x,d),/type="search"/);
assert.match(ctx.lrAudiencePicker(x,d),/Invitado &lt;x&gt;/);
assert.match(ctx.lrAudienceSummary(x,d),/Administración/);assert.match(ctx.lrAudienceSummary(x,d),/Miembro de Equipo/);
assert.equal(ctx.lrAudienceSelection(['__transversal__'],'aa',true).join(','),'aa');
assert.equal(ctx.lrAudienceSelection(['aa','bb'],'__transversal__',true).join(','),'__transversal__');
assert.equal(ctx.lrAudienceSelection(['aa','bb'],'aa',false).join(','),'bb');
assert.match(ctx.lrAudienceSummary(x,{audienceIds:['aa','bb','cc']}),/\+1/);
assert.equal(vm.runInContext("lrAudienceSearchKey('ADMINISTRACIÓN')",ctx),'administracion');
const fakeRows=[{dataset:{audienceSearch:'administracion'}},{dataset:{audienceSearch:'miembro de equipo'}}],empty={hidden:true},count={},summary={};
const checkboxes=[{value:'__transversal__',checked:false},{value:'aa',checked:true},{value:'bb',checked:true},{value:'cc',checked:false}];
const picker={querySelectorAll:q=>q==='input[type="checkbox"]'?checkboxes:fakeRows,querySelector:q=>q==='[data-lr-audience-summary]'?summary:q==='[data-lr-audience-count]'?count:empty};
ctx.lrAudienceFilter({value:'ADMINISTRACION',closest:()=>picker});
assert.equal(fakeRows[0].hidden,false);assert.equal(fakeRows[1].hidden,true);assert.equal(d.audienceIds.join(','),'aa,bb');
ctx.lrAudienceFilter({value:'no existe',closest:()=>picker});assert.equal(empty.hidden,false);
ctx.lrAudienceToggle({value:'cc',checked:true,closest:()=>picker});assert.equal(d.audienceIds.join(','),'aa,bb,cc');assert.equal(count.textContent,'3 audiencias seleccionadas');assert.match(summary.innerHTML,/\+1/);
ctx.lrAudienceToggle({value:'__transversal__',checked:true,closest:()=>picker});assert.equal(d.audienceIds.join(','),'__transversal__');assert.equal(checkboxes[1].checked,false);assert.equal(count.textContent,'Todas las audiencias');
ctx.lrAudienceToggle({value:'bb',checked:true,closest:()=>picker});assert.equal(d.audienceIds.join(','),'bb');assert.equal(checkboxes[0].checked,false);assert.equal(state.dirty,true);


const entry={actionId:'a1',resource:{id:'cap1',updatedAt:'2026-12-22T15:00:00.000Z',kind:'capsuleQuiz',content:{title:'Caso',summary:'Objetivo',sections:[{heading:'Ejemplo',body:'Lee el caso.'}],questions:[{question:'¿Qué harías?',options:['A','B'],correctIndex:1,feedback:'Bien'}]}}};
const steps=ctx.lrResourceSteps(entry,2);assert.equal(steps.length,1);assert.equal(steps[0].kind,'capsuleQuiz');assert.equal(steps[0].day,2);assert.equal(steps[0].question,'¿Qué harías?');assert.equal(steps[0].resourceRef.resourceId,'cap1');
const hydrated=ctx.lrHydrate({steps:[{kind:'quiz',format:'capsuleQuiz',day:2,title:'Caso',body:'Lee el caso.\n\n¿Qué harías?',capsuleBody:'Lee el caso.',question:'¿Qué harías?',options:['A','B'],correctIndex:1,feedback:'Bien'}],resourceLinks:[{step:0,actionId:'a1',resourceId:'cap1',questionIndex:0,updatedAt:'v1'}],startsAt:'2026-12-22T15:00:00.000Z'});
assert.equal(hydrated.steps[0].kind,'capsuleQuiz');assert.equal(hydrated.steps[0].body,'Lee el caso.');assert.equal(hydrated.steps[0].resourceRef.resourceId,'cap1');assert.equal(hydrated.resourceLinks,undefined);
assert.match(ctx.lrStepHTML({...steps[0],resourceRef:undefined},0,1),/Pregunta de comprobación/);
assert.match(ctx.lrDesigner(x,state),/Fecha y hora de apertura/);
assert.throws(()=>ctx.lrResourceSteps({...entry,resource:{...entry.resource,content:{...entry.resource.content,sections:[{heading:'Largo',body:'x'.repeat(2000)}]}}},1),/Revisa/);

x={id:'two',audiences:[],actions:[]};assert.equal(ctx.lrGet(x).routes.length,0);assert.equal(ctx.lrTopicCatalog(x).length,0);
const edge=read('supabase/functions/hacerlo-learning-routes/index.ts');
assert.match(edge,/sourceActionIds,sourceIdeaRefs,steps/);assert.match(edge,/d\.sourceActionIds\.some/);assert.match(edge,/d\.sourceIdeaRefs\.some/);assert.match(edge,/resourceLinks\.push/);assert.match(edge,/d\.resourceLinks\.some/);assert.match(edge,/capsuleQuiz/);assert.match(edge,/Date\.parse\(d\.startsAt\)>Date\.now\(\)/);
assert.match(read('src/modules/diseno/disenos-activacion.js'),/lrDesignPanel\(x\)/);
assert.match(read('src/modules/implementacion/estudio-contenidos.js'),/cs-learning-nav/);
assert.doesNotMatch(read('src/modules/implementacion/estudio-contenidos.js'),/cls:'cs-routes'/);
assert.match(read('src/modules/implementacion/estudio-contenidos.js'),/onclick="lrOpen\(\)">Rutas de aprendizaje/);
assert.match(read('src/modules/implementacion/centro-activacion.js'),/lrCanLeave/);
console.log('Rutas vinculadas: agrupación, audiencias, recursos, filtros, acceso directo y aislamiento.');
