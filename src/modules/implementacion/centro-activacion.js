/* HACERLO · Centro de Activación Conductual: secuenciación, comunicación y reconocimiento.
 * Cada paso pertenece a la acción original. Nunca enviar automáticamente al guardar. */
let cacActionIndex=null,cacStepId=null,cacEditorOpen=false,cacHistory=[],cacHistoryFor='',cacHistoryLoading=false,cacBusy=false,cacMessage='';
let cacMessagesOpen=false;
function cacEnterMessages(){cacTab='comunicacion';cacFilters={};cacMessagesOpen=true;render();}
function cacBackHome(){
 if(cacBusy||!cacKeepVisibleDraft())return;
 cacMessagesOpen=false;cacEditorOpen=false;cacStepId=null;cacMessage='';render();
}
let cacAiBusy=false,cacAiSuggestion=null,cacAiNotice='';
let cacDeliveryStatus=null,cacDeliveryLoading=false,cacProviderNotice='';
const CAC_STAGES=[
 {id:'sentido',label:'Dar sentido',moment:'Antes',description:'Explica el para qué del cambio'},
 {id:'activar',label:'Activar',moment:'Durante',description:'Pide una acción observable y realizable'},
 {id:'recordar',label:'Recordar',moment:'Durante',description:'Refuerza la práctica en el momento oportuno'},
 {id:'sostener',label:'Reforzar',moment:'Después',description:'Reconoce o consolida lo aprendido'}
];
function cacSafe(value){return typeof safe==='function'?safe(String(value??'')):String(value??'');}
function cacActions(x){return (x?.actions||[]).map((action,index)=>({action,index})).filter(r=>r.action&&typeof r.action==='object');}
function cacEnsureMechanism(action,kind){
 const active=typeof actionMechanisms==='function'?actionMechanisms(action):[];
 if(!active.includes(kind))action.mechanisms=[...new Set([...active.filter(m=>m!=='ninguno'),kind])];
}
function cacAllRows(x){return cacActions(x).concat(typeof faRows==='function'?faRows(x,false):[]);}
function cacAction(x){
 const items=cacAllRows(x);
 if(cacEditorOpen&&cacStepId)return items.find(r=>cacSteps(r.action).some(s=>s.id===cacStepId))||null;
 return items.find(r=>r.index===cacActionIndex)||items[0]||null;
}
function cacPlannedRecipients(x,a){
 const groups=Array.isArray(a.audienceGroupIds)?a.audienceGroupIds.map(String):[];
 const ids=Array.isArray(a.audienceIds)?a.audienceIds.map(String):a.audienceId?[String(a.audienceId)]:[];
 return {audienceGroupIds:groups,audienceIds:groups.length?[]:ids.includes('__transversal__')?(x.audiences||[]).map(v=>String(v.id)):ids};
}
function cacIsDesigned(action){return action?.designOrigin?.kind==='communication';}
function cacSteps(action){return Array.isArray(action?.activationSequence)?action.activationSequence:[];}
function cacSequenceSteps(action){return cacSteps(action).filter(s=>!s.standalone);}
function cacDirectSteps(action){return cacSteps(action).filter(s=>s.standalone===true);}
function cacStep(row){if(!row)return null;const steps=cacSteps(row.action);return steps.find(s=>s.id===cacStepId)||steps[0]||null;}
function cacFormDate(iso){if(!iso)return '';const d=new Date(iso);if(Number.isNaN(+d))return '';const local=new Date(d.getTime()-d.getTimezoneOffset()*60000);return local.toISOString().slice(0,16);}
function cacStage(s){return CAC_STAGES.find(a=>a.id===s)||CAC_STAGES[0];}
function cacStepLabel(step){return step.status==='scheduled'?'Programado':step.status==='sent'?'Aceptado para envío':step.status==='partial'?'Envío parcial':step.status==='unknown'?'Verificar estado':'Borrador';}
function cacEnsureNew(action,stage,kind){
 const name=String(action.name||'el cambio');
 const textMap={
  sentido:['El propósito del cambio','Estamos avanzando con «'+name+'». Queremos compartir el propósito y aclarar qué esperamos lograr con esta iniciativa.','Identifica qué cambiará en tu trabajo y qué dudas necesitas resolver.'],
  activar:['Llevemos el cambio a la práctica','Ahora necesitamos llevar «'+name+'» a una acción concreta y posible en el trabajo diario.','Explica qué acción realizar, cuándo y con qué apoyo.'],
  recordar:['Recordemos la práctica','Los cambios se sostienen con prácticas repetidas. Este recordatorio sobre «'+name+'» busca ayudarte cuando necesites actuar.','Recuerda el paso concreto que las personas deben realizar.'],
  sostener:['Reconozcamos los avances','Queremos hacer visibles las prácticas que contribuyen a «'+name+'». Reconocer hechos observables ayuda a reforzar lo que vale la pena repetir.','Destaca un comportamiento observado y su contribución.']
 };
 const t=textMap[stage]||textMap.sostener;
 return {id:crypto.randomUUID(),stage,kind,title:t[0],body:t[1],cta:t[2],
  audienceIds:[],scheduledFor:'',status:'draft',createdAt:new Date().toISOString()};
}
function cacBuildSequence(){
 const row=cacAction(current());if(!row||cacBusy||!cacKeepVisibleDraft())return;
 if(cacSequenceSteps(row.action).length)return;
 const before=actionMechanisms(row.action);
 if(!before.includes('comunicacion')&&!before.includes('reconocimiento'))cacEnsureMechanism(row.action,'comunicacion');
 const m=actionMechanisms(row.action),com=m.includes('comunicacion'),rec=m.includes('reconocimiento');
 const sequence=com?
  CAC_STAGES.map(s=>cacEnsureNew(row.action,s.id,s.id==='sostener'&&rec?'reconocimiento':'comunicacion')):
  [cacEnsureNew(row.action,'sostener','reconocimiento'),cacEnsureNew(row.action,'recordar','reconocimiento')];
 row.action.activationSequence=[...cacSteps(row.action),...sequence];
 cacStepId=sequence[0].id;cacEditorOpen=true;
 cacMessage='Secuencia creada. Personaliza cada mensaje, las audiencias y el momento. Guardar no envía.';
 save();render();
}
function cacStartDirect(kind){
 if(cacBusy||!cacKeepVisibleDraft())return;
 const row=cacAction(current());if(!row)return;
 if(!['comunicacion','reconocimiento'].includes(kind))return;
 cacEnsureMechanism(row.action,kind);
 const a=row.action,x=current(),designed=cacIsDesigned(a)||!!a.communicationDesign;
 if(designed){
  const existing=cacSteps(a).find(s=>s.kind===kind&&s.status==='draft')||cacSteps(a).find(s=>s.kind===kind);
  if(existing){cacStepId=existing.id;cacEditorOpen=true;cacMessage='Revisa el contenido y los destinatarios.';render();return;}
 }
 const step=cacEnsureNew(a,kind==='comunicacion'?'activar':'sostener',kind);
 Object.assign(step,cacPlannedRecipients(x,a));
 if(designed){
  step.title=String(a.name||'Comunicado').slice(0,140);
  step.body=typeof ddPlanMessage==='function'?ddPlanMessage(x,a):a.mechanismDetails?.[kind]?.message||'';
  step.cta=(x.behaviors||[]).filter(b=>(a.behaviorIds||[]).map(String).includes(String(b.id))).map(b=>b.name).join('; ').slice(0,450);
  if(kind==='reconocimiento')step.recognizedPersonIds=a.communicationDesign?.recognizedPersonIds?.slice()||[];
 }
 step.standalone=true;
 row.action.activationSequence=[...cacSteps(row.action),step];
 cacStepId=step.id;cacEditorOpen=true;
 cacMessage='Contenido preparado a partir de la acción. Revisa los destinatarios antes del envío.';
 save();render();
 document.getElementById('cac-editor')?.scrollIntoView({behavior:'smooth',block:'start'});
}
function cacKeepVisibleDraft(){
 const row=cacAction(current()),step=cacStep(row),form=document.getElementById('cac-form');
 if(!cacEditorOpen||!row||!step||step.status!=='draft'||!form)return true;
 try{cacStoreDraft(row,step,cacDraft(form,step,row));return true;}
 catch(e){alert('Revisa la fecha de programación antes de salir del editor.');return false;}
}
function cacPrepareNavigation(target){
 if(typeof page==='undefined')return true;
 if(page==='Centro de activación'&&(cacBusy||cacAiBusy||typeof csUI!=='undefined'&&csUI?.busy))return false;
 if(page==='Diseño del aprendizaje'&&typeof lrGet==='function'&&lrGet(current()).designOpen){
  if(!lrCanLeave())return false;
  const r=lrGet(current());lrResetEditor(r);r.designOpen=false;
 }
 if(page==='Centro de activación'&&typeof csUI!=='undefined'&&csUI?.routesOpen&&typeof lrCanLeave==='function'){if(!lrCanLeave())return false;lrResetEditor(lrGet(current()));}
 if(page==='Centro de activación'&&cacEditorOpen&&!cacKeepVisibleDraft())return false;
 if(page==='Centro de activación'&&target!=='Centro de activación'&&typeof csLeave==='function'&&typeof csActive!=='undefined'&&csActive)csLeave();
 if(target==='Centro de activación'||page==='Centro de activación'){
  cacMessagesOpen=false;cacEditorOpen=false;cacStepId=null;cacActionIndex=null;cacMessage='';cacAiSuggestion=null;cacAiNotice='';
 }
 return true;
}
function cacBackToCenter(){
 if(cacBusy||!cacKeepVisibleDraft())return;
 cacTab=cacStep(cacAction(current()))?.kind||cacTab;if(cacActionIndex<0)cacActionIndex=null;cacFilters={};cacMessagesOpen=true; cacEditorOpen=false;cacStepId=null;
 cacMessage='El borrador se conservó sin enviarse.';
 render();
 document.querySelector?.('.cac-launch')?.scrollIntoView?.({behavior:'smooth',block:'start'});
}
function cacChooseAction(index){
 if(cacBusy||!cacKeepVisibleDraft())return;
 cacMessagesOpen=true; cacActionIndex=Number(index);cacStepId=null;cacEditorOpen=false;cacMessage='';render();
}
function cacChooseStep(id){
 if(cacBusy||!cacKeepVisibleDraft())return;cacStepId=id;cacEditorOpen=true;cacMessage='';render();
 document.getElementById('cac-editor')?.scrollIntoView({behavior:'smooth',block:'start'});
}
function cacAddStep(){
 if(cacBusy||!cacKeepVisibleDraft())return;const row=cacAction(current());if(!row)return;
 const kind=actionMechanisms(row.action).includes('comunicacion')?'comunicacion':'reconocimiento';
 const step=cacEnsureNew(row.action,'recordar',kind);
 row.action.activationSequence=[...cacSteps(row.action),step];cacStepId=step.id;cacEditorOpen=true;
 cacMessage='Paso adicional creado.';save();render();
}
function cacDeleteStep(){
 if(cacBusy)return;const row=cacAction(current()),step=cacStep(row);if(!row||!step)return;
 if(step.status!=='draft')return alert('No puedes eliminar un paso que ya fue enviado o programado.');
 if(!confirm('¿Eliminar este paso de la secuencia?'))return;
 row.action.activationSequence=cacSteps(row.action).filter(p=>p.id!==step.id);
 if(row.open&&!row.action.activationSequence.length)current().openProductionsV1=current().openProductionsV1.filter(v=>v!==row.action);
 cacStepId=null;cacEditorOpen=false;cacMessage='Paso eliminado.';if(!current().temporary)save();render();
}
// El alcance grupal es restrictivo. Usamos la ruta existente de contactos individuales,
// nunca los IDs de las audiencias madre para despachar un mensaje de grupo.
function cacGroupTarget(x,action,step){
 const frozen=step&&((step.status||'draft')!=='draft'||step.logId||step.requestKey);
 const ids=[...new Set((!frozen&&!step?.groupOverride&&Array.isArray(action?.audienceGroupIds)&&action.audienceGroupIds.length?action.audienceGroupIds:Array.isArray(step?.audienceGroupIds)?step.audienceGroupIds:[]).map(String).filter(Boolean))];
 if(!ids.length)return null;
 const valid=audGroupValid(x,ids),people=valid?audGroupPeople(x,ids):[],contacts=people.filter(p=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(p.email||p.correo||'').trim()));
 return {ids,valid,people,contacts,names:audGroupNames(x,ids)};
}
function cacDraft(form,step,row){
 const d=Object.fromEntries(new FormData(form));
 const title=String(d.subject||'').trim().slice(0,140),body=String(d.message||'').trim().slice(0,2400);
 const cta=String(d.cta||'').trim().slice(0,450);
 const target=cacGroupTarget(current(),row.action,step);
 const audienceIds=target?[]:[...form.querySelectorAll('input[name="audience_ids"]:checked')].map(el=>el.value);
 const contactIds=target?target.contacts.map(p=>String(p.id)):[...form.querySelectorAll('input[name="contact_ids"]:checked')].map(el=>el.value);
 const manualEmail=String(target?'':d.manualEmail||'').trim().toLowerCase().slice(0,254);
 const manualName=String(target?'':d.manualName||'').trim().slice(0,120);
 const kind=String(d.kind||step.kind);
 const mechanisms=actionMechanisms(row.action);
 const recognizedPersonIds=kind==='reconocimiento'&&form.querySelector?.('[name="recognizedPersonIds"]')?Array.from(form.querySelectorAll('[name="recognizedPersonIds"]:checked'),v=>v.value):step.recognizedPersonIds;
 const biases=form.querySelector?.('.dd-brain')?Array.from(form.querySelectorAll('input[name="biases"]:checked'),v=>v.value):step.biases;
 return {operational:true,groupOverride:true,...(recognizedPersonIds?{recognizedPersonIds}:{}),...(biases?{biases}:{}),title,body,cta,audienceIds,contactIds,manualEmail,manualName,audienceGroupIds:target?target.ids:[],kind:mechanisms.includes(kind)?kind:step.kind,
  pulseFeedback:!row.open&&d.pulseFeedback==='on',
  scheduledFor:d.scheduledFor?new Date(d.scheduledFor).toISOString():'',
  stage:String(d.stage||step.stage)};
}
function cacStoreDraft(row,step,draft){
 Object.assign(step,draft,{updatedAt:new Date().toISOString()});
 if(row.open){
  const form=document.getElementById('cac-form');
  if(form&&typeof ddFormBehaviors==='function')row.action.behaviorIds=ddFormBehaviors(form);
  if(draft.title)row.action.name=draft.title;
 }
 if(!current().temporary)save();
}
function cacSaveStep(e){
 e?.preventDefault();if(cacBusy)return;
 const row=cacAction(current()),step=cacStep(row),form=document.getElementById('cac-form');if(!row||!step||!form)return;
 const draft=cacDraft(form,step,row);
 if(!draft.title||!draft.body)return cacPanelError(form,{panel:1,name:draft.title?'message':'subject',message:'Escribe el asunto y el mensaje para guardar el borrador.'});
 if(form.dataset?.groupsPending)return cacPanelError(form,{panel:2,name:'ca-group',message:'Aplica la selección de grupos antes de guardar.'});
 if(step.status!=='draft')return alert('Este paso ya fue enviado o programado. Crea otro paso para una nueva versión.');
 cacStoreDraft(row,step,draft);
 cacClearPanelError(form);
 const status=form.querySelector('[data-cac-save]');
 status.textContent=current().temporary?'Borrador guardado en esta pestaña.':'Borrador guardado.';
}
function cacDuplicateForAudience(){
 if(cacBusy)return;
 const row=cacAction(current()),step=cacStep(row),form=document.getElementById('cac-form');
 if(!row||!step||!form||step.status!=='draft')return;
 let draft;
 try{draft=cacDraft(form,step,row)}catch{return alert('Revisa la fecha antes de crear otra versión.');}
 if(!draft.title||!draft.body)return cacPanelError(form,{panel:1,name:draft.title?'message':'subject',message:'Completa el asunto y el mensaje antes de crear otra versión.'});
 if(form.dataset?.groupsPending)return cacPanelError(form,{panel:2,name:'ca-group',message:'Aplica la selección de grupos antes de crear otra versión.'});
 if(!cacKeepVisibleDraft())return;
 const copy={...cacEnsureNew(row.action,draft.stage,draft.kind),...draft,
  id:crypto.randomUUID(),standalone:true,status:'draft',groupOverride:true,audienceGroupIds:[],
  audienceIds:[],contactIds:[],manualEmail:'',manualName:'',scheduledFor:'',requestKey:'',logId:'',pulsePublicationId:'',acceptedCount:0,failedCount:0,
  createdAt:new Date().toISOString()};
 row.action.activationSequence=[...cacSteps(row.action),copy];
 cacStepId=copy.id;cacEditorOpen=true;
 cacMessage='Versión creada sin destinatarios ni programación. Elige una persona, una audiencia o escribe otro correo.';
 if(!current().temporary)save();render();cacMoveTo(2);
}
function cacFillTemplate(){
 const row=cacAction(current()),step=cacStep(row),form=document.getElementById('cac-form');if(!row||!step||!form)return;
 const draft=cacEnsureNew(row.action,step.stage,step.kind);
 form.elements.namedItem('subject').value=draft.title;
 form.elements.namedItem('message').value=draft.body;
 form.elements.namedItem('cta').value=draft.cta;
 cacPreview();
}
function cacPreviewBrand(){return '<div class="cac-preview-brand">✣ HACERLO</div>';}
function cacPreview(){
 const form=document.getElementById('cac-form'),display=document.getElementById('cac-preview');if(!form||!display)return;
 const val=k=>String(form.elements.namedItem(k)?.value||'');
 const contact=form.querySelector('input[name="contact_ids"]:checked');
 const contactName=contact?(current().audiencePeople||[]).find(p=>String(p.id)===String(contact.value))?.name:'';
 const sampleName=val('manualName')||contactName||'{{nombre}}';
 const actionName=cacAction(current())?.action?.name||'';
 const personalize=s=>s.replace(/\{\{nombre\}\}/g,sampleName).replace(/\{\{intervencion\}\}/g,actionName);
 const esc=cacSafe;
 display.innerHTML='<h3>'+esc(personalize(val('subject')||'Asunto del correo'))+'</h3>'+
  '<div class="cac-preview-message">'+esc(personalize(val('message')||'Aquí aparecerá el contenido que recibirá el destinatario.')).replace(/\n/g,'<br>')+'</div>'+
  (val('cta')?'<p class="cac-preview-cta"><b>Acción esperada</b><br>'+esc(personalize(val('cta')))+'</p>':'')+
  (form.querySelector('input[name="pulseFeedback"]')?.checked?'<div class="cac-preview-cta"><b>Tu opinión cuenta</b><br>¿Cómo te sentiste con esta comunicación?<br><span style="color:#176d68">Valorar comunicación →</span></div>':'')+
  cacPreviewBrand();
}
// Copiloto opcional: propone asunto, mensaje y acción. Nunca activa un envío.
function cacAiSuggestionHtml(step){
 const data=cacAiSuggestion;
 if(!data||data.stepId!==step.id)return '';
 const p=data.proposal||{},s=data.sources||{};
 const sources=Number(s.hallazgos||0)+Number(s.factores||0);
 const detail=sources||Number(s.audiencias||0)||Number(s.comportamientos||0)
  ?'Contexto: '+Number(s.comportamientos||0)+' comportamiento(s), '+
   Number(s.audiencias||0)+' audiencia(s), '+Number(s.hallazgos||0)+' hallazgo(s) y '+
   Number(s.factores||0)+' factor(es).'
  :'Basado en la intervención registrada.';
 return '<div class="cac-ai-proposal-card">'+
  '<div class="cac-ai-proposal-kicker">✦ PROPUESTA EDITABLE</div>'+
  '<strong>'+cacSafe(p.subject||'')+'</strong>'+
  '<p class="cac-ai-proposal-message">'+cacSafe(p.message||'').replace(/\n/g,'<br>')+'</p>'+
  '<p class="cac-ai-proposal-cta"><b>Acción esperada:</b> '+cacSafe(p.cta||'')+'</p>'+
  (p.reason?'<p class="cac-ai-proposal-reason"><b>Por qué:</b> '+cacSafe(p.reason)+'</p>':'')+
  '<small>'+cacSafe(detail)+'</small>'+
  '<div class="cac-ai-proposal-actions"><button type="button" class="primary" onclick="cacAiApply()">Aplicar y ajustar</button>'+
  '<button type="button" class="secondary" onclick="cacAiDismiss()">Descartar</button></div></div>';
}
function cacAiRefresh(){
 const card=document.getElementById('cac-ai-suggestion');
 const step=cacStep(cacAction(current()));
 if(card&&step){
  card.innerHTML=cacAiSuggestionHtml(step);
  card.hidden=!card.innerHTML;
 }
 const status=document.getElementById('cac-ai-state');
 if(status)status.textContent=cacAiNotice;
 const button=document.getElementById('cac-ai-create');
 if(button){button.disabled=cacAiBusy;button.textContent=cacAiBusy?'Preparando propuesta…':'✦ Redactar con IA';}
}
async function cacAiSuggest(){
 if(cacAiBusy||cacBusy)return;
 const x=current(),row=cacAction(x),step=cacStep(row),form=document.getElementById('cac-form');
 if(form?.dataset?.groupsPending)return cacPanelError(form,{panel:2,name:'ca-group',message:'Aplica la selección de grupos antes de redactar.'});
 if(!x||!row||!step||!form||step.status!=='draft')return;
 let draft;
 try{draft=cacDraft(form,step,row);}catch{return alert('Revisa la fecha de programación.');}
 cacAiBusy=true;cacAiSuggestion=null;cacAiNotice='Consultando intervención y diagnóstico para preparar un mensaje…';
 cacAiRefresh();
 const key=step.id;let timer;
 try{
  if(!cloudReady||!x._cloudId)throw Error('Primero inicia sesión y sincroniza esta iniciativa para usar la IA.');
  cacStoreDraft(row,step,draft);
  const saved=await confirmCloudSave();
  if(!saved?.ok)throw Error(saved?.message||'No se pudo sincronizar la iniciativa.');
  const {data:{session}}=await sb.auth.getSession();
  if(!session?.access_token)throw Error('Debes iniciar sesión en HACERLO.');
  // El modelo recibe el grupo de la persona elegida, pero nunca su nombre o correo.
  const contextAudienceIds=new Set(draft.audienceIds);
  for(const p of x.audiencePeople||[]){
   if(draft.contactIds.includes(String(p.id)))for(const id of audPersonAudienceIds(p))contextAudienceIds.add(id);
  }
  const controller=new AbortController();
  timer=setTimeout(()=>controller.abort(),143000);
  const res=await fetch(SUPABASE_URL+'/functions/v1/hacerlo-ai-gateway',{
   method:'POST',headers:{'Content-Type':'application/json',
    Authorization:'Bearer '+session.access_token,
    apikey:SUPABASE_PUBLISHABLE_KEY},
   body:JSON.stringify({action:'activation',payload:{
    initiative_id:x._cloudId,...(row.open?faRequest(row):{action_index:row.index}),
    step_id:step.id,kind:draft.kind,stage:draft.stage,audience_ids:[...contextAudienceIds].slice(0,20),
    // La IA propone desde el diagnóstico; el texto privado del borrador no sale del navegador.
    subject:'',message:'',cta:''
   }}),signal:controller.signal
  });
  let response={};
  try{response=await res.json();}catch{}
  if(!res.ok||!response?.proposal){
   const reason=typeof response?.detail==='string'?response.detail:'El motor de IA no devolvió una propuesta.';
   throw Error(reason);
  }
  const p=response.proposal;
  if(typeof p.subject!=='string'||typeof p.message!=='string'||typeof p.cta!=='string')
   throw Error('La propuesta no contiene todos los campos.');
  // No cambiar la ficha si el usuario navegó durante la respuesta.
  if(current()!==x||!cacEditorOpen||cacStep(cacAction(x))?.id!==key)return;
  cacAiSuggestion={stepId:key,proposal:p,sources:response.sources||{}};
  cacAiNotice='Propuesta preparada. Revísala y aplícala solo si te sirve; nada se ha enviado.';
 }catch(err){
  if(current()===x&&cacStep(cacAction(x))?.id===key){
   cacAiNotice='No se generó el mensaje: '+
    (err?.name==='AbortError'?'la IA tardó demasiado.':(err?.message||'error desconocido'))+
    ' Tu borrador sigue disponible.';
  }
 }finally{
  if(timer)clearTimeout(timer);
  cacAiBusy=false;
  cacAiRefresh();
 }
}
function cacAiApply(){
 const row=cacAction(current()),step=cacStep(row),form=document.getElementById('cac-form');
 const proposal=cacAiSuggestion;
 if(!row||!step||!form||step.status!=='draft'||proposal?.stepId!==step.id)return;
 for(const [name,value] of [['subject',proposal.proposal.subject],
                            ['message',proposal.proposal.message],['cta',proposal.proposal.cta]]){
  const field=form.elements.namedItem(name);
  if(field)field.value=String(value||'');
 }
 try{cacStoreDraft(row,step,cacDraft(form,step,row));}
 catch{return alert('Revisa los campos antes de guardar.');}
 cacAiSuggestion=null;cacAiNotice='Propuesta aplicada al borrador. Puedes editarla libremente; no se envió ningún correo.';
 cacAiRefresh();cacPreview();
 form.elements.namedItem('message')?.focus?.();
}
function cacAiDismiss(){
 cacAiSuggestion=null;cacAiNotice='Propuesta descartada. Tu mensaje anterior no cambió.';
 cacAiRefresh();
}
function cacShareDraft(){
 const form=document.getElementById('cac-form');if(!form)return;
 const get=n=>String(form.elements.namedItem(n)?.value||'').trim();
 const title=get('subject'),body=[get('message'),get('cta'),'✣ HACERLO'].filter(Boolean).join('\n\n');
 if(!title||!get('message'))return alert('Completa el asunto y el mensaje antes de compartir.');
 const x=current(),row=cacAction(x),step=cacStep(row),target=row&&step?cacGroupTarget(x,row.action,step):null;
 const recipientScope=target?{audienceGroupIds:target.ids}:{audienceIds:Array.from((form.querySelectorAll?.('input[name="audience_ids"]:checked')||[]),el=>el.value),contactIds:Array.from((form.querySelectorAll?.('input[name="contact_ids"]:checked')||[]),el=>el.value)};
 acShareOpen({title,body,recipientScope,manualEmail:target?'':get('manualEmail'),note:'El compartido manual aplica el mismo mensaje a todos. No incluye la personalización automática ni el enlace de valoración del envío integrado.'});
}
function cacAudienceCount(x,id){
 const set=new Set(),add=v=>{const s=String(v||'').trim().toLowerCase();if(s.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s))set.add(s);};
 const a=(x.audiences||[]).find(v=>String(v.id)===String(id));if(a)add(a.email||a.correo);
 (x.audiencePeople||[]).filter(p=>audPersonAudienceIds(p).includes(String(id))).forEach(p=>add(p.email||p.correo));
 return set.size;
}
function cacAudienceOptions(x,step){
 const audiences=x.audiences||[];
 if(!audiences.length)return '<p class="cac-muted">Todavía no hay audiencias. Regístralas en Gestión de audiencias.</p>';
 return '<div class="cac-audience-grid">'+audiences.map(a=>{
  const n=cacAudienceCount(x,a.id),selected=(step.audienceIds||[]).some(id=>String(id)===String(a.id));
  return '<label class="cac-audience-option"><input type="checkbox" name="audience_ids" value="'+cacSafe(a.id)+'"'+(selected?' checked':'')+
   ' '+(step.status!=='draft'?'disabled':'')+'><span><b>'+cacSafe(a.name)+'</b><small>'+(n?n+' '+(n===1?'contacto con correo':'contactos con correo'):'Sin correos registrados')+'</small></span></label>';
 }).join('')+'</div>';
}
function cacContactOptions(x,step){
 const people=(x.audiencePeople||[]).filter(p=>p&&p.id&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(p.email||p.correo||'').trim()));
 if(!people.length)return '<p class="cac-muted">No hay personas con correo registrado en esta iniciativa.</p>';
 const chosen=new Set((step.contactIds||[]).map(String)),open=people.some(p=>chosen.has(String(p.id)));
 const cards=people.map(p=>{
  const audiences=audPersonAudienceLabel(x,p);
  const description=String(p.email||p.correo||'').trim()+(' · '+audiences);
  return '<label class="cac-contact-item" data-cac-contact="'+cacSafe((p.name||'')+' '+description).toLocaleLowerCase('es')+'">'+
   '<input type="checkbox" name="contact_ids" value="'+cacSafe(p.id)+'"'+(chosen.has(String(p.id))?' checked':'')+
   (step.status!=='draft'?' disabled':'')+'><span><b>'+cacSafe(p.name||'Sin nombre')+'</b><small>'+cacSafe(description)+'</small></span></label>';
 }).join('');
 return '<details class="cac-recipient-details" '+(open?'open':'')+'>'+
  '<summary>Elegir personas registradas <small>'+people.length+' disponibles</small></summary>'+
  '<div class="cac-recipient-body"><input class="cac-contact-search" type="search" autocomplete="off"'+
  ' aria-label="Buscar personas registradas" placeholder="Buscar por nombre o correo" oninput="cacFilterContacts(this.value)">'+
  '<div class="cac-contact-list">'+cards+'</div></div></details>';
}
function cacFilterContacts(value){
 const term=String(value||'').trim().toLocaleLowerCase('es');
 document.querySelectorAll?.('.cac-contact-item[data-cac-contact]').forEach(el=>{
  el.hidden=!!term&&!el.dataset.cacContact.includes(term);
 });
}
async function cacFunctionCall(body){
 const {data,error}=await sb.functions.invoke('hacerlo-activation-email',{body});
 if(error){
  let msg=error.message||'No se pudo conectar con el servidor.';
  try{const detail=await error.context?.json();if(detail?.error)msg=detail.error;}catch{}
  throw new Error(msg);
 }
 if(data?.error)throw new Error(data.error);
 return data;
}
function cacDeliveryHtml(){
 if(!cloudReady)return '<div class="cac-delivery-copy"><strong>Conexión de envío</strong><p>Inicia sesión y selecciona una iniciativa para comprobar el correo.</p></div>';
 if(!cacDeliveryStatus)return '<div class="cac-delivery-copy"><strong>Conexión de envío</strong><p>Comprobando el servicio seguro de correos…</p></div>';
 const status=cacDeliveryStatus;
 const ready=status?.configured===true;
 const missing=Array.isArray(status?.missing)?status.missing:[];
 const hasSends=cacHistory.some(r=>Number(r.accepted_count||0)>0);
 const detail=ready
  ?(hasSends?'HACERLO ya envió comunicaciones. Aquí podrás consultar su entrega y detectar mensajes que necesitan atención.':'HACERLO está listo para enviar comunicaciones. Sus resultados aparecerán aquí después del primer envío.')
  :status?.unavailable?'No pudimos comprobar la conexión de correo. Puedes volver a intentarlo; los borradores se conservan.'
  :'El envío aún no está disponible. Una persona administradora debe completar la conexión del correo.';
 const tracking=ready?(status.tracking_configured===true
   ?'La conexión para recibir resultados está preparada. Confirma en Resend que los eventos de entrega y rebote estén activados.'
   :'Los resultados de entrega todavía no se actualizan automáticamente. Hay que conectar los avisos de Resend para conocer entregas y rebotes.') :'';
 return '<div class="cac-delivery-copy"><span class="cac-eyebrow">ESTADO DE LAS COMUNICACIONES</span>'+
  '<strong>'+(ready?(hasSends?'Envíos activos':'Listo para enviar'):'Envíos no disponibles')+'</strong>'+
  '<p>'+cacSafe(detail)+'</p>'+
  (tracking?'<p>'+cacSafe(tracking)+'</p>':'')+'</div>'+
  '<div class="cac-delivery-links"><button type="button" class="secondary" onclick="cacCheckDelivery(true)">Comprobar conexión</button>'+
  (!ready?'<a href="https://supabase.com/dashboard/project/mflakxgdkpuhemgslgsa/functions" target="_blank" rel="noopener noreferrer">Revisar conexión ↗</a>':
   '<a href="https://resend.com/webhooks" target="_blank" rel="noopener noreferrer">Conectar resultados automáticos ↗</a>')+
  '</div>'+
  (ready?'<details class="cac-webhook-help"><summary>Configuración avanzada del seguimiento</summary>'+
   '<p>En Resend registra una conexión de eventos (webhook) para entregas, rebotes, fallos, aperturas, clics y quejas. Dirección de HACERLO:</p>'+
   '<code>https://mflakxgdkpuhemgslgsa.supabase.co/functions/v1/hacerlo-resend-webhook</code>'+
   '<p>Guarda el secreto de firma de Resend (whsec_…) en Supabase → Edge Functions → Secrets como RESEND_WEBHOOK_SECRET. Nunca compartas ese valor. Las aperturas y clics son señales técnicas, no miden adopción; habilítalas solo si corresponden.</p></details>':'');
}
function cacDeliveryRefresh(){
 const el=document.getElementById('cac-delivery');
 if(el){
  el.innerHTML=cacDeliveryHtml();
  el.setAttribute('data-ready',String(cacDeliveryStatus?.configured===true));
 }
 cacRefreshSendConnection();
}
async function cacCheckDelivery(force=false){
 if(!cloudReady)return null;
 if(cacDeliveryLoading)return cacDeliveryStatus;
 if(cacDeliveryStatus&&!force)return cacDeliveryStatus;
 cacDeliveryLoading=true;
 try{
  const result=await cacFunctionCall({mode:'status'});
  cacDeliveryStatus=result;
 }catch(err){
  cacDeliveryStatus={configured:false,unavailable:true};
 }finally{cacDeliveryLoading=false;cacDeliveryRefresh();}
 return cacDeliveryStatus;
}
// Mostrar siempre el resultado junto al botón: el usuario no debe buscar errores
// al inicio de la pantalla o depender de ventanas emergentes del navegador.
function cacActionFeedback(message,tone='error'){
 cacMessage=String(message||'');
 const el=document.getElementById?.('cac-action-feedback');
 if(el){
  el.hidden=false;el.textContent=cacMessage;
  el.dataset.tone=tone;
  el.setAttribute?.('role',tone==='error'?'alert':'status');
  el.scrollIntoView?.({block:'nearest',behavior:'smooth'});
 }
 const header=document.getElementById?.('cac-notice');
 if(header)header.textContent=cacMessage;
}
function cacSendConnectionHtml(){
 if(!cloudReady)return 'Para activar un envío, primero inicia sesión y sincroniza la iniciativa.';
 const status=cacDeliveryStatus;
 if(!status||status.unavailable)return '';
 if(status.configured)return '';
 const missing=Array.isArray(status.missing)?status.missing:[];
 return 'Envío detenido: falta '+(missing.length?missing.join(' y '):'configurar el correo')+
  ' en Supabase. Puedes seguir guardando borradores.';
}
function cacRefreshSendConnection(){
 const el=document.getElementById?.('cac-send-state');
 if(!el)return;
 const msg=cacSendConnectionHtml();
 el.hidden=!msg;
 el.textContent=msg;
 el.dataset.tone=cacDeliveryStatus?.configured===false?'warning':'info';
}
// La revisión se hace en el navegador. Solo el botón de activación consulta al
// servidor, que sigue resolviendo los destinatarios y pidiendo confirmación.
function cacReview(x,row,step,form,draft){
 const issue=(panel,name,message)=>({issue:{panel,name,message}});
 if(!draft.title)return issue(1,'subject','Escribe el asunto para continuar.');
 if(!draft.body)return issue(1,'message','Escribe el mensaje para continuar.');
 if(form.dataset?.groupsPending)return issue(2,'ca-group','Aplica la selección de grupos para continuar.');
 const target=cacGroupTarget(x,row.action,step);
 if(target&&(!target.valid||!target.contacts.length))return issue(2,'ca-group','Revisa los grupos. Selecciona uno que tenga integrantes con correo válido.');
 const {audienceIds,contactIds,manualEmail,manualName}=draft;
 if(!audienceIds.length&&!contactIds.length&&!manualEmail)
  return issue(2,'manualEmail','Selecciona al menos una audiencia, una persona o un correo individual.');
 const valid=s=>s.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
 if(manualEmail&&(!valid(manualEmail)||form.elements?.namedItem('manualEmail')?.validity?.typeMismatch))
  return issue(2,'manualEmail','Revisa la dirección del correo individual.');
 if(manualEmail&&!manualName&&[draft.title,draft.body,draft.cta].some(value=>value.includes('{{nombre}}')))
  return issue(2,'manualName','Escribe el nombre del destinatario para personalizar el mensaje con {{nombre}}.');
 const emails=new Set(),labels=[],contacts=new Set(contactIds),audienceSet=new Set(audienceIds);
 const collect=p=>{
  const email=String(p.email||p.correo||'').trim().toLowerCase();
  if(!valid(email))return false;
  emails.add(email);
  return true;
 };
 if(manualEmail){emails.add(manualEmail);labels.push(manualName?manualName+' · '+manualEmail:manualEmail);}
 if(target)labels.push(...target.names);
 const audiences=(x.audiences||[]).filter(a=>audienceSet.has(String(a.id)));
 if(audiences.length!==audienceIds.length)return issue(2,'audience_ids','Revisa las audiencias seleccionadas. Una ya no está disponible.');
 for(const a of audiences){collect(a);labels.push(a.name||'Audiencia');}
 let selected=0;
 for(const p of x.audiencePeople||[]){
  const id=String(p.id),chosen=contacts.has(id);
  if(!chosen&&(!audienceIds.length||!audPersonAudienceIds(p).some(v=>audienceSet.has(v))))continue;
  const ok=collect(p);
  if(chosen){
   if(!ok)return issue(2,target?'ca-group':'contact_ids','Revisa las personas seleccionadas. Hay un correo que ya no es válido.');
   selected++;
   if(!target)labels.push(p.name||p.email||p.correo);
  }
  if(ok&&(p.additionalAudienceIds||[]).some(v=>audienceSet.has(String(v))))contacts.add(id);
 }
 if(selected!==contactIds.length)return issue(2,'contact_ids','Revisa las personas seleccionadas. Una ya no está disponible.');
 if(!emails.size)return issue(2,'audience_ids','La selección no tiene correos válidos. Elige otra audiencia o agrega un destinatario.');
 return {labels,count:emails.size,contactIds:[...contacts]};
}
function cacActivationValidation(draft,authorized,connected,synced){
 if(!authorized)return 'Marca la autorización para contactar a los destinatarios antes de activar.';
 if(!connected||!synced)return 'Inicia sesión y sincroniza esta iniciativa para poder enviar.';
 if(draft.scheduledFor){
  const delta=new Date(draft.scheduledFor).getTime()-Date.now();
  if(!Number.isFinite(delta)||delta<600000||delta>30*86400000)
   return 'La programación debe estar entre 10 minutos y 30 días a partir de ahora.';
 }
 return '';
}
function cacComposeTabs(){
 return '<div class="cac-compose-guide" role="tablist" aria-label="Preparar envío" onkeydown="cacTabKey(event)">'+
 ['Mensaje','Destinatarios','Confirmación'].map((label,i)=>{
  const n=i+1;
  return '<button type="button" role="tab" id="cac-tab-'+n+'" aria-controls="cac-panel-'+n+'" aria-selected="'+(i===0)+'" tabindex="'+(i===0?0:-1)+'" onclick="cacMoveTo('+n+')"><b aria-hidden="true">'+n+'</b>'+label+'</button>';
 }).join('')+'</div>';
}
function cacTabKey(event){
 const tabs=Array.from(event.currentTarget.querySelectorAll('[role=tab]')),i=tabs.indexOf(event.target);
 if(i<0)return;
 const positions={Home:0,End:2,ArrowLeft:(i+2)%3,ArrowRight:(i+1)%3};
 if(!Object.hasOwn(positions,event.key))return;
 event.preventDefault();
 tabs[positions[event.key]].focus();
}
function cacClearPanelError(form){
 const error=form.querySelector('#cac-panel-error');
 if(!error)return;
 const field=form.querySelector('[aria-describedby="cac-panel-error"]');
 field?.removeAttribute('aria-invalid');field?.removeAttribute('aria-describedby');error.remove();
}
function cacShowPanel(form,n){
 cacClearPanelError(form);
 const editor=form.closest('#cac-editor');
 form.dataset.panel=String(n);
 editor.querySelectorAll('.cac-compose-guide button').forEach((b,i)=>{
  b.setAttribute('aria-selected',String(i+1===n));b.tabIndex=i+1===n?0:-1;
 });
 form.querySelectorAll('[role=tabpanel]').forEach(p=>p.hidden=p.id!=='cac-panel-'+n);
 form.querySelector('[data-cac-prev]').hidden=n===1;
 const next=form.querySelector('[data-cac-next]');
 next.hidden=n===3;next.textContent=n===1?'Destinatarios →':'Confirmación →';
 if(n!==3){
  const consent=form.elements.namedItem('authorized');
  if(consent)consent.checked=false;
  const notice=form.querySelector('#cac-action-feedback');
  if(notice)notice.hidden=true;
 }
}
function cacPanelError(form,{panel,name,message}){
 if(!form.dataset?.panel)return cacActionFeedback(message);
 cacShowPanel(form,panel);
 const field=form.querySelector('[name="'+name+'"]:checked')||form.querySelector('[name="'+name+'"]');
 const section=document.getElementById('cac-panel-'+panel);
 const details=field?.closest('details');
 if(details)details.open=true;
 const error=document.createElement('p');
 error.id='cac-panel-error';error.className='cac-action-feedback';error.dataset.tone='error';
 error.setAttribute('role','alert');error.textContent=message;
 const label=field?.closest('.cac-field');
 if(label)label.append(error);
 else (details?.querySelector('summary')||section.querySelector('h4')).after(error);
 if(field){field.setAttribute('aria-invalid','true');field.setAttribute('aria-describedby',error.id);}
 (field||section).focus({preventScroll:true});
 error.scrollIntoView?.({block:'center'});
}
function cacMoveTo(n){
 const form=document.getElementById('cac-form'),x=current(),row=cacAction(x),step=cacStep(row);
 if(!form||!step||cacBusy||![1,2,3].includes(n))return;
 if(n===3&&step.status==='draft'){
  let draft;
  try{draft=cacDraft(form,step,row);}
  catch{return cacPanelError(form,{panel:3,name:'scheduledFor',message:'Revisa la fecha y hora del envío.'});}
  const review=cacReview(x,row,step,form,draft);
  if(review.issue)return cacPanelError(form,review.issue);
  form.querySelector('[data-cac-subject]').textContent=draft.title;
  form.querySelector('[data-cac-targets]').textContent=review.labels.join(' · ');
  form.querySelector('#cac-recipient-check').textContent=review.count+(review.count===1?' correo único':' correos únicos')+' según la selección. Se verificará antes de enviar.';
  cacPreview();
 }
 cacShowPanel(form,n);
 const tab=document.getElementById('cac-tab-'+n);
 tab.focus({preventScroll:true});
 tab.parentElement.scrollIntoView?.({block:'nearest'});
}
function cacComposeInput(event){
 const form=event.currentTarget,field=event.target;
 cacClearPanelError(form);
 const saved=form.querySelector('[data-cac-save]');if(saved)saved.textContent='';
 const notice=form.querySelector('#cac-action-feedback');
 if(notice)notice.hidden=true;
 if(field.name!=='authorized'){
  const consent=form.elements.namedItem('authorized');
  if(consent)consent.checked=false;
 }
 if(field.name==='scheduledFor'){
  const value=field.value;
  form.querySelector('[data-cac-schedule]').textContent=value?'Programado para '+new Date(value).toLocaleString('es-CO'):'Envío inmediato';
 }
 if(['subject','message','cta','manualName','contact_ids','pulseFeedback'].includes(field.name))cacPreview();
}
async function cacActivateStep(){
 if(cacBusy){cacActionFeedback('Ya se está verificando esta activación. No es necesario volver a pulsar.','info');return;}
 const x=current(),row=cacAction(x),step=cacStep(row),form=document.getElementById?.('cac-form');
 if(!row||!step||!form){
  cacActionFeedback('No se encontró el borrador actual. Vuelve al Centro y abre nuevamente la comunicación.');
  return;
 }
 if(step.status!=='draft'){
  cacActionFeedback('Esta comunicación ya se envió o programó. Puedes crear otra versión, pero no duplicar el envío.');
  return;
 }
 let draft;
 try{draft=cacDraft(form,step,row);}
 catch{
  cacActionFeedback('La fecha de programación no es válida. Revísala en las opciones de envío.');
  return;
 }
 const review=cacReview(x,row,step,form,draft);
 if(review.issue)return cacPanelError(form,review.issue);
 if(form.dataset?.panel&&form.dataset.panel!=='3')return cacMoveTo(3);
 const schedule=form.elements?.namedItem('scheduledFor');
 if(schedule?.validity?.badInput)return cacPanelError(form,{panel:3,name:'scheduledFor',message:'Completa la fecha y hora o borra el campo para enviar ahora.'});
 const authorized=!!form.querySelector('input[name="authorized"]')?.checked;
 const issue=cacActivationValidation(draft,authorized,cloudReady,x?._cloudId);
 if(issue){
  if(authorized&&cloudReady&&x?._cloudId&&draft.scheduledFor&&form.dataset?.panel)
   return cacPanelError(form,{panel:3,name:'scheduledFor',message:issue});
  cacActionFeedback(issue);
  return;
 }
 cacBusy=true;
 const sendBtn=document.getElementById?.('cac-send');
 // Mantener la revisión y la autorización asociadas a la misma selección mientras responde el servidor.
 const controls=Array.from(form.querySelectorAll('#cac-panel-3 input:enabled,#cac-panel-3 select:enabled,.cac-compose-actions button:enabled'));
 controls.forEach(el=>el.disabled=true);
 if(sendBtn){sendBtn.disabled=true;sendBtn.textContent='Verificando antes de enviar…';}
 cacActionFeedback('Verificando la conexión y los destinatarios. Aún no se ha enviado ningún correo.','info');
 try{
  cacStoreDraft(row,step,draft);
  const config=await cacCheckDelivery(true);
  if(!config?.configured){
   const missing=Array.isArray(config?.missing)?config.missing:[];
   const detail=missing.length?missing.join(' y '):'la configuración de Resend';
   throw Error('No se puede enviar todavía: falta '+detail+
    ' en Supabase → Edge Functions → Secrets. Tu borrador está guardado; no se envió ningún correo.');
  }
  cacActionFeedback('Conexión verificada. Comprobando destinatarios en el servidor…','info');
  const saved=await confirmCloudSave();
  if(!saved?.ok)throw Error(saved?.message||'No fue posible guardar el borrador en Supabase.');
  const contactIds=review.contactIds;
  const payload={
   initiative_id:x._cloudId,...(row.open?faRequest(row):{action_index:row.index}),kind:draft.kind,audience_ids:draft.audienceIds,
   contact_ids:contactIds,manual_email:draft.manualEmail,manual_name:draft.manualName,
   subject:draft.title,message:draft.body,cta:draft.cta,sequence_step:draft.stage,sequence_id:step.id,
   scheduled_for:draft.scheduledFor||''
  };
  const preview=await cacFunctionCall({...payload,mode:'preview'});
  const n=Number(preview.recipient_count||0);
  if(!Number.isSafeInteger(n)||n<1)throw Error('No se encontraron destinatarios válidos. Comprueba sus correos.');
  const targets=[...(preview.manual_count?['Correo individual: '+draft.manualEmail]:[]),
    ...(preview.audiences||[]),...(preview.contacts||[])];
  const names=targets.slice(0,5).join(', ')+(targets.length>5?' y '+(targets.length-5)+' más':'');
  const countNote=document.getElementById?.('cac-recipient-check');
  if(countNote)countNote.textContent=n+' correo(s) único(s) validados · '+names;
  const scheduled=draft.scheduledFor?new Date(draft.scheduledFor):null;
  const confirmation='Intervención: '+row.action.name+'\nPropósito: '+cacStage(draft.stage).label+
   '\nDestinatarios: '+names+'\nDirecciones únicas: '+n+'\n'+
   (scheduled?'Programación: '+scheduled.toLocaleString('es-CO'):'Envío: ahora')+
   (draft.kind==='comunicacion'&&draft.pulseFeedback?'\nValoración emocional: se incluirá un enlace voluntario al final.':'')+
   '\n\n¿Confirmas el envío de este mensaje desde HACERLO?';
  cacActionFeedback('Se validaron '+n+' destinatario(s). Falta tu confirmación para activar.','info');
  if(!confirm(confirmation)){
   cacActionFeedback('Activación cancelada. No se envió ningún correo y tu borrador se conservó.','info');
   return;
  }
  if(sendBtn)sendBtn.textContent=scheduled?'Programando en Resend…':'Enviando…';
  cacActionFeedback('Procesando el envío. Mantén esta ventana abierta hasta que termine.','info');
  let offset=0;
  // Un rechazo definitivo del proveedor (sin correos aceptados) permite
  // generar otro identificador; un resultado incierto conserva el anterior.
  if(step.requestKey){
   const {data:lastAttempt,error:lookupError}=await sb.from('activation_sends')
    .select('status,accepted_count,failed_count,failure_summary,dispatch_cursor')
    .eq('initiative_id',x._cloudId).eq('request_key',step.requestKey).maybeSingle();
   if(lookupError)throw Error('No se pudo comprobar el envío anterior. Consulta el historial antes de reintentar.');
   if(lastAttempt?.status==='processing'&&lastAttempt.dispatch_cursor){
    offset=Number(lastAttempt.accepted_count)+Number(lastAttempt.failed_count);
    if(!Number.isSafeInteger(offset)||offset<=0||offset>=n)throw Error('Revisa el avance en Seguimiento.');
   }else if(lastAttempt){
    const confirmedRejected=lastAttempt.status==='failed'&&Number(lastAttempt.accepted_count)===0&&
     /Resend rechazó uno o más mensajes \((?:400|401|403|422)\)/.test(String(lastAttempt.failure_summary||''));
    if(!confirmedRejected)throw Error('Este intento ya se procesó o está pendiente. Consulta el historial antes de reintentar.');
    step.requestKey='';
    save();
   }
  }
  if(draft.kind==='comunicacion'&&draft.pulseFeedback){
   if(typeof cpEnsurePublication!=='function')throw Error('No está disponible el enlace de valoración. Recarga la plataforma.');
   if(current()!==x||x.actions?.[row.index]!==row.action)throw Error('Cambió la iniciativa o la acción; vuelve a revisar el envío.');
   const publication=await cpEnsurePublication(x,row.action,step.id,draft.audienceIds);
   payload.pulse_publication_id=publication.id;step.pulsePublicationId=publication.id;save();
  }else delete step.pulsePublicationId;
  // Reutilizar el identificador ante fallos inciertos evita envíos duplicados.
  const key=step.requestKey||crypto.randomUUID();
  step.requestKey=key;save();
  const synced=await confirmCloudSave();
  if(!synced?.ok)throw Error('No fue posible sincronizar la confirmación.');
  const request={...payload,mode:'send',request_key:key,expected_count:n,consent_attested:true,supports_continuation:true};
  let result;
  do{
   if(offset) cacActionFeedback('Procesados '+offset+' de '+n+' correos. Mantén esta ventana abierta.','info');
   result=await cacFunctionCall({...request,offset});
   if(result.status!=='processing')break;
   if(!Number.isSafeInteger(result.next_offset)||result.next_offset<=offset||result.next_offset>=n)
    throw Error('No se pudo validar el avance del envío.');
   offset=result.next_offset;
  }while(offset<n);
  if(!['sent','scheduled','partial'].includes(result.status))throw Error('No se pudo confirmar el estado del envío.');
  step.status=result.status==='scheduled'?'scheduled':result.status==='partial'?'partial':'sent';
  step.logId=result.log_id||'';
  step.acceptedCount=result.accepted_count||0;
  step.failedCount=result.failed_count||0;
  step.activatedAt=new Date().toISOString();
  if(step.status==='partial')cacActionFeedback('Resend aceptó '+step.acceptedCount+' de '+n+' correos. Consulta Seguimiento antes de reintentar para evitar duplicados.','warning');
  else cacActionFeedback(step.status==='scheduled'?
   'Solicitud programada en Resend. Consulta Seguimiento para confirmar su entrega.':
   'Solicitud aceptada por Resend. Puedes consultar el estado de entrega en Seguimiento.','success');
  save();void cacLoadHistory(true);render();
 }catch(err){
  const reason=err?.message||'Ocurrió un error desconocido.';
  const couldHaveSent=!!step.requestKey;
  cacActionFeedback('No se completó la activación: '+reason+
   (couldHaveSent?' Consulta el historial antes de reintentar para evitar duplicados.':
    ' El borrador se conserva; no se efectuó ningún envío.'),'error');
 }finally{
  cacBusy=false;
  controls.forEach(el=>el.disabled=false);
  const button=document.getElementById?.('cac-send');
  if(button){button.disabled=false;button.textContent='Revisar destinatarios y activar';}
 }
}
function cacHistoryHtml(){
 if(!cacHistory.length)return '<p class="cac-muted">Aún no hay envíos registrados para esta iniciativa.</p>';
 const labels={sent:'Aceptado para envío',scheduled:'Programado',partial:'Parcial',failed:'Error',processing:'En proceso'};
 const finalLabel=r=>{
  const count=key=>Math.max(0,Number(r?.[key])||0);
  const accepted=count('accepted_count'),delivered=count('delivered_count');
  const bounced=count('bounced_count'),failed=count('failed_delivery_count'),blocked=count('suppressed_count');
  if(r.status==='processing'||r.status==='partial')return labels[r.status];
  if(delivered&&accepted&&delivered>=accepted)return 'Entregado';
  if(delivered||((bounced||failed||blocked)&&accepted>1))return 'Entrega parcial';
  if(bounced)return 'Rebotado';
  if(failed||blocked)return 'No entregado';
  return labels[r.status]||r.status;
 };
 return (typeof cacHistoryMetricsHTML==='function'?cacHistoryMetricsHTML(cacHistory):'')+
  '<div class="cac-history-list">'+cacHistory.map(r=>
  '<div class="cac-history-row"><div><strong>'+cacSafe(r.subject||'Comunicación')+'</strong><small>'+
   cacSafe(new Date(r.submitted_at).toLocaleString('es-CO'))+' · '+cacSafe(r.kind==='distribucion'?'Distribución de recurso':r.sequence_step?cacStage(r.sequence_step).label:(r.kind==='reconocimiento'?'Reconocimiento':'Comunicación'))+
   '</small></div><span class="cac-state">'+cacSafe(finalLabel(r))+'</span><span>'+Number(r.accepted_count||0)+'/'+Number(r.recipient_count||0)+' aceptados'+
   (r.scheduled_for?' · '+cacSafe(new Date(r.scheduled_for).toLocaleString('es-CO')):'')+'</span>'+
   (typeof cacHistoryEventFields==='function'?cacHistoryEventFields(r):'')+'</div>'
 ).join('')+'</div>';
}
// Conciliación manual: GET a Resend para los últimos estados, sin enviar correos.
// Consultar el último estado del proveedor, sin reenviar el mensaje.
async function cacRefreshDeliveryHistory(){
 const x=current();
 if(!cloudReady||!x?._cloudId||cacHistoryLoading)return;
 const btn=document.getElementById('cac-history-refresh');
 if(btn){btn.disabled=true;btn.textContent='Comprobando…';}
 const note=document.getElementById('cac-provider-status');
 const show=msg=>{
  cacProviderNotice=msg;
  if(note){note.hidden=false;note.textContent=msg;}
 };
 show('Consultando el estado de los correos anteriores. Esto no enviará ningún mensaje nuevo.');
 try{
  const result=await cacFunctionCall({mode:'refresh',initiative_id:x._cloudId});
  if(current()?._cloudId!==x._cloudId)return;
  const checked=Number(result?.checked||0),issues=Number(result?.errors||0);
  const denied=Number(result?.permission_denied||0);
  const states=result?.statuses||{};
  const delivered=Number(states.delivered||0)+Number(states.opened||0)+Number(states.clicked||0);
  const waiting=Number(states.sent||0)+Number(states.queued||0)+Number(states.scheduled||0);
  const blocked=Number(states.bounced||0)+Number(states.failed||0)+Number(states.suppressed||0);
  const delayed=Number(states.delivery_delayed||0);
  let message='';
  if(denied){
   message='Los mensajes se enviaron, pero esta conexión no permite consultar su resultado directamente. Para ver entregas y rebotes en HACERLO, activa los resultados automáticos en Resend. Puedes comprobar el detalle en Resend → Emails; no se enviaron mensajes nuevos.';
  }else if(issues&&!checked){
   message='No fue posible consultar el estado del proveedor. Comprueba el historial en Resend → Emails. No se ha enviado otro correo.';
  }else if(blocked){
   message='Resend registra '+blocked+' correo(s) con rechazo, supresión o error. Consulta el detalle en Resend → Emails antes de corregir o reintentar.';
  }else if(delayed){
   message='Resend indica '+delayed+' correo(s) con entrega retrasada. El proveedor puede reintentar; no lo envíes de nuevo todavía.';
  }else if(delivered){
   message='Resend confirma '+delivered+' entrega(s) o interacciones posteriores. Si no aparece en tu bandeja, revisa Spam, No deseado y cuarentena.';
  }else if(waiting){
   message='Resend informa '+waiting+' correo(s) enviados o en cola, pero aún no confirma entrega. Consulta los eventos en Resend → Emails.';
  }else if(!checked&&cacHistory.length){
   message='No hubo correos pendientes de una nueva consulta (o se revisaron hace menos de un minuto). La entrega no se puede dar por confirmada.';
  }else{
   message='Se consultaron '+checked+' correo(s). No hay una entrega confirmada todavía. Consulta Resend → Emails para ver su línea de tiempo.';
  }
  if(issues&&!denied)message+=' Algunas consultas no se completaron ('+issues+').';
  show(message);
  await cacLoadHistory(true);
 }catch(err){
  if(current()?._cloudId===x._cloudId){
   show('No se pudo consultar Resend: '+(err?.message||'Error desconocido')+
    '. La consulta no envió correos. Comprueba el mensaje en Resend → Emails.');
  }
 }finally{
  const button=document.getElementById('cac-history-refresh');
  if(button){button.disabled=false;button.textContent='Comprobar estados';}
 }
}
async function cacLoadHistory(force=false){
 const x=current();if(!x?._cloudId||!cloudReady)return;
 if(cacHistoryLoading||(!force&&cacHistoryFor===x._cloudId))return;
 cacHistoryFor=x._cloudId;cacHistoryLoading=true;
 try{
  const {data,error}=await sb.from('activation_sends')
   .select('id,subject,kind,status,recipient_count,accepted_count,failed_count,failure_summary,submitted_at,scheduled_for,sequence_step,delivered_count,opened_count,clicked_count,bounced_count,complained_count,suppressed_count,failed_delivery_count,delayed_count,event_updated_at,delivery_check_at,delivery_check_result')
   .eq('initiative_id',x._cloudId).order('submitted_at',{ascending:false}).limit(30);
  if(error)throw error;
  if(current()?._cloudId===x._cloudId)cacHistory=data||[];
 }catch(err){if(current()?._cloudId===x._cloudId)cacMessage='No se pudo consultar el historial: '+(err?.message||'');}
 finally{
  cacHistoryLoading=false;
  if(current()?._cloudId!==x._cloudId){
   cacHistory=[];cacHistoryFor='';
   if(current()?._cloudId)void cacLoadHistory();
  }else{
   const target=document.getElementById('cac-history');
   if(target)target.innerHTML=cacHistoryHtml();
   // Mantener sincronizado el mensaje del estado con el historial real.
   const delivery=document.getElementById('cac-delivery');
   if(delivery)delivery.innerHTML=cacDeliveryHtml();
  }
 }
}
function cacStepEditor(x,row,step){
 const immutable=step.status!=='draft',designed=cacIsDesigned(row.action);

 const field=(label,html)=>'<label class="cac-field"><span>'+label+'</span>'+html+'</label>';
 const select=(name,entries,value)=>'<select name="'+name+'" '+(immutable?'disabled':'')+'>'+entries.map(z=>
  '<option value="'+cacSafe(z[0])+'"'+(String(z[0])===String(value)?' selected':'')+'>'+cacSafe(z[1])+'</option>').join('')+'</select>';
 const audienceOptions=cacAudienceOptions(x,step),groupTarget=cacGroupTarget(x,row.action,step);
 const scheduleLabel=step.scheduledFor?'Programado para '+cacSafe(new Date(step.scheduledFor).toLocaleString('es-CO')):'Envío inmediato';
 const panel=n=>' id="cac-panel-'+n+'" role="tabpanel" tabindex="-1" aria-labelledby="cac-tab-'+n+'"'+(n===1?'':' hidden');
 const history=immutable?'<div class="cac-confirm-heading"><span class="cac-step-kicker">03 · CONFIRMACIÓN</span><h4>'+cacSafe(cacStepLabel(step))+'</h4><p>'+cacSafe(step.title||'Sin asunto')+'</p></div>'+
  (step.scheduledFor||step.activatedAt?'<p>'+cacSafe(new Date(step.scheduledFor||step.activatedAt).toLocaleString('es-CO'))+'</p>':'')+
  '<p>Consulta el detalle del envío en Resultados de tu activación.</p>':'';
 return '<section id="cac-editor" class="cac-editor cac-editor-focused">'+
  '<div class="cac-editor-back"><button type="button" class="secondary" onclick="cacBackToCenter()">← Comunicaciones y reconocimientos</button>'+
  (immutable?'':'<span>Tu borrador se conserva al regresar.</span>')+'</div>'+
  '<div class="cac-heading cac-compose-heading"><div><small>'+(row.open?'PRODUCCIÓN ABIERTA':step.standalone?'ACCIÓN DEL PLAN':'SECUENCIA OPCIONAL · PASO '+(cacSequenceSteps(row.action).indexOf(step)+1))+
  '</small><h3>'+(step.kind==='reconocimiento'?'Preparar reconocimiento':'Preparar comunicación')+'</h3>'+
  (immutable?'<p>Consulta el contenido y los destinatarios de esta versión.</p>':'<p>Nada se enviará sin tu confirmación.</p>')+'</div>'+
  '<div class="cac-compose-tools">'+(typeof faRowLinks==='function'?faRowLinks(x,row,step.kind):'')+
  (immutable?'<span class="cac-pill">'+cacSafe(cacStepLabel(step))+'</span>':
   '<button type="button" class="secondary cac-editor-remove" onclick="cacDeleteStep()">Eliminar borrador</button>')+'</div></div>'+
  cacComposeTabs()+
  '<div class="cac-compose-grid"><form id="cac-form" data-panel="1" novalidate onsubmit="cacSaveStep(event)" oninput="cacComposeInput(event)">'+
  '<section class="cac-form-block cac-message-block"'+panel(1)+'><div class="cac-form-block-heading">'+
   '<span class="cac-step-kicker">01 · CONTENIDO</span><h4>'+(designed?'Mensaje del diseño comunicacional':'¿Qué necesitas comunicar?')+'</h4>'+
   '<p>'+(designed?'Revisa los insumos de Diseño, completa el mensaje y confirma los destinatarios.':'Una idea concreta y una acción que las personas puedan realizar.')+'</p></div>'+
   cacContext(x,row.action,step,immutable)+
   (step.kind==='reconocimiento'&&typeof ddRecognizedPeople==='function'?ddRecognizedPeople(x,step.recognizedPersonIds??row.action.communicationDesign?.recognizedPersonIds,immutable):'')+
   (row.open&&typeof ddBehaviorPicker==='function'?'<details class="ca-context"><summary>Comportamientos (opcional)</summary>'+ddBehaviorPicker(x,step.audienceIds||[],row.action)+'</details>':'')+
   (designed?'<div class="cac-ai-assist"><div><strong>Acción de comunicación vinculada</strong><small>'+cacSafe(typeof ddPlanChannel==='function'?ddPlanChannel(row.action):'Correo')+' · '+cacSafe(typeof ddDesignForAction==='function'?ddDesignForAction(x,row.action)?.topic||row.action.name:row.action.name)+'</small></div><button type="button" class="secondary" onclick="ddGoCommunication(\'plan\')">Ver acciones ↗</button></div>':'')+(immutable?'':'<div class="cac-ai-assist"><div><strong>✦ Crear una propuesta con IA</strong>'+
    '<small>Considera la intervención y el diagnóstico. Puedes editar todo.</small></div>'+
    '<button id="cac-ai-create" type="button" class="secondary" onclick="cacAiSuggest()">✦ Redactar con IA</button></div>'+
    '<p class="cac-ai-state" id="cac-ai-state" role="status">'+cacSafe(cacAiNotice)+'</p>'+
    '<div id="cac-ai-suggestion" class="cac-ai-suggestion" '+(cacAiSuggestion?.stepId===step.id?'':'hidden')+'>'+cacAiSuggestionHtml(step)+'</div>')+
   field('Asunto','<input type="text" name="subject" maxlength="140" required '+(immutable?'readonly':'')+
    ' value="'+cacSafe(step.title||'')+'" placeholder="¿Qué deben entender o hacer?">')+
   field('Mensaje','<textarea name="message" maxlength="2400" rows="6" required '+(immutable?'readonly':'')+
    ' placeholder="Un mensaje sencillo, directo y útil.">'+cacSafe(step.body||'')+'</textarea>')+
   (immutable?'':'<small class="cac-inline-help">Usa {{nombre}} o {{intervencion}} para personalizar el mensaje.</small>')+
   field('Acción esperada o refuerzo','<textarea name="cta" maxlength="450" rows="2" '+(immutable?'readonly':'')+'>'+cacSafe(step.cta||'')+'</textarea>')+
   (!row.open&&step.kind==='comunicacion'&&typeof cpEnsurePublication==='function'?(immutable?(step.pulsePublicationId?'<p class="cac-inline-help">Incluye enlace de valoración emocional.</p>':''):'<label class="cac-check"><input type="checkbox" name="pulseFeedback" '+(step.pulseFeedback!==false?'checked':'')+'><span>Incluir valoración emocional al final del correo (voluntaria y sin nombre o correo).</span></label>'):'')+
  '</section>'+
  '<section class="cac-form-block cac-recipients-block"'+panel(2)+'><div class="cac-form-block-heading">'+
   '<span class="cac-step-kicker">02 · DESTINATARIOS</span><h4>¿A quién va dirigido?</h4>'+
   (groupTarget?'<p>Grupos seleccionados · '+cacSafe(groupTarget.names.join(', '))+'</p>':'<p>Puedes elegir una persona, una audiencia o combinar ambas opciones.</p>')+'</div>'+
   cacGroupsHTML(x,groupTarget,immutable)+
   (groupTarget?'<div class="cac-target-chooser"><p>'+groupTarget.contacts.length+' personas con correo válido, de '+groupTarget.people.length+' integrantes. Se contactará únicamente a integrantes de los grupos seleccionados.</p>'+(!groupTarget.valid?'<p class="notice">Revisa los grupos en Gestión de audiencias.</p>':'')+'</div>':'<div class="cac-target-chooser"><div class="cac-target-direct"><span class="cac-target-label">✉ Correo individual</span>'+
   '<div class="cac-two">'+
    field('Dirección de correo','<input type="email" name="manualEmail" maxlength="254" value="'+cacSafe(step.manualEmail||'')+
     '" placeholder="persona@empresa.com"'+(immutable?' readonly':'')+'>')+
    field('Nombre (opcional)','<input type="text" name="manualName" maxlength="120" value="'+cacSafe(step.manualName||'')+
     '" placeholder="Nombre del destinatario"'+(immutable?' readonly':'')+'>')+
   '</div></div>'+
   '<div class="cac-audience-picker">'+
    '<details class="cac-recipient-details" '+((step.audienceIds||[]).length?'open':'')+'>'+
    '<summary>Enviar a audiencias completas <small>'+Number((x.audiences||[]).length)+' disponibles</small></summary>'+
    '<div class="cac-recipient-body"><div class="cac-audience-field"><div class="cac-audience-grid">'+
     audienceOptions.replace(/^<div class="cac-audience-grid">/,'').replace(/<\/div>$/,'')+
    '</div></div></div></details>'+
    cacContactOptions(x,step)+'</div>'+
   (immutable?'':'<p class="cac-inline-help">Cada persona recibe un correo privado. Las direcciones repetidas se cuentan una sola vez.</p>')+
   '</div>')+
   (immutable||groupTarget?'':'<button class="secondary cac-other-version" type="button" onclick="cacDuplicateForAudience()">Versión para otro destinatario</button>')+'</section>'+
   '<section class="cac-confirm-block"'+panel(3)+'>'+(immutable?history:
   '<div class="cac-confirm-heading"><span class="cac-step-kicker">03 · CONFIRMACIÓN</span>'+
    '<h4>Revisa el envío</h4></div>'+
   '<dl class="cac-review"><div><dt>Asunto</dt><dd data-cac-subject></dd></div>'+
    '<div><dt>Destinatarios</dt><dd data-cac-targets></dd><dd class="cac-inline-help" id="cac-recipient-check"></dd></div></dl>'+
   '<details class="cac-editor-more" '+(step.scheduledFor?'open':'')+'>'+
    '<summary><span><strong>Momento y propósito del envío</strong><small data-cac-schedule>'+scheduleLabel+'</small></span><span aria-hidden="true">⌄</span></summary>'+
    '<div class="cac-editor-more-fields"><div class="cac-two">'+
      field('Propósito',select('stage',CAC_STAGES.map(z=>[z.id,z.label]),step.stage))+
      '<input type="hidden" name="kind" value="'+cacSafe(step.kind)+'">'+
    '</div>'+
    field('Fecha y hora del envío (opcional)','<input type="datetime-local" name="scheduledFor" '+(immutable?'readonly':'')+
      ' value="'+cacSafe(cacFormDate(step.scheduledFor))+'">')+
    '<p class="cac-inline-help">Déjala en blanco para enviar ahora o elige una fecha entre 10 minutos y 30 días a partir de este momento.</p></div>'+
   '</details>'+
   '<label class="cac-check"><input type="checkbox" name="authorized"><span>Confirmo que tengo autorización para contactar a los destinatarios.</span></label>'+
   '<p id="cac-send-state" class="cac-send-state" role="status" '+(cacSendConnectionHtml()?'':'hidden')+'>'+cacSafe(cacSendConnectionHtml())+'</p>'+
   '<div class="cac-actions"><button class="primary" type="button" id="cac-send" onclick="cacActivateStep()">Revisar destinatarios y activar</button></div>'+
   '<p id="cac-action-feedback" class="cac-action-feedback" role="status" aria-live="polite" hidden></p>')+'</section>'+
   '<div class="cac-compose-actions">'+
    '<button type="button" class="secondary" hidden data-cac-prev onclick="cacMoveTo(Number(this.form.dataset.panel)-1)">← Atrás</button>'+
    (immutable?'':'<button class="secondary" type="submit">Guardar borrador</button>')+
    '<button type="button" class="primary" data-cac-next onclick="cacMoveTo(Number(this.form.dataset.panel)+1)">Destinatarios →</button></div>'+
   (immutable?'':'<small role="status" data-cac-save></small>')+
   '</form><div class="cac-preview-panel" role="complementary" aria-label="Vista previa del correo"><div class="cac-preview-top">VISTA PREVIA · ASÍ RECIBIRÁN EL CORREO</div>'+
   '<div class="cac-preview-paper" id="cac-preview">'+
    '<h3>'+cacSafe(step.title||'Asunto del correo')+'</h3>'+
    '<div class="cac-preview-message">'+cacSafe(step.body||'Aquí aparecerá el mensaje.').replace(/\n/g,'<br>')+'</div>'+
    (step.cta?'<p class="cac-preview-cta"><b>Acción esperada</b><br>'+cacSafe(step.cta)+'</p>':'')+(!row.open&&step.kind==='comunicacion'&&typeof cpEnsurePublication==='function'&&(immutable?step.pulsePublicationId:step.pulseFeedback!==false)?'<div class="cac-preview-cta"><b>Tu opinión cuenta</b><br>¿Cómo te sentiste con esta comunicación?<br><span style="color:#176d68">Valorar comunicación →</span></div>':'')+cacPreviewBrand()+'</div>'+
   '<button type="button" class="secondary" onclick="cacShareDraft()">Compartir</button>'+
    '<div class="cac-preview-check"><b>Chequeo conductual</b><p>¿Queda claro qué hacer, cuándo y por qué importa?</p></div>'+
   '</div></div></section>';
}

