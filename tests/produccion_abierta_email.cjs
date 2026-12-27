/* Node 22.13+. La función de envío se ejecuta únicamente en modo de vista previa. */
const {stripTypeScriptTypes}=require('node:module'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const id=crypto.randomUUID(),initiative=crypto.randomUUID(), org=crypto.randomUUID();
const step={id:'v1',kind:'comunicacion',status:'draft'};
const state={actions:[{mechanisms:['comunicacion']}],openProductionsV1:[{id,openKind:'comunicacion',mechanisms:['comunicacion'],activationSequence:[step]}],
 audiencePeople:[{name:'Ejemplo',email:'persona@example.invalid',id:'p',audienceId:'a'}],audiences:[{id:'a',name:'Audiencia'}]};
let serve,permission=true;
const caller={
 auth:{getUser:async()=>({data:{user:{id:'user'}}})},
 from(name){assert.equal(name,'initiatives');return this;},select(){return this;},
 eq(key,value){this.selected=value;return this;},
 maybeSingle(){return {data:this.selected===initiative?{id:initiative,organization_id:org,app_state:state}:null};},
 rpc:async(name,params)=>{assert.equal(name,'can_edit_org');assert.equal(params.p_org,org);return {data:permission};}
};
const handler=fs.readFileSync('supabase/functions/hacerlo-activation-email/index.ts','utf8').replace(/^import .*;$/m,'');
vm.runInNewContext(stripTypeScriptTypes(handler),{Deno:{serve:fn=>{serve=fn;},env:{get:()=> 'test'}},Request,Response,createClient:()=>caller});
async function preview(extra={}){
 const body={mode:'preview',kind:'comunicacion',subject:'Aviso',message:'Prueba',initiative_id:initiative,open_production_id:id,sequence_id:step.id,audience_ids:['a'],...extra};
 return serve(new Request('https://fixture.invalid',{method:'POST',headers:{Authorization:'Bearer test'},body:JSON.stringify(body)}));
}
(async()=>{
 const result=await preview();assert.equal(result.status,200);assert.equal((await result.json()).recipient_count,1);
 assert.equal((await preview({action_index:0})).status,400);
 assert.equal((await preview({open_production_id:crypto.randomUUID()})).status,409);
 assert.equal((await preview({sequence_id:'otra'})).status,409);
 assert.equal((await preview({initiative_id:crypto.randomUUID()})).status,403);
 assert.equal((await preview({audience_ids:['otra']})).status,409);
 assert.equal((await preview({action_index:0,open_production_id:undefined})).status,200);
 permission=false;assert.equal((await preview()).status,403);permission=true;
 step.status='sent';assert.equal((await preview()).status,409);
 console.log('Correo abierto, selección de origen, autorización y vista previa sin envíos OK.');
})().catch(e=>{console.error(e);process.exitCode=1;});
