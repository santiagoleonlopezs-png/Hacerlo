/* HACERLO · Estudio de contenidos. Recursos vinculados a las acciones, sin envíos.
 * La IA propone texto estructurado; audio, gráficos y video se producen en el navegador con archivos privados opcionales. */
const CS_FORMATS={
 capsule:{label:'Cápsula de aprendizaje',icon:'◈',desc:'Contenido breve y aplicable',phase:1},
 capsuleQuiz:{label:'Cápsula con pregunta',icon:'◈',desc:'Contenido breve y una pregunta con retroalimentación',phase:1},
 podcast:{label:'Podcast',icon:'◉',desc:'Guion para narrar y escuchar',phase:1},
 video:{label:'Video',icon:'▷',desc:'Crear escenas o cargar video medible',phase:1},
 infographic:{label:'Infografía',icon:'▥',desc:'Conceptos en bloques visuales',phase:1},
 guide:{label:'Guía práctica',icon:'▤',desc:'Instrucciones y ejemplos editables',phase:1},
 quiz:{label:'Evaluación',icon:'✓',desc:'Preguntas con retroalimentación',phase:3}
};
let csActive=false,csUI=null,csAudioToken=0,csVideoJob=null;
const csEsc=v=>typeof safe==='function'?safe(String(v??'')):String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const csList=v=>Array.isArray(v)?v:[];
const csClip=(v,n)=>String(v??'').trim().slice(0,n);
const csKey=x=>String(typeof cloudUserId==='undefined'?'':cloudUserId)+'|'+String(typeof cloudOrgId==='undefined'?'':cloudOrgId)+'|'+String(x?._cloudId||x?.id||'');
function csToken(a,i){return JSON.stringify(a?.id!=null&&String(a.id)!==''?['id',String(a.id)]:['index',i,String(a?.name||'')]);}
function csRows(x){return csList(x?.actions).map((action,index)=>({action,index,ref:csToken(action,index)})).filter(r=>r.action&&typeof r.action==='object');}
function csGet(x){
 const key=csKey(x);
 if(!csUI||csUI.key!==key){csStopMedia();csMediaRelease();csUI={key,ref:null,phase:1,simulationOpen:false,kind:null,draft:null,id:null,brief:'',busy:false,proposal:null,notice:'',dirty:false,preview:false,answers:{},slide:0};}
 const rows=csRows(x);if(!rows.some(r=>r.ref===csUI.ref)){csUI.ref=rows[0]?.ref||null;csUI.kind=null;csUI.draft=null;csUI.id=null;csUI.proposal=null;csUI.dirty=false;csUI.busy=false;}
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
 return {title,summary,sections,...(kind==='capsuleQuiz'?{questions}:{}),...(kind==='video'&&raw?.production?{production:csProductionNormalize(raw.production)}:{})};
}
function csRefresh(){if(csActive&&typeof page!=='undefined'&&page==='Centro de activación'){render();csMediaMount();if(typeof vlPreviewMount==='function')void vlPreviewMount();}}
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
 const s=csGet(x);csStopMedia();s.phase=3;s.simulationOpen=true;csActive=true;
 if(typeof labAdaptiveGet==='function')labAdaptiveGet(x).freeOnly=true;
 return true;
}
function csLeave(){if(csUI){csUI.sharedExport=null;csUI.routesOpen=false;}if(csUI?.simulationOpen)csCloseSimulation(false);csStopMedia();csMediaRelease();csActive=false;}
function csClear(){csLeave();csUI=null;}
function csCanChange(s){return !s.busy&&(!s.dirty||confirm('Tienes cambios sin guardar en el recurso. ¿Descartarlos?'));}
function csNavHTML(){return csActive?'<div class="cs-nav"><button type="button" class="secondary cs-small" onclick="csSwitch(false)">← Centro de activación</button>'+(typeof lrOpen==='function'&&!csUI?.simulationOpen?'<div class="cs-learning-nav" role="group" aria-label="Aprendizaje"><button type="button" class="secondary cs-small '+(!csUI?.routesOpen?'lr-nav-active':'')+'" aria-pressed="'+!csUI?.routesOpen+'" onclick="lrCloseToStudio()">Estudio de contenidos</button><button type="button" class="secondary cs-small '+(csUI?.routesOpen?'lr-nav-active':'')+'" aria-pressed="'+!!csUI?.routesOpen+'" onclick="lrOpen()">Rutas de aprendizaje</button></div>':'<span>Aprendizaje · Estudio de contenidos</span>')+'</div>':'';}
function csToggleMessages(button){
 const panel=button.closest('.cs-launch-grid').querySelector('.cs-message-types');
 panel.hidden=!panel.hidden;
 button.setAttribute('aria-expanded',String(!panel.hidden));
 if(!panel.hidden)panel.querySelector('select').focus();
}
function csLaunchActions(row){
 const designed=typeof cacIsDesigned==='function'&&cacIsDesigned(row.action);
 const count=csResources(row.action).length;
 return `<div class="cs-launch-grid">
  <button type="button" class="cs-launch-card cs-comm" aria-expanded="false" aria-controls="cs-message-types" onclick="csToggleMessages(this)">
   <span class="cs-launch-icon" aria-hidden="true">✉</span><span class="cs-launch-main"><strong>Comunicaciones y reconocimientos</strong>
   <small>${designed?'Abrir comunicado diseñado o reconocer avances':'Crear mensajes o reconocer avances'}</small></span><span class="cs-launch-arrow" aria-hidden="true">⌄</span>
  </button>
  <button type="button" class="cs-launch-card cs-learning" onclick="csOpen(${row.index})">
   <span class="cs-launch-icon" aria-hidden="true">▤</span><span class="cs-launch-main"><strong>Aprendizaje</strong>
   <small>${count?count+' recursos · Contenidos y rutas':'Estudio de contenidos y rutas'}</small></span><span class="cs-launch-arrow" aria-hidden="true">↗</span>
  </button>
  <div class="cs-message-types" id="cs-message-types" hidden>
   <label>Tipo de mensaje<select><option value="comunicacion">Comunicación</option><option value="reconocimiento">Reconocimiento</option></select></label>
   <button type="button" class="primary" onclick="cacStartDirect(this.parentElement.querySelector('select').value)">Continuar</button>
  </div>
 </div>`;
}
function csSwitch(on){
 if(!on){if(csUI?.routesOpen&&typeof lrCanLeave==='function'){if(!lrCanLeave())return;lrResetEditor(lrGet(current()));}const row=csRow(current());if(row&&typeof cacActionIndex!=='undefined')cacActionIndex=row.index;csLeave();render();return;}
 if(typeof cacKeepVisibleDraft==='function'&&!cacKeepVisibleDraft())return;
 if(typeof cacEditorOpen!=='undefined')cacEditorOpen=false;
 csActive=true;csGet(current());render();
}
function csOpen(index){
 const x=current(),row=csRows(x).find(r=>r.index===Number(index));if(!row)return;
 const s=csGet(x);if(s.ref!==row.ref&&!csCanChange(s))return;
 if(go('Centro de activación')===false)return;
 if(s.ref!==row.ref)csResetDraft(s);
 s.ref=row.ref;csCloseSimulation(false);csActive=true;render();
 document.querySelector('.cs-studio')?.scrollIntoView?.({block:'nearest',behavior:'smooth'});return true;
}
function csResetDraft(s){csCloseSimulation(false);csStopMedia();csMediaRelease();Object.assign(s,{kind:null,draft:null,id:null,brief:'',busy:false,proposal:null,notice:'',dirty:false,preview:false,answers:{},slide:0,avatarOpen:false,voiceOpen:false,mediaLibrary:null,recordingBackup:null,sharedExport:null,aiAvatarStatus:null,aiAvatarRequest:null,aiVoice:null,aiVoiceOpen:false,aiAvatarOpen:false});}
function csSelectAction(index){
 const x=current(),s=csGet(x),row=csRows(x).find(r=>r.index===Number(index));if(!row||row.ref===s.ref)return;
 if(!csCanChange(s)){csRefresh();return;}
 csResetDraft(s);s.ref=row.ref;csRefresh();
}
function csPhase(n){const s=csGet(current());if(s.busy)return;csCloseSimulation(false);csStopMedia();s.phase=Number(n);csRefresh();}
function csNew(kind){
 const x=current(),s=csGet(x),row=csRow(x,s);if(!row||!CS_FORMATS[kind]||!csCanChange(s))return;
 csResetDraft(s);s.kind=kind;s.draft=csBlank(kind,csClip(row.action.name,150));s.phase=s.phase===2&&['podcast','video','infographic'].includes(kind)?2:CS_FORMATS[kind].phase;csRefresh();return true;
}
function csLoad(id){
 const x=current(),s=csGet(x),row=csRow(x,s),r=csResources(row?.action).find(r=>r.id===id);if(!r||!csCanChange(s))return;
 csResetDraft(s);s.kind=r.kind;s.id=r.id;s.draft=JSON.parse(JSON.stringify(r.content));s.phase=s.phase===2&&['podcast','video','infographic'].includes(r.kind)?2:CS_FORMATS[r.kind].phase;s.preview=true;csRefresh();
}
function csNotice(message){const s=csGet(current());s.notice=message;const el=document.querySelector('[data-cs-notice]');if(el)el.textContent=message;}
function csInput(el){
 const s=csGet(current());if(!s.draft||s.busy)return;csStopMedia();
 const field=el.dataset.csField,index=el.dataset.csIndex;
 if(index===undefined){if(['title','summary'].includes(field))s.draft[field]=el.value;}
 else {
  const r=(s.kind==='quiz'||['question','options','correctIndex','feedback'].includes(field)?s.draft.questions:s.draft.sections)[Number(index)];if(!r)return;
  if(field==='options')r.options=el.value.split(/\r?\n/);
  else if(field==='correctIndex')r.correctIndex=Number(el.value)-1;
  else if(['heading','body','narration','question','feedback'].includes(field))r[field]=el.value;
 }
 s.dirty=true;s.answers={};s.preview=false;const status=document.querySelector('[data-cs-draft-status]');if(status)status.textContent='Cambios sin guardar';const preview=document.querySelector('[data-cs-preview]');if(preview)preview.innerHTML='';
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
  if(at<0&&resources.length>=40)throw Error('Esta acción admite hasta 40 recursos. Elimina o reutiliza alguno antes de crear otro.');
  const now=new Date().toISOString(),resource={id:at>=0?resources[at].id:crypto.randomUUID(),kind:s.kind,content,createdAt:at>=0?resources[at].createdAt:now,updatedAt:now};
  if(at>=0)resources[at]=resource;else resources.push(resource);
  row.action.contentStudioV1=resources;s.id=resource.id;s.draft=JSON.parse(JSON.stringify(content));s.dirty=false;s.preview=true;s.notice='Recurso guardado en esta acción.';save();csRefresh();
 }catch(err){csNotice(err.message);}
}
function csDelete(){
 const x=current(),s=csGet(x),row=csRow(x,s);if(s.busy||!s.id||!row||!confirm('¿Eliminar este recurso de la acción? No se eliminará la acción.'))return;
 row.action.contentStudioV1=csList(row.action.contentStudioV1).filter(r=>r?.id!==s.id);
 csResetDraft(s);s.notice='Recurso eliminado.';save();csRefresh();
}
function csReuse(){
 const x=current(),s=csGet(x),row=csRow(x,s),target=csRows(x).find(r=>r.index===Number(document.getElementById('cs-reuse-action')?.value));
 const original=csResources(row?.action).find(r=>r.id===s.id);if(s.busy||!target||target===row||target.ref===row?.ref||!original)return;
 const list=csList(target.action.contentStudioV1).slice();if(list.length>=40){csNotice('La acción de destino ya tiene 40 recursos.');return;}
 const now=new Date().toISOString();list.push({...JSON.parse(JSON.stringify(original)),id:crypto.randomUUID(),createdAt:now,updatedAt:now});
 target.action.contentStudioV1=list;save();csNotice('Copia independiente guardada en «'+target.action.name+'».');
}
async function csGenerate(){
 const x=current(),s=csGet(x),row=csRow(x,s);if(!row||!s.kind||s.busy)return;
 if(!confirm('La IA utilizará el contexto de la acción y las indicaciones del recurso. No incluyas datos personales ni secretos. ¿Continuar?'))return;
 const kind=s.kind,ref=s.ref;let timer;
 s.busy=true;s.proposal=null;s.notice='Preparando una propuesta con IA gratuita…';csRefresh();
 try{
  if(!cloudReady||!x._cloudId)throw Error('Inicia sesión y sincroniza la iniciativa para generar con IA.');
  save();const synced=await confirmCloudSave();if(!synced?.ok)throw Error(synced?.message||'No se pudo sincronizar la iniciativa.');
  const {data:{session}}=await sb.auth.getSession();if(!session?.access_token)throw Error('Tu sesión ha expirado.');
  const controller=new AbortController();timer=setTimeout(()=>controller.abort(),143000);
  const result=await fetch(SUPABASE_URL+'/functions/v1/hacerlo-ai-gateway',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+session.access_token,apikey:SUPABASE_PUBLISHABLE_KEY},body:JSON.stringify({action:'communication_design',payload:{initiative_id:x._cloudId,behavior_id:'__studio__',studio_kind:['capsule','capsuleQuiz'].includes(kind)?'guide':kind,studio_action_index:row.index,studio_action_id:String(row.action.id||''),studio_action_name:String(row.action.name||'').slice(0,600),studio_brief:s.brief}}),signal:controller.signal});
  const data=await result.json().catch(()=>({}));if(!result.ok)throw Error(typeof data.detail==='string'?data.detail:'No se pudo generar contenido (HTTP '+result.status+').');
  if(!data.studioResource)throw Error('El motor del Estudio de contenidos todavía no está disponible.');
  const proposal=kind==='capsuleQuiz'?{...csNormalize('capsule',data.studioResource),questions:JSON.parse(JSON.stringify(s.draft?.questions||csBlank('capsuleQuiz').questions))}:csNormalize(kind,data.studioResource);
  if(csUI===s&&s.ref===ref&&s.kind===kind){s.proposal=proposal;s.notice='Propuesta lista para revisar. Tu borrador no ha cambiado.';}
 }catch(err){if(csUI===s)s.notice=(err.name==='AbortError'?'La IA tardó demasiado.':err.message)+' Puedes editar el recurso manualmente; tus cambios se conservan.';}
 finally{clearTimeout(timer);if(csUI===s){s.busy=false;csRefresh();}}
}
function csUseProposal(){
 const s=csGet(current());if(!s.proposal||s.busy)return;
 if((s.dirty||s.id)&&!confirm('¿Usar la propuesta como un nuevo borrador independiente? El recurso guardado no se modificará.'))return;
 s.draft=JSON.parse(JSON.stringify(s.proposal));s.proposal=null;s.id=null;s.dirty=true;s.preview=s.kind!=='capsuleQuiz';s.answers={};s.slide=0;s.notice='Propuesta incorporada como borrador. Revisa y guarda.';csRefresh();
}
function csDiscardProposal(){const s=csGet(current());s.proposal=null;s.notice='Propuesta descartada. Tu borrador sigue intacto.';csRefresh();}
function csPreview(){const s=csGet(current());try{s.draft=csNormalize(s.kind,s.draft);s.preview=true;s.answers={};s.slide=0;s.notice='';csRefresh();}catch(err){csNotice(err.message);}}
function csAnswer(i,value){const s=csGet(current());s.answers[i]=Number(value);const preview=document.querySelector('[data-cs-preview]');if(preview)preview.innerHTML=csPreviewHTML(s.kind,s.draft,s);}
function csSlide(delta){const s=csGet(current());if(s.kind!=='video')return;s.slide=Math.max(0,Math.min(s.draft.sections.length-1,s.slide+delta));const el=document.querySelector('[data-cs-preview]');if(el){csMediaStop();el.innerHTML=csPreviewHTML(s.kind,s.draft,s);csMediaMount();}}
function csField(label,field,value,index,rows=0,max=150,disabled=''){
 const key=' data-cs-field="'+field+'" '+(index===null?'':'data-cs-index="'+index+'" ')+'oninput="csInput(this)" '+disabled;
 return '<label>'+csEsc(label)+(rows?'<textarea '+key+' rows="'+rows+'" maxlength="'+max+'">'+csEsc(value)+'</textarea>':'<input '+key+' maxlength="'+max+'" value="'+csEsc(value)+'">')+'</label>';
}
function csEditor(s){
 const d=s.draft;if(!d)return '';
 if(s.kind==='video'&&d.learningVideo)return '<section class="cs-editor"><div class="cs-editor-head"><h3>Video de aprendizaje</h3><small data-cs-draft-status>'+(s.dirty?'Cambios sin guardar':s.id?'Guardado':'Borrador')+'</small></div>'+csField('Título','title',d.title,null,0,150,s.busy?'disabled':'')+csField('Objetivo o descripción','summary',d.summary,null,2,450,s.busy?'disabled':'')+vlEditor(s)+'<div class="cs-buttons"><button class="secondary cs-small" onclick="csPreview()" '+(s.busy?'disabled':'')+'>Vista previa</button><button class="primary cs-small" onclick="csSave()" '+(s.busy?'disabled':'')+'>Guardar recurso</button>'+(s.id?'<button class="secondary cs-small" onclick="csDelete()" '+(s.busy?'disabled':'')+'>Eliminar</button>':'')+'</div>'+(s.id&&!s.dirty&&typeof lrOpenFromStudio==='function'?'<button class="secondary cs-small" onclick="lrOpenFromStudio('+csRow(current(),s).index+')">Usar en ruta de aprendizaje ↗</button>':'')+'</section>';
 const disabled=s.busy?'disabled':'',quiz=s.kind==='quiz',combined=s.kind==='capsuleQuiz',blocks=quiz?d.questions:d.sections;
 const list=blocks.map((r,i)=>'<details class="cs-block" '+(blocks.length===1?'open':'')+'><summary><span>'+csEsc(quiz?r.question||'Pregunta '+(i+1):r.heading||'Bloque '+(i+1))+'</span><small>'+String(i+1)+'</small></summary><div class="cs-block-fields">'+
  (quiz?csField('Pregunta','question',r.question,i,2,350,disabled)+csField('Opciones (una por línea)','options',csList(r.options).join('\n'),i,3,1010,disabled)+'<label>Opción correcta (número)<input type="number" min="1" max="5" value="'+(Number(r.correctIndex)+1)+'" data-cs-field="correctIndex" data-cs-index="'+i+'" oninput="csInput(this)" '+disabled+'></label>'+csField('Retroalimentación','feedback',r.feedback,i,2,350,disabled):
   csField('Encabezado','heading',r.heading,i,0,120,disabled)+csField(s.kind==='video'?'Texto de la escena':'Contenido','body',r.body,i,3,['video','infographic'].includes(s.kind)?220:1500,disabled)+(s.kind==='video'?csField('Locución sugerida (opcional)','narration',r.narration,i,2,650,disabled):''))+
  (blocks.length>1?'<button type="button" class="secondary cs-small cs-danger" onclick="csRemove('+i+')" '+disabled+'>Quitar bloque</button>':'')+'</div></details>').join('');
 const row=csRow(current(),s),dest=csRows(current()).filter(r=>r.ref!==s.ref);
 return '<section class="cs-editor"><div class="cs-editor-head"><h3>'+CS_FORMATS[s.kind].label+'</h3>'+'<small data-cs-draft-status>'+(s.dirty?'Cambios sin guardar':s.id?'Guardado':'Borrador')+'</small>'+'</div>'+
 '<details class="cs-ai" '+(!s.id&&!s.dirty?'open':'')+'><summary>✦ '+(combined?'Generar base de la cápsula con IA':'Generar borrador con IA')+'</summary><div class="cs-ai-body"><label>Indicaciones adicionales (opcional)<textarea rows="2" maxlength="800" oninput="csBrief(this)" '+disabled+' placeholder="Ej. tono cercano, un ejemplo del trabajo diario">'+csEsc(s.brief)+'</textarea></label><button type="button" class="secondary cs-small" onclick="csGenerate()" '+disabled+'>'+(s.busy?'Generando…':'Generar propuesta')+'</button></div></details>'+
 (s.proposal?'<div class="cs-proposal"><strong>Propuesta de IA</strong>'+csProposalHTML(s.kind,s.proposal)+'<div class="cs-buttons"><button type="button" class="secondary cs-small" onclick="csUseProposal()">Usar como borrador</button><button type="button" class="secondary cs-small" onclick="csDiscardProposal()">Descartar</button></div></div>':'')+
 csField('Título','title',d.title,null,0,150,disabled)+csField('Objetivo o descripción','summary',d.summary,null,2,450,disabled)+(s.kind==='video'?(typeof vlEditor==='function'?vlEditor(s):'')+csMediaEditor(s):'')+
 '<div class="cs-editor-head"><strong>'+(quiz?'Preguntas':'Contenido')+'</strong><button type="button" class="secondary cs-small" onclick="csAdd()" '+(blocks.length>=8?'disabled':disabled)+'>＋ '+(quiz?'Pregunta':'Bloque')+'</button></div>'+list+(combined?'<div class="cs-combined-question"><strong>Pregunta de comprobación</strong>'+csField('Pregunta','question',d.questions[0].question,0,2,350,disabled)+csField('Opciones (una por línea)','options',csList(d.questions[0].options).join('\n'),0,3,1010,disabled)+'<label>Opción correcta (número)<input type="number" min="1" max="5" value="'+(Number(d.questions[0].correctIndex)+1)+'" data-cs-field="correctIndex" data-cs-index="0" oninput="csInput(this)" '+disabled+'></label>'+csField('Retroalimentación','feedback',d.questions[0].feedback,0,2,350,disabled)+'</div>':'')+
 '<div class="cs-buttons"><button type="button" class="secondary cs-small" onclick="csPreview()" '+disabled+'>Vista previa</button><button type="button" class="primary cs-small" onclick="csSave()" '+disabled+'>Guardar recurso</button>'+(s.id?'<button type="button" class="secondary cs-small cs-danger" onclick="csDelete()" '+disabled+'>Eliminar</button>':'')+'</div>'+
 (s.id&&!s.dirty&&row&&typeof lrOpenFromStudio==='function'?'<div class="cs-route-link"><span>Recurso listo para activar</span><button type="button" class="secondary cs-small" onclick="lrOpenFromStudio('+row.index+')">Usar en ruta de aprendizaje ↗</button></div>':'')+
 (s.id&&dest.length?'<details class="cs-reuse"><summary>Reutilizar recurso guardado</summary><label>Acción de destino<select id="cs-reuse-action">'+dest.map(r=>'<option value="'+r.index+'">'+csEsc(r.action.name)+'</option>').join('')+'</select></label><button type="button" class="secondary cs-small" onclick="csReuse()" '+disabled+'>Guardar copia</button></details>':'')+'</section>';
}
function csProposalHTML(kind,d){
 return '<p>'+csEsc(d.title)+'</p><small>'+csEsc(d.summary)+'</small><ol>'+ (kind==='quiz'?d.questions.map(r=>'<li>'+csEsc(r.question)+'</li>'):d.sections.map(r=>'<li><details><summary>'+csEsc(r.heading)+'</summary><p>'+csEsc(r.body)+'</p>'+(r.narration?'<small>'+csEsc(r.narration)+'</small>':'')+'</details></li>')).join('')+'</ol>';
}
function csPreviewHTML(kind,d,s){
 if(!d||!s.preview)return '';
 if(kind==='video'&&d.learningVideo)return vlStudioPreview(d);
 let body='';
 if(kind==='quiz'||kind==='capsuleQuiz'){
  const answered=Object.keys(s.answers).length,correct=d.questions.reduce((n,q,i)=>n+(s.answers[i]===q.correctIndex?1:0),0);
  body=(kind==='capsuleQuiz'?d.sections.map(r=>'<article class="cs-reading"><strong>'+csEsc(r.heading)+'</strong><p>'+csEsc(r.body)+'</p></article>').join('')+'<h4>Comprueba lo aprendido</h4>':'')+'<div class="cs-quiz-score">'+answered+'/'+d.questions.length+' respondidas'+(answered===d.questions.length?' · '+correct+'/'+d.questions.length+' correctas':'')+'</div>'+d.questions.map((q,i)=>'<article class="cs-question"><strong>'+csEsc(q.question)+'</strong>'+q.options.map((v,j)=>'<button type="button" class="secondary cs-answer '+(s.answers[i]===j?(j===q.correctIndex?'cs-correct':'cs-wrong'):'')+'" aria-pressed="'+(s.answers[i]===j)+'" onclick="csAnswer('+i+','+j+')">'+csEsc(v)+'</button>').join('')+(s.answers[i]!==undefined?'<p>'+csEsc(q.feedback)+'</p>':'')+'</article>').join('');
 }else if(kind==='video'){
  const i=Math.min(s.slide,d.sections.length-1),r=d.sections[i];
  body='<div class="cs-slide'+(csProduction(d).avatar?' cs-slide-avatar':'')+'"><div class="cs-slide-copy"><small>'+csEsc(d.title)+'</small><strong>'+csEsc(r.heading)+'</strong><p>'+csEsc(r.body)+'</p></div>'+csMediaPreview(d)+'<span class="cs-slide-brand">✣ HACERLO</span></div><div class="cs-slide-nav"><button type="button" class="secondary cs-small" onclick="csSlide(-1)" '+(!i?'disabled':'')+'>‹</button><small>'+String(i+1)+' / '+d.sections.length+'</small><button type="button" class="secondary cs-small" onclick="csSlide(1)" '+(i===d.sections.length-1?'disabled':'')+'>›</button></div>'+(r.narration?'<p class="cs-note">Locución: '+csEsc(r.narration)+'</p>':'')+csMediaAudioPreview(d);
 }else if(kind==='infographic'){
  body='<div class="cs-infographic"><h3>'+csEsc(d.title)+'</h3><p>'+csEsc(d.summary)+'</p>'+d.sections.map(r=>'<article><strong>'+csEsc(r.heading)+'</strong><p>'+csEsc(r.body)+'</p></article>').join('')+'</div>';
 }else{
  body=d.sections.map(r=>'<article class="cs-reading"><strong>'+csEsc(r.heading)+'</strong><p>'+csEsc(r.body)+'</p></article>').join('');
 }
 const tools='<div class="cs-buttons"><button type="button" class="secondary cs-small" onclick="csShareResource()" '+(kind==='video'?'data-cs-share-video '+(csVideoJob?'disabled':''):'')+'>'+(kind==='video'?'Compartir video':'Compartir')+'</button><button type="button" class="secondary cs-small" onclick="csDownloadHTML()">Descargar HTML</button>'+
 (kind==='podcast'?'<button type="button" class="secondary cs-small" onclick="csListen()">▷ Escuchar</button><button type="button" class="secondary cs-small" onclick="csStopMedia()">■ Detener</button>':'')+
 (kind==='infographic'?'<button type="button" class="secondary cs-small" onclick="csDownloadPNG()">Descargar PNG</button>':'')+
 (kind==='video'?'<button type="button" class="secondary cs-small" data-cs-export-video onclick="csExportVideo()" '+(csVideoJob?'disabled':'')+'>'+csVideoExportLabel(d)+'</button><button type="button" class="secondary cs-small" data-cs-cancel-video onclick="csCancelVideo()" '+(!csVideoJob?'hidden':'')+'>Cancelar exportación</button>':'')+'</div>';
 return '<div class="cs-preview-head"><h3>'+csEsc(d.title)+'</h3><small>'+csEsc(d.summary)+'</small></div>'+body+tools+(kind==='podcast'?'<p class="cs-note">Lectura con la voz disponible en el navegador. No genera un archivo MP3.</p>':kind==='video'?'<p class="cs-note">La exportación incorpora el avatar y la pista seleccionados. '+(csProduction(d).voice==='avatar'?'Se conserva la voz y la sincronización que trae el clip.':'Una imagen fija tiene animación básica, no mueve los labios. La voz del navegador es solo para escuchar el guion; para exportar con voz, importa un audio o un avatar hablando.')+' El formato depende del navegador.</p>':['quiz','capsuleQuiz'].includes(kind)?'<p class="cs-note">Práctica local. Las respuestas no se guardan como resultados de la iniciativa.</p>':'');
}
function csProduce(kind){
 const x=current(),s=csGet(x),row=csRow(x,s);
 if(s.kind===kind&&s.draft){csPreview();return;}
 const saved=csResources(row?.action).filter(r=>r.kind===kind).at(-1);
 if(saved)csLoad(saved.id);else csNew(kind);
}
function csTile(kind,desc){const f=CS_FORMATS[kind];return '<button type="button" class="cs-tile" onclick="'+(desc?'csProduce':'csNew')+'(\''+kind+'\')"><span class="cs-tile-symbol" aria-hidden="true">'+f.icon+'</span><strong>'+f.label+'</strong><small>'+csEsc(desc||f.desc)+'</small><span class="cs-tile-arrow" aria-hidden="true">↗</span></button>';}
function csPhasesHTML(s){
 const phases=[['✎','Crear','Guiones y recursos'],['▷','Producir','Audio, video e infografía'],['◎','Practicar','Evaluaciones y simulaciones']];
 return '<div class="cs-phases" role="group" aria-label="Fases del estudio">'+phases.map((p,i)=>'<button type="button" class="'+(s.phase===i+1?'is-active':'')+'" aria-pressed="'+(s.phase===i+1)+'" onclick="csPhase('+(i+1)+')" '+(s.busy?'disabled':'')+'><span class="cs-phase-title"><span class="cs-phase-icon" aria-hidden="true">'+p[0]+'</span><strong>'+p[1]+'</strong></span><small>'+p[2]+'</small></button>').join('')+'</div>';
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
function csInstructionPanel(x,a,index){
 const plan=csInstructionPlan(x,a);if(!plan.objective&&!plan.steps.length)return '';
 const total=plan.steps.reduce((n,v)=>n+(Number(v.minutes)>0?Number(v.minutes):0),0);
 return '<details class="cs-instruction-context"><summary><span><strong>Diseño instruccional de origen</strong><small>'+plan.steps.length+' pasos'+(total?' · '+total+' min':'')+'</small></span><span>⌄</span></summary><div class="cs-instruction-body">'+(plan.objective?'<div class="cs-instruction-objective"><small>Objetivo de aprendizaje</small><p>'+csEsc(plan.objective)+'</p></div>':'')+
 plan.steps.map((v,i)=>'<article class="cs-instruction-row"><div><strong>'+csEsc(v.title||'Paso '+(i+1))+'</strong>'+(v.minutes?'<small>'+csEsc(v.minutes)+' min</small>':'')+(v.activity?'<p>'+csEsc(v.activity)+'</p>':'')+(v.resources?'<small>Recursos previstos: '+csEsc(v.resources)+'</small>':'')+'</div><div class="cs-instruction-actions"><button type="button" class="secondary cs-small" onclick="csFromInstruction('+i+',\'capsule\')">Crear cápsula</button><button type="button" class="secondary cs-small" onclick="csFromInstruction('+i+',\'capsuleQuiz\')">Con pregunta</button></div></article>').join('')+
 '<button class="secondary cs-small" type="button" onclick="go(\'Diseño del aprendizaje\')">Ver diseño de aprendizaje ↗</button></div></details>';
}
function csFromInstruction(index,kind){
 const x=current(),s=csGet(x),row=csRow(x,s),plan=csInstructionPlan(x,row?.action),step=plan.steps[index];
 if(!step||!['capsule','capsuleQuiz'].includes(kind)||csNew(kind)!==true)return;
 const d=csGet(x);d.draft.title=csClip(step.title||row.action.name,150);d.draft.summary=csClip(plan.objective,450);
 d.brief=csClip([step.activity,step.resources&&'Recursos previstos: '+step.resources].filter(Boolean).join('\n'),800);
 d.dirty=true;d.notice='Borrador preparado desde el paso del diseño. Completa el material y guárdalo.';csRefresh();
}

function csStudio(x){
 const s=csGet(x),rows=csRows(x),row=csRow(x,s);
 if(s.routesOpen&&typeof lrRender==='function')return lrRender(x);
 if(s.preview&&s.kind==='video'&&typeof queueMicrotask==='function'){queueMicrotask(csMediaMount);if(typeof vlPreviewMount==='function')queueMicrotask(vlPreviewMount);}
 if(!row)return '<section class="panel cs-studio"><h2>Estudio de contenidos</h2>'+csPhasesHTML(s)+(s.simulationOpen?csSimulationPanel(x):s.phase===3?'<div class="cs-tiles"><button type="button" class="cs-tile" onclick="csSimulation()"><span class="cs-tile-symbol">◌</span><strong>Simulación con IA</strong><small>Configura una práctica de conocimiento o comportamiento</small><span class="cs-tile-arrow">↗</span></button></div><p class="cs-note">Crea una acción para vincular evaluaciones y recursos.</p>':'<p>Crea una acción en el plan de cambio para vincular tus recursos.</p><button class="secondary" onclick="go(\'Intervenciones\')">Ver plan de cambio</button>')+'</section>';
 const a=row.action,resources=csResources(a),aud=typeof ddAudienceTarget==='function'?ddAudienceTarget(x,a)?.name:'',topic=a.learningDesign?.topic||a.communicationDesign?.topic||'',beh=typeof ddBehavior==='function'&&typeof ddBehaviorIds==='function'?ddBehavior(x,ddBehaviorIds(a))?.name:'';
 let tiles=s.phase===1?['capsule','capsuleQuiz','podcast','video','infographic','guide','quiz'].map(k=>csTile(k)).join(''):
  s.phase===2?csTile('podcast','Escuchar guion con voz del navegador')+csTile('video','Avatar, locución y exportación de video')+csTile('infographic','Descargar gráfico PNG'):'<button type="button" class="cs-tile" onclick="csNew(\'quiz\')"><span class="cs-tile-symbol">✓</span><strong>Evaluación interactiva</strong><small>Preguntas y retroalimentación</small><span class="cs-tile-arrow">↗</span></button><button type="button" class="cs-tile" onclick="csSimulation()"><span class="cs-tile-symbol">◌</span><strong>Simulación con IA</strong><small>Practica conocimientos y comportamientos</small><span class="cs-tile-arrow">›</span></button>';
 const limitations=s.phase===2?'<div class="cs-limits"><span>Producción multimedia avanzada</span><small>La voz neuronal y el avatar con sincronización labial requieren un proveedor adicional para cada capacidad. El MP3 exportable desde texto para podcasts sigue pendiente. Los archivos importados o grabados se pueden producir aquí sin contratar modelos.</small></div>':'';
 const header='<section class="cs-studio"><header class="cs-header"><div><h2>Estudio de contenidos</h2><p>Produce los recursos del diseño instruccional y úsalos en tus rutas.</p></div><label>Acción de origen<select '+(s.busy||s.simulationOpen?'disabled':'')+' onchange="csSelectAction(this.value)">'+rows.map(r=>'<option value="'+r.index+'" '+(r.ref===s.ref?'selected':'')+'>'+csEsc(r.action.name||'Acción sin nombre')+'</option>').join('')+'</select></label></header>'+
 '<div class="cs-context">'+(aud?'<span>'+csEsc(aud)+'</span>':'')+(topic?'<span>'+csEsc(topic)+'</span>':'')+(beh?'<span>'+csEsc(beh)+'</span>':'')+'<span>'+resources.length+' '+(resources.length===1?'recurso':'recursos')+'</span></div>'+csPhasesHTML(s);
 if(s.simulationOpen)return header+csSimulationPanel(x)+'</section>';
 return header+csInstructionPanel(x,a,row.index)+'<div class="cs-tiles">'+tiles+'</div>'+limitations+
 '<details class="cs-library" '+(resources.length?'open':'')+'><summary>Recursos de la acción <small>'+resources.length+'</small></summary>'+(resources.length?'<div class="cs-library-list">'+resources.map(r=>'<button type="button" class="secondary cs-resource '+(r.id===s.id?'is-active':'')+'" data-cs-id="'+csEsc(r.id)+'" onclick="csLoad(this.dataset.csId)" '+(s.busy?'disabled':'')+'><span>'+CS_FORMATS[r.kind].icon+'</span><div><strong>'+csEsc(r.content.title)+'</strong><small>'+CS_FORMATS[r.kind].label+'</small></div><span>›</span></button>').join('')+'</div>':'<p class="cs-note">No hay recursos guardados.</p>')+'</details>'+
 '<p data-cs-notice class="cs-notice" role="status">'+csEsc(s.notice)+'</p>'+
 (s.draft?'<div class="cs-workspace">'+csEditor(s)+'<section class="cs-preview" data-cs-preview>'+(s.preview?csPreviewHTML(s.kind,s.draft,s):'<div class="cs-preview-empty"><span aria-hidden="true">◇</span><p>Completa el recurso y abre la vista previa.</p></div>')+'</section></div>':'')+'</section>';
}
function csSimulation(){
 const x=current(),s=csGet(x),row=csRow(x,s);if(s.busy)return;
 if(typeof labAdaptiveGet!=='function'){csNotice('El módulo de simulación no está disponible.');return;}
 const v=labAdaptiveGet(x),a=row?.action;
 if(!v.scenario&&!v.busy&&a){const scope=typeof ddSessionScope==='function'?ddSessionScope(x,a):a;const beh=typeof ddBehaviorIds==='function'?ddBehaviorIds(scope):csList(a.behaviorIds);const aud=typeof ddRecordAudienceIds==='function'?ddRecordAudienceIds(x,scope):csList(a.audienceIds);Object.assign(v,{mode:'design',behavior:beh[0]||'',behaviorIds:beh,audienceIds:aud,training:'learning',topic:csClip(a.learningDesign?.topic||a.name,600)});}
 else if((v.scenario||v.busy)&&!confirm('Ya tienes una simulación en curso. ¿Abrirla sin reemplazarla?'))return;
 csResumeSimulation(x);csRefresh();
 document.querySelector('.cs-simulation')?.scrollIntoView?.({block:'nearest',behavior:'smooth'});
}
function csOpenSimulationForAction(index){
 if(csOpen(index)!==true)return false;
 csSimulation();return true;
}

function csFilename(d,ext){return (d.title.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-zA-Z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,70)||'recurso-hacerlo')+'.'+ext;}
function csDownload(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);}
function csHTML(kind,d){
 const body=(kind==='capsuleQuiz'?d.sections.map(r=>'<section><h2>'+csEsc(r.heading)+'</h2><p>'+csEsc(r.body)+'</p></section>').join(''):'')+(['quiz','capsuleQuiz'].includes(kind)?d.questions.map(q=>'<section><h2>'+csEsc(q.question)+'</h2><ul>'+q.options.map(o=>'<li>'+csEsc(o)+'</li>').join('')+'</ul><details><summary>Ver respuesta y explicación</summary><p><b>'+csEsc(q.options[q.correctIndex])+'</b></p><p>'+csEsc(q.feedback)+'</p></details></section>').join(''):d.sections.map(r=>'<section><h2>'+csEsc(r.heading)+'</h2><p>'+csEsc(r.body)+'</p>'+(r.narration?'<p><i>Locución sugerida:</i> '+csEsc(r.narration)+'</p>':'')+'</section>').join(''));
 return '<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+csEsc(d.title)+'</title><style>body{font:17px/1.6 system-ui,sans-serif;max-width:860px;margin:auto;padding:32px;color:#18343c;background:#f2f7f7}h1{font-size:2rem;line-height:1.2}section{border-left:4px solid #168f88;background:#fff;padding:18px 24px;border-radius:10px;margin:14px 0}h2{font-size:1.2rem;margin:0 0 10px}p{white-space:pre-wrap}summary{cursor:pointer;color:#137a73}footer{margin-top:26px;font-size:12px;color:#48666d}@media print{body{background:#fff}section{break-inside:avoid}}</style></head><body><h1>'+csEsc(d.title)+'</h1><p>'+csEsc(d.summary)+'</p>'+body+'<footer>HACERLO · Recurso de '+csEsc(CS_FORMATS[kind].label)+'</footer></body></html>';
}
function csCurrentContent(){const s=csGet(current());return {s,d:csNormalize(s.kind,s.draft)};}
function csRememberExport(s,d,blob,name){
 if(csUI===s)s.sharedExport={ref:s.ref,kind:s.kind,content:JSON.stringify(d),blob,name};
}
function csMatchingExport(s,d){const last=s.sharedExport;return last&&last.ref===s.ref&&last.kind===s.kind&&last.content===JSON.stringify(d)?last:null;}
function csOpenVideoShare(s,d){
 const last=csMatchingExport(s,d);if(!last||!last.blob?.size||!/^video\//.test(last.blob.type))throw Error('Primero genera el archivo de video.');
 const file=new File([last.blob],last.name,{type:last.blob.type});
 acShareOpen({title:d.title,body:'',file,mode:'video',note:csVideoHasAudio(csProduction(d))?'Video generado con la pista de audio seleccionada.':'Video generado sin audio.'});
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
  acShareOpen({title:d.title,body,file,note});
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

