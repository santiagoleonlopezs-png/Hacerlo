const assert=require('node:assert/strict'),{createHmac}=require('node:crypto');
(async()=>{
 const {whatsappDistributionHandler,waProductionConfig,waResourceUrl}=await import('../supabase/functions/hacerlo-whatsapp-distribution/handler.mjs');
 const org=crypto.randomUUID(),initiative=crypto.randomUUID(),user=crypto.randomUUID(),waba='1234567890123',phoneId='1234567890321',a='573001234567',b='573101234567',c='573201234567';
 const template='Tu organización te comparte un recurso de HACERLO: {{1}}. Accede aquí: {{2}}. Si no deseas recibir estas comunicaciones, responde BAJA.';
 const values={ENABLED:'true',ORG_ID:org,PHONE_ID:phoneId,WABA_ID:waba,ACCESS_TOKEN:'fixture-token-'+('x'.repeat(40)),TEMPLATE:'hacerlo_recurso_v1',LANGUAGE:'es_CO',DAILY_LIMIT:'100',WORKER_SECRET:'worker-'+('x'.repeat(40)),WEBHOOK_VERIFY_TOKEN:'verify-'+('x'.repeat(20)),APP_SECRET:'signature-'+('x'.repeat(20))};
 const env=k=>values[k.replace('WHATSAPP_PROD_','')];
 let orgId=org,canEdit=true,ready=true,providerError='',templateApproved=true,sendMode='ok',heartbeat=0;
 const consent=new Set(),jobs=[],batches=[],providerCalls=[],events=[];
 const store={
  countConsents:async(o,p)=>p.filter(v=>consent.has(v)).length,consent:async(o,u,p)=>p.forEach(v=>consent.add(v)),
  revoke:async(o,p)=>p.forEach(v=>consent.delete(v)),hasConsent:async(o,p)=>consent.has(p),
  senderAllowed:async()=>canEdit,workerReady:async()=>ready,heartbeat:async()=>{heartbeat++;},
  enqueue:async x=>{if(batches.some(y=>y.requestKey===x.requestKey))throw {code:'23505'};
   const id=crypto.randomUUID();batches.push({...x,id});for(const p of x.phones)jobs.push({item_id:crypto.randomUUID(),batch_id:id,phone:p,title:x.title,resource_url:x.url,template_name:x.template,template_language:x.language,sender_user_id:x.user,state:'queued',dueAt:x.dueAt});return id;},
  claim:async()=>jobs.filter(j=>j.state==='queued'&&Date.parse(j.dueAt)<=Date.now()).map(j=>{j.state='processing';return j;}),
  finish:async(o,id,state,providerId,code)=>Object.assign(jobs.find(j=>j.item_id===id),{state,providerId,code}),
  delivery:async(o,id,state)=>{events.push({o,id,state});const job=jobs.find(j=>j.providerId===id);if(job)job.state=state;},
  cancel:async(o,i,id)=>{let n=0;for(const j of jobs)if(j.batch_id===id&&j.state==='queued'){j.state='cancelled';n++;}return n;},
  history:async()=>batches.map(x=>({batch_id:x.id,title:x.title,due_at:x.dueAt,recipient_count:x.phones.length,states:{queued:jobs.filter(j=>j.batch_id===x.id&&j.state==='queued').length}}))
 };
 const fetcher=async(url,options)=>{
  if(url.endsWith('/messages')){
   providerCalls.push(JSON.parse(options.body));
   if(sendMode==='unknown')throw Error('provider timeout');
   if(sendMode==='expired')return Response.json({error:{code:190}},{status:401});
   return Response.json({messages:[{id:'wamid.'+crypto.randomUUID()}]});
  }
  if(providerError==='expired')return Response.json({error:{code:190}},{status:401});
  if(url.includes('/phone_numbers'))return Response.json({data:[{id:phoneId}]});
  if(url.includes('/message_templates'))return Response.json({data:[{name:values.TEMPLATE,status:templateApproved?'APPROVED':'PENDING',language:'es_CO',components:[{type:'BODY',text:template}]}]});
  throw Error('Unexpected network '+url);
 };
 const handler=whatsappDistributionHandler({env,authorize:async(token,id)=>token==='fixture'&&id===initiative?{orgId,userId:user,canEdit}:null,store,fetcher});
 const route='https://example.invalid/functions/v1/hacerlo-whatsapp-distribution';
 async function call(data,status=200,token='fixture'){const r=await handler(new Request(route,{method:'POST',headers:{Authorization:'Bearer '+token},body:JSON.stringify({initiativeId:initiative,...data})}));const v=await r.json();assert.equal(r.status,status,JSON.stringify(v));return v;}
 assert.equal(waProductionConfig(env).ready,true);
 values.PHONE_ID='1515794274952098';assert.equal(waProductionConfig(env).ready,false);
 assert.equal((await call({action:'status'})).configured,false);values.PHONE_ID=phoneId;
 values.ENABLED='false';await call({action:'consent',phones:[a],attested:true,evidence:'Registro'},503);values.ENABLED='true';
 orgId=crypto.randomUUID();assert.equal((await call({action:'status'})).configured,false);orgId=org;canEdit=false;await call({action:'status'},403);canEdit=true;
 assert.equal(waResourceUrl('https://evil.invalid/recurso.html#123'),'');assert.equal(waResourceUrl('https://app.hacerlofc.com/recurso.html#test'),'https://app.hacerlofc.com/recurso.html#test');
 providerError='expired';let st=await call({action:'status'});assert.equal(st.configured,false);assert.match(st.note,/expiró/);providerError='';
 templateApproved=false;assert.equal((await call({action:'status'})).configured,false);templateApproved=true;
 ready=false;assert.equal((await call({action:'status'})).configured,false);ready=true;assert.equal((await call({action:'status'})).configured,true);
 const draft={title:'Lectura',resourceUrl:'https://app.hacerlofc.com/recurso.html#fixture',phones:[a,b,a]};
 let preview=await call({...draft,action:'preview'});assert.equal(preview.count,2);assert.equal(preview.missing,2);assert.equal(providerCalls.length,0);
 await call({...draft,action:'enqueue',digest:preview.digest,requestKey:crypto.randomUUID(),attested:true},409);
 await call({action:'consent',phones:[a,b],evidence:'Prueba',attested:false},400);
 await call({action:'consent',phones:[a,b],evidence:'Registro explícito ficticio',attested:true});
 preview=await call({...draft,action:'preview'});assert.equal(preview.consented,2);
 await call({...draft,action:'enqueue',title:'Otro',digest:preview.digest,requestKey:crypto.randomUUID(),attested:true},409);
 await call({...draft,action:'preview',resourceUrl:'https://evil.invalid/recurso.html#x'},400);
 const key=crypto.randomUUID(),queued=await call({...draft,action:'enqueue',digest:preview.digest,requestKey:key,attested:true},202);assert.equal(queued.status,'queued');assert.equal(providerCalls.length,0);
 await call({...draft,action:'enqueue',digest:preview.digest,requestKey:key,attested:true},409);
 await call({action:'worker'},403);assert.equal(providerCalls.length,0);
 await call({action:'revoke',phones:[b],attested:true});
 await call({action:'worker'},200,values.WORKER_SECRET);assert.equal(providerCalls.length,1);assert.equal(heartbeat,1);
 assert.equal(providerCalls[0].to,a);assert.equal(providerCalls[0].type,'template');assert.equal(providerCalls[0].template.components[0].parameters[1].text,draft.resourceUrl);
 assert.equal(jobs.find(j=>j.phone===b).state,'cancelled');assert.equal(jobs.find(j=>j.phone===a).state,'accepted');
 await call({action:'worker'},200,values.WORKER_SECRET);assert.equal(providerCalls.length,1);
 const future={...draft,phones:[a],scheduledFor:new Date(Date.now()+3600000).toISOString()};
 preview=await call({...future,action:'preview'});const scheduled=await call({...future,action:'enqueue',digest:preview.digest,requestKey:crypto.randomUUID(),attested:true},202);assert.equal(scheduled.status,'scheduled');
 await call({action:'worker'},200,values.WORKER_SECRET);assert.equal(providerCalls.length,1);
 const cancelled=await call({action:'cancel',batchId:scheduled.batchId,attested:true});assert.equal(cancelled.cancelled,1);
 await call({action:'consent',phones:[c],evidence:'Otro registro ficticio',attested:true});
 const uncertain={...draft,phones:[c]};preview=await call({...uncertain,action:'preview'});
 await call({...uncertain,action:'enqueue',digest:preview.digest,requestKey:crypto.randomUUID(),attested:true},202);
 sendMode='unknown';await call({action:'worker'},200,values.WORKER_SECRET);assert.equal(jobs.find(j=>j.phone===c).state,'unknown');
 await call({action:'worker'},200,values.WORKER_SECRET);assert.equal(providerCalls.length,2);
 const id=jobs.find(j=>j.phone===a).providerId,webhook={object:'whatsapp_business_account',entry:[{id:waba,changes:[{field:'messages',value:{metadata:{phone_number_id:phoneId},statuses:[{id,status:'delivered'}],messages:[{from:a,text:{body:'BAJA'}}]}}]}]};
 const raw=JSON.stringify(webhook),signed='sha256='+createHmac('sha256',values.APP_SECRET).update(raw).digest('hex');
 let r=await handler(new Request(route,{method:'POST',headers:{'X-Hub-Signature-256':'sha256=invalid'},body:raw}));assert.equal(r.status,403);assert.equal(consent.has(a),true);
 r=await handler(new Request(route,{method:'POST',headers:{'X-Hub-Signature-256':signed},body:raw}));assert.equal(r.status,200);assert.equal(consent.has(a),false);assert.equal(events[0].state,'delivered');
 values.ENABLED='false';assert.equal((await call({action:'history'})).batches.length,3);await call({action:'revoke',phones:[b],attested:true});values.ENABLED='true';
 assert.equal(providerCalls.length,2);
 console.log('P5B: tenant aislado, bloqueo de número de prueba/token/plantilla/worker, opt-in, revisión, cola, programación, idempotencia, opt-out, firma y no reenvío incierto (Meta simulado).');
})().catch(e=>{console.error(e);process.exitCode=1});
