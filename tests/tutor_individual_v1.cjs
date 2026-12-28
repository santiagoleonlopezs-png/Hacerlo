const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),{stripTypeScriptTypes}=require('node:module');
const read=p=>fs.readFileSync(p,'utf8'),path='src/modules/implementacion/',id=crypto.randomUUID(),person={id:'p1',name:'Persona <1>',email:'qa@example.invalid',audienceIds:['a']},person2={id:'p2',name:'Persona 2'},x={id:'i',_cloudId:id,audiences:[{id:'a',name:'Equipo'}],audiencePeople:[person,person2],actions:[]};
let handler,routes=[],quota=0,enrolls=0,authEmail=person.email,authenticated=true,studio={phase:3},requests=[];
const ctx=vm.createContext({crypto,TextEncoder,Response,Request,URL,AbortSignal,console,confirm:()=>true,current:()=>x,csKey:v=>v.id,csGet:()=>studio,csRow:()=>null,csRows:()=>[],csRefresh(){},document:{},Deno:{env:{get:()=>''},serve:f=>handler=f},createClient:()=>({storage:{from:()=>({})}}),fetch:async(path,opts)=>{
 const b=opts.body?JSON.parse(opts.body):null;requests.push({path,b});
 if(path==='/auth/v1/user')return Response.json({id,email:authEmail,email_confirmed_at:authenticated?'2026-01-01':null});
 if(path.startsWith('/rest/v1/initiatives?'))return Response.json([{id,organization_id:id,app_state:x}]);
 if(path.endsWith('/can_edit_org'))return Response.json(true);
 if(path.includes('/hlr_routes?')&&path.includes('select=id&limit='))return Response.json([]);
 if(path==='/rest/v1/hlr_routes'){quota=b.max_attempts;const r={...b,id:crypto.randomUUID(),status:'draft',attempts:0};routes.push(r);return Response.json([r]);}
 if(path.includes('/hlr_routes?')&&path.includes('status=eq.draft&select=definition'))return Response.json([{definition:routes.at(-1).definition}]);
 if(path.includes('/hlr_routes?')&&opts.method==='PATCH'){const r=routes.at(-1);Object.assign(r,b);return Response.json([r]);}
 if(path.includes('/hlr_routes?token='))return Response.json([routes.at(-1)]);
 if(path.includes('/hlr_routes?')&&path.includes('select=id,token'))return Response.json(routes);
 if(path.endsWith('/hlr_enroll')){enrolls++;return Response.json({title:routes.at(-1).definition.title,participant:b.p_participant,next:0,total:1});}
 throw Error(path);
}});
vm.runInContext(stripTypeScriptTypes(read('supabase/functions/hacerlo-learning-routes/index.ts').replace(/^import .*$/m,'')),ctx);
vm.runInContext(read(path+'rutas-aprendizaje.js'),ctx);
vm.runInContext('lrRequest=async(x,b)=>{const r=await testCall(b);if(r.status!==200)throw Error(r.body.detail);return r.body}',ctx);
async function call(b,auth=true){const r=await handler(new Request('https://test.invalid',{method:'POST',headers:{...(auth?{authorization:'Bearer test'}:{}),apikey:'pk'},body:JSON.stringify({initiativeId:id,...b})}));return {status:r.status,body:await r.json()};}
ctx.testCall=call;
(async()=>{
 assert.match(read(path+'estudio-contenidos.js'),/onclick="ltOpen\(\)"/);
 assert.match(read(path+'estudio-contenidos.js'),/Simulaciones y tutores con IA/);
 const s=ctx.ltGet(x);s.draft=ctx.ltDefaults(x);ctx.ltChange('personId','p1');ctx.ltChange('topic','Escucha activa');ctx.ltChange('title','Tutor escucha');ctx.ltChange('tutorGoal','Escuchar antes de proponer');ctx.ltChange('body','Practica preguntas abiertas y confirma comprensión.');
 assert.match(ctx.ltRender(x),/Persona &lt;1&gt;/);assert.match(ctx.ltRender(x),/Activar tutor y generar enlace/);
 const invalid=await call({action:'save',definition:{...s.draft,tutorAssignment:{personId:'other'}},maxAttempts:77});assert.equal(invalid.status,400);
 const first=await call({action:'save',definition:{...s.draft,tutorAssignment:{personId:'p1',name:'injected'}},maxAttempts:77});assert.equal(first.status,200,first.body.detail);assert.equal(quota,1);assert.equal(first.body.route.definition.tutorAssignment.name,person.name);
 await ctx.ltActivate();assert.equal(s.draft,null);assert.equal(s.routes[0].status,'published');assert.equal(s.routes[0].definition.tutorAssignment.personId,'p1');assert.match(ctx.ltRender(x),/Copiar enlace/);assert.match(ctx.ltRender(x),/Ver avance/);
 const token=routes.at(-1).token;
 const pub=await call({action:'info',token},false);assert.equal(pub.status,200);assert.equal(pub.body.isTutorAssignment,true);assert.ok(!JSON.stringify(pub.body).includes(person.email));assert.ok(!JSON.stringify(pub.body).includes(person.name));const start=await call({action:'start',token,participant:'Persona declarada',consent:true},false);assert.equal(start.status,200);assert.equal(enrolls,1);
 const d=ctx.ltDefaults(x);d.tutorAssignment={personId:'p1'};d.identityMode='account';d.topic='Escucha';d.steps[0].tutorGoal='Escuchar';d.steps[0].body='Practicar';const saved=await call({action:'save',definition:d,maxAttempts:1});assert.equal(saved.status,200);const published=await call({action:'publish',routeId:saved.body.route.id,revision:saved.body.route.definition.revision});assert.equal(published.status,200,published.body.detail);const token2=published.body.route.token;
 authEmail='wrong@example.invalid';assert.equal((await call({action:'start',token:token2,consent:true})).status,403);assert.equal(enrolls,1);
 authEmail=person.email;authenticated=false;assert.equal((await call({action:'start',token:token2,consent:true})).status,403);
 authenticated=true;assert.equal((await call({action:'start',token:token2,consent:true})).status,200);assert.equal(enrolls,2);
 const normal={...d,tutorAssignment:null};assert.ok(!ctx.definition(normal,true).tutorAssignment);
 const list=ctx.lrGet(x);list.routes=s.routes;assert.doesNotMatch(ctx.lrRender(x),/Tutor escucha/);
 assert.match(read(path+'ruta-publica.js'),/Iniciar tutor/);
 console.log('Tutor individual: Practicar, persona real, enlace único, asignación persistente, cuenta verificada, exclusión de rutas, privacidad y errores.');
})().catch(e=>{console.error(e);process.exitCode=1});
