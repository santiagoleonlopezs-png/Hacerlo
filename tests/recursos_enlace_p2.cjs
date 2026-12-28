const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),{stripTypeScriptTypes}=require('node:module');
const base='https://fixture.invalid',initiativeId='12345678-1234-1234-1234-123456789abc',userId='22345678-1234-1234-1234-123456789abc',visitor='32345678-1234-1234-1234-123456789abc',pubId='42345678-1234-1234-1234-123456789abc',file='52345678-1234-1234-1234-123456789abc.mp4',revision='2026-12-28T12:00:00.000Z';
const q={question:'¿Qué haces?',options:['Escucho','Interrumpo'],correctIndex:0,feedback:'<script>Escucha primero</script>'};
(async()=>{
 const h=await import('../supabase/functions/hacerlo-resource-links/handler.mjs');
 const section={heading:'Paso',body:'<img src=x onerror=alert(1)>'},resource={id:'r',updatedAt:revision,kind:'capsuleQuiz',content:{title:'Cápsula',summary:'Objetivo',sections:[section],questions:[q],private:'NO'}};
 const state={actions:[{id:'a',contentStudioV1:[resource]}],openProductionsV1:[]};
 const source={initiativeId,area:'planned',actionId:'a',resourceId:'r'};
 assert.equal(h.findSource(state,source),resource);assert.equal(h.findSource(state,{...source,area:'open'}),null);
 assert.throws(()=>h.sourceIdentity({...source,initiativeId:'other'}));
 for(const kind of ['capsule','guide','infographic','podcast','capsuleQuiz','quiz']){
  const s=h.snapshotOf({...resource,kind},initiativeId);
  const publicView=h.publicSnapshot(s);assert.equal(publicView.kind,kind);assert.doesNotMatch(JSON.stringify(publicView),/correctIndex|feedback|private|initiativeId/);
 }
 const uploaded={path:initiativeId+'/'+file,parts:[],mime:'video/mp4',duration:40,threshold:90,question:{...q,at:15}};
 const imported=h.snapshotOf({...resource,kind:'video',content:{title:'Video',learningVideo:uploaded}},initiativeId);
 assert.equal(imported.video.question.at,15);assert.doesNotMatch(JSON.stringify(h.publicSnapshot(imported,['https://signed.invalid'])),/correctIndex|feedback|"path"|"parts"/);
 const generated=h.snapshotOf({...resource,kind:'video'},initiativeId,uploaded);assert.equal(generated.video.path,uploaded.path);
 assert.throws(()=>h.snapshotOf({...resource,kind:'video'},initiativeId,{...uploaded,path:userId+'/'+file}),/iniciativa/);
 assert.throws(()=>h.snapshotOf({...resource,kind:'video'},initiativeId,{...uploaded,parts:[uploaded.path]}));
 assert.throws(()=>h.snapshotOf({...resource,kind:'video'},initiativeId,{...uploaded,path:uploaded.path.replace('mp4','webm')}));
 assert.equal(h.answerOf(imported,0,1).correct,false);assert.throws(()=>h.answerOf(imported,8,0));
 // Edge handler end-to-end with mocked user-scoped REST and service-only persistence.
 let publication=null,events=[],serve,editorAllowed=true;
 const fakeFetch=async(url,opts={})=>{
  const u=new URL(url),p=u.pathname,b=opts.body?JSON.parse(opts.body):null,method=opts.method||'GET',authorization=opts.headers?.Authorization;
  const res=(body,status=200)=>new Response(body===null?null:JSON.stringify(body),{status});
  if(p==='/auth/v1/user')return authorization==='Bearer editor'?res({id:userId}):res({},401);
  if(p==='/rest/v1/initiatives')return res(u.searchParams.get('id')==='eq.'+initiativeId?[{id:initiativeId,organization_id:userId,app_state:state}]:[]);
  if(p==='/rest/v1/rpc/can_edit_org')return res(editorAllowed&&authorization==='Bearer editor');
  if(p==='/rest/v1/rpc/hcr_publish'){
   assert.equal(authorization,'Bearer service');
   publication={id:pubId,initiative_id:b.p_initiative,source_area:b.p_area,action_id:b.p_action,resource_id:b.p_resource,source_revision:b.p_revision,token:publication?.active?publication.token:b.p_token,active:true,snapshot:b.p_snapshot};return res(publication);
  }
  if(p==='/rest/v1/rpc/hcr_stats')return res({opens:events.filter(e=>e.event_key==='open').length,completed:events.filter(e=>e.event_key==='complete').length,answers:events.filter(e=>e.event_key.startsWith('q:')).length});
  if(p==='/rest/v1/hcr_publications'){
   assert.equal(authorization,'Bearer service');
   const token=u.searchParams.get('token'),match=publication&&(token?token==='eq.'+publication.token&&publication.active:u.searchParams.get('initiative_id')==='eq.'+initiativeId&&u.searchParams.get('resource_id')==='eq.r');
   if(method==='PATCH'){if(match)publication.active=false;return res(null,204);}
   return res(match?[publication]:[]);
  }
  if(p==='/rest/v1/hcr_interactions'){
   if(method==='POST'){if(!events.some(e=>e.publication_id===b.publication_id&&e.source_revision===b.source_revision&&e.visitor_id===b.visitor_id&&e.event_key===b.event_key))events.push(b);return res(null,201);}
   const eventKey=u.searchParams.get('event_key');return res(events.filter(e=>u.searchParams.get('visitor_id')==='eq.'+e.visitor_id&&(eventKey==='eq.'+e.event_key||eventKey==='like.q:*'&&e.event_key.startsWith('q:'))));
  }
  throw Error('Unexpected request '+p);
 };
 const ts=stripTypeScriptTypes(fs.readFileSync('supabase/functions/hacerlo-resource-links/index.ts','utf8'),{mode:'transform'}).replace(/^import .*$/gm,'');
 const ctx={...h,console,URL,URLSearchParams,crypto,Request,Response,AbortSignal,TextEncoder,fetch:fakeFetch,Deno:{env:{get:k=>k==='SUPABASE_URL'?base:'service'},serve:f=>{serve=f;}},
  createClient:()=>({storage:{from:()=>({createSignedUrls:async paths=>({data:paths.map(path=>({path,signedUrl:'https://signed.invalid/'+path}))})})}})};
 vm.createContext(ctx);vm.runInContext(ts,ctx);
 const request=async(b,auth=false)=>{const r=await serve(new Request(base,{method:'POST',headers:{apikey:'public',...(auth?{Authorization:'Bearer editor'}:{})},body:JSON.stringify(b)}));return {status:r.status,body:await r.json()};};
 assert.equal((await request({...source,action:'publish',revision})).status,401);
 editorAllowed=false;assert.equal((await request({...source,action:'publish',revision},true)).status,403);editorAllowed=true;
 assert.equal((await request({...source,action:'publish',revision:'stale'},true)).status,409);
 const made=await request({...source,action:'publish',revision},true);assert.equal(made.status,200);assert.match(made.body.url,/recurso.html#[a-f0-9]{64}$/);
 const token=made.body.url.split('#')[1];assert.equal((await request({...source,action:'publish',revision},true)).body.url,made.body.url);
 const access={token,visitor,revision};
 const open=await request({...access,action:'open'});assert.equal(open.status,200);assert.doesNotMatch(JSON.stringify(open.body),/correctIndex|feedback|initiative_id|private/);
 await request({...access,action:'open'});assert.equal(events.filter(e=>e.event_key==='open').length,1);
 assert.equal((await request({...access,action:'complete'})).status,409);
 assert.equal((await request({...access,action:'answer',index:0,selected:0})).body.correct,true);
 assert.equal((await request({...access,action:'complete'})).body.completed,true);
 assert.equal((await request({...source,action:'status'},true)).body.stats.opens,1);
 assert.equal((await request({...source,action:'revoke'},true)).body.active,false);
 assert.equal((await request({...access,action:'open'})).status,404);
 const again=await request({...source,action:'publish',revision},true);assert.notEqual(again.body.url,made.body.url);
 state.actions[0].contentStudioV1=[];assert.equal((await request({...access,token:again.body.url.split('#')[1],action:'open'})).status,404);
 const sql=fs.readFileSync('supabase/schema/resource_links.sql','utf8');
 assert.match(sql,/enable row level security/g);assert.match(sql,/revoke all on public.hcr_publications,public.hcr_interactions from public,anon,authenticated/);
 assert.match(fs.readFileSync('.github/workflows/publicar-hacerlo.yml','utf8'),/ruta.html recurso.html _site/);
 console.log('P2: formatos, aislamiento, validación, claves ocultas, token revocable, sesiones anónimas, preguntas y eliminación del origen OK (servicio simulado).');
})().catch(e=>{console.error(e);process.exitCode=1;});
