// Test-only transport. The sender is intentionally fixed to Meta's test number
// from HACERLO's developer setup. There is no production/automatic-send path.
const TEST_PHONE_ID = '1515794274952098';
const TEST_PHONE = '15556602550';
const origins = new Set(['https://app.hacerlofc.com','https://hacerlofc.com','https://www.hacerlofc.com','https://santiagoleonlopezs-png.github.io']);
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const e164 = /^[1-9]\d{7,14}$/;
export function whatsappTestHandler({env,authorize,fetcher}) {
 return async (request) => {
  const origin=request.headers.get('Origin')||'';
  const cors={
   'Access-Control-Allow-Origin':origins.has(origin)?origin:'https://app.hacerlofc.com',
   'Access-Control-Allow-Headers':'authorization, x-client-info, apikey, content-type',
   'Access-Control-Allow-Methods':'POST, OPTIONS','Vary':'Origin'
  };
  const json=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'}});
  if(origin&&!origins.has(origin))return json({error:'Origen no permitido.'},403);
  if(request.method==='OPTIONS')return new Response(null,{status:204,headers:cors});
  if(request.method!=='POST')return json({error:'Método no permitido.'},405);
  const bearer=request.headers.get('Authorization')||'';
  if(!bearer.startsWith('Bearer ')||!bearer.slice(7).trim())return json({error:'Inicia sesión.'},401);
  let b;
  try {
   const raw=await request.text();
   if(raw.length>16000)return json({error:'Mensaje demasiado largo.'},413);
   b=JSON.parse(raw);
  } catch {return json({error:'Solicitud inválida.'},400);}
  if(!b||!['status','send'].includes(b.action)||typeof b.initiativeId!=='string'||!uuid.test(b.initiativeId))return json({error:'Selecciona una iniciativa válida.'},400);
  let access;
  try{access=await authorize(bearer.slice(7),b.initiativeId);}catch{return json({error:'No se pudo verificar la sesión.'},503);}
  if(!access)return json({error:'Sesión inválida.'},401);
  const operator=(env('WHATSAPP_TEST_OPERATOR_EMAIL')||'').trim().toLowerCase();
  if(!access.canEdit||!access.verified||!operator||access.email.toLowerCase()!==operator)return json({error:'La prueba de WhatsApp solo está habilitada para el operador autorizado.'},403);
  const token=(env('WHATSAPP_TEST_ACCESS_TOKEN')||'').trim();
  const to=(env('WHATSAPP_TEST_RECIPIENT')||'').trim().replace(/^\+/,'');
  const configured=!!token&&e164.test(to)&&to!==TEST_PHONE;
  if(b.action==='status')return json({ok:true,configured,test:true});
  if(!configured)return json({error:'Faltan las credenciales privadas o el destinatario de prueba en Supabase.'},503);
  if(b.consent!==true||typeof b.to!=='string'||b.to!==to)return json({error:'Confirma la autorización y utiliza exclusivamente el número verificado de prueba.'},403);
  const message=typeof b.message==='string'?b.message.trim():'';
  if(!message||[...message].length>3500)return json({error:'Escribe un texto de máximo 3500 caracteres.'},400);
  // Do not log any access token, recipient, response body or message content.
  // Only non-template text, no fallback to potentially billable templates.
  try {
   const response=await fetcher('https://graph.facebook.com/v25.0/'+TEST_PHONE_ID+'/messages',{
    method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
    body:JSON.stringify({messaging_product:'whatsapp',recipient_type:'individual',to,type:'text',text:{body:message,preview_url:false}}),
    signal:AbortSignal.timeout(18000)
   });
   const result=await response.json().catch(()=>null);
   if(!response.ok||!result?.messages?.[0]?.id){
    const code=Number(result?.error?.code);
    const messages={
     190:'El identificador de acceso expiró o no es válido. Genera uno nuevo en Meta y actualízalo en Supabase.',
     131030:'Meta no reconoce ese destinatario de prueba. Verifica el número en el panel de pruebas.',
     131047:'La ventana de conversación se cerró. Responde al mensaje de prueba de Meta desde tu WhatsApp y vuelve a intentar.',
     131026:'Meta no pudo entregar el mensaje. Verifica el destinatario de prueba.',
     130429:'Meta limitó el número de solicitudes. Espera antes de intentar otro envío.',
     131056:'Se alcanzó el límite de mensajes para ese destinatario. Espera antes de reintentar.'
    };
    return json({error:messages[code]||'Meta no aceptó el envío. Revisa el token, los permisos y el destinatario en Meta.'},502);
   }
   // Accepted by the provider is not confirmation of delivery/read.
   return json({ok:true,accepted:true,test:true});
  } catch {
   return json({error:'No se pudo confirmar la respuesta de Meta. Comprueba tu WhatsApp antes de intentar otro envío.'},502);
  }
 };
}
