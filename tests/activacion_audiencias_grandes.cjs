/* Integración aislada de la función real con Resend y Supabase simulados. */
const {stripTypeScriptTypes}=require('node:module'),vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict');
const initiative=crypto.randomUUID(),org=crypto.randomUUID(),user=crypto.randomUUID();
const audiences=Array.from({length:25},(_,i)=>({id:'a'+i,name:'Audiencia '+i}));
const people=Array.from({length:257},(_,i)=>({id:'p'+i,name:'Persona '+i,email:'p'+i+'@example.invalid',audienceId:'a'+i%25}));
const state={actions:[{name:'Pruebas',mechanisms:['comunicacion']}],audiences,
 audiencePeople:people.concat({...people[0],id:'dup',email:' P0@EXAMPLE.INVALID '})};
let permission=true,configured=true;
const caller={
 auth:{getUser:async()=>({data:{user:{id:user}}})},
 from(name){assert.equal(name,'initiatives');return this;},select(){return this;},
 eq(k,v){assert.equal(v,initiative);return this;},
 maybeSingle(){return {data:{id:initiative,organization_id:org,app_state:state}};},
 rpc:async(name,params)=>{assert.equal(name,'can_edit_org');assert.equal(params.p_org,org);return {data:permission};}
};
const logs=[],tracking=[],requests=[];
const service={
 rpc:async name=>{assert.equal(name,'hacerlo_resend_activation_key');return {data:configured?'re_'+'t'.repeat(30):''};},
 from(table){
  if(table==='activation_email_items')return {insert:async rows=>{tracking.push(...rows);return {error:null};}};
  assert.equal(table,'activation_sends');
  return {
   select(){return {eq(){return this;},gt(){return this;},gte(){return {data:logs.filter(row=>row.manual_email_count>0)};}};},
   insert(row){return {select:()=>({single:()=>{
    if(logs.some(l=>l.request_key===row.request_key))return {error:{code:'23505'}};
    if(row.manual_email_count>0&&logs.reduce((n,r)=>n+(r.manual_email_count||0),0)+row.manual_email_count>20)return {error:{code:'P0001',message:'ACTIVATION_EXTERNAL_QUOTA'}};
    const data={...row,id:crypto.randomUUID()};logs.push(data);return {data:{id:data.id}};
   }})};},
   update(patch){
    const where={};
    const apply=()=>{const row=logs.find(l=>Object.entries(where).every(([k,v])=>l[k]===v));return {data:row?{...Object.assign(row,patch)}:null};};
    return {eq(k,v){where[k]=v;return this;},select(){return this;},maybeSingle:apply,then:resolve=>resolve(apply())};
   }
  };
 }
};
let serve,delay=0,clock=Date.now(),failAt=-1,throttle=false;
class MockDate extends Date{static now(){return clock;}}
const handler=fs.readFileSync('supabase/functions/hacerlo-activation-email/index.ts','utf8').replace(/^import .*;$/m,'');
vm.runInNewContext(stripTypeScriptTypes(handler),{
 Deno:{serve:fn=>{serve=fn;},env:{get:k=>k==='HACERLO_REPLY_TO_EMAIL'?'pruebas@example.invalid':k}},
 Request,Response,crypto,TextEncoder,Date:MockDate,setTimeout:fn=>fn(),
 createClient:(_,key)=>key==='SUPABASE_ANON_KEY'?caller:service,
 fetch:async(url,options)=>{
  clock+=delay;
  const data=JSON.parse(options.body),key=options.headers['Idempotency-Key'];
  requests.push({url,key,data});
  if(throttle){throttle=false;return Response.json({name:'rate_limit_exceeded'},{status:429,headers:{'retry-after':'1'}});}
  if(requests.length===failAt)return Response.json({name:'daily_quota_exceeded'},{status:429});
  const id=()=>({id:crypto.randomUUID()});
  return Response.json(Array.isArray(data)?{data:data.map(id)}:id());
 }
});
const base={mode:'send',kind:'comunicacion',initiative_id:initiative,action_index:0,subject:'Hola {{nombre}}',message:'Aviso para {{nombre}}',
 audience_ids:audiences.map(a=>a.id),contact_ids:people.slice(0,70).map(p=>p.id),expected_count:257,
 consent_attested:true,supports_continuation:true,request_key:crypto.randomUUID()};
