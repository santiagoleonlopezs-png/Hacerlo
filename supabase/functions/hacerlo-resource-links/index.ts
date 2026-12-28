import {createClient} from "npm:@supabase/supabase-js@2.49.4";
import {Fault,uuid,tokenPattern,sourceIdentity,findSource,snapshotOf,publicSnapshot,answerOf} from "./handler.mjs";
const BASE=Deno.env.get("SUPABASE_URL")!,KEY=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,ORIGIN="https://app.hacerlofc.com";
const headers={"Access-Control-Allow-Origin":ORIGIN,"Access-Control-Allow-Methods":"POST, OPTIONS","Access-Control-Allow-Headers":"authorization, apikey, content-type","Content-Type":"application/json","Cache-Control":"no-store"};
const out=(v:unknown,status=200)=>new Response(JSON.stringify(v),{status,headers});
const service={Authorization:"Bearer "+KEY,apikey:KEY,"Content-Type":"application/json"};
const random=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,"0")).join("");
const bucket=createClient(BASE,KEY,{auth:{persistSession:false,autoRefreshToken:false}}).storage.from("hacerlo-learning-video");
async function api(path:string,body?:unknown,h:Record<string,string>=service,method=body===undefined?"GET":"POST"){
 const r=await fetch(BASE+path,{method,headers:h,...(body===undefined?{}:{body:JSON.stringify(body)}),signal:AbortSignal.timeout(12000)});
 if(!r.ok)throw new Fault(r.status===401?"Sesión no válida.":"No se pudo consultar el recurso.",r.status===401?401:503);
 const text=await r.text();return text?JSON.parse(text):null;
}
const rpc=(name:string,b:unknown)=>api("/rest/v1/rpc/"+name,b);
const scope=(s:any)=>new URLSearchParams({initiative_id:"eq."+s.initiativeId,source_area:"eq."+s.area,action_id:"eq."+s.actionId,resource_id:"eq."+s.resourceId}).toString();
async function admin(req:Request,id:string){
 const Authorization=req.headers.get("authorization")||"",apikey=req.headers.get("apikey")||"";
 if(!Authorization.startsWith("Bearer ")||!apikey)throw new Fault("Inicia sesión con tu cuenta HACERLO.",401);
 const h={Authorization,apikey,"Content-Type":"application/json"},u=await api("/auth/v1/user",undefined,h);
 if(!uuid.test(u?.id||"")||u.is_anonymous===true)throw new Fault("Cuenta no válida.",401);
 const rows=await api("/rest/v1/initiatives?id=eq."+id+"&select=id,organization_id,app_state",undefined,h);
 if(rows?.length!==1||await api("/rest/v1/rpc/can_edit_org",{p_org:rows[0].organization_id},h)!==true)throw new Fault("No tienes permiso para gestionar esta iniciativa.",403);
 return rows[0];
}
async function signed(v:any,seconds=900){
 if(!v)return [];
 const paths=[v.path,...(v.parts||[])],{data,error}=await bucket.createSignedUrls(paths,seconds);
 const urls=paths.map(path=>data?.find(item=>item.path===path)?.signedUrl);
 if(error||urls.some(u=>!u))throw new Fault("El archivo de video no está disponible.",409);
 return urls;
}
async function meta(row:any){
 if(!row||!row.active)return {active:false};
 return {active:true,revision:row.source_revision,url:ORIGIN+"/recurso.html#"+row.token,stats:await rpc("hcr_stats",{p_id:row.id,p_revision:row.source_revision})};
}
async function findPublic(token:string){
 if(!tokenPattern.test(token||""))throw new Fault("Enlace no válido.",404);
 const rows=await api("/rest/v1/hcr_publications?token=eq."+token+"&active=eq.true&limit=1");
 const row=rows?.[0];if(!row)throw new Fault("El enlace está desactivado o no existe.",404);
 const initiatives=await api("/rest/v1/initiatives?id=eq."+row.initiative_id+"&select=app_state");
 if(!findSource(initiatives?.[0]?.app_state,{area:row.source_area,actionId:row.action_id,resourceId:row.resource_id}))throw new Fault("El recurso ya no está disponible.",404);
 return row;
}
async function record(row:any,visitor:string,key:string,detail:unknown={}){
 await api("/rest/v1/hcr_interactions?on_conflict=publication_id,source_revision,visitor_id,event_key",{publication_id:row.id,source_revision:row.source_revision,visitor_id:visitor,event_key:key,detail},{...service,Prefer:"resolution=ignore-duplicates,return=minimal"});
}
async function hasOpen(row:any,visitor:string){
 const q=new URLSearchParams({publication_id:"eq."+row.id,source_revision:"eq."+row.source_revision,visitor_id:"eq."+visitor,event_key:"eq.open",select:"event_key"});
 return (await api("/rest/v1/hcr_interactions?"+q))?.length===1;
}
Deno.serve(async req=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers});
 if(req.method!=="POST")return out({detail:"Método no permitido."},405);
 try{
  const raw=await req.text();if(raw.length>12000)throw new Fault("Solicitud demasiado grande.",413);
  let b:any;try{b=JSON.parse(raw)}catch{throw new Fault("Solicitud no válida.");}
  if(!b||typeof b!=="object")throw new Fault("Solicitud no válida.");
  if(["status","publish","revoke"].includes(b.action)){
   const s=sourceIdentity(b),i=await admin(req,s.initiativeId),path="/rest/v1/hcr_publications?"+scope(s);
   if(b.action==="revoke"){
    await api(path,{active:false},{...service,Prefer:"return=minimal"},"PATCH");return out({active:false});
   }
   const resource=findSource(i.app_state,s);
   if(!resource)throw new Fault("El recurso no está guardado en la iniciativa.",404);
   const [existing]=await api(path+"&limit=1");
   if(b.action==="status")return out(await meta(existing));
   if(typeof b.revision!=="string"||!b.revision||b.revision.length>80||resource.updatedAt!==b.revision)throw new Fault("Guarda y sincroniza la versión del recurso antes de compartir.",409);
   if(existing?.active&&existing.source_revision===b.revision)return out(await meta(existing));
   const snapshot=snapshotOf(resource,i.id,b.artifact);
   if(snapshot.video)await signed(snapshot.video,60);
   const row=await rpc("hcr_publish",{p_initiative:i.id,p_area:s.area,p_action:s.actionId,p_resource:s.resourceId,p_revision:b.revision,p_token:random(),p_snapshot:snapshot});
   return out(await meta(row));
  }
  if(!["open","answer","complete"].includes(b.action)||!uuid.test(b.visitor||""))throw new Fault("Solicitud no válida.");
  const row=await findPublic(b.token);
  if(b.action==="open"){
   const urls=await signed(row.snapshot.video);
   await record(row,b.visitor,"open");
   return out({resource:publicSnapshot(row.snapshot,urls),revision:row.source_revision});
  }
  if(b.revision!==row.source_revision||!await hasOpen(row,b.visitor))throw new Fault("Actualiza el enlace antes de continuar.",409);
  if(b.action==="answer"){
   const result=answerOf(row.snapshot,b.index,b.selected);
   await record(row,b.visitor,"q:"+b.index,{selected:b.selected,correct:result.correct});
   return out(result);
  }
  const expected=row.snapshot.kind==="video"?(row.snapshot.video?.question?1:0):(row.snapshot.questions?.length||0);
  if(expected){
   const filter=new URLSearchParams({publication_id:"eq."+row.id,source_revision:"eq."+row.source_revision,visitor_id:"eq."+b.visitor,event_key:"like.q:*",select:"event_key"});
   if((await api("/rest/v1/hcr_interactions?"+filter))?.length!==expected)throw new Fault("Responde las preguntas antes de finalizar.",409);
  }
  // Completion is declared by the visitor; it is not evidence of measured playback.
  await record(row,b.visitor,"complete",{declared:true});return out({completed:true});
 }catch(e){return out({detail:e instanceof Fault?e.message:"No se pudo procesar el recurso."},e instanceof Fault?e.status:503);}
});
