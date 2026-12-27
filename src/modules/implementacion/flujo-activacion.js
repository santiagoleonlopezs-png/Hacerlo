/* Diseño ↔ Activación. La lista de acciones sigue siendo el único plan.
   Las producciones abiertas viven en un catálogo separado del mismo espacio.
   Los índices negativos son referencias locales de vista, nunca índices del plan. */
let faScratch=null;
function faWorkspace(){
 const key=JSON.stringify([cloudOrgId,cloudUserId]);
 if(faScratch?.key!==key)faScratch={key,id:'open:'+crypto.randomUUID(),temporary:true,name:'Producción abierta',actions:[],audiences:[],behaviors:[],audiencePeople:[],indicators:[]};
 return faScratch;
}
function faRows(x,learning){
 return (Array.isArray(x?.openProductionsV1)?x.openProductionsV1:[]).map((action,i)=>({action,index:-1-i,open:true}))
  .filter(v=>v.action?.id&&(learning?v.action.openKind==='learning':['comunicacion','reconocimiento'].includes(v.action.openKind)));
}
// Cuando se seleccione una iniciativa, ofrecer el traslado sin mezclar empresas ni planes.
function faTemporaryItems(x,kind){
 if(!x||x.temporary||!faScratch||!cloudOrgId||!cloudUserId||faScratch?.key!==JSON.stringify([cloudOrgId,cloudUserId]))return [];
 return (faScratch.openProductionsV1||[]).filter(a=>a.openKind===kind);
}
function faImport(button){
 const x=current(),{id,kind}=button.dataset;
 const item=faTemporaryItems(x,kind).find(a=>a.id===id);
 if(!item||x.openProductionsV1?.some(a=>a.id===id)||!ddOtherFormsOK(null))return;
 if(!confirm('¿Guardar «'+item.name+'» como producción abierta en «'+x.name+'»? Las personas con acceso a la iniciativa podrán verla.'))return;
 x.openProductionsV1??=[];x.openProductionsV1.push(item);
 faScratch.openProductionsV1=faScratch.openProductionsV1.filter(a=>a!==item);
 save();
 if(kind==='learning')csGet(x).filter='';else cacFilters={};
 render();
}
function faControls(x,kind){
 const label=kind==='learning'?'contenido':kind==='reconocimiento'?'reconocimiento':'mensaje';
 const pending=faTemporaryItems(x,kind).map(a=>'<button type="button" class="secondary" data-id="'+safe(a.id)+'" data-kind="'+kind+'" onclick="faImport(this)">Retomar «'+safe(a.name)+'» aquí</button>').join('');
 return '<div class="fa-links">'+pending+(x.temporary?'':'<button type="button" class="secondary" data-kind="'+kind+'" onclick="faDesign(this.dataset.kind)">＋ Diseñar nueva acción</button>')+
 '<details class="fa-open"><summary>Producción abierta</summary><form data-kind="'+kind+'" onsubmit="faNew(event)"><label>Nombre del '+label+'<input required name="title" maxlength="140"></label>'+
 '<small>Elige los destinatarios durante la preparación. El contenido queda fuera del plan de cambio.</small><button class="secondary">Comenzar</button></form></details></div>';
}
function faNew(e){
 e.preventDefault();
 const x=current(),form=e.target,kind=form.dataset.kind,name=ddClean(form.elements.namedItem('title').value,140);
 if(!x||!name||!['comunicacion','reconocimiento','learning'].includes(kind)||!ddOtherFormsOK(form))return;
 const learning=kind==='learning',s=learning?csGet(x):null;
 if(learning&&!csCanChange(s))return;
 const a={id:crypto.randomUUID(),name,createdAt:new Date().toISOString(),openKind:kind,audienceIds:[],audienceGroupIds:[],behaviorIds:[],mechanisms:learning?['ninguno']:[kind]};
 if(learning)a.learningDesign={};
 else{
  const step=cacEnsureNew(a,kind==='reconocimiento'?'sostener':'activar',kind);
  a.activationSequence=[{...step,standalone:true,title:name,body:'',cta:'',pulseFeedback:false}];
 }
 x.openProductionsV1??=[];x.openProductionsV1.push(a);
 if(typeof hcxRememberForm==='function')hcxRememberForm(form);
 if(!x.temporary)save();
 if(learning){csResetDraft(s);s.ref=csToken(a);s.inbox=false;s.phase=1;s.instructionOpen=false;csRefresh();}
 else cacShowVersion(-x.openProductionsV1.length,a.activationSequence[0].id);
}
// Nunca redirigir un envío abierto a una acción en un servidor antiguo.
function faRequest(row){
 return row.open?{open_production_id:row.action.id}:{action_index:row.index};
}
function faRowLinks(x,row,kind){
 if(row.open)return '<div class="fa-links"><small>Producción abierta · Fuera del plan</small>'+
  (x.temporary?'':'<button type="button" class="secondary" onclick="faLink('+row.index+')">Vincular a una acción ↗</button>')+'</div>';
 const supported=kind==='learning'?typeof ddIsLearningAction==='function'&&ddIsLearningAction(row.action):typeof ddCommRow==='function'&&!!ddCommRow(x,row.index);
 return supported?'<div class="fa-links"><button type="button" class="secondary" data-kind="'+kind+'" onclick="faDesign(this.dataset.kind,'+row.index+')">Editar diseño ↗</button></div>':'';
}
function faDesign(kind,index=null,seed=null,openId=null){
 const x=current(),learning=kind==='learning',a=index===null?null:x?.actions?.[index];
 if(!x||x.temporary||index!==null&&!a||typeof cacBusy!=='undefined'&&cacBusy)return;
 if(learning&&typeof csKeepInstruction==='function'&&!csKeepInstruction())return;
 if(go(learning?'Diseño del aprendizaje':'Diseño comunicacional')===false||current()!==x)return;
 const s=ddState(x,learning?'learning':'communication');
 if(learning){
  ddSessionReset(s);
  Object.assign(s,{sessionRef:a?ddSessionRef(a,index):null,sessionMode:a?'edit':'new',actionsOpen:true});
  if(a)lcState(x).node=s.sessionRef;
 }else{
  ddCommReset(s);
  Object.assign(s,{tab:'plan',openPlanIndex:index,planRef:a?ddCommRef(a,index):null,planMode:a?'edit':'new',planActionsOpen:true});
 }
 s.seed=learning?seed:{...seed,communicationDesign:{...seed?.communicationDesign,type:kind}};
 s.openIdToLink=openId;
 render();document.querySelector('.dd-session-form')?.scrollIntoView?.({block:'center'});
}
function faHome(kind,index){
 const x=current(),a=x?.actions?.[index];if(!a||go('Centro de activación')===false||current()!==x)return;
 if(kind==='learning'){
  const s=csGet(x);csActive=true;s.inbox=true;s.filter='';s.simulationOpen=false;
 }else{
  cacMessagesOpen=true;cacEditorOpen=false;cacStepId=null;cacActionIndex=index;
  cacTab=kind;cacFilters={};cacMessage='';
 }
 render();
 const card=document.querySelector('[data-fa-index="'+index+'"]');
 if(card){
  card.classList.add('fa-recent');card.focus?.({preventScroll:true});card.scrollIntoView?.({block:'center',behavior:'smooth'});
  setTimeout(()=>card.classList.remove('fa-recent'),4500);
 }
}
function faLink(index){
 const x=current(),open=x.openProductionsV1?.[-1-index];
 if(!open||x.temporary||cacBusy||csUI?.busy)return;
 if(open.openKind!=='learning'&&!cacKeepVisibleDraft())return;
 const step=ddRows(open.activationSequence)[0],seed={name:open.name,behaviorIds:open.behaviorIds,audienceIds:open.audienceIds,audienceGroupIds:open.audienceGroupIds};
 if(step){
  Object.assign(seed,{audienceIds:step.audienceIds,audienceGroupIds:step.audienceGroupIds,
   communicationDesign:{message:step.body,biases:step.biases,recognizedPersonIds:step.recognizedPersonIds}});
 }else{
  seed.learningDesign={...open.learningDesign};
  if(!seed.learningDesign.format&&CS_FORMATS[csUI?.kind])seed.learningDesign.format=CS_FORMATS[csUI.kind].label;
 }
 faDesign(open.openKind,null,seed,open.id);
}
function faSource(x,s){
 const a=ddRows(x.openProductionsV1).find(a=>a.id===s.openIdToLink);
 if(!a||ddKey(x,s.kind)!==s.key)throw Error('La producción ya se vinculó o cambió el espacio de trabajo.');
 return a;
}
function faCandidates(x,open){
 if(open.openKind==='learning')return ddSessionRows(x);
 return ddCommunicationRows(x).filter(r=>ddCommKind(r.action)===open.openKind);
}
function faLinkPanel(x,s){
 const open=faSource(x,s),rows=faCandidates(x,open);
 return '<aside class="fa-link-panel"><strong>Vincular «'+safe(open.name)+'»</strong><p>Guarda una nueva acción abajo o elige una existente. Revisa los destinatarios antes de enviar.</p>'+
 (rows.length?'<div class="fa-links"><select aria-label="Acción existente"><option value="">Seleccionar acción existente</option>'+rows.map(r=>'<option value="'+safe(ddSessionRef(r.action,r.index))+'">'+safe([r.action.name,r.action.start,ddAudienceTarget(x,r.action)?.name].filter(Boolean).join(' · '))+'</option>').join('')+'</select><button class="secondary" type="button" onclick="faLinkExisting(this)">Vincular y volver</button></div>':'')+'</aside>';
}
function faLinkExisting(btn){
 const x=current(),s=ddUI;
 try{
  const open=faSource(x,s),ref=btn.previousElementSibling.value;
  const row=faCandidates(x,open).find(r=>ddSessionRef(r.action,r.index)===ref);
  if(!row)throw Error('Selecciona una acción disponible.');
  if(!confirm('¿Vincular el contenido a «'+row.action.name+'»? Se conservará la estrategia de esa acción.'))return;
  const next={...row.action};faAttach(x,s,next,row.index);Object.assign(row.action,next);
  if(open.openKind==='learning')ddSessionReset(s);else ddCommReset(s);
  save();render();faHome(open.openKind,row.index);
 }catch(err){btn.form.querySelector('.dd-session-error').textContent=err.message;}
}
// Validar antes de trasladar. No se sustituye una secuencia didáctica ni se
// reconstruyen pasos enviados, programados o con un intento aún sin resolver.
function faAttach(x,s,next,index){
 const open=faSource(x,s),isLearning=open.openKind==='learning';
 if(isLearning?!ddIsLearningAction(next):ddCommKind(next)!==open.openKind)throw Error('El tipo de acción no corresponde a la producción.');
 if(isLearning){
  const resources=[...ddRows(next.contentStudioV1),...ddRows(open.contentStudioV1)];
  if(resources.length>40||new Set(resources.map(r=>r.id)).size!==resources.length)throw Error('Elige otra acción. No hay espacio o existen recursos repetidos.');
  const prior=csInstructionPlan(x,next),plan=csInstructionPlan(x,open);
  if((prior.steps.length||prior.objective)&&(plan.steps.length||plan.objective)&&JSON.stringify(prior)!==JSON.stringify(plan))throw Error('Ambas tienen un diseño instruccional. Vincula a una acción nueva para conservar los dos.');
  next.contentStudioV1=resources;
  if(plan.steps.length||plan.objective)next.learningDesign={...next.learningDesign,instructionalDesignV1:plan};
  if(open.measurement&&!next.measurement)next.measurement=open.measurement;
  if(open.personIds?.length)next.productionPersonIds=open.personIds.slice();
  if(csUI?.key===csKey(x)&&csUI.ref===csToken(open))csUI.ref=csToken(next,index);
 }else{
  const steps=[...cacSteps(next)],source=cacSteps(open);
  if(source.some(step=>steps.some(other=>other.id===step.id)))throw Error('El contenido ya pertenece a esta acción.');
  const scope=ddCommScope(x,next);
  for(const step of source){
   if(step.status!=='draft'||step.requestKey||step.logId){steps.push(step);continue;}
   const update={...step};
   if(scope.audienceGroupIds.length||scope.audienceIds.length){
    Object.assign(update,cacPlannedRecipients(x,next),{groupOverride:true,contactIds:[],manualName:'',manualEmail:''});
   }
   steps.push(update);
  }
  next.activationSequence=steps;
 }
 x.openProductionsV1=x.openProductionsV1.filter(item=>item!==open);
}
