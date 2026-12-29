// HACERLO | Envío autorizado para el Centro de Activación Conductual.
// Comunicaciones y distribución común: destinatarios registrados y externos autorizados.
// El remitente, la fábrica y los permisos se verifican en el servidor.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.57.0';

const allowedOrigins=new Set([
 'https://app.hacerlofc.com','https://hacerlofc.com','https://www.hacerlofc.com',
 'https://santiagoleonlopezs-png.github.io'
]);
// Remitente propio del Centro de Activación; cambiarlo requiere despliegue, no altera el correo comercial.
const activationSender='HACERLO <activacion@notificaciones.hacerlofc.com>';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const validEmail=(s:string)=>s.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
const validDistributionEmail=(s:string)=>s.length<=254&&!s.includes('..')&&/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/.test(s);
const digest=async(value:unknown)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(value)))),b=>b.toString(16).padStart(2,'0')).join('');
const escapeHtml=(s:string)=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;','\'':'&#39;'}[c]||c));
const text=(v:unknown,max:number)=>typeof v==='string'?v.trim().slice(0,max):'';
const now=()=>new Date().toISOString();

Deno.serve(async(request:Request)=>{
 const origin=request.headers.get('Origin')||'';
 const cors={
  'Access-Control-Allow-Origin':allowedOrigins.has(origin)?origin:'https://app.hacerlofc.com',
  'Access-Control-Allow-Headers':'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods':'POST, OPTIONS',
  'Vary':'Origin'
 };
 const json=(data:unknown,status=200)=>new Response(JSON.stringify(data),{
  status,headers:{...cors,'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'}
 });
 if(request.method==='OPTIONS')return new Response(null,{status:204,headers:cors});
 if(request.method!=='POST')return json({error:'Método no permitido.'},405);
 if(origin&&!allowedOrigins.has(origin))return json({error:'Origen no permitido.'},403);
 const bearer=request.headers.get('Authorization')||'';
 if(!bearer.startsWith('Bearer '))return json({error:'Debes iniciar sesión.'},401);
 const url=Deno.env.get('SUPABASE_URL')||'';
 const anon=Deno.env.get('SUPABASE_ANON_KEY')||'';
 const secret=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')||'';
 if(!url||!anon||!secret)return json({error:'Servidor de activación sin configurar.'},503);
 const caller=createClient(url,anon,{global:{headers:{Authorization:bearer}},auth:{persistSession:false,autoRefreshToken:false}});
 const {data:{user},error:userError}=await caller.auth.getUser(bearer.slice(7));
 if(userError||!user||user.is_anonymous)return json({error:'Sesión inválida.'},401);
 const service=createClient(url,secret,{auth:{persistSession:false,autoRefreshToken:false}});
 // Clave privada cifrada en Supabase Vault. Solo la función con service_role puede consultarla.
 const activationResendKey=async():Promise<string>=>{
  const {data,error}=await service.rpc('hacerlo_resend_activation_key');
  return !error&&typeof data==='string'&&/^re_[a-zA-Z0-9_-]{20,}$/.test(data)?data:'';
 };
 let body:any;
 try{body=await request.json()}catch{return json({error:'Solicitud inválida.'},400)}
 const mode=body?.mode;
 // Comprobación sin revelar credenciales: el usuario puede ver si está
 // listo para enviar antes de confirmar una comunicación real.
 if(mode==='status'){
  const apiKey=await activationResendKey();
  const fromValue=activationSender;
  const sender=fromValue.match(/<([^<>]+)>/)?.[1]||fromValue.trim();
  const senderValid=validEmail(sender);
  const missing=[...(!apiKey?['RESEND_API_KEY']:[]),...(!senderValid?['SENDER_INVALID']:[])];
  return json({ok:true,configured:missing.length===0,missing,
    tracking_configured:!!Deno.env.get('RESEND_WEBHOOK_SECRET'),distribution_enabled:true,
    domain:senderValid?sender.split('@')[1]:'',
    note:missing.length?'Configura los secretos en Supabase antes de enviar.':
      'Configuración presente; la entrega y el dominio aún requieren un envío de prueba.'});
 }
 // Conciliación explícita y de solo lectura del estado más reciente en Resend.
 // No requiere webhook; no crea ni reenvía mensajes. Limitada a correos propios.
 if(mode==='refresh'){
  const initiativeId=text(body?.initiative_id,60);
  if(!uuid.test(initiativeId))return json({error:'Selecciona una iniciativa válida.'},400);
  const {data:initiative,error:initiativeError}=await caller.from('initiatives')
   .select('id,organization_id').eq('id',initiativeId).maybeSingle();
  if(initiativeError||!initiative)return json({error:'No tienes acceso a esta iniciativa.'},403);
  const {data:canEdit,error:permissionError}=await caller.rpc('can_edit_org',{p_org:initiative.organization_id});
  if(permissionError||canEdit!==true)return json({error:'Necesitas permiso de edición en una fábrica activa.'},403);
  const resendKey=Deno.env.get('RESEND_API_KEY')||await activationResendKey();
  if(!resendKey)return json({error:'No se ha configurado Resend.'},503);
  const service=createClient(url,secret,{auth:{persistSession:false,autoRefreshToken:false}});
  const {data:sends,error:sendsError}=await service.from('activation_sends').select('id')
   .eq('initiative_id',initiativeId).eq('organization_id',initiative.organization_id)
   .order('submitted_at',{ascending:false}).limit(10);
  if(sendsError)return json({error:'No se pudo consultar el historial de envíos.'},503);
  const ids=(sends||[]).map((s:any)=>s.id);
  if(!ids.length)return json({ok:true,checked:0,note:'No hay correos de esta iniciativa para verificar.'});
  const {data:items,error:itemsError}=await service.from('activation_email_items')
   .select('id,activation_id,organization_id,resend_email_id,last_synced_at,provider_last_event,delivered_at,opened_at,clicked_at,bounced_at,complained_at,suppressed_at,failed_at,delayed_at,delivery_status')
   .in('activation_id',ids).eq('organization_id',initiative.organization_id)
   .order('last_synced_at',{ascending:true,nullsFirst:true}).order('created_at',{ascending:false}).limit(100);
  if(itemsError)return json({error:'No se pudieron consultar los identificadores de los correos.'},503);
  let checked=0,changed=0,failed=0,denied=0,throttled=0;
  const counts:Record<string,number>={};
  const touched=new Set<string>();
  for(const item of items||[]){
   if(checked>=10)break;
   const last=item.last_synced_at?new Date(item.last_synced_at).getTime():0;
   if(Date.now()-last<60*1000)continue;
   if(!/^[a-z0-9-]{8,180}$/i.test(item.resend_email_id))continue;
   checked++;
   try{
    const response=await fetch('https://api.resend.com/emails/'+encodeURIComponent(item.resend_email_id),{
     headers:{Authorization:'Bearer '+resendKey,'User-Agent':'HACERLO-Activation/1.1'}
    });
    if(!response.ok){failed++;if(response.status===403||response.status===401)denied++;if(response.status===429)throttled++;continue;}
    const mail=await response.json();
    const event=String(mail?.last_event||'').toLowerCase();
    const known=['queued','sent','delivered','opened','clicked','bounced','suppressed','complained','failed','delivery_delayed','scheduled'];
    const patch:Record<string,unknown>={last_synced_at:now()};
    if(known.includes(event)){
     patch.provider_last_event=event;
     counts[event]=(counts[event]||0)+1;
    }else counts.unknown=(counts.unknown||0)+1;
    if(known.includes(event)){
     const observed=now();
     const map:Record<string,string>={
      delivered:'delivered_at',opened:'opened_at',clicked:'clicked_at',bounced:'bounced_at',
      complained:'complained_at',suppressed:'suppressed_at',failed:'failed_at',
      delivery_delayed:'delayed_at'
     };
     const col=map[event];
     if(col&&!item[col])patch[col]=observed;
     // Abierto/clicado implica que Resend registró interacción posterior a entrega.
     // Esta inferencia operativa nunca se utiliza como evidencia de adopción.
     if(['opened','clicked'].includes(event)&&!item.delivered_at)patch.delivered_at=observed;
     if(event==='clicked'&&!item.opened_at)patch.opened_at=observed;
     if(['delivered','bounced','suppressed','complained','failed','delivery_delayed'].includes(event))
      patch.delivery_status=event==='delivery_delayed'?'delayed':event;
    }
    const {error:updateError}=await service.from('activation_email_items')
     .update(patch).eq('id',item.id).eq('organization_id',initiative.organization_id);
    if(updateError){failed++;continue;}
    touched.add(item.activation_id);changed++;
   }catch{failed++;}
  }
  for(const activationId of touched){
   const {data:totals,error:statsError}=await service.rpc('activation_delivery_totals',{
    p_activation:activationId,p_org:initiative.organization_id
   });
   if(statsError||!totals){failed++;continue;}
   const {by_state:byState,...metrics}=totals;
   const {error:totalError}=await service.from('activation_sends').update({
    ...metrics,delivery_check_at:now(),delivery_check_result:byState,
    event_updated_at:now()
   }).eq('id',activationId).eq('initiative_id',initiativeId).eq('organization_id',initiative.organization_id);
   if(totalError)failed++;
  }
  return json({ok:true,checked,updated:changed,errors:failed,permission_denied:denied,
   rate_limited:throttled,statuses:counts,
   note:denied?'La clave actual permite enviar pero no consultar el correo. Comprueba el envío en el panel de Resend o habilita el webhook.':
   'Consulta del último estado de Resend. No sustituye los eventos completos del webhook y no mide adopción.'});
 }
 const initiativeId=text(body?.initiative_id,60);
 const actionIndex=body?.action_index;
 const openId=body?.open_production_id;
 const isOpen=openId!==undefined;
 const kind=body?.kind;
 const isDistribution=kind==='distribucion';
 const distributionEmails:string[]=isDistribution&&Array.isArray(body?.recipient_emails)?[...new Set<string>(body.recipient_emails.map((v:unknown)=>typeof v==='string'?v.trim().toLowerCase():''))]:[];
 if(isDistribution&&(!distributionEmails.length||distributionEmails.some(v=>!validDistributionEmail(v))||typeof body?.subject!=='string'||body.subject.trim().length>140||typeof body?.message!=='string'||body.message.trim().length>2400||isOpen||actionIndex!==undefined||body?.pulse_publication_id||body?.cta||body?.manual_email||body?.audience_ids?.length||body?.contact_ids?.length||body?.sequence_id||body?.sequence_step))return json({error:'Revisa los destinatarios y el mensaje: asunto hasta 140 y cuerpo hasta 2400 caracteres.'},400);
 const requestKey=text(body?.request_key,60);
 const subject=text(body?.subject,140);
 const message=text(body?.message,2400);
 const cta=text(body?.cta,450);
 const sequenceStep=text(body?.sequence_step,70);
 const sequenceId=text(body?.sequence_id,100);
 const scheduledFor=text(body?.scheduled_for,50);
 const audienceIds=Array.isArray(body?.audience_ids)?
   [...new Set(body.audience_ids.filter((a:unknown)=>typeof a==='string'&&a.length<=100))]:[];
 const contactIds=Array.isArray(body?.contact_ids)?
   [...new Set(body.contact_ids.filter((a:unknown)=>typeof a==='string'&&a.length<=100))]:[];
 const manualEmail=text(body?.manual_email,254).toLowerCase();
 const manualName=text(body?.manual_name,120);
 if((manualEmail&&!validEmail(manualEmail))||
    (body?.manual_email!=null&&typeof body.manual_email!=='string'))
  return json({error:'Revisa los contactos y el correo manual.'},400);
 if(!['preview','send'].includes(mode)||!uuid.test(initiativeId)||
    (!isDistribution&&(isOpen?(typeof openId!=='string'||!uuid.test(openId)||actionIndex!==undefined||!sequenceId||!!body.pulse_publication_id)
           :(!Number.isSafeInteger(actionIndex)||actionIndex<0)))||
    !['comunicacion','reconocimiento','distribucion'].includes(kind)||
    (!isDistribution&&!audienceIds.length&&!contactIds.length&&!manualEmail)||
    !subject||!message)return json({error:'Selecciona una audiencia, un contacto o escribe un correo individual válido.'},400);
 if(mode==='send'&&!uuid.test(requestKey))return json({error:'Identificador de envío inválido.'},400);
 if(mode==='send'&&body?.consent_attested!==true)return json({error:'Confirma que tienes autorización para comunicarte con estos destinatarios.'},403);
 const offset=body?.offset??0;
 if(!Number.isSafeInteger(offset)||offset<0||(offset&&mode!=='send'))return json({error:'Progreso de envío inválido.'},400);
 let scheduledIso='';
 if(scheduledFor){
  const when=new Date(scheduledFor),delta=when.getTime()-Date.now();
  if(!Number.isFinite(when.getTime())||delta<(offset?1:10*60*1000)||delta>30*24*60*60*1000)return json({error:'Programa el envío entre 10 minutos y 30 días a partir de ahora.'},422);
  scheduledIso=when.toISOString();
 }
 const {data:initiative,error:initiativeError}=await caller.from('initiatives')
   .select('id,organization_id,app_state').eq('id',initiativeId).maybeSingle();
 if(initiativeError||!initiative)return json({error:'No tienes acceso a esa iniciativa.'},403);
 // La función SQL comprueba rol editor/administrador Y vigencia de la fábrica.
 const {data:canEdit,error:permissionError}=await caller.rpc('can_edit_org',{p_org:initiative.organization_id});
 if(permissionError||canEdit!==true)return json({error:'Necesitas permiso de edición en una fábrica activa para enviar.'},403);
 const state=initiative.app_state||{};
 // No aceptar un índice del plan como alternativa a una producción ausente.
 const matches=isOpen&&Array.isArray(state.openProductionsV1)?
   state.openProductionsV1.filter((a:any)=>a?.id===openId):[];
 const action=isDistribution?{name:'Distribución de recurso',mechanisms:['distribucion']}:isOpen?(matches.length===1?matches[0]:null):Array.isArray(state.actions)?state.actions[actionIndex]:null;
 if(isOpen&&(action?.openKind!==kind||!Array.isArray(action.activationSequence)||
    !action.activationSequence.some((s:any)=>s?.id===sequenceId&&s?.kind===kind&&s?.status==='draft')))
  return json({error:'La producción abierta cambió. Vuelve a abrir el borrador.'},409);
 const mechanisms=Array.isArray(action?.mechanisms)?action.mechanisms:
   (action?.mechanismRecords?Object.keys(action.mechanismRecords):[]);
 if(!action||!mechanisms.includes(kind))return json({error:'Esta intervención no tiene habilitado el mecanismo seleccionado.'},400);
 const audiences=Array.isArray(state.audiences)?state.audiences:[];
 const audienceSet=new Set(audienceIds),contactSet=new Set(contactIds);
 const selected=audiences.filter((a:any)=>audienceSet.has(String(a?.id)));
 if(selected.length!==audienceIds.length)return json({error:'Una o más audiencias ya no existen.'},409);
 // Resolver los IDs de personas dentro del tenant; nunca confiar en emails asociados a IDs enviados por cliente.
 const recipients=new Map<string,{name:string,source:string}>();
 const addEmail=(v:unknown,name:unknown,source:string)=>{
  if(typeof v!=='string')return;
  const email=v.trim().toLowerCase();
  if(validEmail(email)){
   const existing=recipients.get(email);
   if(!existing||(!existing.name&&text(name,120)))
    recipients.set(email,{name:text(name,120),source});
  }
 };
 const people=Array.isArray(state.audiencePeople)?state.audiencePeople:[];
 const contacts=people.filter((p:any)=>contactSet.has(String(p?.id)));
 if(contacts.length!==contactIds.length)return json({error:'Alguna persona seleccionada ya no existe en esta iniciativa.'},409);
 for(const audience of selected)addEmail(audience?.email||audience?.correo,audience?.name,'audiencia');
 for(const person of people){
  if(audienceSet.has(String(person?.audienceId)))addEmail(person?.email||person?.correo,person?.name,'audiencia');
 }
 for(const person of contacts){
  const email=String(person?.email||person?.correo||'').trim().toLowerCase();
  if(!validEmail(email))return json({error:'Alguna persona no tiene correo válido. Corrígelo en Gestión de audiencias.'},422);
  addEmail(email,person?.name,'contacto');
 }
 if(manualEmail)addEmail(manualEmail,manualName,'manual');
 let manualCount=manualEmail?1:0;
 if(isDistribution){
  const registered=new Set<string>();
  for(const person of people){
   const email=String(person?.email||person?.correo||'').trim().toLowerCase();
   if(validDistributionEmail(email))registered.add(email);
  }
  for(const audience of audiences){
   const email=String(audience?.email||audience?.correo||'').trim().toLowerCase();
   if(validDistributionEmail(email))registered.add(email);
  }
  for(const email of distributionEmails){
   const known=registered.has(email);if(!known)manualCount++;
   addEmail(email,'',known?'directorio':'manual');
  }
  if(manualCount>20)return json({error:'Máximo inicial de 20 correos externos al directorio por usuario y día. Registra previamente a las personas de la iniciativa.'},429);
 }
 const count=recipients.size;
 if(!count)return json({error:'No hay destinatarios con correos válidos.'},422);
 if(manualEmail&&(message.includes('{{nombre}}')||subject.includes('{{nombre}}')||cta.includes('{{nombre}}'))&&!manualName)
  return json({error:'Para usar {{nombre}} con el correo manual, escribe el nombre del destinatario.'},422);
 const audienceNames=selected.map((a:any)=>text(a?.name,100)||'Audiencia');
 const contactNames=contacts.map((p:any)=>text(p?.name,100)||'Persona registrada');
 const distributionDigest=isDistribution?await digest([user.id,initiative.id,initiative.organization_id,subject,message,scheduledIso,[...recipients.entries()]]):'';
 if(mode==='preview')return json({ok:true,recipient_count:count,audiences:audienceNames,
  contacts:contactNames,manual_count:manualCount,...(isDistribution?{confirmation_digest:distributionDigest,configured:!!(await activationResendKey())}:{}),
  note:'Destinatarios únicos verificados. Cada persona recibirá un correo privado.'});
 if(isDistribution&&body?.confirmation_digest!==distributionDigest)return json({error:'El mensaje o destinatarios cambiaron. Vuelve a revisar la distribución.'},409);
 if(Number(body?.expected_count)!==count)return json({error:'La cantidad de destinatarios cambió. Revisa la vista previa antes de enviar.'},409);
 // No aceptar URLs arbitrarias del navegador: resolver el enlace desde la publicación
 // autorizada de esta misma organización, iniciativa, acción y versión.
 let pulseUrl='';
 if(body?.pulse_publication_id){
  const pid=text(body.pulse_publication_id,60);
  if(kind!=='comunicacion'||!uuid.test(pid)||!sequenceId||!action?.id)return json({error:'Enlace de valoración inválido.'},400);
  const {data:publication,error:pulseError}=await caller.from('ee_publications')
   .select('id,token,active,survey_local_id,snapshot').eq('id',pid).eq('initiative_id',initiative.id)
   .eq('organization_id',initiative.organization_id).eq('active',true).maybeSingle();
  const pulse=publication?.snapshot?.communicationPulseV1;
  if(pulseError||!publication||pulse?.actionId!==String(action.id)||pulse?.versionId!==sequenceId||
     publication.survey_local_id!=='pulse:v1:'+String(action.id)+':'+sequenceId||!uuid.test(String(publication.token))||
     publication.snapshot?.anonymous!==true)
   return json({error:'No se pudo comprobar el enlace de valoración de este comunicado. No se envió ningún correo.'},422);
  pulseUrl='https://app.hacerlofc.com/responder.html?t='+encodeURIComponent(String(publication.token));
 }
 const resendKey=await activationResendKey();
 const from=activationSender;
 // Mantener las respuestas en el buzón comercial, aunque el remitente use un subdominio.
 const replyTo=(Deno.env.get('HACERLO_REPLY_TO_EMAIL')||'contacto@hacerlofc.com').trim();
 if(!validEmail(replyTo))return json({error:'La dirección de respuesta de HACERLO no es válida.'},503);
 if(!resendKey||!from)return json({
  error:'El envío está deshabilitado porque falta configurar Resend en Supabase. No se ha enviado ningún correo.',
  code:'EMAIL_NOT_CONFIGURED',missing:[...(!resendKey?['RESEND_API_KEY']:[]),...(!from?['SENDER_INVALID']:[])]
 },503);
 // Conservar la protección para direcciones externas introducidas a mano.
 if(manualCount&&!offset){
  const midnight=new Date();midnight.setUTCHours(0,0,0,0);
  const {data:recent,error:recentError}=await service.from('activation_sends')
   .select('manual_email_count').eq('sender_user_id',user.id).gt('manual_email_count',0)
   .gte('submitted_at',midnight.toISOString());
  if(recentError)return json({error:'No se pudo verificar el límite de correos manuales.'},503);
  const usedManual=(recent||[]).reduce((n:number,r:any)=>n+Number(r.manual_email_count||0),0);
  if(usedManual+manualCount>20)return json({error:'Límite inicial de 20 correos manuales por usuario y día.'},429);
 }
 // Un envío grande puede ocupar varias invocaciones. Vincular el avance al contenido,
 // al orden exacto de los destinatarios y al usuario sin guardar sus direcciones.
 const entries=[...recipients.entries()];
 const checkpoint=async(position:number)=>{
  const input=JSON.stringify([user.id,initiative.id,initiative.organization_id,requestKey,kind,openId,actionIndex,
   sequenceId,sequenceStep,subject,message,cta,action.name,pulseUrl,scheduledIso,from,replyTo,entries,position]);
  const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(input));
  return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
 };
 let log:{id:string,accepted_count?:number,failed_count?:number,failure_summary?:string|null};
 if(offset){
  if(offset>=count)return json({error:'Progreso de envío inválido.'},409);
  // Consumir la continuación una sola vez, incluso ante solicitudes simultáneas.
  const claim=await service.from('activation_sends').update({dispatch_cursor:null})
   .eq('initiative_id',initiative.id).eq('organization_id',initiative.organization_id).eq('sender_user_id',user.id)
   .eq('request_key',requestKey).eq('status','processing').eq('dispatch_cursor',await checkpoint(offset))
   .select('id,accepted_count,failed_count,failure_summary').maybeSingle();
  if(claim.error||!claim.data)return json({error:'El envío ya avanzó o la selección cambió. Revisa Seguimiento antes de continuar.'},409);
  log=claim.data;
 }else{
  const insert={
   initiative_id:initiative.id,organization_id:initiative.organization_id,sender_user_id:user.id,
   // El registro histórico requiere un entero. Las producciones abiertas usan
   // un valor fuera del rango de acciones y se identifican por sequence_id.
   request_key:requestKey,action_index:isDistribution?2147483646:isOpen?2147483647:actionIndex,kind,audience_ids:audienceIds,
   subject,message,cta,recipient_count:count,status:'processing',
   contact_ids:contactIds,manual_email_count:manualCount,
   scheduled_for:scheduledIso||null,sequence_step:sequenceStep||null,sequence_id:sequenceId||null
  };
  const {data:created,error:insertError}=await service.from('activation_sends').insert(insert).select('id').single();
  if(insertError){
   if(insertError.code==='P0001'&&insertError.message?.includes('ACTIVATION_EXTERNAL_QUOTA'))return json({error:'Límite inicial de 20 correos externos al directorio por usuario y día.'},429);
   if(insertError.code==='23505')return json({error:'Este envío ya fue procesado o se encuentra en curso. Consulta el historial antes de intentarlo otra vez.'},409);
   return json({error:'No fue posible registrar el envío. Ningún correo fue enviado.'},503);
  }
  if(!created)return json({error:'No se pudo iniciar el envío.'},503);
  log=created;
 }
 // Personalización individual, escapada antes de componer HTML.
 const personalize=(src:string,name:string)=>isDistribution?src:src
  .replace(/\{\{nombre\}\}/g,name).replace(/\{\{intervencion\}\}/g,text(action?.name,150));
 const contentFor=(name:string)=>{
  const individualSubject=personalize(subject,name),individualMessage=personalize(message,name),individualCta=personalize(cta,name);
  const textBody=individualMessage+(individualCta?'\n\nAcción esperada: '+individualCta:'')+
   (pulseUrl?'\n\nTu opinión cuenta. ¿Cómo te sentiste con esta comunicación? Valórala de forma voluntaria: '+pulseUrl:'')+(isDistribution&&individualMessage.endsWith('✣ HACERLO')?'':'\n\n✣ HACERLO');
  const html='<div style="font:16px/1.65 Arial,sans-serif;max-width:640px;margin:auto;color:#193047">'+
   '<h1 style="font-size:22px;line-height:1.3;margin:0 0 16px">'+escapeHtml(individualSubject)+'</h1>'+
   '<div style="white-space:pre-line">'+escapeHtml(isDistribution?individualMessage.replace(/\n\n✣ HACERLO$/,''):individualMessage)+'</div>'+
   (individualCta?'<p style="padding:14px 16px;background:#f0f7f5;border-radius:10px"><strong>Acción esperada</strong><br>'+escapeHtml(individualCta)+'</p>':'')+
   (pulseUrl?'<div style="margin-top:22px;padding:16px;background:#eef8f6;border-radius:10px"><strong>Tu opinión cuenta</strong><p style="margin:6px 0 12px">¿Cómo te sentiste con esta comunicación? Tu respuesta es voluntaria y no solicita nombre ni correo.</p><a href="'+escapeHtml(pulseUrl)+'" style="display:inline-block;padding:10px 16px;border-radius:8px;background:#176d68;color:#ffffff;text-decoration:none;font-weight:bold">Valorar comunicación</a></div>':'')+
   '<div style="font-size:11px;font-weight:500;line-height:1.4;letter-spacing:.35px;color:#60777b;text-align:right;border-top:1px solid #e1ebeb;padding-top:12px;margin:24px 0 0">✣ HACERLO</div></div>';
  return {subject:individualSubject,html,text:textBody};
 };
 let accepted=Number(log.accepted_count||0),failed=Number(log.failed_count||0),lastError=log.failure_summary||'';
 const started=Date.now();
 // Cada objeto contiene un único To. La programación de Resend usa el endpoint individual.
 const size=scheduledIso?1:100;
 const pause=(ms:number)=>new Promise(resolve=>setTimeout(resolve,ms));
 for(let i=offset;i<count;i+=size){
  if(scheduledIso&&Date.parse(scheduledIso)<=Date.now()){
   failed+=count-i;lastError='Se alcanzó la hora programada. No se enviaron los correos restantes.';break;
  }
  const emails=entries.slice(i,i+size).map(([email,recipient])=>({
   from,to:[email],reply_to:replyTo,...contentFor(recipient.name),...(scheduledIso?{scheduled_at:scheduledIso}:{})
  }));
  const batch=emails.length>1;
  const options={method:'POST',headers:{
   Authorization:'Bearer '+resendKey,'Content-Type':'application/json',
   'Idempotency-Key':requestKey+'-'+i
  },body:JSON.stringify(batch?emails:emails[0])};
  let stop=false;
  try{
   const endpoint='https://api.resend.com/emails'+(batch?'/batch':'');
   let response=await fetch(endpoint,options);
   let result=await response.json().catch(()=>null);
   for(let retry=0;response.status===429&&retry<2;retry++){
    const seconds=Number(response.headers.get('retry-after')||1);
    if(!Number.isFinite(seconds)||seconds>8||/quota_exceeded/.test(result?.name||''))break;
    await pause(Math.max(1,seconds)*1000);
    if(scheduledIso&&Date.parse(scheduledIso)<=Date.now())break;
    response=await fetch(endpoint,options);
    result=await response.json().catch(()=>null);
   }
   if(response.ok){
    accepted+=emails.length;
    const ids=(batch?(Array.isArray(result?.data)?result.data:[]):[result])
     .map((item:any)=>item?.id).filter((id:unknown)=>typeof id==='string'&&id.length>0);
    if(ids.length!==emails.length)lastError='Resend aceptó correos sin proporcionar todo el seguimiento.';
    if(ids.length){
     const tracking=ids.map((providerId:string)=>({
      activation_id:log.id,organization_id:initiative.organization_id,
      resend_email_id:providerId,delivery_status:'accepted'
     }));
     try{
      const {error}=await service.from('activation_email_items').insert(tracking);
      if(error)throw error;
     }catch{lastError='Resend aceptó el envío, pero faltan datos de seguimiento. No lo repitas.';}
    }
   }else{
    failed+=emails.length;
    lastError=/quota_exceeded/.test(result?.name||'')?'Se alcanzó la cuota de correo del proveedor.':
     'Resend rechazó uno o más mensajes ('+response.status+').';
    stop=response.status===429||response.status===401||response.status===403||response.status>=500;
   }
  }catch{failed+=emails.length;lastError='Error de comunicación con el servicio de correo. Revisa Seguimiento antes de reintentar.';stop=true;}
  const next=i+emails.length;
  if(stop){failed+=count-next;break;}
  if(next===count)break;
  // Dar tiempo al navegador para renovar la solicitud sin duplicar el envío ni la confirmación.
  const more=body?.supports_continuation===true&&Date.now()-started>=25000;
  if(more||batch||next%10===0){
   const {error}=await service.from('activation_sends').update({
    accepted_count:accepted,failed_count:failed,failure_summary:lastError,
    dispatch_cursor:more?await checkpoint(next):null
   }).eq('id',log.id);
   if(error)return json({error:'No se pudo guardar el progreso. Verifica el estado del envío antes de repetirlo.'},503);
  }
  if(more)return json({ok:true,status:'processing',accepted_count:accepted,failed_count:failed,
   recipient_count:count,log_id:log.id,next_offset:next});
 }
 const status=failed===0?(scheduledIso?'scheduled':'sent'):accepted>0?'partial':'failed';
 const {error:finalError}=await service.from('activation_sends').update({
  status,accepted_count:accepted,failed_count:failed,finished_at:now(),
  failure_summary:lastError
 }).eq('id',log.id);
 if(finalError)return json({error:'No se pudo actualizar el historial. Verifica el estado del envío antes de repetirlo.'},503);
 return json({ok:accepted>0,status,accepted_count:accepted,failed_count:failed,
  ...(accepted===0?{error:lastError||'Resend no aceptó el envío; no se registraron destinatarios aceptados.'}:{}),
  recipient_count:count,log_id:log.id,
  scheduled_for:scheduledIso||null,
  note:scheduledIso?'Programado en el proveedor; todavía no se ha entregado.':'Aceptado por el proveedor no equivale a entregado ni leído.'},accepted>0?200:502);
});
