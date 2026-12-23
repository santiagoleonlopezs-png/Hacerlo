const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),{stripTypeScriptTypes}=require('node:module');
const read=p=>fs.readFileSync(p,'utf8'),base='src/modules/implementacion/';
const id=crypto.randomUUID(), routeId=crypto.randomUUID(), files=new Map(), session=new Map();
let handler,row,offline=true;
const bucket={
 upload:async(path,part)=>{if(offline&&files.size===1)throw Error('offline');files.set(path,part);return {};},
 createSignedUrl:async p=>({data:files.has(p)?{signedUrl:p}:null}),
 createSignedUrls:async paths=>({data:paths.map(path=>({path,signedUrl:files.has(path)?path:null})).reverse()})
};
const ctx=vm.createContext({crypto,console,TextEncoder,Blob,URL,Response,AbortSignal,document:{querySelector:()=>null},
 Deno:{env:{get:()=>''},serve:f=>handler=f},createClient:()=>({storage:{from:()=>bucket}}),
 sb:{storage:{from:()=>bucket}},csKey:()=>id,current:()=>({_cloudId:id}),csUI:{key:id},
 sessionStorage:{setItem:(k,v)=>session.set(k,v),getItem:k=>session.get(k),removeItem:k=>session.delete(k)},
 setTimeout:f=>f(),fetch:async(path,opts)=>{
 if(files.has(path))return new Response(files.get(path));
 if(path==='/auth/v1/user')return Response.json({id});
 if(path.includes('/initiatives?'))return Response.json([{id,organization_id:id,app_state:{}}]);
 if(path.endsWith('/can_edit_org'))return Response.json(true);
 assert.match(path,/hlr_routes/);
 if(opts.method==='GET')return Response.json(row?[row]:[]);
 if(opts.method==='PATCH'&&path.includes('revision='))assert.ok(path.includes("revision=eq."+row.definition.revision));
 row={id:routeId,status:'draft',...row,...JSON.parse(opts.body)};return Response.json([row]);
 }});
vm.runInContext(stripTypeScriptTypes(read('supabase/functions/hacerlo-learning-routes/index.ts').replace(/^import .*$/m,'')),ctx);
for(const f of ['video-aprendizaje.js','video-partes.js'])vm.runInContext(read(base+f),ctx);
async function call(action,fields={},status=200){
 const res=await handler(new Request('https://test.invalid',{method:'POST',headers:{authorization:'Bearer test',apikey:'test'},body:JSON.stringify({initiativeId:id,action,...fields})}));
 const data=await res.json();assert.equal(res.status,status,data.detail);return data;
}
(async()=>{
 await call('save',{definition:{steps:[]}});
 await call('publish',{routeId},400);assert.equal(row.status,'draft');
 const size=274478*1024,chunk=32*1024*1024;
 const file={size,slice:(a,b,type)=>new Blob([new Uint8Array(Math.min(size,b)-a).fill(a/chunk+1)],{type})};
 const upload=()=>ctx.vlUploadParts(file,ctx.current(),'video/mp4','mp4',ctx.csUI);
 await assert.rejects(upload,/reanudar/);assert.equal(files.size,1);offline=false;
 const [path,...parts]=await upload();assert.equal(files.size,9);assert.equal(parts.length,8);
 const video={path,parts,mime:'video/mp4',duration:360,threshold:90,question:{at:50,question:'Q',options:['A','B'],correctIndex:1,feedback:'OK'}};
 const definition={title:'Prueba',topic:'Tema',audienceIds:['__transversal__'],steps:[{kind:'video',day:1,title:'Video',body:'Ver',video}]};
 await call('save',{routeId,definition});
 await call('publish',{routeId,revision:'stale'},409);
 const first=files.get(path);files.delete(path);await call('publish',{routeId},409);files.set(path,first);
 await call('publish',{routeId});assert.equal(row.status,'published');
 const state=await ctx.decorateState({step:structuredClone(row.definition.steps[0])});
 assert.equal(state.step.video.path,undefined);assert.equal(state.step.video.parts,undefined);
 let result;ctx.vlPlayBlob=(_,blob)=>result=blob;
 await ctx.vlPlayParts({isConnected:true},state.step.video.urls,video.mime,()=>{});
 assert.equal(result.size,size);
 for(let n=0;n<9;n++)assert.equal(new Uint8Array(await result.slice(n*chunk,n*chunk+1).arrayBuffer())[0],n+1);
 console.log('OK',size,'bytes, 9 partes, reanudación, borrador, publicación, revisión, archivo incompleto y reconstrucción');
})().catch(e=>{console.error(e);process.exitCode=1});
