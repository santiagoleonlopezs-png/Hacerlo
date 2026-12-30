/* HACERLO · Estudio de contenidos. Recursos vinculados a las acciones, sin envíos.
 * La IA propone texto estructurado; audio, gráficos y video se producen en el navegador con archivos privados opcionales. */
const CS_FORMATS={
 capsule:{label:'Cápsula de lectura',icon:'◈',desc:'Contenido breve y aplicable',phase:1},
 capsuleQuiz:{label:'Cápsula con pregunta',icon:'◈',desc:'Lectura breve y una pregunta con retroalimentación',phase:1},
 podcast:{label:'Audio o podcast',icon:'◉',desc:'Guion para narrar y escuchar',phase:2},
 video:{label:'Video',icon:'▷',desc:'Crear escenas o cargar video medible',phase:2},
 infographic:{label:'Infografía',icon:'▥',desc:'Conceptos en bloques visuales',phase:2},
 guide:{label:'Guía práctica',icon:'▤',desc:'Instrucciones y ejemplos editables',phase:1},
 quiz:{label:'Evaluación',icon:'✓',desc:'Preguntas con retroalimentación',phase:1}
};
let csActive=false,csUI=null,csAudioToken=0,csVideoJob=null;
const csEsc=v=>typeof safe==='function'?safe(String(v??'')):String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const csList=v=>Array.isArray(v)?v:[];
const csClip=(v,n)=>String(v??'').trim().slice(0,n);
const csKey=x=>String(typeof cloudUserId==='undefined'?'':cloudUserId)+'|'+String(typeof cloudOrgId==='undefined'?'':cloudOrgId)+'|'+String(x?._cloudId||x?.id||'');
function csToken(a,i){return JSON.stringify(a?.id!=null&&String(a.id)!==''?['id',String(a.id)]:['index',i,String(a?.name||'')]);}
function csRows(x){
 const rows=csList(x?.actions).map((action,index)=>({action,index,ref:csToken(action,index)})).filter(r=>r.action&&typeof r.action==='object');
 return typeof faRows==='function'?rows.concat(faRows(x,true).map(r=>({...r,ref:csToken(r.action,r.index)}))):rows;
}
function csLearningRows(x){
 const rows=csRows(x),rank=r=>r.action.learningDesign?.moment||999;
 const planned=r=>typeof ddIsLearningAction==='function'?ddIsLearningAction(r.action):!!r.action.learningDesign;
 return rows.sort((a,b)=>Number(planned(b))-Number(planned(a))||(planned(a)?rank(a)-rank(b):0));
}
function csTopicMenu(x,s,rows){
 const items=rows.map(r=>{
  const a=r.action,t=a.learningDesign?.topic;
  const label=[r.open?'Producción abierta':'',t,t===a.name?'':a.name,typeof ddAudienceTarget==='function'?ddAudienceTarget(x,a)?.name:''].filter(Boolean).join(' · ');
  return '<option value="'+r.index+'" '+(r.ref===s.ref?'selected':'')+'>'+csEsc(label||'Acción sin nombre')+'</option>';
 });
 const ideas=typeof ddSessionIdeas==='function'&&typeof lcData==='function'?ddSessionIdeas(x):[];
 return '<label>Tema o acción de aprendizaje<select '+(s.busy||s.simulationOpen?'disabled':'')+' onchange="csSelectTopic(this.value)">'+
 (!rows.length?'<option value="">Elige un tema</option>':'')+items.join('')+
 (ideas.length?'<optgroup label="Temas sin acción">'+ideas.map((v,i)=>'<option value="idea-'+i+'">'+csEsc(v.topic||v.record.gap||'Tema pendiente')+'</option>').join('')+'</optgroup>':'')+'</select></label>';
}
function csSelectTopic(value){
 if(!value.startsWith('idea-'))return csSelectAction(value);
 const x=current(),s=csGet(x),idea=ddSessionIdeas(x)[Number(value.slice(5))];
 if(!idea||!csCanLeaveInstruction())return csRefresh();
 if(go('Diseño del aprendizaje')!==false)ddSessionOpenIdea(idea.ref);
}
function csInstructionTools(index,phase){
 const formats=Object.keys(CS_FORMATS).filter(k=>CS_FORMATS[k].phase===phase);
 return '<div class="cs-instruction-actions"><select aria-label="Formato del paso '+(index+1)+'">'+formats.map(k=>'<option value="'+k+'">'+CS_FORMATS[k].label+'</option>').join('')+'</select><button type="button" class="secondary cs-small" onclick="csFromInstruction('+index+',this.previousElementSibling.value)">'+(phase===1?'Crear':'Producir')+'</button></div>';
}
function csGet(x){
 const key=csKey(x);
 if(!csUI||csUI.key!==key){csStopMedia();csMediaRelease();csUI={key,ref:null,phase:1,simulationOpen:false,kind:null,draft:null,id:null,brief:'',busy:false,proposal:null,notice:'',dirty:false,preview:false,answers:{},slide:0};}
 const rows=csLearningRows(x);if(!rows.some(r=>r.ref===csUI.ref)){csUI.ref=rows[0]?.ref||null;csUI.kind=null;csUI.draft=null;csUI.id=null;csUI.proposal=null;csUI.dirty=false;csUI.busy=false;}
 return csUI;
}
function csRow(x,s=csGet(x)){return csRows(x).find(r=>r.ref===s.ref);}
function csResources(a){return csList(a?.contentStudioV1).filter(r=>r&&CS_FORMATS[r.kind]&&r.id&&r.content);}
function csBlank(kind,name=''){
 const question={question:'',options:['','',''],correctIndex:0,feedback:''};return kind==='quiz'?{title:name,summary:'',questions:[question]}:{title:name,summary:'',sections:[{heading:'',body:'',narration:''}],...(kind==='capsuleQuiz'?{questions:[question]}:{})};
}
function csNormalize(kind,raw){
 const title=csClip(raw?.title,150),summary=csClip(raw?.summary,450);
 if(!CS_FORMATS[kind]||!title)throw Error('Escribe un título para el recurso.');
 if(kind==='video'&&raw?.learningVideo)return {title,summary,sections:[],learningVideo:vlNormalize(raw.learningVideo)};
 let questions;
 if(kind==='quiz'||kind==='capsuleQuiz'){
  questions=csList(raw.questions).slice(0,kind==='capsuleQuiz'?1:8).map(r=>{
   const question=csClip(r.question,350),options=csList(r.options).map(v=>csClip(v,200)),correctIndex=Number(r.correctIndex),feedback=csClip(r.feedback,350);
   if(!question||!feedback||options.length<2||options.length>5||!options.every(Boolean)||new Set(options.map(v=>v.toLocaleLowerCase('es'))).size!==options.length||!Number.isInteger(correctIndex)||correctIndex<0||correctIndex>=options.length)throw Error('Cada pregunta necesita 2 a 5 opciones distintas, respuesta correcta y retroalimentación.');
   return {question,options,correctIndex,feedback};
  });if(!questions.length)throw Error('Agrega al menos una pregunta.');
  if(kind==='quiz')return {title,summary,questions};
 }
 const sections=csList(raw?.sections).slice(0,8).map(r=>({heading:csClip(r.heading,120),body:csClip(r.body,['video','infographic'].includes(kind)?220:1500),narration:kind==='video'?csClip(r.narration,650):''}));
 if(!sections.length||sections.some(r=>!r.heading||!r.body))throw Error('Completa el encabezado y contenido de cada bloque.');
 if(['capsule','capsuleQuiz'].includes(kind)&&[summary,...sections.map(v=>v.heading+': '+v.body)].filter(Boolean).join('\n\n').length>(kind==='capsuleQuiz'?1800:2200))throw Error('La cápsula debe ser breve: reduce el texto para que pueda incluirse completa en una ruta.');
 return {title,summary,sections,...(kind==='capsuleQuiz'?{questions}:{}),...(kind==='video'&&raw?.production?{production:csProductionNormalize(raw.production)}:{}),...(kind==='video'&&raw?.videoQuestion?{videoQuestion:csVideoQuestionNormalize(raw.videoQuestion)}:{})};
}
function csRefresh(){
 if(!csActive||typeof page==='undefined'||page!=='Centro de activación')return;
 // Las vistas previas y el guardado de recursos no deben borrar la ficha en edición.
 const form=document.querySelector?.('#cs-instruction-form');
 const keep=form&&typeof hcxFormChanged==='function'&&hcxFormChanged(form)&&form.closest('.fa-instruction');
 render();
 if(keep&&form.dataset.ref===document.querySelector?.('#cs-instruction-form')?.dataset.ref)document.querySelector('.fa-instruction').replaceWith(keep);
 csMediaMount();if(typeof vlPreviewMount==='function')void vlPreviewMount();
}
function csStopMedia(){
 csAudioToken++;
 if(typeof speechSynthesis!=='undefined')speechSynthesis.cancel();
 if(csVideoJob)csVideoJob.cancel=true;csMediaStop();
}
function csIsSimulating(){return !!(csActive&&csUI?.simulationOpen&&csUI.phase===3&&csUI.key===csKey(current()));}
function csCloseSimulation(refresh=true){
 if(typeof labAdaptiveStopAudio==='function')labAdaptiveStopAudio();
 if(csUI)csUI.simulationOpen=false;
 if(refresh)csRefresh();
}
function csResumeSimulation(x){
 if(!x)return false;
 const s=csGet(x);csStopMedia();s.inbox=false;s.phase=3;s.simulationOpen=true;csActive=true;
 if(typeof labAdaptiveGet==='function')labAdaptiveGet(x).freeOnly=true;
 return true;
}
function csLeave(){if(csUI){csUI.sharedExport=null;csUI.routesOpen=false;csUI.tutorOpen=false;}if(csUI?.simulationOpen)csCloseSimulation(false);csStopMedia();csMediaRelease();csActive=false;if(typeof cacMessagesOpen!=='undefined')cacMessagesOpen=false;}
function csClear(){csLeave();csUI=null;}
function csCanChange(s){return !s.busy&&csCanLeaveInstruction()&&(!s.dirty||confirm('Tienes cambios sin guardar en el recurso. ¿Descartarlos?'));}
function csNavHTML(){
 if(!csActive)return '';
 const back=csUI?.inbox||csUI?.simulationOpen||csUI?.tutorOpen?'':'<button class="secondary cs-small" onclick="csBackToInbox()">← Acciones de aprendizaje</button>';
 const routes=typeof lrOpen==='function'&&!current()?.temporary&&!csUI?.simulationOpen&&!csUI?.tutorOpen&&!csUI?.inbox?'<button type="button" class="secondary cs-small" onclick="lrOpen()">Rutas de aprendizaje ↗</button>':'';
 return '<nav class="cs-nav cs-learning-nav" aria-label="Estudio de contenidos">'+back+'<button type="button" class="secondary cs-small" onclick="csSwitch(false)">← Centro de activación</button>'+routes+'</nav>';
}