// Al abrir una sección secundaria, plegar las otras para reducir la carga visual.
function cacFoldToggle(el){
 if(!el?.open)return;
 const root=el.closest?.('.cac-home');
 root?.querySelectorAll?.(':scope > details.cac-simple-fold, :scope > details.cac-extra-tools, :scope > details.cac-technical')
  ?.forEach(d=>{if(d!==el)d.open=false});
}
let cacTab='comunicacion',cacFilters={};
function cacSwitchTab(kind){cacTab=kind;cacFilters={};cacMessage='';render();}
function cacShowVersion(index,id){
 const a=cacAllRows(current()).find(r=>r.index===index)?.action,step=cacSteps(a).find(v=>v.id===id);
 if(!step||cacBusy)return;
 cacActionIndex=index;cacTab=step.kind;cacChooseStep(id);
}
function cacPreparePlan(i){
 const x=current(),r=ddRecords(x,'communication')[i];if(!r)return;
 faDesign('comunicacion',null,{name:ddNextCommunicationName(x),designOrigin:{kind:'communication',id:r.id},start:r.plannedDate||'',communicationDesign:{message:r.message,channel:'Correo',topic:r.topic,purpose:r.purpose,biases:ddBiasIds(r)}});
}
function cacInbox(x,rows){
 const comm=cacTab==='comunicacion';
 const esc=cacSafe,arr=v=>Array.isArray(v)?v.map(String):[];
 const plans=comm&&typeof ddRouteRows==='function'?ddRouteRows(x):[];
 const list=[],seen=new Set();
 function add(a,index,r,i,step){
  const groups=step?.groupOverride?arr(step.audienceGroupIds):arr(step?.audienceGroupIds||a?.audienceGroupIds||r?.audienceGroupIds);
  const aud=groups.length?audGroupScope(x,groups):arr(step?.audienceIds||a?.audienceIds||r?.audienceIds);
  const done=a?.communicationExecutionV1?.date||['Completada','Ejecutada','Finalizada'].includes(a?.status);
  const state=step?.status||(done?'sent':'pending'),status=step?cacStepLabel(step):done?'Ejecutada':'Por preparar';
  const title=step?.title||a?.name||r?.purpose||r?.topic||'Sin asunto';
  const date=step?.scheduledFor?new Date(step.scheduledFor).toLocaleDateString('es-CO'):a?.start||r?.plannedDate;
  const target=groups.length?audGroupNames(x,groups).join(', '):aud.includes('__transversal__')?'Transversal':(x.audiences||[]).filter(v=>aud.includes(String(v.id))).map(v=>v.name).join(', ');
  const behavior=typeof ddBehavior==='function'?ddBehavior(x,a||r)?.name:'';
  const handler=step?'cacShowVersion('+index+',this.dataset.id)':a?'cacActionIndex='+index+';cacStartDirect(cacTab)':'cacPreparePlan('+i+')';
  list.push({aud,groups,state,html:`<button type="button" class="cac-direct-item ca-job" data-fa-index="${index}" data-id="${esc(step?.id||'')}" onclick="${handler}"><span><strong>${esc(title)}</strong><small>${esc([index<0?'Producción abierta':'',date,target,behavior].filter(Boolean).join(' · '))}</small>${r?.message?'<small>'+esc(r.message)+'</small>':''}</span><span>${esc(status)} ↗</span></button>`});
 }
 function action(row,r){
  const {action:a,index}=row;seen.add(index);
  const steps=cacSteps(a).filter(v=>v.kind===cacTab);
  const kind=typeof ddCommKind==='function'?ddCommKind(a):'comunicacion';
  if(!steps.length&&!row.open&&((kind===cacTab&&(cacIsDesigned(a)||a.communicationDesign))||a.mechanisms?.includes(cacTab)))add(a,index,r);
  for(const step of steps)add(a,index,r,null,step);
 }
 for(const {r,i} of plans){
  const linked=rows.filter(v=>ddDesignForAction(x,v.action)===r);
  if(linked.length)linked.forEach(v=>action(v,r));
 }
 for(const row of rows)if(!seen.has(row.index))action(row);
 if(typeof faRows==='function')for(const row of faRows(x,false))action(row);
 const order=['pending','draft','scheduled','unknown','partial','sent'];
 list.sort((a,b)=>order.indexOf(a.state)-order.indexOf(b.state));
 const filters=(key,title,items)=>`<label>${title}<select onchange="cacFilters.${key}=this.value;render()"><option value="">Todos</option>${items.map(v=>`<option value="${esc(v.id)}" ${cacFilters[key]===String(v.id)?'selected':''}>${esc(v.name)}</option>`).join('')}</select></label>`;
 const show=list.filter(v=>(!cacFilters.group||v.groups.includes(cacFilters.group))&&(!cacFilters.audience||v.aud.includes('__transversal__')||v.aud.includes(cacFilters.audience))&&(!cacFilters.state||cacFilters.state===v.state));
 return `<section class="cac-launch"><div class="ca-tabs"><button class="${comm?'primary':'secondary'}" aria-pressed="${comm}" onclick="cacSwitchTab('comunicacion')">Comunicaciones</button><button class="${comm?'secondary':'primary'}" aria-pressed="${!comm}" onclick="cacSwitchTab('reconocimiento')">Reconocimientos</button></div>
 <div class="ca-filters">${filters('audience','Audiencia',x.audiences||[])}${filters('group','Grupo',x.audienceGroupsV1||[])}${filters('state','Estado',['pending','draft','scheduled','sent','partial','unknown'].map(id=>({id,name:id==='pending'?'Por preparar':cacStepLabel({status:id})})))}</div>
 <div class="cac-direct-list">${show.map(v=>v.html).join('')||'<p>Sin mensajes para esta selección.</p>'}</div>${typeof faControls==='function'?faControls(x,cacTab):''}</section>`;
}
function cacContext(x,a,step,immutable){
 if(typeof ddBiasPicker!=='function')return '';
 const r={...ddDesignForAction(x,a),...a.communicationDesign},ids=ddBiasIds(step.biases?step:r);
 const behavior=ddBehavior(x,a)?.name;
 const macro=[r.purpose,r.topic,r.format,r.momentLabel,a.start||r.plannedDate,behavior].filter(Boolean).join(' · ');
 return (macro||r.message?`<details class="ca-context"><summary>Contexto estratégico</summary><small>${cacSafe(macro)}</small><p>${cacSafe(r.message||'')}</p></details>`:'')+
 `<details class="ca-context"><summary>Mecanismos conductuales · <span data-ca-count>${ddBrainCount(ids)}</span></summary>${immutable?cacSafe(ddBiasLabels({biases:ids}).join(', ')):ddBiasPicker({biases:ids})}</details>`;
}
function cacPendingGroups(form){
 const pending=Array.from(form.querySelectorAll('[name="ca-group"]')).some(el=>el.checked!==el.defaultChecked);
 if(pending)form.dataset.groupsPending='yes';else delete form.dataset.groupsPending;
}
function cacSetGroups(form){
 if(cacBusy||cacAiBusy)return;
 const row=cacAction(current()),step=cacStep(row);
 if(!step||step.status!=='draft')return;
 const ids=Array.from(form.querySelectorAll('[name="ca-group"]:checked'),v=>v.value);
 if(!ids.length&&!cacGroupTarget(current(),row.action,step)){delete form.dataset.groupsPending;return;}
 if(!cacKeepVisibleDraft())return;
 Object.assign(step,{groupOverride:true,audienceGroupIds:ids,audienceIds:[],contactIds:[],manualEmail:'',manualName:''});
 cacAiSuggestion=null;cacMessage='Destinatarios actualizados. Revisa la selección antes de enviar.';if(!current().temporary)save();render();
 cacMoveTo(2);
}
function cacGroupsHTML(x,target,immutable){
 if(immutable||!target&&!x.audienceGroupsV1?.length)return '';
 return `<details class="ca-context"><summary>${target?'Cambiar grupos o volver a destinatarios individuales':'Elegir grupos'}</summary>
 ${(x.audienceGroupsV1||[]).map(g=>`<label><input name="ca-group" onchange="cacPendingGroups(this.form)" type="checkbox"  value="${cacSafe(g.id)}" ${target?.ids.includes(String(g.id))?'checked':''}>${cacSafe(g.name)}</label>`).join('')}
 <button type="button" class="secondary" onclick="cacSetGroups(this.form)">Aplicar selección</button>
 <small>Reemplaza los destinatarios. Sin grupos puedes elegir audiencias o personas.</small></details>`;
}

