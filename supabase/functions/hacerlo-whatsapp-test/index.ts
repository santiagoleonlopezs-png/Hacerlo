import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.57.0';
import { whatsappTestHandler } from './handler.mjs';
Deno.serve(whatsappTestHandler({
 env:(key:string)=>Deno.env.get(key),
 fetcher:fetch,
 authorize:async(token:string,initiativeId:string)=>{
  const url=Deno.env.get('SUPABASE_URL')||'';
  const anon=Deno.env.get('SUPABASE_ANON_KEY')||'';
  if(!url||!anon)throw Error('Missing server config');
  const caller=createClient(url,anon,{global:{headers:{Authorization:'Bearer '+token}},auth:{persistSession:false,autoRefreshToken:false}});
  const {data:{user},error}=await caller.auth.getUser(token);
  if(error||!user||user.is_anonymous)return null;
  const {data:initiative,error:lookupError}=await caller.from('initiatives').select('id,organization_id').eq('id',initiativeId).maybeSingle();
  let canEdit=false;
  if(!lookupError&&initiative){
   const result=await caller.rpc('can_edit_org',{p_org:initiative.organization_id});
   canEdit=!result.error&&result.data===true;
  }
  return {email:user.email||'',verified:!!user.email_confirmed_at,canEdit};
 }
}));