function csSwitch(on){
 if(!on){if(!csCanLeaveInstruction())return;if(csUI?.routesOpen&&typeof lrCanLeave==='function'){if(!lrCanLeave())return;lrResetEditor(lrGet(current()));}const row=csRow(current());if(row&&typeof cacActionIndex!=='undefined')cacActionIndex=row.index;csLeave();render();return;}
 if(typeof cacKeepVisibleDraft==='function'&&!cacKeepVisibleDraft())return;
 if(typeof cacEditorOpen!=='undefined')cacEditorOpen=false;
 csActive=true;csGet(current()).inbox=true;render();
}
function csOpen(index){
 const x=current(),row=csRows(x).find(r=>r.index===Number(index));if(!row)return;
 const s=csGet(x);if(s.ref!==row.ref&&!csCanChange(s))return;
 if(go('Centro de activación')===false)return;
 if(s.ref!==row.ref)csResetDraft(s);
 s.ref=row.ref;s.inbox=false;csCloseSimulation(false);csActive=true;
 if(csPlannedKind(row.action))csPrepare(index);else render();
 document.querySelector('.cs-studio')?.scrollIntoView?.({block:'nearest',behavior:'smooth'});return true;
}
function csResetDraft(s){csCloseSimulation(false);csStopMedia();csMediaRelease();Object.assign(s,{instructionOpen:false,kind:null,draft:null,id:null,brief:'',busy:false,proposal:null,notice:'',dirty:false,preview:false,answers:{},slide:0,avatarOpen:false,voiceOpen:false,mediaLibrary:null,recordingBackup:null,sharedExport:null,resourceLinkInfo:null,resourceLinkNotice:"",resourceSyncToken:null,noticeError:false,noticeInline:false,aiAvatarStatus:null,aiAvatarRequest:null,aiVoice:null,aiVoiceOpen:false,aiAvatarOpen:false});}
function csSelectAction(index){
 const x=current(),s=csGet(x),row=csRows(x).find(r=>r.index===Number(index));if(!row||row.ref===s.ref)return;
 csPrepare(row.index);
}
function csPhase(n){const s=csGet(current());if(s.busy||s.tutorOpen&&typeof ltCanLeave==='function'&&!ltCanLeave())return;s.tutorOpen=false;csCloseSimulation(false);csStopMedia();s.phase=Number(n);csRefresh();}
function csNew(kind){
 const x=current(),s=csGet(x),row=csRow(x,s);if(!row||!CS_FORMATS[kind]||!csCanChange(s))return;
 csResetDraft(s);s.inbox=false;s.kind=kind;s.draft=csBlank(kind,csClip(row.action.learningDesign?.topic||row.action.name,150));s.phase=CS_FORMATS[kind].phase;csRefresh();return true;
}
function csLoad(id){
 const x=current(),s=csGet(x),row=csRow(x,s),r=csResources(row?.action).find(r=>r.id===id);if(!r||!csCanChange(s))return;
 csResetDraft(s);s.kind=r.kind;s.id=r.id;s.draft=JSON.parse(JSON.stringify(r.content));s.phase=CS_FORMATS[r.kind].phase;s.preview=true;csRefresh();
}
function csUpdateNotice(s){
 const top=document.querySelector('[data-cs-notice]'),inline=document.querySelector('[data-cs-action-notice]');
 if(top){top.textContent=s.notice||'';top.hidden=!!(s.noticeInline&&inline);top.classList?.toggle('cs-notice-error',!!s.noticeError);}
 if(inline){inline.textContent=s.noticeInline?s.notice||'':'';inline.classList?.toggle('cs-notice-error',!!s.noticeError);}
}
function csNotice(message,error=false,inline=false){const s=csGet(current());s.notice=message;s.noticeError=error;s.noticeInline=inline;csUpdateNotice(s);}
function csResourceActions(s){
 const disabled=s.busy?'disabled':'';
 return '<div class="cs-buttons"><button type="button" class="secondary cs-small" onclick="csPreview()" '+disabled+'>Vista previa</button><button type="button" class="primary cs-small" onclick="csSave()" '+disabled+'>Guardar recurso</button>'+(s.id?'<button type="button" class="secondary cs-small cs-danger" onclick="csDelete()" '+disabled+'>Eliminar</button>':'')+'</div><p class="cs-notice cs-action-notice '+(s.noticeError?'cs-notice-error':'')+'" data-cs-action-notice role="status" aria-live="polite">'+csEsc(s.noticeInline?s.notice:'')+'</p>';
}
function csResourceCommit(x,row,resources,kind){
 const a=row.action,previous=a.contentStudioV1,oldDesign=a.learningDesign;
 a.contentStudioV1=resources;
 if(row.open&&kind)a.learningDesign={...a.learningDesign,format:CS_FORMATS[kind].label};
 try{if(!x.temporary)save();}
 catch(err){if(previous===undefined)delete a.contentStudioV1;else a.contentStudioV1=previous;if(oldDesign===undefined)delete a.learningDesign;else a.learningDesign=oldDesign;throw Error('No se pudo guardar en el dispositivo. Tus cambios se conservan en esta pantalla. '+err.message);}
}
function csResourceConfirm(x,s,message){
 s.noticeInline=true; if(x.temporary){s.notice=message+' (producción temporal; vincúlala a una iniciativa para conservarla).';s.noticeError=false;return;}
 if(typeof cloudReady==='undefined'||!cloudReady||typeof confirmCloudSave!=='function'){
  s.notice=message+' en el dispositivo. Falta confirmar en la nube.';s.noticeError=false;return;
 }
 const token={},ref=s.ref,id=s.id,pending=message+' en el dispositivo. Confirmando en la nube…';
 s.resourceSyncToken=token;s.notice=pending;s.noticeError=false;
 const visible=()=>csUI===s&&s.ref===ref&&s.id===id&&s.resourceSyncToken===token&&s.notice===pending&&csKey(current())===s.key;
 // Capture the saved revision now, before a subsequent resource edit.
 Promise.resolve(confirmCloudSave()).then(result=>{
  if(!visible())return;
  s.notice=result?.ok?message+' en la nube.':(result?.message||'No se confirmó el guardado en la nube.')+' Reintenta el guardado antes de salir.';
  s.noticeError=!result?.ok;csUpdateNotice(s);
 }).catch(err=>{
  if(visible()){s.notice='No se confirmó el guardado en la nube. '+err.message;s.noticeError=true;csUpdateNotice(s);}
 });
}
function csInput(el){
 const s=csGet(current());if(!s.draft||s.busy)return;csStopMedia();
 const field=el.dataset.csField,index=el.dataset.csIndex;
 if(index===undefined){if(['title','summary'].includes(field))s.draft[field]=el.value;}
 else {
  const r=(s.kind==='quiz'||['question','options','correctIndex','feedback'].includes(field)?s.draft.questions:s.draft.sections)[Number(index)];if(!r)return;
  if(field==='options')r.options=el.value.replace(/(?:\r?\n\s*)+$/,'').split(/\r?\n/);
  else if(field==='correctIndex')r.correctIndex=Number(el.value)-1;
  else if(['heading','body','narration','question','feedback'].includes(field))r[field]=el.value;
 }
 s.dirty=true;s.answers={};s.preview=false;s.notice='';s.noticeError=false;s.noticeInline=false;csUpdateNotice(s);const status=document.querySelector('[data-cs-draft-status]');if(status)status.textContent='Cambios sin guardar';const preview=document.querySelector('[data-cs-preview]');if(preview)preview.innerHTML='';
}
function csBrief(el){csGet(current()).brief=el.value.slice(0,800);}
function csAdd(){
 const s=csGet(current()),list=s.kind==='quiz'?s.draft?.questions:s.draft?.sections;if(s.busy||!list||list.length>=8)return;
 list.push(s.kind==='quiz'?{question:'',options:['','',''],correctIndex:0,feedback:''}:{heading:'',body:'',narration:''});s.dirty=true;s.preview=false;csRefresh();
}
function csRemove(i){
 const s=csGet(current()),list=s.kind==='quiz'?s.draft?.questions:s.draft?.sections;if(s.busy||!list||list.length<=1)return;
 if(!confirm('¿Quitar este bloque del borrador?'))return;
 list.splice(i,1);s.dirty=true;s.preview=false;csRefresh();
}
function csSave(){
 const x=current(),s=csGet(x),row=csRow(x,s);if(!row||s.busy||!s.draft)return;
 try{
  const content=csNormalize(s.kind,s.draft),resources=csList(row.action.contentStudioV1).slice(),at=resources.findIndex(r=>r?.id===s.id);
  if(s.id&&at<0)throw Error('El recurso ya no está disponible. Regresa a la lista y crea uno nuevo si lo necesitas.');
  if(at<0&&resources.length>=40)throw Error('Esta acción admite hasta 40 recursos. Elimina o reutiliza alguno antes de crear otro.');
  const now=new Date().toISOString(),resource={...(at>=0?resources[at]:{}),id:at>=0?resources[at].id:crypto.randomUUID(),kind:s.kind,content,createdAt:at>=0?(resources[at].createdAt||now):now,updatedAt:now};
  if(at>=0)resources[at]=resource;else resources.push(resource);
  csResourceCommit(x,row,resources,s.kind);
  s.id=resource.id;s.draft=JSON.parse(JSON.stringify(content));s.dirty=false;s.preview=true;
  csResourceConfirm(x,s,'Recurso guardado');csRefresh();
 }catch(err){csNotice(err.message,true,true);}
}
function csDelete(){
 const x=current(),s=csGet(x),row=csRow(x,s),resource=csResources(row?.action).find(r=>r.id===s.id);
 if(s.busy||!s.id||!row||!resource)return;
 if(!confirm('¿Eliminar «'+resource.content.title+'» de esta acción? No se eliminará la acción ni sus demás recursos. Si está vinculado a una ruta, la copia de la ruta y sus resultados se conservarán.'))return;
 try{
  csResourceCommit(x,row,csList(row.action.contentStudioV1).filter(r=>r?.id!==s.id));
  csResetDraft(s);csResourceConfirm(x,s,'Recurso eliminado');csRefresh();
 }catch(err){csNotice(err.message,true,true);}
}
function csReuse(){
 const x=current(),s=csGet(x),row=csRow(x,s),target=csRows(x).find(r=>r.index===Number(document.getElementById('cs-reuse-action')?.value));
 const original=csResources(row?.action).find(r=>r.id===s.id);if(s.busy||!target||target.ref===row?.ref||target.open!==row?.open||!original)return;
 const list=csList(target.action.contentStudioV1).slice();if(list.length>=40){csNotice('La acción de destino ya tiene 40 recursos.',true,true);return;}
 const now=new Date().toISOString();list.push({...JSON.parse(JSON.stringify(original)),id:crypto.randomUUID(),createdAt:now,updatedAt:now});
 try{csResourceCommit(x,target,list);csResourceConfirm(x,s,'Copia independiente guardada en «'+target.action.name+'»');csUpdateNotice(s);}
 catch(err){csNotice(err.message,true,true);}
}
async function csGenerate(){
 const x=current(),s=csGet(x),row=csRow(x,s);if(!row||!s.kind||s.busy)return;
 if(!confirm('La IA utilizará el contexto de la acción y las indicaciones del recurso. No incluyas datos personales ni secretos. ¿Continuar?'))return;
 const kind=s.kind,ref=s.ref;let timer;
 s.busy=true;s.proposal=null;s.noticeInline=false;s.noticeError=false;s.notice='Preparando una propuesta con IA gratuita…';csRefresh();
 try{
  if(!cloudReady||!x._cloudId)throw Error('Inicia sesión y sincroniza la iniciativa para generar con IA.');
  save();const synced=await confirmCloudSave();if(!synced?.ok)throw Error(synced?.message||'No se pudo sincronizar la iniciativa.');
  const {data:{session}}=await sb.auth.getSession();if(!session?.access_token)throw Error('Tu sesión ha expirado.');
  const controller=new AbortController();timer=setTimeout(()=>controller.abort(),143000);
  const result=await fetch(SUPABASE_URL+'/functions/v1/hacerlo-ai-gateway',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+session.access_token,apikey:SUPABASE_PUBLISHABLE_KEY},body:JSON.stringify({action:'communication_design',payload:{initiative_id:x._cloudId,behavior_id:'__studio__',studio_kind:['capsule','capsuleQuiz'].includes(kind)?'guide':kind,studio_action_index:row.open?undefined:row.index,...(row.open?{open_production_id:row.action.id}:{}),studio_action_id:String(row.action.id||''),studio_action_name:String(row.action.name||'').slice(0,600),studio_brief:s.brief}}),signal:controller.signal});
  const data=await result.json().catch(()=>({}));if(!result.ok)throw Error(typeof data.detail==='string'?data.detail:'No se pudo generar contenido (HTTP '+result.status+').');
  if(!data.studioResource)throw Error('El motor del Estudio de contenidos todavía no está disponible.');
  const proposal=kind==='capsuleQuiz'?{...csNormalize('capsule',data.studioResource),questions:JSON.parse(JSON.stringify(s.draft?.questions||csBlank('capsuleQuiz').questions))}:csNormalize(kind,data.studioResource);
  if(csUI===s&&s.ref===ref&&s.kind===kind){s.proposal=proposal;s.notice='Propuesta lista para revisar. Tu borrador no ha cambiado.';}
 }catch(err){if(csUI===s)s.notice=(err.name==='AbortError'?'La IA tardó demasiado.':err.message)+' Puedes editar el recurso manualmente; tus cambios se conservan.';}
 finally{clearTimeout(timer);if(csUI===s){s.busy=false;csRefresh();}}
}
// The question assistant sends only the current learning content, never the audience roster.
const csQuestionState=new WeakMap();
function csQuestionData(s){let v=csQuestionState.get(s.draft);if(!v){v={notes:'',proposal:null,source:'',notice:''};csQuestionState.set(s.draft,v);}return v;}
function csQuestionSource(s){
 const d=s.draft;if(!d)return '';
 if(s.kind==='video'&&d.learningVideo)return csQuestionData(s).notes.trim();
 return [d.summary,...csList(d.sections).flatMap(r=>[r.heading,r.body,s.kind==='video'?r.narration:''])].filter(Boolean).join('\n').trim();
}
function csQuestionNotes(el){const s=csGet(current());if(!s.busy&&s.draft)csQuestionData(s).notes=el.value;}
function csQuestionHTML(s){
 const v=csQuestionData(s),disabled=s.busy?'disabled':'',imported=s.kind==='video'&&!!s.draft.learningVideo,p=v.proposal;
 return '<div class="cs-question-ai"><strong>✦ Asistente IA para la pregunta</strong>'+(imported?'<label>Transcripción o notas del video<textarea rows="3" maxlength="12000" oninput="csQuestionNotes(this)" '+disabled+' placeholder="Pega aquí el contenido que explica el video.">'+csEsc(v.notes)+'</textarea></label><small>La IA utiliza estas notas, no analiza el archivo de video.</small>':'<small>Genera una pregunta a partir del contenido actual del recurso.</small>')+
 '<button type="button" class="secondary cs-small" onclick="csGenerateQuestion()" '+disabled+'>Generar pregunta con IA</button>'+
 (p?'<div class="cs-proposal"><strong>'+csEsc(p.question)+'</strong><ol>'+p.options.map((o,i)=>'<li>'+csEsc(o)+(i===p.correctIndex?' <strong>· Correcta</strong>':'')+'</li>').join('')+'</ol><p>'+csEsc(p.feedback)+'</p><div class="cs-buttons"><button type="button" class="secondary cs-small" onclick="csUseQuestion()" '+disabled+'>Usar esta pregunta</button><button type="button" class="secondary cs-small" onclick="csDiscardQuestion()" '+disabled+'>Descartar</button></div></div>':'')+'<small role="status" aria-live="polite">'+csEsc(v.notice)+'</small></div>';
}
async function csGenerateQuestion(){
 const x=current(),s=csGet(x),row=csRow(x,s),d=s.draft;
 if(!row||!d||s.busy||!['capsuleQuiz','video'].includes(s.kind))return;
 const v=csQuestionData(s),source=csQuestionSource(s),ref=s.ref,kind=s.kind;
 if(source.length<40||source.length>12000){v.notice=source.length<40?'Agrega al menos 40 caracteres de contenido para generar la pregunta.':'Reduce el contenido a 12.000 caracteres para generar la pregunta.';csRefresh();return;}
 if(!confirm('La IA recibirá el contenido actual del recurso. No incluyas datos personales ni secretos. ¿Generar una pregunta?'))return;
 const active=()=>csUI===s&&csKey(current())===s.key&&s.ref===ref&&s.kind===kind&&s.draft===d;
 s.busy=true;v.notice='Generando pregunta…';v.proposal=null;csRefresh();let timer;
 try{
  if(!cloudReady||!x._cloudId)throw Error('Inicia sesión y sincroniza la iniciativa para generar con IA.');
  save();const synced=await confirmCloudSave();if(!synced?.ok)throw Error(synced?.message||'No se pudo sincronizar la iniciativa.');
  const {data:{session}}=await sb.auth.getSession();if(!session?.access_token)throw Error('Tu sesión ha expirado.');
  const controller=new AbortController();timer=setTimeout(()=>controller.abort(),143000);
  const result=await fetch(SUPABASE_URL+'/functions/v1/hacerlo-ai-gateway',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+session.access_token,apikey:SUPABASE_PUBLISHABLE_KEY},body:JSON.stringify({action:'communication_design',payload:{initiative_id:x._cloudId,behavior_id:'__studio__',studio_kind:'question',studio_action_index:row.open?undefined:row.index,...(row.open?{open_production_id:row.action.id}:{}),studio_action_id:String(row.action.id||''),studio_action_name:String(row.action.name||'').slice(0,600),studio_question_source:source}}),signal:controller.signal});
  const data=await result.json().catch(()=>({}));if(!result.ok)throw Error(typeof data.detail==='string'?data.detail:'No se pudo generar la pregunta (HTTP '+result.status+').');
  const q=data.studioResource?.questions;if(!Array.isArray(q)||q.length!==1)throw Error('La IA no devolvió una pregunta válida.');
  const proposal=csVideoQuestionNormalize({...q[0],at:'end'});
  if(active()){v.proposal=proposal;v.source=source;v.notice='Revisa la respuesta y la retroalimentación antes de incorporar la pregunta.';}
 }catch(err){if(active())v.notice=(err.name==='AbortError'?'La IA tardó demasiado.':err.message)+' Tu pregunta anterior no ha cambiado.';}
 finally{clearTimeout(timer);if(active()){s.busy=false;csRefresh();}}
}
function csUseQuestion(){
 const s=csGet(current());if(!s.draft||s.busy)return;const v=csQuestionData(s),p=v.proposal;if(!p)return;
 if(v.source!==csQuestionSource(s)){v.proposal=null;v.notice='El contenido cambió. Genera una nueva pregunta.';csRefresh();return;}
 const {at,...q}=p;
 if(s.kind==='capsuleQuiz')s.draft.questions=[q];
 else if(s.kind==='video'&&s.draft.learningVideo)s.draft.learningVideo.question={...q,at:s.draft.learningVideo.question?.at??'end'};
 else if(s.kind==='video')s.draft.videoQuestion={...q,at:s.draft.videoQuestion?.at??'end'};
 else return;
 v.proposal=null;v.notice='Pregunta incorporada al borrador. Revisa, ajusta y guarda el recurso.';s.dirty=true;s.preview=false;s.answers={};csRefresh();
}
function csDiscardQuestion(){const s=csGet(current());if(!s.draft||s.busy)return;const v=csQuestionData(s);v.proposal=null;v.notice='Propuesta descartada.';csRefresh();}
function csVideoQuestionNormalize(q){
 const at=q.at==='end'?'end':Number(q.at),question=csClip(q.question,350),options=csList(q.options).map(v=>csClip(v,200)),correctIndex=Number(q.correctIndex),feedback=csClip(q.feedback,350);
 if(at!=='end'&&(!Number.isInteger(at)||at<1||at>=3600))throw Error('Indica un segundo válido del video.');
 if(!question||!feedback||options.length<2||options.length>5||!options.every(Boolean)||new Set(options.map(v=>v.toLowerCase())).size!==options.length||!Number.isInteger(correctIndex)||correctIndex<0||correctIndex>=options.length)throw Error('Completa la pregunta, 2 a 5 opciones distintas, respuesta correcta y retroalimentación.');
 return {at,question,options,correctIndex,feedback};
}
function csGeneratedQuestionInput(k,value){
 const s=csGet(current());if(s.busy||s.kind!=='video'||s.draft?.learningVideo||!s.draft)return;
 if(k==='enabled'){s.draft.videoQuestion=value?{at:'end',question:'',options:['','',''],correctIndex:0,feedback:''}:null;}
 else if(s.draft.videoQuestion){const q=s.draft.videoQuestion;if(k==='moment')q.at=value==='end'?'end':1;else if(k==='at')q.at=Number(value);else if(k==='options')q.options=value.split(/\r?\n/);else if(k==='correctIndex')q.correctIndex=Number(value)-1;else if(['question','feedback'].includes(k))q[k]=value;}
 s.dirty=true;s.preview=false;s.answers={};
 if(k==='enabled'||k==='moment')csRefresh();else {const status=document.querySelector('[data-cs-draft-status]');if(status)status.textContent='Cambios sin guardar';}
}
function csGeneratedQuestionHTML(s){
 const q=s.draft.videoQuestion,disabled=s.busy?'disabled':'',field=(label,key,value)=>'<label>'+label+'<textarea rows="2" oninput="csGeneratedQuestionInput(\''+key+'\',this.value)" '+disabled+'>'+csEsc(value)+'</textarea></label>';
 return '<div class="cs-combined-question"><strong>Pregunta de comprobación del video</strong><label class="vl-check"><input type="checkbox" '+(q?'checked':'')+' onchange="csGeneratedQuestionInput(\'enabled\',this.checked)" '+disabled+'> Agregar pregunta</label>'+csQuestionHTML(s)+(q?'<label>Momento<select onchange="csGeneratedQuestionInput(\'moment\',this.value)" '+disabled+'><option value="end" '+(q.at==='end'?'selected':'')+'>Al completar el video</option><option value="during" '+(q.at!=='end'?'selected':'')+'>Durante el video</option></select></label>'+(q.at!=='end'?'<label>Segundo del video<input type="number" min="1" max="3599" value="'+csEsc(q.at)+'" oninput="csGeneratedQuestionInput(\'at\',this.value)" '+disabled+'></label><small>Se valida el segundo contra la duración real al publicar.</small>':'')+field('Pregunta','question',q.question)+field('Opciones (una por línea)','options',csList(q.options).join('\n'))+'<label>Opción correcta (número)<input type="number" min="1" max="5" value="'+(q.correctIndex+1)+'" oninput="csGeneratedQuestionInput(\'correctIndex\',this.value)" '+disabled+'></label>'+field('Retroalimentación','feedback',q.feedback)+'<small>La pregunta aparece en el enlace interactivo, no dentro del archivo MP4/WebM. Para usarla en una ruta, exporta el video y cárgalo como video terminado; se conservará la pregunta.</small>':'')+'</div>';
}
function csUseProposal(){
 const s=csGet(current());if(!s.proposal||s.busy)return;
 if((s.dirty||s.id)&&!confirm('¿Usar la propuesta como un nuevo borrador independiente? El recurso guardado no se modificará.'))return;
 s.draft=JSON.parse(JSON.stringify(s.proposal));s.proposal=null;s.id=null;s.dirty=true;s.preview=s.kind!=='capsuleQuiz';s.answers={};s.slide=0;s.notice='Propuesta incorporada como borrador. Revisa y guarda.';csRefresh();
}
function csDiscardProposal(){const s=csGet(current());s.proposal=null;s.notice='Propuesta descartada. Tu borrador sigue intacto.';csRefresh();}
function csPreview(){const s=csGet(current());if(s.busy||!s.draft)return;try{s.draft=csNormalize(s.kind,s.draft);s.preview=true;s.answers={};s.slide=0;s.notice='Vista previa lista.';s.noticeError=false;s.noticeInline=true;csRefresh();}catch(err){csNotice(err.message,true,true);}}
function csAnswer(i,value){const s=csGet(current());s.answers[i]=Number(value);const preview=document.querySelector('[data-cs-preview]');if(preview)preview.innerHTML=csPreviewHTML(s.kind,s.draft,s);}
function csSlide(delta){const s=csGet(current());if(s.kind!=='video')return;s.slide=Math.max(0,Math.min(s.draft.sections.length-1,s.slide+delta));const el=document.querySelector('[data-cs-preview]');if(el){csMediaStop();el.innerHTML=csPreviewHTML(s.kind,s.draft,s);csMediaMount();}}
function csField(label,field,value,index,rows=0,max=150,disabled=''){
 const key=' data-cs-field="'+field+'" '+(index===null?'':'data-cs-index="'+index+'" ')+'oninput="csInput(this)" '+disabled;
 return '<label>'+csEsc(label)+(rows?'<textarea '+key+' rows="'+rows+'" maxlength="'+max+'">'+csEsc(value)+'</textarea>':'<input '+key+' maxlength="'+max+'" value="'+csEsc(value)+'">')+'</label>';
}
function csEditor(s){
 const d=s.draft;if(!d)return '';if(s.kind==='capsuleQuiz'&&!d.questions?.length)d.questions=csBlank('capsuleQuiz').questions;
 if(s.kind==='video'&&d.learningVideo)return '<section class="cs-editor"><div class="cs-editor-head"><h3>Video de aprendizaje</h3><small data-cs-draft-status>'+(s.dirty?'Cambios sin guardar':s.id?'Guardado':'Borrador')+'</small></div>'+csField('Título','title',d.title,null,0,150,s.busy?'disabled':'')+csField('Objetivo o descripción','summary',d.summary,null,2,450,s.busy?'disabled':'')+vlEditor(s)+csResourceActions(s)+(s.id&&!s.dirty&&typeof lrOpenFromStudio==='function'?'<button class="secondary cs-small" onclick="lrOpenFromStudio('+csRow(current(),s).index+')">Usar en ruta de aprendizaje ↗</button>':'')+'</section>';
 const disabled=s.busy?'disabled':'',quiz=s.kind==='quiz',combined=s.kind==='capsuleQuiz',blocks=quiz?d.questions:d.sections;
 const list=blocks.map((r,i)=>'<details class="cs-block" '+(blocks.length===1?'open':'')+'><summary><span>'+csEsc(quiz?r.question||'Pregunta '+(i+1):r.heading||'Bloque '+(i+1))+'</span><small>'+String(i+1)+'</small></summary><div class="cs-block-fields">'+
  (quiz?csField('Pregunta','question',r.question,i,2,350,disabled)+csField('Opciones (una por línea)','options',csList(r.options).join('\n'),i,3,1010,disabled)+'<label>Opción correcta (número)<input type="number" min="1" max="5" value="'+(Number(r.correctIndex)+1)+'" data-cs-field="correctIndex" data-cs-index="'+i+'" oninput="csInput(this)" '+disabled+'></label>'+csField('Retroalimentación','feedback',r.feedback,i,2,350,disabled):
   csField('Encabezado','heading',r.heading,i,0,120,disabled)+csField(s.kind==='video'?'Texto de la escena':'Contenido','body',r.body,i,3,['video','infographic'].includes(s.kind)?220:1500,disabled)+(s.kind==='video'?csField('Locución sugerida (opcional)','narration',r.narration,i,2,650,disabled):''))+
  (blocks.length>1?'<button type="button" class="secondary cs-small cs-danger" onclick="csRemove('+i+')" '+disabled+'>Quitar bloque</button>':'')+'</div></details>').join('');
 const row=csRow(current(),s),dest=csRows(current()).filter(r=>r.ref!==s.ref&&r.open===row?.open);
 return '<section class="cs-editor"><div class="cs-editor-head"><h3>'+CS_FORMATS[s.kind].label+'</h3>'+'<small data-cs-draft-status>'+(s.dirty?'Cambios sin guardar':s.id?'Guardado':'Borrador')+'</small>'+'</div>'+
 '<details class="cs-ai" '+(!s.id&&!s.dirty?'open':'')+'><summary>✦ '+(combined?'Generar base de la cápsula con IA':'Generar borrador con IA')+'</summary><div class="cs-ai-body"><label>Indicaciones adicionales (opcional)<textarea rows="2" maxlength="800" oninput="csBrief(this)" '+disabled+' placeholder="Ej. tono cercano, un ejemplo del trabajo diario">'+csEsc(s.brief)+'</textarea></label><button type="button" class="secondary cs-small" onclick="csGenerate()" '+disabled+'>'+(s.busy?'Generando…':'Generar propuesta')+'</button></div></details>'+
 (s.proposal?'<div class="cs-proposal"><strong>Propuesta de IA</strong>'+csProposalHTML(s.kind,s.proposal)+'<div class="cs-buttons"><button type="button" class="secondary cs-small" onclick="csUseProposal()">Usar como borrador</button><button type="button" class="secondary cs-small" onclick="csDiscardProposal()">Descartar</button></div></div>':'')+
 csField('Título','title',d.title,null,0,150,disabled)+csField('Objetivo o descripción','summary',d.summary,null,2,450,disabled)+(s.kind==='video'?(typeof vlEditor==='function'?vlEditor(s):'')+csMediaEditor(s):'')+
 '<div class="cs-editor-head"><strong>'+(quiz?'Preguntas':'Contenido')+'</strong><button type="button" class="secondary cs-small" onclick="csAdd()" '+(blocks.length>=8?'disabled':disabled)+'>＋ '+(quiz?'Pregunta':'Bloque')+'</button></div>'+list+(combined?'<div class="cs-combined-question"><strong>Pregunta de comprobación</strong>'+csQuestionHTML(s)+csField('Pregunta','question',d.questions[0].question,0,2,350,disabled)+csField('Opciones (una por línea)','options',csList(d.questions[0].options).join('\n'),0,3,1010,disabled)+'<label>Opción correcta (número)<input type="number" min="1" max="5" value="'+(Number(d.questions[0].correctIndex)+1)+'" data-cs-field="correctIndex" data-cs-index="0" oninput="csInput(this)" '+disabled+'></label>'+csField('Retroalimentación','feedback',d.questions[0].feedback,0,2,350,disabled)+'</div>':'')+
 (s.kind==='video'?csGeneratedQuestionHTML(s):'')+csResourceActions(s)+
 (s.id&&!s.dirty&&row&&!row.open&&typeof lrOpenFromStudio==='function'?'<div class="cs-route-link"><span>Recurso listo para activar</span><button type="button" class="secondary cs-small" onclick="lrOpenFromStudio('+row.index+')">Usar en ruta de aprendizaje ↗</button></div>':'')+
 (s.id&&dest.length?'<details class="cs-reuse"><summary>Reutilizar recurso guardado</summary><label>Acción de destino<select id="cs-reuse-action">'+dest.map(r=>'<option value="'+r.index+'">'+csEsc(r.action.name)+'</option>').join('')+'</select></label><button type="button" class="secondary cs-small" onclick="csReuse()" '+disabled+'>Guardar copia</button></details>':'')+'</section>';
}
function csProposalHTML(kind,d){
 return '<p>'+csEsc(d.title)+'</p><small>'+csEsc(d.summary)+'</small><ol>'+ (kind==='quiz'?d.questions.map(r=>'<li>'+csEsc(r.question)+'</li>'):d.sections.map(r=>'<li><details><summary>'+csEsc(r.heading)+'</summary><p>'+csEsc(r.body)+'</p>'+(r.narration?'<small>'+csEsc(r.narration)+'</small>':'')+'</details></li>')).join('')+'</ol>';
}
function csPreviewHTML(kind,d,s){
 if(!d||!s.preview)return '';
 if(kind==='video'&&d.learningVideo)return vlStudioPreview(d)+(typeof csResourceLinkHTML==='function'?csResourceLinkHTML(s)+'<div class="cs-buttons"><button type="button" class="secondary cs-small" onclick="csDownloadImportedVideo()" '+(s.busy?'disabled':'')+'>Descargar video</button></div>':'');
 let body='';
 if(kind==='quiz'||kind==='capsuleQuiz'){
  const answered=Object.keys(s.answers).length,correct=d.questions.reduce((n,q,i)=>n+(s.answers[i]===q.correctIndex?1:0),0);
  body=(kind==='capsuleQuiz'?d.sections.map(r=>'<article class="cs-reading"><strong>'+csEsc(r.heading)+'</strong><p>'+csEsc(r.body)+'</p></article>').join('')+'<h4>Comprueba lo aprendido</h4>':'')+'<div class="cs-quiz-score">'+answered+'/'+d.questions.length+' respondidas'+(answered===d.questions.length?' · '+correct+'/'+d.questions.length+' correctas':'')+'</div>'+d.questions.map((q,i)=>'<article class="cs-question"><strong>'+csEsc(q.question)+'</strong>'+q.options.map((v,j)=>'<button type="button" class="secondary cs-answer '+(s.answers[i]===j?(j===q.correctIndex?'cs-correct':'cs-wrong'):'')+'" aria-pressed="'+(s.answers[i]===j)+'" onclick="csAnswer('+i+','+j+')">'+csEsc(v)+'</button>').join('')+(s.answers[i]!==undefined?'<p>'+csEsc(q.feedback)+'</p>':'')+'</article>').join('');
 }else if(kind==='video'){
  const i=Math.min(s.slide,d.sections.length-1),r=d.sections[i];
  body='<div class="cs-slide'+(csProduction(d).avatar?' cs-slide-avatar':'')+'"><div class="cs-slide-copy"><small>'+csEsc(d.title)+'</small><strong>'+csEsc(r.heading)+'</strong><p>'+csEsc(r.body)+'</p></div>'+csMediaPreview(d)+'<span class="cs-slide-brand">✣ HACERLO</span></div><div class="cs-slide-nav"><button type="button" class="secondary cs-small" onclick="csSlide(-1)" '+(!i?'disabled':'')+'>‹</button><small>'+String(i+1)+' / '+d.sections.length+'</small><button type="button" class="secondary cs-small" onclick="csSlide(1)" '+(i===d.sections.length-1?'disabled':'')+'>›</button></div>'+(r.narration?'<p class="cs-note">Locución: '+csEsc(r.narration)+'</p>':'')+csMediaAudioPreview(d)+(d.videoQuestion?'<div class="cs-question"><strong>'+csEsc(d.videoQuestion.question)+'</strong><small> · '+(d.videoQuestion.at==='end'?'Al completar':'Segundo '+d.videoQuestion.at)+'</small>'+d.videoQuestion.options.map((o,i)=>'<button type="button" class="secondary cs-answer '+(s.answers[0]===i?(i===d.videoQuestion.correctIndex?'cs-correct':'cs-wrong'):'')+'" onclick="csAnswer(0,'+i+')">'+csEsc(o)+'</button>').join('')+(s.answers[0]!==undefined?'<p>'+csEsc(d.videoQuestion.feedback)+'</p>':'')+'</div>':'');
 }else if(kind==='infographic'){
  body='<div class="cs-infographic"><h3>'+csEsc(d.title)+'</h3><p>'+csEsc(d.summary)+'</p>'+d.sections.map(r=>'<article><strong>'+csEsc(r.heading)+'</strong><p>'+csEsc(r.body)+'</p></article>').join('')+'</div>';
 }else{
  body=d.sections.map(r=>'<article class="cs-reading"><strong>'+csEsc(r.heading)+'</strong><p>'+csEsc(r.body)+'</p></article>').join('');
 }
 const tools='<div class="cs-buttons"><button type="button" class="secondary cs-small" onclick="csShareResource()" '+(kind==='video'?'data-cs-share-video '+(csVideoJob?'disabled':''):'')+'>'+(kind==='video'?'Compartir video':'Compartir')+'</button><button type="button" class="secondary cs-small" onclick="csDownloadHTML()">Descargar HTML</button>'+
 (kind==='podcast'?'<button type="button" class="secondary cs-small" onclick="csListen()">▷ Escuchar</button><button type="button" class="secondary cs-small" onclick="csStopMedia()">■ Detener</button>':'')+
 (kind==='infographic'?'<button type="button" class="secondary cs-small" onclick="csDownloadPNG()">Descargar PNG</button>':'')+
 (kind==='video'?'<button type="button" class="secondary cs-small" data-cs-export-video onclick="csExportVideo()" '+(csVideoJob?'disabled':'')+'>'+csVideoExportLabel(d)+'</button><button type="button" class="secondary cs-small" data-cs-cancel-video onclick="csCancelVideo()" '+(!csVideoJob?'hidden':'')+'>Cancelar exportación</button>':'')+'</div>';
 return '<div class="cs-preview-head"><h3>'+csEsc(d.title)+'</h3><small>'+csEsc(d.summary)+'</small></div>'+body+(typeof csResourceLinkHTML==='function'?csResourceLinkHTML(s):'')+tools+(kind==='podcast'?'<p class="cs-note">Lectura con la voz disponible en el navegador. No genera un archivo MP3.</p>':kind==='video'?'<p class="cs-note">La exportación incorpora el avatar y la pista seleccionados. '+(csProduction(d).voice==='avatar'?'Se conserva la voz y la sincronización que trae el clip.':'Una imagen fija tiene animación básica, no mueve los labios. La voz del navegador es solo para escuchar el guion; para exportar con voz, importa un audio o un avatar hablando.')+' El formato depende del navegador.</p>':['quiz','capsuleQuiz'].includes(kind)?'<p class="cs-note">Práctica local. Las respuestas no se guardan como resultados de la iniciativa.</p>':'');
}
function csTile(kind){const f=CS_FORMATS[kind];return '<button type="button" class="cs-tile" onclick="csNew(\''+kind+'\')"><span class="cs-tile-symbol" aria-hidden="true">'+f.icon+'</span><strong>'+f.label+'</strong><small>'+csEsc(f.desc)+'</small><span class="cs-tile-arrow" aria-hidden="true">↗</span></button>';}
function csPhasesHTML(s){
 const phases=[['✎','Crear','Lecturas, guías y evaluaciones'],['▷','Producir','Audio, video e infografía'],['◎','Practicar','Simulaciones y tutores con IA']];
 return '<div class="cs-phases" role="group" aria-label="Fases del estudio">'+phases.map((p,i)=>'<button type="button" class="'+(s.phase===i+1?'is-active':'')+'" aria-pressed="'+(s.phase===i+1)+'" onclick="csPhase('+(i+1)+')" '+(s.busy?'disabled':'')+'><span class="cs-phase-title"><span class="cs-phase-icon" aria-hidden="true">'+p[0]+'</span><strong>'+p[1]+'</strong></span><small>'+p[2]+'</small></button>').join('')+'</div>';
}
function csPracticeTiles(){
 return '<div class="cs-tiles"><button type="button" class="cs-tile" onclick="csSimulation()"><span class="cs-tile-symbol">◌</span><strong>Simulación con IA</strong><small>Practica conocimientos y comportamientos</small><span class="cs-tile-arrow">›</span></button>'+
 (typeof ltOpen==='function'?'<button type="button" class="cs-tile" onclick="ltOpen()"><span class="cs-tile-symbol">◎</span><strong>Tutor personal IA</strong><small>Configura, asigna y acompaña el aprendizaje individual</small><span class="cs-tile-arrow">›</span></button>':'')+'</div>';
}
function csSimulationPanel(x){
 return '<section class="cs-simulation"><div class="cs-simulation-heading"><button type="button" class="secondary cs-small" onclick="csCloseSimulation()">← Volver a Practicar</button><strong>Simulación con IA</strong></div>'+
 (typeof renderAdaptiveLabPanel==='function'?renderAdaptiveLabPanel(x,true):'<p class="cs-note">El módulo de simulación no está disponible.</p>')+'</section>';
}
function csInstructionPlan(x,a){
 const own=a?.learningDesign?.instructionalDesignV1,source=typeof ddSessionSource==='function'?ddSessionSource(x,a):null;
 const plan=own??(source&&typeof ddLearningGuide==='function'?ddLearningGuide(x,source,a?.learningDesign?.topic)?.instructionalDesignV1:null);
 return {objective:String(plan?.objective||''),steps:csList(plan?.steps).filter(v=>v&&(v.title||v.activity||v.resources||v.minutes))};
}
function csInstructionPanel(x,a,index,phase){
 const plan=csInstructionPlan(x,a);if(!plan.objective&&!plan.steps.length)return '';
 const total=plan.steps.reduce((n,v)=>n+(Number(v.minutes)>0?Number(v.minutes):0),0);
 return '<details class="cs-instruction-context"><summary><span><strong>Diseño instruccional de origen</strong><small>'+plan.steps.length+' pasos'+(total?' · '+total+' min':'')+'</small></span><span>⌄</span></summary><div class="cs-instruction-body">'+(plan.objective?'<div class="cs-instruction-objective"><small>Objetivo de aprendizaje</small><p>'+csEsc(plan.objective)+'</p></div>':'')+
 plan.steps.map((v,i)=>'<article class="cs-instruction-row"><div><strong>'+csEsc(v.title||'Paso '+(i+1))+'</strong>'+(v.minutes?'<small>'+csEsc(v.minutes)+' min</small>':'')+(v.activity?'<p>'+csEsc(v.activity)+'</p>':'')+(v.resources?'<small>Recursos previstos: '+csEsc(v.resources)+'</small>':'')+'</div>'+csInstructionTools(i,phase)+'</article>').join('')+
 '</div></details>';
}
function csFromInstruction(index,kind){
 const x=current(),s=csGet(x),row=csRow(x,s),plan=csInstructionPlan(x,row?.action),step=plan.steps[index];
 if(!step||!CS_FORMATS[kind]||csNew(kind)!==true)return;
 const d=csGet(x);d.draft.title=csClip(step.title||row.action.name,150);d.draft.summary=csClip(plan.objective,450);
 d.brief=csClip([step.activity,step.resources&&'Recursos previstos: '+step.resources].filter(Boolean).join('\n'),800);
 d.dirty=true;d.notice='Borrador preparado desde el paso del diseño. Completa el material y guárdalo.';csRefresh();
}

