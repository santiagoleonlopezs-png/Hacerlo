import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.57.0';
import { whatsappDistributionHandler } from './handler.mjs';

const env=(key:string)=>Deno.env.get(key)||'';
const url=env('SUPABASE_URL'),anon=env('SUPABASE_ANON_KEY'),role=env('SUPABASE_SERVICE_ROLE_KEY');
const opts={auth:{persistSession:false,autoRefreshToken:false}};
const service=createClient(url,role,opts);
const now=()=>new Date().toISOString();
function ensure<T>(r:{data:T,error:any}):T{if(r.error)throw r.error;return r.data;}
const authorize=async(token:string,initiativeId:string)=>{
 const caller=createClient(url,anon,{...opts,global:{headers:{Authorization:'Bearer '+token}}});
 const {data:{user},error}=await caller.auth.getUser(token);
 if(error||!user||user.is_anonymous)return null;
 const initiative=ensure(await caller.from('initiatives').select('id,organization_id').eq('id',initiativeId).maybeSingle());
 if(!initiative)return null;
 const canEdit=ensure(await caller.rpc('can_edit_org',{p_org:initiative.organization_id}));
 return {userId:user.id,orgId:initiative.organization_id,canEdit:canEdit===true};
};
const store={
 async countConsents(org:string,phones:string[]){
  let n=0;for(let i=0;i<phones.length;i+=100){const r=await service.from('wa_distribution_consents').select('phone',{count:'exact',head:true}).eq('organization_id',org).eq('active',true).in('phone',phones.slice(i,i+100));if(r.error)throw r.error;n+=r.count||0;}return n;
 },
 async consent(org:string,user:string,phones:string[],evidence:string){
  ensure(await service.from('wa_distribution_consents').upsert(phones.map(phone=>({organization_id:org,phone,active:true,evidence,recorded_by:user,recorded_at:now()})),{onConflict:'organization_id,phone'}));
 },
 async revoke(org:string,phones:string[],user:string|null){
  ensure(await service.from('wa_distribution_consents').upsert(phones.map(phone=>({organization_id:org,phone,active:false,evidence:user?'Revocación registrada por operador':'Revocación solicitada por titular en WhatsApp',recorded_by:user,recorded_at:now()})),{onConflict:'organization_id,phone'}));
 },
 async hasConsent(org:string,phone:string){
  const r=ensure(await service.from('wa_distribution_consents').select('active').eq('organization_id',org).eq('phone',phone).maybeSingle());return r?.active===true;
 },
 async senderAllowed(org:string,userId:string){
  const member=ensure(await service.from('memberships').select('role').eq('organization_id',org).eq('user_id',userId).maybeSingle());
  if(!member||!['owner','admin','editor'].includes(member.role))return false;
  const lifecycle=ensure(await service.from('organization_lifecycle').select('status,expires_at').eq('organization_id',org).maybeSingle());
  return (!lifecycle||lifecycle.status==='active')&&(!lifecycle?.expires_at||Date.parse(lifecycle.expires_at)>Date.now());
 },
 async workerReady(org:string){
  const r=ensure(await service.from('wa_distribution_workers').select('last_tick').eq('organization_id',org).maybeSingle());
  return !!r?.last_tick&&Date.now()-Date.parse(r.last_tick)<180000;
 },
 async heartbeat(org:string){ensure(await service.from('wa_distribution_workers').upsert({organization_id:org,last_tick:now()},{onConflict:'organization_id'}));},
 async enqueue(b:any){
  return ensure(await service.rpc('wa_distribution_enqueue',{p_org:b.org,p_initiative:b.initiativeId,p_user:b.user,p_request:b.requestKey,p_title:b.title,p_url:b.url,p_phones:b.phones,p_due:b.dueAt,p_template:b.template,p_language:b.language,p_limit:b.limit}));
 },
 async claim(org:string,limit:number){return ensure(await service.rpc('wa_distribution_claim',{p_org:org,p_limit:limit}))||[];},
 async finish(org:string,id:string,state:string,providerId:string|null,error:string|null){
  ensure(await service.from('wa_distribution_items').update({state,provider_id:providerId,error_code:error,updated_at:now()}).eq('organization_id',org).eq('id',id).eq('state','processing'));
 },
 async delivery(org:string,providerId:string,next:string){
  const allowed:Record<string,string[]>={sent:['accepted'],delivered:['accepted','sent'],read:['accepted','sent','delivered'],failed:['accepted','sent']};
  if(!allowed[next])return;
  ensure(await service.from('wa_distribution_items').update({state:next,updated_at:now(),error_code:next==='failed'?'DELIVERY_FAILED':null}).eq('organization_id',org).eq('provider_id',providerId).in('state',allowed[next]));
 },
 async cancel(org:string,initiativeId:string,id:string){
  const batch=ensure(await service.from('wa_distribution_batches').select('id').eq('organization_id',org).eq('initiative_id',initiativeId).eq('id',id).maybeSingle());
  if(!batch)return null;
  const rows=ensure(await service.from('wa_distribution_items').update({state:'cancelled',error_code:'OPERATOR_CANCELLED',updated_at:now()}).eq('organization_id',org).eq('batch_id',id).eq('state','queued').select('id'));
  return rows?.length||0;
 },
 async history(org:string,initiativeId:string){return ensure(await service.rpc('wa_distribution_history',{p_org:org,p_initiative:initiativeId}))||[];}
};
Deno.serve(whatsappDistributionHandler({env,authorize,store,fetcher:fetch}));
