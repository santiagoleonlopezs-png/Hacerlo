// Production transport is separate from the test account and disabled until all credentials,
// explicit organization binding, approved template, webhook, scheduler and daily limit exist.
const origins=new Set(['https://app.hacerlofc.com','https://hacerlofc.com','https://www.hacerlofc.com','https://santiagoleonlopezs-png.github.io']);
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const e164=/^[1-9]\d{7,14}$/;
const templateBody='Tu organización te comparte un recurso de HACERLO: {{1}}. Accede aquí: {{2}}. Si no deseas recibir estas comunicaciones, responde BAJA.';
const testPhoneId='1515794274952098';
const graph='https://graph.facebook.com/v25.0/';
const equal=(a,b)=>{if(typeof a!=='string'||typeof b!=='string'||a.length!==b.length)return false;let d=0;for(let i=0;i<a.length;i++)d|=a.charCodeAt(i)^b.charCodeAt(i);return d===0;};
const hash=async(value)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(value)))),x=>x.toString(16).padStart(2,'0')).join('');
const signed=async(secret,raw)=>{const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);return 'sha256='+Array.from(new Uint8Array(await crypto.subtle.sign('HMAC',key,new TextEncoder().encode(raw))),x=>x.toString(16).padStart(2,'0')).join('');};
const text=(v,max)=>typeof v==='string'&&v.trim().length<=max?v.trim():'';
export function waProductionConfig(env){
 const get=k=>(env('WHATSAPP_PROD_'+k)||'').trim();
 const c={enabled:get('ENABLED')==='true',org:get('ORG_ID'),phoneId:get('PHONE_ID'),wabaId:get('WABA_ID'),token:get('ACCESS_TOKEN'),template:get('TEMPLATE'),language:get('LANGUAGE'),dailyLimit:Number(get('DAILY_LIMIT')),workerSecret:get('WORKER_SECRET'),verifyToken:get('WEBHOOK_VERIFY_TOKEN'),appSecret:get('APP_SECRET')};
 c.webhookReady=uuid.test(c.org)&&/^\d{5,25}$/.test(c.phoneId)&&c.phoneId!==testPhoneId&&/^\d{5,25}$/.test(c.wabaId)&&c.verifyToken.length>=16&&c.appSecret.length>=16;
 c.ready=c.enabled&&uuid.test(c.org)&&/^\d{5,25}$/.test(c.phoneId)&&c.phoneId!==testPhoneId&&/^\d{5,25}$/.test(c.wabaId)&&c.token.length>=30&&/^[a-z0-9_]{1,100}$/.test(c.template)&&/^[a-z]{2}(?:_[A-Z]{2})?$/.test(c.language)&&Number.isInteger(c.dailyLimit)&&c.dailyLimit>=1&&c.dailyLimit<=1000&&c.workerSecret.length>=32&&c.verifyToken.length>=16&&c.appSecret.length>=16;
 return c;
}
export function waResourceUrl(value){
 if(typeof value!=='string'||value.length>1000)return '';
 try{const u=new URL(value);if(u.origin!=='https://app.hacerlofc.com'||u.username||u.password||!['/recurso.html','/ruta.html','/responder.html','/practicar.html'].includes(u.pathname)||(!u.search&&!u.hash))return '';return u.href;}catch{return '';}
}
const normalizedPhones=values=>Array.isArray(values)&&values.length>=1&&values.length<=1000&&values.every(v=>typeof v==='string'&&e164.test(v))?[...new Set(values)]:null;
async function graphCheck(c,fetcher){
 const get=async(path)=>{const r=await fetcher(graph+path,{headers:{Authorization:'Bearer '+c.token},signal:AbortSignal.timeout(10000)});const b=await r.json().catch(()=>null);if(!r.ok){const err=new Error(Number(b?.error?.code)===190?'El token de producción expiró o no es válido. Actualízalo en Meta y Supabase.':'Meta rechazó la comprobación de permisos o configuración.');throw err;}return b;};
 const phones=await get(c.wabaId+'/phone_numbers?fields=id&limit=100');
 if(!Array.isArray(phones?.data)||!phones.data.some(x=>String(x.id)===c.phoneId))throw Error('El número de producción no pertenece a la cuenta de WhatsApp configurada.');
 const templates=await get(c.wabaId+'/message_templates?name='+encodeURIComponent(c.template)+'&fields=name,status,language,components&limit=30');
 const approved=templates?.data?.find(x=>x.name===c.template&&x.language===c.language&&x.status==='APPROVED');
 if(!approved||!Array.isArray(approved.components)||approved.components.length!==1||approved.components[0].type!=='BODY'||approved.components[0].text!==templateBody)throw Error('No se encontró la plantilla aprobada con el formato exacto de HACERLO.');
 return true;
}
export function whatsappDistributionHandler({env,authorize,store,fetcher}){
 return async request=>{
  const c=waProductionConfig(env),origin=request.headers.get('Origin')||'',cors={'Access-Control-Allow-Origin':origins.has(origin)?origin:'https://app.hacerlofc.com','Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info','Access-Control-Allow-Methods':'POST, OPTIONS','Vary':'Origin'};
  const json=(v,status=200)=>new Response(JSON.stringify(v),{status,headers:{...cors,'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'}});
  const url=new URL(request.url),signature=request.headers.get('X-Hub-Signature-256');
  if(request.method==='GET'){
   if(c.webhookReady&&url.searchParams.get('hub.mode')==='subscribe'&&equal(url.searchParams.get('hub.verify_token'),c.verifyToken))return new Response(url.searchParams.get('hub.challenge')||'',{status:200,headers:{'Cache-Control':'no-store'}});
   return json({error:'No autorizado.'},403);
  }
  if(request.method==='OPTIONS')return new Response(null,{status:204,headers:cors});
  if(request.method!=='POST')return json({error:'Método no permitido.'},405);
  if(origin&&!origins.has(origin))return json({error:'Origen no permitido.'},403);
  let raw,b;try{raw=await request.text();if(raw.length>100000)return json({error:'Solicitud demasiado grande.'},413);b=JSON.parse(raw);}catch{return json({error:'Solicitud inválida.'},400);}
  // Meta delivery/opt-out callbacks: independently authenticated and constrained to the configured production phone.
  if(signature||b?.object==='whatsapp_business_account'){
   if(!c.webhookReady||!equal(signature,await signed(c.appSecret,raw)))return json({error:'Firma inválida.'},403);
   try{
    for(const entry of Array.isArray(b.entry)?b.entry:[]){
     if(String(entry.id)!==c.wabaId)continue;
     for(const change of Array.isArray(entry.changes)?entry.changes:[]){
      const v=change?.value;if(change.field!=='messages'||String(v?.metadata?.phone_number_id)!==c.phoneId)continue;
      for(const s of Array.isArray(v.statuses)?v.statuses:[])if(typeof s.id==='string'&&['sent','delivered','read','failed'].includes(s.status))await store.delivery(c.org,s.id,s.status);
      for(const m of Array.isArray(v.messages)?v.messages:[])if(e164.test(String(m.from||''))&&/^(baja|stop|cancelar|salir|unsubscribe|no más|no mas)$/i.test(String(m.text?.body||'').trim()))await store.revoke(c.org,[String(m.from)],null);
     }
    }
    return json({ok:true});
   }catch{return json({error:'No se pudo registrar el evento.'},503);}
  }
  if(b?.action==='worker'){
   if(!c.ready||!equal(request.headers.get('Authorization'),'Bearer '+c.workerSecret))return json({error:'Trabajador no autorizado o sin configurar.'},403);
   try{
    await store.heartbeat(c.org);
    const jobs=await store.claim(c.org,10);
    if(jobs.length){try{await graphCheck(c,fetcher);}catch{
     await Promise.all(jobs.map(job=>store.finish(c.org,job.item_id,'failed',null,'CONFIG_NOT_READY')));
     return json({ok:true,processed:jobs.length,note:'Meta no confirmó la conexión. No se enviaron los mensajes de este lote.'});
    }}
    await Promise.all(jobs.map(async job=>{
     let state='unknown',code='PROVIDER_UNCERTAIN',providerId=null;
     try{
      if(job.template_name!==c.template||job.template_language!==c.language){state='cancelled';code='TEMPLATE_CHANGED';}
      else if(!await store.senderAllowed(c.org,job.sender_user_id)){state='cancelled';code='SENDER_NOT_AUTHORIZED';}
      else if(!await store.hasConsent(c.org,job.phone)){state='cancelled';code='OPT_OUT';}
      else{
       const response=await fetcher(graph+c.phoneId+'/messages',{method:'POST',headers:{Authorization:'Bearer '+c.token,'Content-Type':'application/json'},signal:AbortSignal.timeout(12000),body:JSON.stringify({messaging_product:'whatsapp',recipient_type:'individual',to:job.phone,type:'template',template:{name:c.template,language:{code:c.language},components:[{type:'body',parameters:[{type:'text',text:job.title},{type:'text',text:job.resource_url}]}]}})});
       const result=await response.json().catch(()=>null);
       if(response.ok&&typeof result?.messages?.[0]?.id==='string'){state='accepted';code=null;providerId=result.messages[0].id;}
       else if(response.status>=400&&response.status<500){state='failed';code=Number(result?.error?.code)===190?'ACCESS_TOKEN_EXPIRED':'META_REJECTED';}
      }
     }catch{/* Never retry an ambiguous Meta response automatically. */}
     await store.finish(c.org,job.item_id,state,providerId,code);
    }));
    return json({ok:true,processed:jobs.length});
   }catch{return json({error:'No se pudo procesar la cola. Las solicitudes inciertas no se reenvían automáticamente.'},503);}
  }
  const bearer=request.headers.get('Authorization')||'';
  if(!bearer.startsWith('Bearer ')||!uuid.test(String(b?.initiativeId||'')))return json({error:'Inicia sesión y selecciona una iniciativa.'},401);
  let access;try{access=await authorize(bearer.slice(7),b.initiativeId);}catch{return json({error:'No se pudo verificar la sesión.'},503);}
  if(!access?.canEdit||!access.userId||!access.orgId)return json({error:'Necesitas permiso de edición en la iniciativa.'},403);
  if(access.orgId!==c.org||(!c.ready&&!['history','cancel','revoke'].includes(b.action))){
   if(b.action==='status')return json({ok:true,configured:false,note:'WhatsApp de producción no está habilitado para esta fábrica. Puedes compartir manualmente.'});
   return json({error:'WhatsApp de producción no está habilitado para esta fábrica.'},503);
  }
  const org=access.orgId;
  try{
   if(b.action==='status'){
    try{await graphCheck(c,fetcher);const worker=await store.workerReady(org);return json({ok:true,configured:worker,template:templateBody,dailyLimit:c.dailyLimit,note:worker?'Número, plantilla aprobada y trabajador verificados.':'Meta está listo; falta iniciar el trabajador de programación.'});}
    catch(err){return json({ok:true,configured:false,note:err.message||'No se pudo comprobar la conexión de Meta.'});}
   }
   if(b.action==='history')return json({ok:true,batches:await store.history(org,b.initiativeId)});
   if(b.action==='cancel'){
    if(!uuid.test(String(b.batchId||''))||b.attested!==true)return json({error:'Confirma la cancelación del envío pendiente.'},400);
    const cancelled=await store.cancel(org,b.initiativeId,b.batchId);
    if(cancelled===null)return json({error:'No se encontró esa distribución en la iniciativa.'},404);
    return json({ok:true,cancelled});
   }
   const phones=normalizedPhones(b.phones);if(!phones)return json({error:'Agrega celulares internacionales válidos, hasta 1000 por operación.'},400);
   if(b.action==='consent'){
    const evidence=text(b.evidence,300);
    if(b.attested!==true||evidence.length<5)return json({error:'Registra la evidencia del consentimiento explícito de cada destinatario.'},400);
    await store.consent(org,access.userId,phones,evidence);return json({ok:true,recorded:phones.length});
   }
   if(b.action==='revoke'){if(b.attested!==true)return json({error:'Confirma la revocación.'},400);await store.revoke(org,phones,access.userId);return json({ok:true,revoked:phones.length});}
   if(!['preview','enqueue'].includes(b.action))return json({error:'Operación inválida.'},400);
   const title=text(b.title,120),resource=waResourceUrl(b.resourceUrl);
   if(!title||/[\r\n\t]/.test(title)||!resource)return json({error:'Usa un título de hasta 120 caracteres y un enlace publicado de HACERLO.'},400);
   let schedule='';
   if(b.scheduledFor){const d=new Date(b.scheduledFor),delta=d.getTime()-Date.now();if(!Number.isFinite(delta)||delta<10*60000||delta>30*86400000)return json({error:'Programa entre 10 minutos y 30 días.'},400);schedule=d.toISOString();}
   const active=await store.countConsents(org,phones),digest=await hash([access.userId,org,b.initiativeId,title,resource,phones,schedule,c.template,c.language]);
   if(b.action==='preview'){
    let ready=false,note='';try{await graphCheck(c,fetcher);ready=await store.workerReady(org);if(!ready)note='Falta iniciar el trabajador de programación.';}catch(e){note=e.message;}
    return json({ok:true,configured:ready,count:phones.length,consented:active,missing:phones.length-active,template:templateBody,digest,dailyLimit:c.dailyLimit,note});
   }
   if(b.attested!==true||!uuid.test(String(b.requestKey||''))||b.digest!==digest||active!==phones.length)return json({error:'Confirma la revisión y el consentimiento de todos los destinatarios.'},409);
   if(phones.length>c.dailyLimit)return json({error:'La lista supera el límite diario configurado para esta fábrica.'},429);
   await graphCheck(c,fetcher);if(!await store.workerReady(org))return json({error:'No está activo el trabajador de programación; no se guardó el envío.'},503);
   const batch=await store.enqueue({org,initiativeId:b.initiativeId,user:access.userId,requestKey:b.requestKey,title,url:resource,phones,dueAt:schedule||new Date().toISOString(),template:c.template,language:c.language,limit:c.dailyLimit});
   return json({ok:true,batchId:batch,count:phones.length,status:schedule?'scheduled':'queued',note:'Registrado en cola. La entrega todavía no está confirmada.'},202);
  }catch(e){
   const message=String(e?.message||'');
   if(message.includes('WA_OPT_IN_REQUIRED'))return json({error:'Cambió el consentimiento. Revisa los destinatarios.'},409);
   if(message.includes('WA_DAILY_LIMIT'))return json({error:'Se alcanzó el límite diario de WhatsApp de esta fábrica.'},429);
   if(e?.code==='23505')return json({error:'Esta solicitud ya está registrada. Revisa Seguimiento antes de repetirla.'},409);
   return json({error:message.startsWith('El token')||message.startsWith('Meta rechazó')||message.startsWith('No se encontró la plantilla')||message.startsWith('El número de producción')?message:'No se pudo completar la solicitud de WhatsApp. Consulta Seguimiento antes de repetirla.'},503);
  }
 };
}