async function call(extra={},status=200){
 const res=await serve(new Request('https://fixture.invalid',{method:'POST',headers:{Authorization:'Bearer test'},body:JSON.stringify({...base,...extra})}));
 const data=await res.json();assert.equal(res.status,status,JSON.stringify(data));return data;
}
(async()=>{
 assert.equal((await call({mode:'preview'})).recipient_count,257);
 assert.equal((await call({mode:'preview',audience_ids:[]})).recipient_count,70);
 await call({consent_attested:false},403);await call({expected_count:256},409);await call({contact_ids:['inexistente']},409);
 assert.equal(requests.length,0);assert.equal(logs.length,0);
 const result=await call();assert.equal(result.accepted_count,257);assert.equal(result.status,'sent');
 assert.equal(tracking.length,257);assert.equal(logs.length,1);assert.equal(logs[0].recipient_count,257);
 assert.ok(tracking.every(r=>r.activation_id===logs[0].id&&!JSON.stringify(r).includes('@')));
 assert.deepEqual(requests.map(r=>r.data.length),[100,100,57]);
 assert.equal(new Set(requests.map(r=>r.key)).size,3);
 assert.ok(requests.every(r=>r.url.endsWith('/emails/batch')));
 const mails=requests.flatMap(r=>r.data);assert.equal(new Set(mails.map(m=>m.to[0])).size,257);
 for(const [i,m] of mails.entries()){
  assert.deepEqual(m.to,[people[i].email]);assert.ok(!m.cc&&!m.bcc&&!m.scheduled_at);
  assert.equal(m.subject,'Hola '+people[i].name);assert.ok(m.html.includes('Aviso para '+people[i].name));
 }
 await call({},409);assert.equal(requests.length,3);
 // Una pausa del proveedor reutiliza la misma clave y no duplica el contador.
 throttle=true;
 const single=await call({request_key:crypto.randomUUID(),audience_ids:[],contact_ids:['p0'],expected_count:1});
 assert.equal(single.accepted_count,1);assert.equal(requests.at(-1).key,requests.at(-2).key);
 failAt=requests.length+2;
 const partial=await call({request_key:crypto.randomUUID()});
 assert.equal(partial.status,'partial');assert.equal(partial.accepted_count,100);assert.equal(partial.failed_count,157);
 assert.equal(requests.length,failAt);
 // El reloj simulado obliga a continuar la programación en varias solicitudes.
 const schedule={request_key:crypto.randomUUID(),audience_ids:[],contact_ids:base.contact_ids,expected_count:70,scheduled_for:new Date(clock+3600000).toISOString()};
 delay=1550;
 const start=requests.length;
 let answer=await call(schedule);assert.equal(answer.status,'processing');
 const first=answer.next_offset;
 await call({...schedule,offset:first,message:'Otro contenido'},409);
 await call({...schedule,offset:first,contact_ids:people.slice(1,71).map(p=>p.id)},409);
 while(answer.status==='processing'){
  const offset=answer.next_offset;
  answer=await call({...schedule,offset});
  await call({...schedule,offset},409);
 }
 assert.equal(logs.length,4);assert.equal(logs.at(-1).dispatch_cursor,null);
 assert.equal(answer.status,'scheduled');assert.equal(answer.accepted_count,70);
 const planned=requests.slice(start);
 assert.equal(planned.length,70);assert.equal(new Set(planned.map(r=>r.key)).size,70);
 assert.deepEqual(planned.map(r=>r.data.to[0]),people.slice(0,70).map(p=>p.email));
 assert.ok(planned.every(r=>r.url.endsWith('/emails')&&r.data.scheduled_at===schedule.scheduled_for));
 console.log('OK. 257 direcciones únicas, 25 audiencias, 70 programaciones, un correo privado por persona y continuación sin duplicados.');
 // P5A: el recurso genérico no requiere intervención de comunicación; su comprobación no envía nada.
 delay=0;failAt=-1;const before=requests.length;
 const share={kind:'distribucion',action_index:undefined,audience_ids:[],contact_ids:[],subject:'Recurso',message:'Lee el enlace de prueba.\n\n✣ HACERLO',recipient_emails:people.slice(0,65).map(p=>p.email).concat(' P0@EXAMPLE.INVALID '),request_key:crypto.randomUUID(),expected_count:65};
 const preview=await call({...share,mode:'preview'});assert.equal(preview.recipient_count,65);assert.equal(preview.manual_count,0);assert.equal(preview.configured,true);assert.match(preview.confirmation_digest,/^[a-f0-9]{64}$/);assert.equal(requests.length,before);
 configured=false;assert.equal((await call({...share,mode:'preview'})).configured,false);configured=true;
 permission=false;await call({...share,mode:'preview'},403);permission=true;
 await call({...share,confirmation_digest:preview.confirmation_digest,consent_attested:false},403);
 await call({...share,confirmation_digest:preview.confirmation_digest,message:'Otro recurso'},409);
 await call({...share,mode:'preview',recipient_emails:['mal@dominio..invalid']},400);
 await call({...share,mode:'preview',recipient_emails:Array.from({length:21},(_,i)=>'external'+i+'@fixture.invalid')},429);
 assert.equal(requests.length,before);
 const shareResult=await call({...share,confirmation_digest:preview.confirmation_digest});assert.equal(shareResult.status,'sent');assert.equal(shareResult.accepted_count,65);
 const shareMails=requests.at(-1).data;assert.equal(shareMails.length,65);assert.ok(shareMails.every(mail=>mail.to.length===1&&!mail.bcc&&!mail.cc&&mail.subject==='Recurso'&&(mail.html.match(/✣ HACERLO/g)||[]).length===1));
 assert.equal(logs.at(-1).kind,'distribucion');assert.equal(logs.at(-1).action_index,2147483646);assert.equal(logs.at(-1).manual_email_count,0);assert.ok(!JSON.stringify(logs.at(-1)).includes(people[0].email));
 await call({...share,confirmation_digest:preview.confirmation_digest},409);assert.equal(requests.length,before+1);
 const sharedSchedule={...share,request_key:crypto.randomUUID(),recipient_emails:[people[0].email,people[1].email,'external@fixture.invalid','external2@fixture.invalid'],expected_count:4,scheduled_for:new Date(clock+3600000).toISOString()};
 const review=await call({...sharedSchedule,mode:'preview'});assert.equal(review.manual_count,2);
 const scheduled=await call({...sharedSchedule,confirmation_digest:review.confirmation_digest});assert.equal(scheduled.status,'scheduled');assert.equal(scheduled.accepted_count,4);assert.ok(requests.slice(-4).every(r=>r.data.scheduled_at===sharedSchedule.scheduled_for));assert.equal(logs.at(-1).manual_email_count,2);
 const limited={...share,request_key:crypto.randomUUID(),recipient_emails:Array.from({length:19},(_,i)=>'another'+i+'@fixture.invalid'),expected_count:19};
 const limitedReview=await call({...limited,mode:'preview'});await call({...limited,confirmation_digest:limitedReview.confirmation_digest},429);
 console.log('P5A: revisión sin envío, permisos, validación de contenido, 65 correos privados, idempotencia, conocimiento de cuota manual y programación simulada OK.');

})().catch(e=>{console.error(e);process.exitCode=1;});
