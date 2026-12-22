const assert=require('node:assert/strict');
(async()=>{
 const {whatsappTestHandler}=await import('../supabase/functions/hacerlo-whatsapp-test/handler.mjs');
 const initiativeId='00000000-0000-4000-8000-000000000010';
 const settings={WHATSAPP_TEST_OPERATOR_EMAIL:'operator@example.invalid',WHATSAPP_TEST_ACCESS_TOKEN:'fake_test_token',WHATSAPP_TEST_RECIPIENT:'573001234567'};
 let access={email:'operator@example.invalid',verified:true,canEdit:true};
 let calls=0,last=null,providerCode=null,providerThrows=false;
 const handler=whatsappTestHandler({
  env:key=>settings[key],
  authorize:async(token,id)=> token==='valid_session'&&id===initiativeId?access:null,
  fetcher:async(url,opts)=>{calls++;last={url,opts};if(providerThrows)throw Error('provider unavailable');return Response.json(providerCode?{error:{code:providerCode,message:'private provider response'}}:{messages:[{id:'fake_wamid'}]},{status:providerCode?400:200});}
 });
 const valid={action:'send',initiativeId,consent:true,to:'573001234567',message:'Hola, prueba https://app.hacerlofc.com/ruta.html'};
 const request=(data=valid,{token='valid_session',origin='https://app.hacerlofc.com',method='POST'}={})=>handler(new Request('https://example.invalid',{method,headers:{Authorization:'Bearer '+token,Origin:origin,'Content-Type':'application/json'},...(method==='POST'?{body:JSON.stringify(data)}:{})}));
 async function rejects(data,code,opts){const result=await request(data,opts);assert.equal(result.status,code);return await result.json();}
 const status=await request({action:'status',initiativeId});
 assert.deepEqual(await status.json(),{ok:true,configured:true,test:true});
 await rejects(valid,401,{token:''});
 await rejects(valid,403,{origin:'https://evil.example'});
 await rejects({...valid,initiativeId:'00000000-0000-4000-8000-000000000011'},401);
 access={...access,canEdit:false};await rejects(valid,403);access={...access,canEdit:true};
 access={...access,verified:false};await rejects(valid,403);access={...access,verified:true};
 access={...access,email:'other@example.invalid'};await rejects(valid,403);access={...access,email:settings.WHATSAPP_TEST_OPERATOR_EMAIL};
 await rejects({...valid,consent:false},403);
 await rejects({...valid,to:'573001234568'},403);
 await rejects({...valid,message:'x'.repeat(3501)},400);
 const token=settings.WHATSAPP_TEST_ACCESS_TOKEN;delete settings.WHATSAPP_TEST_ACCESS_TOKEN;
 await rejects(valid,503);settings.WHATSAPP_TEST_ACCESS_TOKEN=token;
 assert.equal(calls,0);
 const success=await request({...valid,phoneNumberId:'production-id',template:'paid-test'});
 assert.deepEqual(await success.json(),{ok:true,accepted:true,test:true});
 assert.equal(calls,1);
 assert.equal(last.url,'https://graph.facebook.com/v25.0/1515794274952098/messages');
 const payload=JSON.parse(last.opts.body);
 assert.deepEqual(payload,{messaging_product:'whatsapp',recipient_type:'individual',to:valid.to,type:'text',text:{body:valid.message,preview_url:false}});
 assert.equal(last.opts.headers.Authorization,'Bearer fake_test_token');
 providerCode=190;const expired=await rejects(valid,502);assert.match(expired.error,/expiró/);assert.doesNotMatch(JSON.stringify(expired),/private provider response|fake_test_token/);
 providerCode=131047;assert.match((await rejects(valid,502)).error,/ventana de conversación/);
 providerThrows=true;assert.match((await rejects(valid,502)).error,/Comprueba tu WhatsApp/);
 console.log('WhatsApp prueba: sesión, autorización, destinatario, consentimiento, transport fijo, errores y privacidad OK');
})().catch(e=>{console.error(e);process.exit(1)});
