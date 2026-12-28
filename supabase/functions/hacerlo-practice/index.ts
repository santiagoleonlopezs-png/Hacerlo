// Public capability endpoint; never exposes credentials, all admin actions validate the JWT and tenant.
const BASE=Deno.env.get("SUPABASE_URL")!;
const SERVICE=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const ENGINE="https://hacerlo-engine.onrender.com";
const origin="https://app.hacerlofc.com";
const headers={"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Methods":"POST, OPTIONS","Access-Control-Allow-Headers":"authorization, apikey, content-type","Content-Type":"application/json","Cache-Control":"no-store"};
const out=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers});
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const secret=/^[a-f0-9]{64}$/;
const random=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),x=>x.toString(16).padStart(2,"0")).join("");
const hash=async (v:string)=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(v))),x=>x.toString(16).padStart(2,"0")).join("");
const clip=(v:unknown,n:number)=>typeof v==="string"?v.trim().slice(0,n):"";
const svc={"Authorization":"Bearer "+SERVICE,apikey:SERVICE,"Content-Type":"application/json"};
class Fault extends Error {status:number;constructor(msg:string,status=400){super(msg);this.status=status;}}
async function json(path:string,body:unknown=undefined,h:Record<string,string>=svc,method=body===undefined?"GET":"POST"){
 const r=await fetch(BASE+path,{method,headers:h,...(body===undefined?{}:{body:JSON.stringify(body)}),signal:AbortSignal.timeout(12000)});
 const v=await r.json().catch(()=>null);
 if(!r.ok){if(v?.code==="P0001")throw new Fault(clip(v.message,200)||"No se pudo continuar.",409);throw new Fault("No se pudo consultar la práctica.",r.status===401?401:503)}
 return v;
}
const rpc=(name:string,data:unknown)=>json("/rest/v1/rpc/"+name,data);
const linkFields="id,initiative_id,token,topic,audience_ids,behavior_ids,mode,identity_mode,created_at,expires_at,active,max_attempts,attempts,scenario";
const publicLink=(l:any)=>({id:l.id,topic:l.topic,audienceIds:l.audience_ids,behaviorIds:l.behavior_ids,mode:l.mode,identityMode:l.identity_mode,loginRequired:l.identity_mode==="account",title:l.scenario?.title||"",role:l.scenario?.role||"",expiresAt:l.expires_at,active:l.active,attempts:l.attempts,maxAttempts:l.max_attempts,url:origin+"/practicar.html#"+l.token});
async function participantUser(req:Request){
 const jwt=req.headers.get("authorization")||"",api=req.headers.get("apikey")||"";
 if(!jwt.startsWith("Bearer ")||!api)throw new Fault("Inicia sesión con tu cuenta de HACERLO.",401);
 const user=await json("/auth/v1/user",undefined,{Authorization:jwt,apikey:api,"Content-Type":"application/json"});
 if(!uuid.test(user?.id||"")||user.is_anonymous===true)throw new Fault("Inicia sesión con una cuenta de HACERLO.",401);
 return {id:user.id,identifier:clip(user.email||user.phone||user.id,120)};
}
async function admin(req:Request,b:any){
 if(!uuid.test(b.initiativeId||""))throw new Fault("Iniciativa inválida.");
 const jwt=req.headers.get("authorization")||"",api=req.headers.get("apikey")||"";
 if(!jwt.startsWith("Bearer ")||!api)throw new Fault("Inicia sesión.",401);
 const h={Authorization:jwt,apikey:api,"Content-Type":"application/json"};
 const user=await json("/auth/v1/user",undefined,h);
 if(!user?.id)throw new Fault("Inicia sesión.",401);
 const rows=await json("/rest/v1/initiatives?id=eq."+b.initiativeId+"&select=id,organization_id,app_state",undefined,h);
 if(!Array.isArray(rows)||rows.length!==1||await json("/rest/v1/rpc/can_edit_org",{p_org:rows[0].organization_id},h)!==true)throw new Fault("No tienes permisos para gestionar estas prácticas.",403);
 return rows[0];
}
async function workerReady(requireRoles=false){
 try{const r=await fetch(ENGINE+"/api/health",{signal:AbortSignal.timeout(65000)});const h=await r.json();return r.ok&&h.public_practice==="ticket-v1"&&h.ai!=="not-configured"&&(!requireRoles||h.adaptive_lab==="practice-v4-roles")}catch{return false}
}
function scenario(v:any){
 const sc={title:clip(v?.title,120),role:clip(v?.role,120),situation:clip(v?.situation,900),opening:clip(v?.opening,600),criteria:Array.isArray(v?.criteria)?[...new Set(v.criteria.map((c:unknown)=>clip(c,200)).filter(Boolean))].slice(0,5):[],techniques:Array.isArray(v?.techniques)?v.techniques.filter((k:unknown)=>["practice","feedback","demonstration","planning","problem_solving","prompts"].includes(String(k))).slice(0,3):[]};
 const participantRole=clip(v?.participantRole,120)||"Participante",starter=v?.starter==="participant"?"participant":"character";
 const emotion=["Tranquilo","Confundido","Frustrado","Enojado","Desconfiado","Ansioso","Entusiasmado"].includes(v?.emotion)?v.emotion:"Tranquilo";
 const intensity=Number.isInteger(v?.intensity)&&v.intensity>=1&&v.intensity<=10?v.intensity:5;
 if(!sc.title||!sc.role||!sc.situation||(starter==="character"&&!sc.opening)||sc.criteria.length<2)throw new Fault("Escenario incompleto.");
 if(v?.rolesExplicit===true&&sc.role.toLowerCase()===participantRole.toLowerCase())throw new Fault("Los roles deben ser distintos.");
 const n=sc.criteria.length,weights=v?.weights??Array.from({length:n},(_,i)=>Math.floor(100/n)+(i<100%n?1:0));
 if(!Array.isArray(weights)||weights.length!==n||weights.some((w:unknown)=>typeof w!=="number"||!Number.isInteger(w)||w<1||w>100)||weights.reduce((a:number,b:number)=>a+b,0)!==100)throw new Fault("Los pesos deben sumar 100%.");
 return {...sc,participantRole,starter,emotion,intensity,adaptiveEmotion:v?.adaptiveEmotion!==false,rolesExplicit:v?.rolesExplicit===true,brief:clip(v?.brief,1400),intention:clip(v?.intention,600),boundaries:clip(v?.boundaries,1000),weights};
}
Deno.serve(async req=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers});
 if(req.method!=="POST")return out({detail:"Método no permitido."},405);
 if(!BASE||!SERVICE)return out({detail:"Prácticas aún no configuradas."},503);
 try{
  const raw=await req.text();if(raw.length>24000)throw new Fault("Solicitud demasiado grande.",413);
  const b=JSON.parse(raw);if(!b||typeof b!=="object"||Array.isArray(b))throw new Fault("Solicitud inválida.");
  if(["list","create","close"].includes(b.action)){
   const initiative=await admin(req,b);
   await rpc("hla_cleanup",{}); // removes abandoned conversation data on use
   if(b.action==="create"){
    if(!await workerReady(b.scenario?.rolesExplicit===true||b.scenario?.starter==="participant"))throw new Fault("El motor de prácticas externas aún no está disponible.",503);
    const selection=(values:unknown,rows:any)=>{const ids=Array.isArray(values)?[...new Set(values.map(String))]:[];const available=new Set((Array.isArray(rows)?rows:[]).map((r:any)=>String(r.id)));if(!ids.length||ids.length>500||!(ids.length===1&&ids[0]==="__transversal__")&&ids.some(id=>!available.has(id)))throw new Fault("Revisa las audiencias y comportamientos de la iniciativa.");return ids;};
    const audienceIds=selection(b.audienceIds,initiative.app_state?.audiences),behaviorIds=selection(b.behaviorIds,initiative.app_state?.behaviors);
    const sc=scenario(b.scenario),mode=b.mode==="voice"?"voice":"chat",identity=b.loginRequired===true?"account":(["code","name"].includes(b.identityMode)?b.identityMode:"code");
    const quota=Number(b.maxAttempts||25);if(!Number.isInteger(quota)||quota<1||quota>50)throw new Fault("Límite entre 1 y 50 prácticas.");
    const existing=await json("/rest/v1/hla_links?initiative_id=eq."+b.initiativeId+"&active=eq.true&expires_at=gt."+encodeURIComponent(new Date().toISOString())+"&select=id&limit=10");
    if(existing.length>=10)throw new Fault("Cierra alguno de los 10 enlaces activos antes de crear otro.",409);
    const rows=await json("/rest/v1/hla_links",{initiative_id:b.initiativeId,token:random(),scenario:sc,topic:clip(b.topic,600),audience_ids:audienceIds,behavior_ids:behaviorIds,mode,identity_mode:identity,difficulty:["inicial","media","alta"].includes(b.difficulty)?b.difficulty:"media",max_attempts:quota},{...svc,Prefer:"return=representation"});
    return out({link:publicLink(rows[0])});
   }
   const links=await json("/rest/v1/hla_links?initiative_id=eq."+b.initiativeId+"&select="+linkFields+"&order=created_at.desc&limit=100");
   if(b.action==="close"){
    if(!uuid.test(b.linkId||"")||!links.some((l:any)=>l.id===b.linkId))throw new Fault("Enlace no disponible.",404);
    await rpc("hla_close",{p_link:b.linkId});return out({ok:true});
   }
   const ids=links.map((l:any)=>l.id);
   const attempts=ids.length?await json("/rest/v1/hla_attempts?link_id=in.("+ids.join(",")+")&select=id,link_id,participant,participant_user_id,started_at,finished_at,status,responses,answers,evaluation&order=started_at.desc&limit=1000"):[];
   return out({links:links.map(publicLink),attempts});
  }
  if(b.action==="info"||b.action==="start"){
   if(!secret.test(b.token||""))throw new Fault("Enlace inválido.",404);
   const rows=await json("/rest/v1/hla_links?token=eq."+b.token+"&select="+linkFields);
   const l=rows?.[0];
   if(!l||!l.active||Date.parse(l.expires_at)<=Date.now()||l.attempts>=l.max_attempts)throw new Fault("Este enlace ya no está disponible.",410);
   const loginRequired=l.identity_mode==="account";
   let user=null;
   if(loginRequired){
    if(b.action==="info"&&!req.headers.get("authorization"))return out({loginRequired:true});
    user=await participantUser(req);
   }
   if(b.action==="info")return out({title:l.scenario.title,role:l.scenario.role,participantRole:l.scenario.participantRole||"Participante",starter:l.scenario.starter||"character",situation:l.scenario.situation,mode:l.mode,identityMode:l.identity_mode,loginRequired,participant:user?.identifier||""});
   if(b.consent!==true)throw new Fault("Debes aceptar las condiciones de la práctica.");
   if(!await workerReady())throw new Fault("El motor de IA no está disponible. Intenta más tarde.",503);
   await rpc("hla_cleanup",{});
   const session=random(),start=await rpc("hla_start",{p_token:b.token,p_hash:await hash(session),p_participant:user?.identifier||clip(b.participant,120),p_user_id:user?.id||null});
   return out({...start,session});
  }
  if(b.action==="turn"||b.action==="evaluate"){
   if(!secret.test(b.session||"")||!uuid.test(b.requestId||"")||!Number.isInteger(b.count)||b.count<1||b.count>10)throw new Fault("Sesión inválida.",401);
   const api=req.headers.get("apikey")||"";
   if(!api)throw new Fault("No se pudo verificar el acceso.",401);
   const ticket=random(),ticketHash=await hash(ticket),sessionHash=await hash(b.session);
   const rows=await json("/rest/v1/hla_attempts?session_hash=eq."+sessionHash+"&select=participant_user_id");
   if(rows?.length!==1)throw new Fault("Sesión inválida.",401);
   let userId=null;
   if(rows[0].participant_user_id){const user=await participantUser(req);userId=user.id;if(userId!==rows[0].participant_user_id)throw new Fault("Esta práctica pertenece a otra cuenta.",403);}
   const claim=await rpc("hla_claim",{p_hash:sessionHash,p_operation:b.action,p_text:clip(b.text,1200),p_count:b.count,p_request:b.requestId,p_ticket_hash:ticketHash,p_user_id:userId});
   if(claim.cached)return out(claim.cached);
   try{
    const r=await fetch(ENGINE+"/api/ai/public-practice",{method:"POST",headers:{"Content-Type":"application/json","X-Supabase-Apikey":api},body:JSON.stringify({ticket}),signal:AbortSignal.timeout(90000)});
    const data=await r.json().catch(()=>null);
    if(!r.ok||!data||typeof data!=="object")throw new Fault(typeof data?.detail==="string"?clip(data.detail,300):"El motor no respondió. Reintenta.",r.status===429?429:503);
    const stored=await rpc("hla_finish",{p_hash:sessionHash,p_ticket_hash:ticketHash,p_result:data});
    if(!stored)throw new Fault("La sesión se cerró antes de guardar el resultado.",409);
    return out(stored);
   }catch(e){await rpc("hla_finish",{p_hash:sessionHash,p_ticket_hash:ticketHash,p_result:null}).catch(()=>{});throw e;}
  }
  throw new Fault("Acción no reconocida.");
 }catch(e){return out({detail:e instanceof Fault?e.message:"No se pudo conectar con la práctica. Reintenta."},e instanceof Fault?e.status:503)}
});

