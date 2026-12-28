const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
let x,saves=0,sent,reply;
const ctx={console,Date,Map,Set,WeakMap,WeakSet,JSON,Math,AbortController,setTimeout,clearTimeout,crypto:{randomUUID:()=>String(Math.random())},
 current:()=>x,save:()=>saves++,render(){},safe:v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),
 document:{querySelector:()=>null,getElementById:()=>null},sb:{auth:{getSession:async()=>({data:{session:{access_token:'test'}}})}},
 SUPABASE_URL:'https://example.invalid',SUPABASE_PUBLISHABLE_KEY:'test',
 fetch:async(url,options)=>{sent=JSON.parse(options.body);return {ok:true,json:async()=>reply};}};
vm.createContext(ctx);
for(const f of ['grafos','sistemico-lienzo','tableros-ia'])vm.runInContext(fs.readFileSync('src/modules/analisis/'+f+'.js','utf8'),ctx);
vm.runInContext(fs.readFileSync('src/modules/inteligencia/ia.js','utf8'),ctx);
const node=(id,source,name,type,reason='Registro de prueba',basis='')=>({id,source,name,type,reason,basis});
const edge=(from,to,relation='',sign='',reason='Por contrastar',basis='')=>({from,to,relation,sign,delay:'',reason,basis});
const envelope=(nodes,edges,alerts=[])=>({board_proposal:{analysis:'Señales para revisar',nodes,edges,alerts}});
(async()=>{
 x={id:'a',name:'Iniciativa A',nodes:[{name:'Portal',type:'Tecnología',graphPosition:{x:15,y:30}}],edges:[],audiences:[{id:'team',name:'Equipo de soporte',kind:'Grupo'}],behaviors:[{id:'b',name:'Usar portal',audienceIds:['team']}],behaviorDiagnosis:{delay:{factor:'Demora en la carga',role:'Barrera'}},diagnosisFindings:[{id:'f1',text:'Equipo de soporte utiliza Portal; Demora en la carga.',factors:['delay']},{id:'f2',text:'Equipo de soporte consulta Manual.'}],actions:[],audienceGroupsV1:[{id:'c',name:'Célula de soporte',audienceId:'team',personIds:['PRIVATE-ID']}],graphEdgeModelVersion:2};
 const original=JSON.stringify(x);
 const large={...x,nodes:Array.from({length:55},(_,i)=>({name:'Proceso '+i,type:'Proceso',description:'A'.repeat(600)}))};
 const compact=ctx.boardAIPacket(large,'graph','generate');
 assert.equal(compact.board.existing.length,55);
 assert.ok(ctx.aiContextSize(compact.board)<=32000);
 assert.equal(large.nodes[0].description.length,600);
 const success=ctx.fetch;
 ctx.fetch=async()=>({ok:false,status:502,json:async()=>({})});
 await ctx.boardAIRun('graph','generate');
 assert.match(ctx.boardAIPanel('graph',x),/HTTP 502.*Reintentar/);
 assert.equal(JSON.stringify(x),original);ctx.fetch=success;
 const packet0=ctx.boardAIPacket(x,'graph','generate'),r0=packet0.board.evidence.find(r=>r.text.includes('Demora en la carga.')).ref,r1=packet0.board.evidence.find(r=>r.text.includes('consulta Manual')).ref;
 const alert={from:'p1',to:'e0',relation:'Utiliza',factor:'f0',basis:r0,reason:'Demora'};
 reply=envelope([node('p1','c0','Nombre inventado','Persona'),node('p2','','Manual','Documento','Registro',r1)],[edge('p1','e0','Utiliza','','Por contrastar',r0),edge('p1','p2','Consulta a','','Por contrastar',r1)],[alert]);
 await ctx.boardAIRun('graph','generate');
 assert.equal(JSON.stringify(x),original,'Generación sin mutación');
 assert.equal(saves,0);
 assert.equal(sent.action,'interpret');assert.equal(sent.payload.board.kind,'graph');assert.equal(sent.payload.board.networkVersion,2);assert.equal(sent.payload.board.factors[0].type,'Barrera');
 assert.equal(sent.payload.initiative.design.cells.examples[0].members,1);
 assert.ok(!JSON.stringify(sent).includes('PRIVATE-ID'));
 let s=ctx.boardAIState(x,'graph');assert.equal(s.draft.nodes[0].name,'Equipo de soporte');assert.equal(s.draft.nodes[0].type,'Equipo');
 assert.match(ctx.boardAIPanel('graph',x),/Añadir seleccionados/);assert.match(ctx.boardAIPanel('graph',x),/Alertas y facilitadores/);
 ctx.boardAISelect('graph','nodes',1,false);
 assert.equal(s.draft.edges[1].selected,false);
 assert.equal(ctx.boardAIApply('graph'),true);
 assert.equal(x.nodes.length,2);assert.equal(x.edges.length,1);assert.equal(x.edges[0].evidence,'Hipotética');assert.equal(x.nodes[1].sourceId,'team');assert.equal(x.edges[0].graphFactors[0].sourceId,'delay');assert.equal(x.edges[0].graphFactors[0].role,'Barrera');
 assert.equal(JSON.stringify(x.nodes[0].graphPosition),JSON.stringify({x:15,y:30}));assert.equal(saves,1);
 // Alert-only proposal on a pre-existing, manually confirmed relation.
 x.behaviorDiagnosis.help={factor:'Acompañamiento',role:'Facilitador'};
 x.diagnosisFindings.push({id:'f3',text:'Equipo de soporte utiliza Portal con Acompañamiento.',factors:['help']});
 x.edges[0].evidence='Observada';x.edges[0].description='Registro manual';
 const packet1=ctx.boardAIPacket(x,'graph','complement'),r2=packet1.board.evidence.find(r=>r.text.includes('con Acompañamiento')).ref;
 const existingAlert={from:'e1',to:'e0',relation:'Utiliza',factor:'f1',basis:r2,reason:'Facilita el uso'};
 reply=envelope([],[],[existingAlert]);
 await ctx.boardAIRun('graph','complement');assert.equal(ctx.boardAIApply('graph'),true);
 assert.equal(x.edges.length,1);assert.equal(x.edges[0].graphFactors.length,2);assert.equal(x.edges[0].graphFactors[1].role,'Facilitador');assert.equal(x.edges[0].description,'Registro manual');assert.equal(x.edges[0].evidence,'Observada');
 await ctx.boardAIRun('graph','complement');assert.equal(ctx.boardAIApply('graph'),false);assert.equal(x.edges[0].graphFactors.length,2);
 reply=envelope([node('p1','','Manual','Documento','Registro',r1)],[edge('e1','p1','Consulta a','','Por contrastar',r1)]);
 await ctx.boardAIRun('graph','complement');x.nodes[0].name='Portal editado';
 assert.equal(ctx.boardAIApply('graph'),false);assert.equal(x.nodes.length,2);assert.match(ctx.boardAIState(x,'graph').error,/cambió/);
 await ctx.boardAIRun('graph','analyze');assert.equal(ctx.boardAIState(x,'graph').draft.nodes.length,0);assert.equal(ctx.boardAIApply('graph'),false);
 // New unlinked person and broken references are rejected, not silently inserted.
 const packet=ctx.boardAIPacket(x,'graph','generate');
 assert.throws(()=>ctx.boardAIValidate(envelope([node('p1','','Persona inventada','Persona')],[]),packet));
 assert.throws(()=>ctx.boardAIValidate(envelope([],[edge('e0','unknown','Apoya a')]),packet));
 vm.runInContext("sdxUI.key='behavior:b'",ctx);
 const model=ctx.sdxBlank();model.variables.push({id:'v1',name:'Confianza',x:10,y:10});x.systemDynamicsV1={version:1,models:{'behavior:b':model}};
 const previous=JSON.stringify(x.systemDynamicsV1);
 reply=envelope([node('p1','','Frecuencia de uso','Variable')],[edge('e0','p1','','+'),edge('p1','e0','','-')]);
 await ctx.boardAIRun('system','generate');assert.equal(sent.payload.board.scope,'Usar portal');assert.equal(JSON.stringify(x.systemDynamicsV1),previous);
 assert.equal(ctx.boardAIApply('system'),true);const result=ctx.sdxModel(x);
 assert.equal(result.variables.length,2);assert.equal(result.links.length,2);assert.ok(result.links.every(e=>e.status==='Hipótesis'));
 assert.equal(ctx.sdxCycles(result).cycles[0].type,'B');assert.equal(x.systemDynamicsV1.models.initiative,undefined);
 ctx.sdxUndo();assert.equal(JSON.stringify(x.systemDynamicsV1),previous);
 vm.runInContext("sdxUI.snapshot='historical'",ctx);const count=saves;await ctx.boardAIRun('system','generate');assert.equal(saves,count);assert.equal(ctx.boardAIApply('system'),false);
 console.log('IA tableros: propuesta sin mutación, selección, referencias, hipótesis, cambios concurrentes, ámbitos, polaridad, deshacer y consulta histórica.');
})().catch(e=>{console.error(e);process.exitCode=1;});