function cacLaunchActions(){

 return `<div class="cs-launch-grid">
  <button type="button" class="cs-launch-card cs-comm" onclick="cacEnterMessages()">
   <span class="cs-launch-icon" aria-hidden="true">✉</span><span class="cs-launch-main"><strong>Comunicaciones y reconocimientos</strong>
   <small>Preparar mensajes y reconocimientos</small></span><span class="cs-launch-arrow" aria-hidden="true">↗</span>
  </button>
  <button type="button" class="cs-launch-card cs-learning" onclick="csSwitch(true)">
   <span class="cs-launch-icon" aria-hidden="true">▤</span><span class="cs-launch-main"><strong>Aprendizaje</strong>
   <small>Acciones y Estudio de contenidos</small></span><span class="cs-launch-arrow" aria-hidden="true">↗</span>
  </button>

 </div>`;
}
function renderCentroActivacion(x){
 const title=typeof hcxHero==='function'?hcxHero('Centro de Activación Conductual',x,'','RDAIM · IMPLEMENTACIÓN','✧'):'<h2>Centro de Activación Conductual</h2>';
 if(typeof csActive!=='undefined'&&csActive&&typeof csStudio==='function'){

  return '<div class="cac-home cac-home-streamlined">'+title+csNavHTML()+csStudio(x)+'</div>';
 }
 if(!cacMessagesOpen&&!cacEditorOpen){
  return '<div class="cac-home cac-home-streamlined">'+title+cacLaunchActions()+(typeof activationDashboard!=='undefined'?activationDashboard.render(x):'')+'</div>';
 }
 const rows=cacActions(x),row=cacAction(x),
  sequence=row?cacSequenceSteps(row.action):[],step=cacStep(row);
 if(x?._cloudId&&cacHistoryFor!==x._cloudId){
  cacHistory=[];cacHistoryFor='';
  if(!cacHistoryLoading)void cacLoadHistory();
 }
 if(cloudReady&&!cacDeliveryStatus&&!cacDeliveryLoading)void cacCheckDelivery();
 const editing=!!(cacEditorOpen&&step&&row);
 let content=editing?cacStepEditor(x,row,step):cacInbox(x,rows);
 if(!editing&&row&&!row.open){
  let sequenceSection='';
  if(sequence.length){
   sequenceSection='<details class="cac-sequence cac-simple-fold" ontoggle="cacFoldToggle(this)"><summary><span class="cac-fold-mark">◇</span>'+
    '<span class="cac-fold-copy"><strong>Secuencia opcional</strong><small>'+sequence.length+
     ' pasos · Puedes activar cualquiera sin completar los demás</small></span><span class="cac-fold-chevron" aria-hidden="true">⌄</span></summary>'+
    '<div class="cac-fold-content"><div class="cac-fold-actions"><button class="secondary" type="button" onclick="cacAddStep()">＋ Añadir paso</button></div>'+
    '<div class="cac-timeline">'+sequence.map((s,i)=>
     '<button type="button" onclick="cacChooseStep(\''+cacSafe(s.id)+'\')" class="cac-step'+(step?.id===s.id?' is-active':'')+'">'+
     '<span class="cac-step-number">'+String(i+1).padStart(2,'0')+'</span>'+
     '<span class="cac-step-meta"><small>'+cacSafe(cacStage(s.stage).moment.toUpperCase())+'</small>'+
     '<strong>'+cacSafe(cacStage(s.stage).label)+'</strong>'+
     '<em>'+cacSafe(cacStepLabel(s))+(s.scheduledFor?' · '+cacSafe(new Date(s.scheduledFor).toLocaleDateString('es-CO')):'')+'</em></span></button>'
    ).join('')+'</div></div></details>';
  }
  const signal=typeof cacSignalPanel==='function'?cacSignalPanel(x,row):'';
  const journeys=typeof cacJourneysHTML==='function'?cacJourneysHTML(x,row):'';
  const more='<details class="cac-extra-tools" ontoggle="cacFoldToggle(this)"><summary><span class="cac-fold-mark">✧</span>'+
    '<span class="cac-fold-copy"><strong>Personalización y refuerzos inteligentes</strong>'+
    '<small>Recomendaciones basadas en evidencia y recorridos por audiencia</small></span>'+
    '<span class="cac-fold-chevron" aria-hidden="true">⌄</span></summary>'+
    '<div class="cac-extra-content">'+signal+journeys+'</div></details>';
  const tools=rows.map(v=>'<option value="'+v.index+'" '+(v.index===row.index?'selected':'')+'>'+cacSafe(v.action.name||'Acción')+'</option>').join('');
  content+='<details class="ca-tools" '+(cacFilters.tools?'open':'')+'><summary>Secuencias y refuerzos</summary><label>Acción del plan<select onchange="cacFilters.tools=true;cacChooseAction(this.value)">'+tools+'</select></label>'+
   '<button class="secondary" type="button" onclick="cacStartDirect(cacTab)">Preparar para esta acción</button>'+
   (!sequence.length?'<button type="button" class="secondary" onclick="cacBuildSequence()">＋ Crear secuencia opcional</button>':sequenceSection)+more+'</details>';
 }
 const technical='<details class="cac-technical" ontoggle="cacFoldToggle(this)"><summary><span class="cac-fold-mark">◷</span>'+
  '<span class="cac-fold-copy"><strong>Resultados de tu activación</strong>'+
  '<small>Conoce qué se envió, qué llegó y qué necesita atención</small></span>'+
  '<span class="cac-fold-chevron" aria-hidden="true">⌄</span></summary>'+
  '<div class="cac-technical-content">'+
  '<section class="cac-delivery" id="cac-delivery" data-ready="'+String(cacDeliveryStatus?.configured===true)+'">'+cacDeliveryHtml()+'</section>'+
  '<section class="cac-history"><div class="cac-heading"><div><small>ESTADO DE LOS MENSAJES</small>'+
   '<h3>Entregas e interacciones</h3><p>Consulta qué mensajes llegaron, cuáles fueron rechazados y qué aperturas o clics se registraron. Estas señales no demuestran por sí solas adopción.</p></div>'+
   '<button class="secondary" type="button" id="cac-history-refresh" onclick="cacRefreshDeliveryHistory()">Comprobar estados</button></div>'+
   '<p class="cac-provider-status" id="cac-provider-status" role="status" aria-live="polite" '+(cacProviderNotice?'':'hidden')+'>'+cacSafe(cacProviderNotice)+'</p>'+
   '<div class="cac-provider-links"><a href="https://resend.com/emails" target="_blank" rel="noopener noreferrer">Consultar correos en Resend ↗</a>'+
   '<small>«Aceptado» significa que se recibió la solicitud de envío, no que el correo haya llegado.</small></div>'+
   '<div id="cac-history">'+cacHistoryHtml()+'</div></section>'+
  '<section class="cac-behavior-metrics"><div><span class="cac-eyebrow">RESULTADOS CONDUCTUALES</span>'+
   '<h3>Indicadores de cambio en HACERLO</h3>'+
   '<p>Esta iniciativa tiene <b>'+Number((x.indicators||[]).length)+'</b> indicadores. Consulta su evolución en Resultados o Medición; no los confundas con las métricas de correo.</p></div>'+
   '<div class="cac-metric-links"><button type="button" class="secondary" onclick="go(\'Indicadores\')">Ver indicadores</button>'+
   '<button type="button" class="secondary" onclick="go(\'Analítica\')">Ir a Analítica</button></div></section>'+
  '</div></details>';
 return '<div class="cac-home cac-home-streamlined">'+title+(!editing?'<div class="cs-nav"><button type="button" class="secondary cs-small" onclick="cacBackHome()">← Centro de activación</button></div>':'')+
  '<p class="cac-notice" id="cac-notice" role="status" aria-live="polite">'+cacSafe(cacMessage)+'</p>'+
  content+(!editing&&typeof acIntegrationsHTML==='function'?acIntegrationsHTML():'')+technical+
  '<p class="cac-disclaimer">Los envíos siempre requieren revisión, destinatarios autorizados y confirmación. Las recomendaciones no envían correos automáticamente.</p></div>';
}