function csStudio(x){
 const s=csGet(x),rows=csLearningRows(x),row=csRow(x,s);
 if(s.inbox)return csInbox(x,s);
 if(s.tutorOpen&&typeof ltRender==='function')return '<section class="cs-studio"><header class="cs-header"><h2>Estudio de contenidos</h2></header>'+csPhasesHTML(s)+ltRender(x)+'</section>';
 if(s.routesOpen&&typeof lrRender==='function')return lrRender(x);
 if(s.preview&&s.kind==='video'&&typeof queueMicrotask==='function'){queueMicrotask(csMediaMount);if(typeof vlPreviewMount==='function')queueMicrotask(vlPreviewMount);}
 if(!row)return '<section class="panel cs-studio"><h2>Estudio de contenidos</h2>'+csTopicMenu(x,s,rows)+csPhasesHTML(s)+(s.simulationOpen?csSimulationPanel(x):s.phase===3?csPracticeTiles()+'<p class="cs-note">Crea una acción para vincular evaluaciones y recursos.</p>':'<p>Crea una acción en el plan de cambio para vincular tus recursos.</p><button class="secondary" onclick="go(\'Intervenciones\')">Ver plan de cambio</button>')+'</section>';
 const a=row.action,resources=csResources(a),aud=typeof ddAudienceTarget==='function'?ddAudienceTarget(x,a)?.name:'',topic=a.learningDesign?.topic||a.communicationDesign?.topic||'',beh=typeof ddBehavior==='function'&&typeof ddBehaviorIds==='function'?ddBehavior(x,ddBehaviorIds(a))?.name:'';
 const tiles=s.phase!==3?Object.keys(CS_FORMATS).filter(k=>CS_FORMATS[k].phase===s.phase).map(k=>csTile(k)).join(''):
  '<button type="button" class="cs-tile" onclick="csSimulation()"><span class="cs-tile-symbol">◌</span><strong>Simulación con IA</strong><small>Practica conocimientos y comportamientos</small><span class="cs-tile-arrow">›</span></button>';
 const limitations=s.phase===2?'<div class="cs-limits"><span>Producción multimedia avanzada</span><small>La voz neuronal y el avatar con sincronización labial requieren un proveedor adicional para cada capacidad. El MP3 exportable desde texto para podcasts sigue pendiente. Los archivos importados o grabados se pueden producir aquí sin contratar modelos.</small></div>':'';
 const summary=[a.learningDesign?.purpose,...csList(a.learningDesign?.subtopics)].filter(Boolean).join(' · ');
 const header='<section class="cs-studio"><header class="cs-header"><div><h2>Estudio de contenidos</h2><p>Produce los recursos del diseño instruccional y úsalos en tus rutas.</p></div>'+csTopicMenu(x,s,rows)+'</header>'+
 (typeof faRowLinks==='function'?faRowLinks(x,row,'learning'):'')+
 '<div class="cs-context">'+(a.learningDesign?.format?'<span>'+csEsc(a.learningDesign.format)+'</span>':'')+(aud?'<span>'+csEsc(aud)+'</span>':'')+(topic?'<span>'+csEsc(topic)+'</span>':'')+(beh?'<span>'+csEsc(beh)+'</span>':'')+'<span>'+resources.length+' '+(resources.length===1?'recurso':'recursos')+'</span></div>'+(summary?'<small class="cs-note">'+csEsc(summary)+'</small>':'')+csOpenScope(x,row)+csInstructionEditor(x,row,s)+csPhasesHTML(s);
 if(s.simulationOpen)return header+csSimulationPanel(x)+'</section>';
 return header+(s.phase!==3?csInstructionPanel(x,a,row.index,s.phase):'')+(s.phase===3?csPracticeTiles():'<div class="cs-tiles">'+tiles+'</div>')+limitations+
 '<details class="cs-library" '+(resources.length&&s.phase!==3?'open':'')+'><summary>Recursos de la acción <small>'+resources.length+'</small></summary>'+(resources.length?'<div class="cs-library-list">'+resources.map(r=>'<button type="button" class="secondary cs-resource '+(r.id===s.id?'is-active':'')+'" aria-pressed="'+(r.id===s.id)+'" data-cs-id="'+csEsc(r.id)+'" onclick="csLoad(this.dataset.csId)" '+(s.busy?'disabled':'')+'><span>'+CS_FORMATS[r.kind].icon+'</span><div><strong>'+csEsc(r.content.title)+'</strong><small>'+CS_FORMATS[r.kind].label+'</small></div><span>›</span></button>').join('')+'</div>':'<p class="cs-note">No hay recursos guardados.</p>')+'</details>'+
 '<p data-cs-notice class="cs-notice '+(s.noticeError?'cs-notice-error':'')+'" '+(s.noticeInline&&s.draft&&CS_FORMATS[s.kind]?.phase===s.phase?'hidden':'')+' role="status">'+csEsc(s.notice)+'</p>'+
 (s.draft&&CS_FORMATS[s.kind]?.phase===s.phase?'<div class="cs-workspace">'+csEditor(s)+'<section class="cs-preview" data-cs-preview>'+(s.preview?csPreviewHTML(s.kind,s.draft,s):'<div class="cs-preview-empty"><span aria-hidden="true">◇</span><p>Completa el recurso y abre la vista previa.</p></div>')+'</section></div>':'')+'</section>';
}
function csSimulation(){
 const x=current(),s=csGet(x),row=csRow(x,s);if(s.busy||!csCanLeaveInstruction())return;
 if(typeof labAdaptiveGet!=='function'){csNotice('El módulo de simulación no está disponible.');return;}
 const v=labAdaptiveGet(x),a=row?.action;
 if(!v.scenario&&!v.busy&&a){const scope=typeof ddSessionScope==='function'?ddSessionScope(x,a):a;const beh=typeof ddBehaviorIds==='function'?ddBehaviorIds(scope):csList(a.behaviorIds);const aud=typeof ddRecordAudienceIds==='function'?ddRecordAudienceIds(x,scope):csList(a.audienceIds);Object.assign(v,{mode:'design',behavior:beh[0]||'',behaviorIds:beh,audienceIds:aud,training:'learning',topic:csClip(a.learningDesign?.topic||a.name,600)});}
 else if((v.scenario||v.busy)&&!confirm('Ya tienes una simulación en curso. ¿Abrirla sin reemplazarla?'))return;
 csResumeSimulation(x);csRefresh();
 document.querySelector('.cs-simulation')?.scrollIntoView?.({block:'nearest',behavior:'smooth'});
}
function csOpenSimulationForAction(index){
 if(csOpen(index)!==true)return false;
 if(!csIsSimulating())csSimulation();return true;
}

function csFilename(d,ext){return (d.title.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-zA-Z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,70)||'recurso-hacerlo')+'.'+ext;}
function csDownload(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);}
function csHTML(kind,d){
 const videoQ=kind==='video'?(d.learningVideo?.question||d.videoQuestion):null;
 const questionHTML=q=>'<section><h2>'+csEsc(q.question)+'</h2><ul>'+q.options.map(o=>'<li>'+csEsc(o)+'</li>').join('')+'</ul><details><summary>Ver respuesta y explicación</summary><p><b>'+csEsc(q.options[q.correctIndex])+'</b></p><p>'+csEsc(q.feedback)+'</p></details></section>';
 const body=(kind==='capsuleQuiz'?d.sections.map(r=>'<section><h2>'+csEsc(r.heading)+'</h2><p>'+csEsc(r.body)+'</p></section>').join(''):'')+(['quiz','capsuleQuiz'].includes(kind)?d.questions.map(q=>'<section><h2>'+csEsc(q.question)+'</h2><ul>'+q.options.map(o=>'<li>'+csEsc(o)+'</li>').join('')+'</ul><details><summary>Ver respuesta y explicación</summary><p><b>'+csEsc(q.options[q.correctIndex])+'</b></p><p>'+csEsc(q.feedback)+'</p></details></section>').join(''):d.sections.map(r=>'<section><h2>'+csEsc(r.heading)+'</h2><p>'+csEsc(r.body)+'</p>'+(r.narration?'<p><i>Locución sugerida:</i> '+csEsc(r.narration)+'</p>':'')+'</section>').join(''));
 return '<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+csEsc(d.title)+'</title><style>body{font:17px/1.6 system-ui,sans-serif;max-width:860px;margin:auto;padding:32px;color:#18343c;background:#f2f7f7}h1{font-size:2rem;line-height:1.2}section{border-left:4px solid #168f88;background:#fff;padding:18px 24px;border-radius:10px;margin:14px 0}h2{font-size:1.2rem;margin:0 0 10px}p{white-space:pre-wrap}summary{cursor:pointer;color:#137a73}footer{margin-top:26px;font-size:12px;color:#48666d}@media print{body{background:#fff}section{break-inside:avoid}}</style></head><body><h1>'+csEsc(d.title)+'</h1><p>'+csEsc(d.summary)+'</p>'+body+(videoQ?questionHTML(videoQ):'')+'<footer>HACERLO · Recurso de '+csEsc(CS_FORMATS[kind].label)+'</footer></body></html>';
}
function csCurrentContent(){const s=csGet(current());return {s,d:csNormalize(s.kind,s.draft)};}
function csRememberExport(s,d,blob,name){
 if(csUI===s)s.sharedExport={ref:s.ref,kind:s.kind,content:JSON.stringify(d),blob,name};
}
function csMatchingExport(s,d){const last=s.sharedExport;return last&&last.ref===s.ref&&last.kind===s.kind&&last.content===JSON.stringify(d)?last:null;}
function csOpenVideoShare(s,d){
 const last=csMatchingExport(s,d);if(!last||!last.blob?.size||!/^video\//.test(last.blob.type))throw Error('Primero genera el archivo de video.');
 const file=new File([last.blob],last.name,{type:last.blob.type});
 acShareOpen({title:d.title,recipientScope:csRow(current(),s)?.action,body:'',file,mode:'video',note:csVideoHasAudio(csProduction(d))?'Video generado con la pista de audio seleccionada.':'Video generado sin audio.'});
}
function csShareResource(){
 try{
  const {s,d}=csCurrentContent(),kind=s.kind;
  if(kind==='video'){
   if(s.busy||csVideoJob)return;
   if(csProduction(d).voice==='device'&&!confirm('La voz del dispositivo solo se puede escuchar en la vista previa. Este video se compartirá sin audio. ¿Continuar?'))return;
   if(csMatchingExport(s,d)){csOpenVideoShare(s,d);return;}
   return csExportVideo({share:true});
  }
  const body=[d.summary,...(kind==='capsuleQuiz'?d.sections.map(r=>[r.heading,r.body].join('\n')):[]),...(['quiz','capsuleQuiz'].includes(kind)?d.questions.map(q=>q.question+'\n'+q.options.map((o,i)=>(i+1)+'. '+o).join('\n')):d.sections.map(r=>[r.heading,r.body].join('\n')))].filter(Boolean).join('\n\n');
  const last=csMatchingExport(s,d);
  let file=null,note='';
  if(last&&!['quiz','capsuleQuiz'].includes(kind))file=new File([last.blob],last.name,{type:last.blob.type});
  else if(kind==='infographic')note='Para compartir la imagen, descarga el PNG y vuelve a abrir Compartir.';
  else if(['quiz','capsuleQuiz'].includes(kind))note='Comparte las preguntas y opciones sin revelar respuestas. Para una práctica interactiva local puedes descargar el HTML por separado.';
  else{file=new File([csHTML(kind,d)],csFilename(d,'html'),{type:'text/html'});if(kind==='podcast')note='Se comparte el guion; la voz local no constituye un archivo de audio exportable.';}
  acShareOpen({title:d.title,recipientScope:csRow(current(),s)?.action,body,file,note});
 }catch(err){csNotice(err.message);}
}
function csDownloadHTML(){try{const {s,d}=csCurrentContent();csDownload(new Blob([csHTML(s.kind,d)],{type:'text/html;charset=utf-8'}),csFilename(d,'html'));}catch(err){csNotice(err.message);}}
function csListen(){
 try{
  const {s,d}=csCurrentContent();
  if(s.kind!=='podcast'||typeof speechSynthesis==='undefined'||typeof SpeechSynthesisUtterance==='undefined')throw Error('La lectura por voz no está disponible en este navegador.');
  csStopMedia();const token=csAudioToken,voices=speechSynthesis.getVoices().filter(v=>v.lang.toLowerCase().startsWith('es')&&v.localService);
  // Only use local voices. A missing local voice is an explicit capability limitation.
  if(!voices.length)throw Error('No se encontró una voz local en español. Activa una voz del dispositivo y reintenta.');
  let index=0;const next=()=>{if(token!==csAudioToken||index>=d.sections.length)return;const r=d.sections[index],u=new SpeechSynthesisUtterance(r.body);u.lang=voices[index%voices.length].lang;u.voice=voices[index%voices.length];u.rate=.94;index++;u.onend=next;u.onerror=()=>{if(token===csAudioToken)csNotice('No se pudo reproducir la voz local. El guion se conserva.');};speechSynthesis.speak(u);};next();
 }catch(err){csNotice(err.message);}
}
// Canvas exports — no external generation service and no fabricated audio.
function csWrap(ctx,value,width){
 const lines=[];for(const para of String(value||'').split(/\n/)){let line='';for(const word of para.split(/\s+/)){const candidate=line?line+' '+word:word;if(ctx.measureText(candidate).width>width&&line){lines.push(line);line=word;}else line=candidate;while(ctx.measureText(line).width>width&&line.length>1){let cut=line.length-1;while(cut>1&&ctx.measureText(line.slice(0,cut)).width>width)cut--;lines.push(line.slice(0,cut));line=line.slice(cut);}}if(line)lines.push(line);}return lines;
}
function csDrawLines(ctx,lines,x,y,leading){for(const line of lines){ctx.fillText(line,x,y);y+=leading;}return y;}
function csInfographic(d){
 const canvas=document.createElement('canvas');canvas.width=1080;const ctx=canvas.getContext('2d');if(!ctx)throw Error('No está disponible la generación gráfica.');
 ctx.font='700 50px system-ui';const title=csWrap(ctx,d.title,940);
 ctx.font='26px system-ui';const summary=csWrap(ctx,d.summary,940);
 const blocks=d.sections.map(r=>{ctx.font='700 32px system-ui';const h=csWrap(ctx,r.heading,850);ctx.font='28px system-ui';const b=csWrap(ctx,r.body,850);return {h,b,height:82+h.length*42+b.length*39};});
 canvas.height=180+title.length*63+summary.length*36+blocks.reduce((n,r)=>n+r.height+18,0);
 ctx.fillStyle='#edf5f4';ctx.fillRect(0,0,canvas.width,canvas.height);
 ctx.fillStyle='#163640';ctx.font='700 50px system-ui';let y=csDrawLines(ctx,title,66,88,63);
 ctx.font='26px system-ui';ctx.fillStyle='#456168';y=csDrawLines(ctx,summary,66,y+12,36)+35;
 for(const b of blocks){ctx.fillStyle='#ffffff';ctx.fillRect(58,y,964,b.height);ctx.fillStyle='#17978d';ctx.fillRect(58,y,8,b.height);ctx.font='700 32px system-ui';ctx.fillStyle='#143e43';let z=csDrawLines(ctx,b.h,100,y+50,42);ctx.font='28px system-ui';ctx.fillStyle='#31494e';csDrawLines(ctx,b.b,100,z+12,39);y+=b.height+18;}
 ctx.fillStyle='#456168';ctx.font='22px system-ui';ctx.fillText('HACERLO · Fábrica del Comportamiento',66,canvas.height-28);return canvas;
}
function csDownloadPNG(){try{const {s,d}=csCurrentContent();if(s.kind!=='infographic')return;const c=csInfographic(d),ref=s.ref;c.toBlob(b=>{if(b){const name=csFilename(d,'png');if(s.ref===ref&&s.kind==='infographic')csRememberExport(s,d,b,name);csDownload(b,name);}else csNotice('No se pudo generar el PNG.');},'image/png');}catch(err){csNotice(err.message);}}


// La ficha de la acción conserva el formato escrito, incluso metodologías anteriores.
function csPlannedKind(a){
 const format=String(a?.learningDesign?.format||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 if(/podcast|audio/.test(format))return 'podcast';
 if(/video/.test(format))return 'video';
 if(/simulacion|inteligencia artificial|\bia\b/.test(format))return 'simulation';
 if(/microlearning|microaprendizaje|capsula con pregunta/.test(format))return 'capsuleQuiz';
 if(/lectura|capsula/.test(format))return 'capsule';
 if(/capacitacion|sesion|taller/.test(format))return 'instruction';
 if(/infografia/.test(format))return 'infographic';
 if(/guia/.test(format))return 'guide';
 if(/evaluacion|quiz/.test(format))return 'quiz';
 return '';
}
const CS_JOB_STATES=['Por preparar','En producción','Programada','Ejecutada'];
function csJobSearch(value){return String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('es').trim();}
function csJobMatches(job,state,search){return (!state||job.state===state)&&(!search||search.split(/\s+/).every(word=>job.search.includes(word)));}
function csInboxCount(visible,total){return visible===total?total+' '+(total===1?'acción':'acciones'):visible+' de '+total+' acciones';}
function csInboxFilter(control){
 const x=current(),s=csGet(x),root=control.closest('.cs-inbox');if(!root)return;
 s.filter=root.querySelector('[data-cs-inbox-state]').value;
 s.search=root.querySelector('[data-cs-inbox-search]').value;
 const search=csJobSearch(s.search),jobs=[...root.querySelectorAll('[data-cs-job-state]')];
 let count=0;
 for(const job of jobs){job.hidden=!csJobMatches({state:job.dataset.csJobState,search:job.dataset.csJobSearch},s.filter,search);if(!job.hidden)count++;}
 root.querySelector('[data-cs-inbox-count]').textContent=csInboxCount(count,jobs.length);
 root.querySelector('[data-cs-inbox-empty]').hidden=count!==0;
}
function csInboxClear(button){
 const root=button.closest('.cs-inbox');if(!root)return;
 const input=root.querySelector('[data-cs-inbox-search]');input.value='';
 root.querySelector('[data-cs-inbox-state]').value='';
 csInboxFilter(input);input.focus();
}
function csInbox(x,s){
 const entries=csLearningRows(x).filter(r=>r.open||r.action.contentStudioV1?.length||
  (typeof ddIsLearningAction==='function'?ddIsLearningAction(r.action):!!r.action.learningDesign));
 const tones=['pending','production','scheduled','done'];
 const state=s.filter||'',search=csJobSearch(s.search);
 const jobs=entries.map(({action:a,index,open,ref})=>{
  const plan=csInstructionPlan(x,a),count=csResources(a).length;
  const phase=/^(completada|ejecutada|finalizada|hecha)$/i.test(a.status)?3:/^programada$/i.test(a.status)?2:plan.steps.length||plan.objective||count||s.dirty&&s.ref===ref?1:0;
  const kind=csPlannedKind(a),format=a.learningDesign?.format||CS_FORMATS[kind]?.label||'Formato por definir';
  const aud=typeof ddAudienceTarget==='function'?ddAudienceTarget(x,a)?.name:'';
  const label=a.name||'Acción sin nombre',icon=CS_FORMATS[kind]?.icon||(kind==='simulation'?'◌':kind==='instruction'?'▤':'◇');
  const status=CS_JOB_STATES[phase],jobSearch=csJobSearch([label,format,aud,a.start,open?'Producción abierta':'',status].filter(Boolean).join(' '));
  const hidden=!csJobMatches({state:status,search:jobSearch},state,search);
  return {phase,hidden,html:'<button type="button" data-fa-index="'+index+'" data-cs-job-state="'+csEsc(status)+'" data-cs-job-search="'+csEsc(jobSearch)+'" class="cac-direct-item ca-job cs-inbox-job" onclick="csPrepare('+index+')" '+(hidden?'hidden':'')+'>'+
   '<span class="cs-job-head"><span class="cs-job-icon" aria-hidden="true">'+icon+'</span><span class="cs-job-title"><strong>'+csEsc(label)+'</strong><small>'+csEsc(format)+'</small></span><span class="cs-job-status is-'+tones[phase]+'"><i aria-hidden="true"></i>'+status+'</span></span>'+
   '<span class="cs-job-audience"><small>Audiencias</small><span>'+csEsc(aud||'Por definir')+'</span></span>'+
   '<span class="cs-job-foot"><span>'+csEsc([open?'Producción abierta':'',a.start,count+' '+(count===1?'recurso':'recursos')].filter(Boolean).join(' · '))+'</span><span class="cs-job-open" aria-hidden="true">Abrir ↗</span></span></button>'};
 }).sort((a,b)=>a.phase-b.phase);
 const visible=jobs.filter(j=>!j.hidden).length;
 const routes=typeof lrOpen==='function'&&!x.temporary?'<button type="button" class="secondary cs-small" onclick="lrOpen()">Rutas de aprendizaje ↗</button>':'';
 const tutor=typeof ltOpen==='function'?'<button type="button" class="secondary cs-small" onclick="ltOpen(true)">Tutor personal IA ↗</button>':'';
 const controls=typeof faControls==='function'?faControls(x,'learning'):'';
 return '<section class="cs-studio cac-launch cs-inbox"><header class="cs-inbox-heading"><h2>Estudio de contenidos</h2><div class="cs-inbox-tools">'+routes+tutor+'</div></header>'+
 '<div class="cs-inbox-toolbar"><div class="cs-inbox-filters"><label>Buscar acción<input type="search" data-cs-inbox-search placeholder="Nombre, formato o audiencia" value="'+csEsc(s.search||'')+'" oninput="csInboxFilter(this)"></label>'+
 '<label>Estado<select data-cs-inbox-state onchange="csInboxFilter(this)"><option value="">Todos</option>'+CS_JOB_STATES.map(label=>'<option value="'+label+'" '+(state===label?'selected':'')+'>'+label+'</option>').join('')+'</select></label>'+
 '<button type="button" class="secondary cs-small" onclick="csInboxClear(this)">Limpiar</button></div><span class="cs-inbox-count" data-cs-inbox-count role="status">'+csInboxCount(visible,jobs.length)+'</span></div>'+
 (controls?'<div class="cs-inbox-create">'+controls+'</div>':'')+
 '<div class="cac-direct-list cs-inbox-grid">'+jobs.map(j=>j.html).join('')+'</div>'+
 '<p class="cs-inbox-empty" data-cs-inbox-empty '+(visible?'hidden':'')+'>'+(jobs.length?'No hay acciones para esta selección.':'Aún no hay acciones de aprendizaje.')+'</p></section>';
}
function csBackToInbox(){
 const s=csGet(current());if(s.busy||!csCanLeaveInstruction())return;
 csCloseSimulation(false);csStopMedia();s.tutorOpen=false;s.inbox=true;csRefresh();
}
function csPrepare(index){
 const x=current(),s=csGet(x),row=csRows(x).find(r=>r.index===Number(index));
 if(!row||s.busy||!csCanLeaveInstruction())return;
 if(row.ref!==s.ref){
  if(!csCanChange(s))return;
  csResetDraft(s);s.ref=row.ref;
 }
 s.inbox=false;s.tutorOpen=false;
 const a=row.action,kind=csPlannedKind(a);
 if(s.draft&&s.dirty){s.phase=CS_FORMATS[s.kind].phase;return csRefresh();}
 csResetDraft(s);s.phase=CS_FORMATS[kind]?.phase||1;
 if(kind==='simulation'){s.phase=3;csRefresh();return csSimulation();}
 if(kind==='instruction')s.instructionOpen=true;
 if(CS_FORMATS[kind]){
  const matching=csResources(a).filter(r=>r.kind===kind);
  if(matching.length)return csLoad(matching[matching.length-1].id);
  s.kind=kind;s.draft=csBlank(kind,csClip(a.learningDesign?.topic||a.name,150));
  s.brief=csClip([a.learningDesign?.purpose,...csList(a.learningDesign?.subtopics)].filter(Boolean).join('\n'),800);
 }
 csRefresh();
}
function csKeepInstruction(){
 const f=typeof document!=='undefined'&&document.querySelector?.('#cs-instruction-form');
 return !f||typeof hcxFormChanged!=='function'||!hcxFormChanged(f)||csSaveInstruction({target:f,preventDefault(){}});
}
function csCanLeaveInstruction(){
 if(csUI?.tutorOpen&&typeof ltCanLeave==='function'&&!ltCanLeave())return false;
 const f=typeof document!=='undefined'&&document.querySelector?.('#cs-instruction-form');
 if(!f||typeof hcxFormChanged!=='function'||!hcxFormChanged(f))return true;
 if(!confirm('¿Descartar los cambios sin guardar del diseño instruccional?'))return false;
 hcxRememberForm(f);return true;
}
function csInstructionEditor(x,row,s){
 if(typeof ddInstructionFields!=='function'||!row.open&&!ddIsLearningAction(row.action))return '';
 const a=row.action,ld=a.learningDesign||{},scope=ddSessionScope(x,a),plan=csInstructionPlan(x,a);
 const hidden=(name,value)=>'<input type="hidden" name="'+name+'" value="'+csEsc(value)+'">';
 const meta=hidden('topic',ld.topic||a.name)+hidden('name',a.name)+hidden('subtopics',ddSessionSubtopics(a).join('\n'))+hidden('gap',ld.gap||ld.purpose||'')+hidden('format',ld.format||'')+
 Object.entries(scope).map(([k,ids])=>ids.map(id=>hidden(k,id)).join('')).join('');
 const source=ddSessionSource(x,a),evidence=a.measurement??(source?ddLearningGuide(x,source,ld.topic)?.evidence:'');
 return '<details class="dd-session-fold fa-instruction" '+(s.instructionOpen?'open':'')+'><summary>Diseño instruccional · '+(plan.steps.length||plan.objective?'Editar':'Crear')+'</summary>'+
 '<form class="dd-session-form" id="cs-instruction-form" data-ref="'+csEsc(row.ref)+'" onsubmit="csSaveInstruction(event)">'+meta+
 '<div class="dd-session-subtopic-tools"><button type="button" data-session-ai class="secondary" onclick="ddSessionSuggest(this)">✦ Sugerir diseño con IA</button></div><p class="dd-note" data-session-ai-status role="status"></p><div data-session-ai-results></div>'+
 ddInstructionFields(plan)+'<label>Evidencia de aprendizaje<input name="measurement" maxlength="250" value="'+csEsc(evidence||'')+'"></label>'+
 '<p class="dd-session-error" role="status"></p><button type="submit" class="primary">Guardar diseño instruccional</button></form></details>';
}
function csSaveInstruction(e){
 e.preventDefault();const f=e.target,x=current(),s=csGet(x),row=csRow(x,s);
 if(!row||row.ref!==f.dataset.ref||s.busy)return;
 try{
  const plan=ddInstructionRead(f);
  row.action.learningDesign={...row.action.learningDesign,instructionalDesignV1:plan};
  row.action.measurement=csClip(f.elements.measurement.value,250);
  if(typeof hcxRememberForm==='function')hcxRememberForm(f);
  if(!x.temporary)save();s.instructionOpen=false;s.notice='Diseño instruccional guardado.';csRefresh();return true;
 }catch(err){f.querySelector('.dd-session-error').textContent=err.message;}
}
function csOpenScope(x,row){
 if(!row.open)return '';
 const a=row.action;
 return '<details class="dd-session-fold"><summary>Audiencias, grupos y personas · Opcional</summary><form class="dd-session-form" data-open-scope data-ref="'+csEsc(row.ref)+'" onchange="csSaveScope(this)" onsubmit="event.preventDefault();csSaveScope(this)">'+
 '<div class="dd-fields dd-session-scope">'+ddSessionAudienceFields(x,a,ddSessionScope(x,a))+ddBehaviorPicker(x,a.audienceIds,a)+'</div>'+
 '<details><summary>Personas</summary><div class="fa-people">'+csList(x.audiencePeople).filter(p=>p?.id!=null).map(p=>'<label><input type="checkbox" name="personIds" value="'+csEsc(p.id)+'" '+(csList(a.personIds).includes(String(p.id))?'checked':'')+'> '+csEsc(p.name||p.nombre||'Sin nombre')+'</label>').join('')+'</div></details>'+
 '<label>Tema<input name="topic" maxlength="180" value="'+csEsc(a.learningDesign?.topic||'')+'"></label><label>Propósito<input name="purpose" maxlength="300" value="'+csEsc(a.learningDesign?.purpose||'')+'"></label><small role="status"></small></form></details>';
}
function csSaveScope(f){
 const x=current(),row=csRow(x);if(!row?.open||row.ref!==f.dataset.ref)return;
 const fields=ddFormValues(f),a=row.action;
 Object.assign(a,{audienceIds:ddFormAudiences(f),audienceGroupIds:ddFormGroupIds(f),behaviorIds:ddFormBehaviors(f),personIds:new FormData(f).getAll('personIds')});
 a.learningDesign={...a.learningDesign,topic:csClip(fields.topic,180),purpose:csClip(fields.purpose,300),audienceSelectionIds:ddSessionMacroIds(f)};
 if(typeof hcxRememberForm==='function')hcxRememberForm(f);
 if(!x.temporary)save();f.querySelector('[role=status]').textContent='Selección guardada.';
}
