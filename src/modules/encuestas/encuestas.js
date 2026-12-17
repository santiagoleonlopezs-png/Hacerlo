/* HACERLO V2.4 · Encuestas y experiencias · scripts clásicos compatibles. */
let eeQuickState=null,eePickerOpen=false;
let eeSelected=null,eeTab='diseño',eeFilter={wave:'',audienceId:''},eeImport=null;
let eeDesignOpen='';
function eeSurvey(){return EE.init(current()).find(s=>s.id===eeSelected);}
function eeMsg(message,error=false){const el=$('ee-message');if(el){el.textContent=message;el.setAttribute('role',error?'alert':'status');}else alert(message);}
let eeSaveNotice={surveyId:'',message:'',status:''},eeSaveNoticeToken=0;
function eeSaveFeedback(message,status='saving',surveyId=''){
 // El guardado exitoso es interno; solo los errores requieren atención.
 const showError=status==='error',showInline=showError||!!message;
 eeSaveNotice=showInline?{surveyId,message,status}:{surveyId:'',message:'',status:''};
 for(const id of ['ee-save-feedback','ee-save-toolbar']){
  const el=document.getElementById(id);
  if(el){el.textContent=showInline?message:'';el.dataset.status=showInline?status:'';}
 }
 let toast=document.getElementById('ee-save-toast');
 if(!showError){
  if(toast){toast.textContent='';toast.hidden=true;}
  return;
 }
 if(!toast){
  toast=document.createElement('div');toast.id='ee-save-toast';
  toast.setAttribute('role','alert');toast.setAttribute('aria-live','assertive');
  document.body.append(toast);
 }
 toast.textContent=message;toast.dataset.status='error';toast.hidden=false;
}
async function eeVerifySave(kind='Encuesta',surveyId=eeSurvey()?.id){
 const token=++eeSaveNoticeToken;
 const revision=typeof cloudSaveVersion==='number'?cloudSaveVersion:0;
 eeSaveFeedback(kind==='Diseño'?'Guardando diseño…':'','saving',surveyId);
 if(typeof confirmCloudSave!=='function'){
  eeSaveFeedback('No se pudo comprobar el guardado. Revisa la conexión.','error',surveyId);
  return false;
 }
 let result;try{result=await confirmCloudSave(revision);}catch(err){result={ok:false,message:err.message};}
 if(token!==eeSaveNoticeToken)return !!result.ok;
 if(result.ok){
  eeSaveFeedback(kind==='Diseño'?'Diseño guardado correctamente.':'','success',surveyId);
  return true;
 }
 eeSaveFeedback(result.message||'No se pudo confirmar el guardado. Revisa la conexión e inténtalo nuevamente.','error',surveyId);
 return false;
}
function eeDownload(name,text,type='text/plain'){const url=URL.createObjectURL(new Blob([text],{type})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function eeOpen(id){eePickerOpen=false;eeSelected=id;eeTab='diseño';eeDesignOpen='';eeFilter={wave:'',audienceId:''};eeImport=null;render();}
function eeDesignToggled(key,element){if(element?.open)eeDesignOpen=key;}
function eeSetTab(tab){if(tab==='diseño'&&eeTab!=='diseño')eeDesignOpen='';eeTab=tab;eeImport=null;render();if(tab==='resultados')eePull(true);}
function eeCreate(e){e.preventDefault();const f=new FormData(e.target),s=EE.create(f.get('kind'),f.get('title').trim());if(!s.title)return;EE.init(current()).push(s);eeSelected=s.id;eePickerOpen=false;eeDesignOpen='';save();render();void eeVerifySave('Encuesta',s.id);}
function eeIsPriority(s){return !!s&&s.instrumentKey==='priority-impact-effort';}
function eeHasUnfinishedChoices(s){return (s.questions||[]).some(q=>q.type==='choice'&&(q.missingChoiceOptions||!Array.isArray(q.options)||q.options.some(v=>/^Completar opción\b/i.test(v))));}
function eeCreatePriority(){
 if(typeof prioritySurveys!=='function'||typeof priorityEnsureSurvey!=='function')return eeMsg('El instrumento de priorización no está disponible.',true);
 const x=current();if(!x)return;
 const existing=prioritySurveys(x).sort((a,b)=>Number(b.version||1)-Number(a.version||1))[0];
 const survey=existing||priorityEnsureSurvey(x);
 if(!survey)return eeMsg('No se pudo crear el instrumento.',true);
 eeSelected=survey.id;eePickerOpen=false;eeTab='diseño';eeDesignOpen='';eeFilter={wave:'',audienceId:''};
 save();render();eeMsg(existing?'Instrumento de priorización abierto.':'Plantilla de priorización creada. Puedes editarla antes de activarla.');
}
function eeOptions(values,selected){return values.map(v=>`<option value="${safe(v)}" ${v===selected?'selected':''}>${safe(v)}</option>`).join('');}
function eeAudienceOptions(x,selected=''){return '<option value="">Todas / sin segmentar</option>'+(x.audiences||[]).map(a=>`<option value="${safe(a.id)}" ${String(a.id)===String(selected)?'selected':''}>${safe(a.name)}</option>`).join('');}
function eeHasResponseAudiences(s){return (s?.responses||[]).some(r=>r.audienceId);}
function eeResultAudienceOptions(x,s){
 const identifiers=new Set((s?.responses||[]).map(r=>String(r.audienceId||'')).filter(Boolean));
 const matches=(x?.audiences||[]).filter(a=>identifiers.has(String(a.id)));
 return '<option value="">Todas las respuestas</option>'+matches.map(a=>'<option value="'+safe(a.id)+'"'+(String(a.id)===String(eeFilter.audienceId)?' selected':'')+'>'+safe(a.name)+'</option>').join('');
}

function eePage(x){
 const surveys=EE.init(x);
 if(!surveys.some(s=>s.id===eeSelected))eeSelected=surveys[0]?.id||null;
 const s=eeSurvey();
 const managerOpen=eePickerOpen||!s;
 const options=surveys.map(z=>'<option value="'+safe(z.id)+'"'+(z.id===s?.id?' selected':'')+'>'+
   safe(z.title)+(Number(z.version)>1?' · v'+z.version:'')+'</option>').join('');
 const selector='<section class="panel ee-instrument-toolbar">'+
   '<div class="ee-toolbar-row">'+
     '<label class="ee-toolbar-picker" for="ee-instrument-select"><span>Instrumento seleccionado</span>'+
       '<select id="ee-instrument-select" onchange="eeOpen(this.value)" '+(!surveys.length?'disabled ':'')+'>'+
       (surveys.length?options:'<option value="">Sin instrumentos todavía</option>')+'</select></label>'+
     (s?'<label class="ee-toolbar-kind"><span>Categoría</span><select aria-label="Cambiar categoría de la encuesta" onchange="eeUpdateSurveyKind(this)" '+(eeIsPriority(s)?'disabled title="El instrumento de priorización conserva su tipo"':'')+'>'+eeOptions(['SENTIR','NPS','CNPS','Conocimiento','Libre'],s.kind)+'</select></label>':'')+
     (s?'<div class="ee-toolbar-status"><small>'+(Number(s.version)>1?'Versión '+s.version+' · ':'')+safe(s.status)+'</small>'+
          '<strong>'+s.responses.length+' respuestas</strong><span id="ee-save-toolbar" class="ee-save-inline" role="status" data-status="'+safe(eeSaveNotice.surveyId===s.id?eeSaveNotice.status:'')+'">'+safe(eeSaveNotice.surveyId===s.id?eeSaveNotice.message:'')+'</span></div>':'')+
     '<button class="secondary ee-manage-button" type="button" aria-controls="ee-instrument-manager" aria-expanded="'+managerOpen+'" onclick="eeTogglePicker()">'+
       (managerOpen?'Ocultar creación':'＋ Crear o importar')+'</button>'+
   '</div>'+
   (managerOpen?'<div id="ee-instrument-manager" class="ee-manager-grid">'+
      '<div class="ee-manager-option"><h3>Cargar desde Excel</h3><p class="muted">Crea un instrumento desde un archivo de preguntas y respuestas.</p>'+
        '<label>Selecciona un archivo XLSX o CSV<input type="file" accept=".xlsx,.csv" onchange="eeQuickRead(this)"></label></div>'+
      '<div class="ee-manager-option"><h3>Nuevo instrumento manual</h3>'+
        '<form onsubmit="eeCreate(event)"><div class="ee-manager-inputs"><label>Tipo<select name="kind">'+
          eeOptions(['SENTIR','NPS','CNPS','Conocimiento','Libre'],'SENTIR')+'</select></label>'+
          '<label>Nombre<input name="title" required maxlength="160" placeholder="Ej. Experiencia inicial"></label></div>'+
          '<button class="primary" type="submit">Crear instrumento</button></form></div>'+
      '<div class="ee-manager-option"><h3>Plantilla · Impacto y esfuerzo</h3><p class="muted">Cuatro preguntas con anclajes descriptivos. Puedes personalizarla, distribuirla o utilizarla desde Iniciativas.</p><button class="secondary" type="button" onclick="eeCreatePriority()">'+((x.surveys||[]).some(z=>eeIsPriority(z))?'Abrir instrumento':'Instalar instrumento')+'</button></div>'+
      (x.surveyTrash?.length?'<div class="ee-manager-trash">'+eeTrashPanel(x)+'</div>':'')+
     '</div>':'')+
   '</section>';
 const active=s?'<section class="panel ee-active-toolbar">'+
   '<div class="ee-active-row"><div class="ee-current-instrument">'+
     '<span class="ee-current-label">Gestiona el diseño y los resultados del instrumento seleccionado</span></div>'+
     '<details class="ee-instrument-options"><summary>Opciones del instrumento</summary>'+
       '<div class="ee-options-content"><div class="ee-options-actions">'+
         '<button class="secondary" type="button" onclick="eeClone()">Duplicar / nueva versión</button>'+ 
         (typeof cpFromSurvey==='function'&&typeof cpSurveys==='function'&&cpSurveys(x).some(v=>v.id===s.id)?'<button class="secondary" type="button" onclick="cpFromSurvey()">Vincular al Pulso del cambio ↗</button>':'')+
          (!eeIsPriority(s)?'<button class="primary" type="button" onclick="eeChainCreateNext()">＋ Crear siguiente medición vinculada</button>':'')+ 
          (s.kind==='CNPS'&&!(s.questions||[]).some(q=>q.id==='voces_01')?'<button class="secondary" type="button" onclick="eeRestoreCnpsBank()">Cargar plantilla CNPS (10 preguntas)</button>':'')+
         '<button class="secondary" type="button" onclick="eeDeleteSurvey()">Eliminar encuesta</button>'+
       '</div>'+eeMomentEditor(s)+eeImportHistory(s)+eeQuestionEditHistory(s)+
       '<details><summary>Cambiar nombre</summary><form onsubmit="eeRenameSurvey(event)">'+
         '<label>Nombre<input name="title" value="'+safe(s.title)+'" required maxlength="160"></label>'+
         '<button class="primary" type="submit">Guardar nombre</button></form></details>'+
       '</div></details></div>'+
   '<div class="flex ee-tabs" role="group" aria-label="Secciones del instrumento">'+
      ['diseño','responder','importar','resultados','compartir'].map(t=>
       '<button class="secondary '+(eeTab===t?'active':'')+'" type="button" onclick="eeSetTab(&quot;'+t+'&quot;)">'+
       t[0].toUpperCase()+t.slice(1)+'</button>').join('')+
   '</div></section>'+
   (eeTab==='diseño'?'<div class="ee-design-workspace">'+
      '<details class="ee-design-section" name="ee-design-section" ontoggle="eeDesignToggled(\'questions\',this)" '+(eeDesignOpen==='questions'?'open':'')+'><summary><span class="ee-design-stepno">01</span><span><strong>Preguntas y estructura</strong><small>Contenido del instrumento</small></span></summary>'+eeDesigner(x,s)+'</details>'+
      '<details class="ee-design-section" name="ee-design-section" ontoggle="eeDesignToggled(\'apply\',this)" '+(eeDesignOpen==='apply'?'open':'')+'><summary><span class="ee-design-stepno">02</span><span><strong>Aplicación del instrumento</strong><small>Fechas, ola, identidad y audiencias</small></span></summary>'+(typeof eeAppConfigPanel==='function'?eeAppConfigPanel(x,s):'')+eeCaptureControls(s)+'</details>'+
      '<details class="ee-design-section" name="ee-design-section" ontoggle="eeDesignToggled(\'advanced\',this)" '+(eeDesignOpen==='advanced'?'open':'')+'><summary><span class="ee-design-stepno">03</span><span><strong>Resultados en Inicio</strong><small>Indicadores que se muestran en la portada</small></span></summary><div class="ee-design-advanced">'+eeHomeSourcesPanel(x)+'</div></details>'+
     '</div>':
    eeTab==='responder'?eeResponsePanel(x,s):
    eeTab==='importar'?eeImportPanel(s):
    eeTab==='resultados'?(eeIsPriority(s)&&typeof prioritySurveyResults==='function'?prioritySurveyResults(x,s):'')+eeResultsAudienceScope(x,s)+eeResults(x,s):eeSharePanel(s)):
    '<section class="panel empty"><h2>Empieza con un instrumento</h2>'+
      '<p>Carga un archivo Excel o crea una encuesta SENTIR, NPS, CNPS, Conocimiento o Libre.</p></section>';
 return '<section class="panel ee-hero"><div class="hcx-module-heading">'+(typeof hcxModuleMark==='function'?hcxModuleMark('Encuestas y experiencias'):'')+
   '<div class="hcx-module-copy"><span class="hcx-eyebrow">RDAIM · RESULTADOS · DIAGNÓSTICO · '+safe(x.name)+'</span>'+
   '<h2>Encuestas y experiencias</h2>'+
   '</div>'+
   '</div>'+
   '<p id="ee-message" role="status"></p></section>'+
   diagModuleMenu('encuestas')+
   '<div class="ee-single-column">'+selector+(eeQuickState?eeQuickPanel():'')+active+'</div>';
}
function eeDesigner(x,s){const locked=s.status!=='draft'||s.responses.length>0;if(locked)return eeLockedDesigner(s);return `<section class="panel">${eeHasUnfinishedChoices(s)?'<p class="notice">Completa las alternativas de las preguntas 5 y 7 antes de activar o compartir el instrumento.</p>':''}<form onsubmit="eeSaveDesign(event)" oninput="eeClearDesignFeedback(this)"><fieldset ${locked?'disabled':''}><label>Nombre<input name="title" value="${safe(s.title)}" required maxlength="160" oninvalid="eeDesignInvalid(this)"></label><details class="ee-description-details"><summary>Descripción y contexto · opcional</summary><label>Descripción<textarea name="description">${safe(s.description)}</textarea></label></details><h3 id="ee-question-count">Banco de preguntas · ${s.questions.length}</h3><p class="muted">Los cambios se conservan al guardar el diseño.</p><div id="ee-questions">${s.questions.map((q,i)=>eeQuestionEditor(q,i)).join('')}</div><button type="button" class="secondary" onclick="eeAddQuestion()">+ Añadir pregunta</button><button class="primary" type="submit">Guardar diseño</button><span id="ee-save-feedback" class="ee-save-inline" role="status" data-status="${safe(eeSaveNotice.surveyId===s.id?eeSaveNotice.status:'')}">${safe(eeSaveNotice.surveyId===s.id?eeSaveNotice.message:'')}</span></fieldset></form></section>`;}
function eeQuestionFields(q,s,locked=false){
 const numeric=['scale','nps','cnps'].includes(q.type),choice=['choice','knowledge'].includes(q.type),scored=['text','choice'].includes(q.type),fixed=['nps','cnps'].includes(q.type);
 const show=visible=>visible?'':'hidden';
 const scoring=q.optionScoring||{},values=[...new Set([...(q.options||[]),...(scoring.options||[]).map(o=>o.option)])];
 const observed=[...new Set((s?.responses||[]).map(r=>r.answers?.[q.id]).filter(v=>v!==undefined&&v!==null&&v!=='').map(String))];
 const candidates=values.length?values:observed.length<=100?observed:[];
 const options=q.options?.length?q.options:locked&&observed.length<=100?observed:[];
 return `<label>Texto de la pregunta<textarea data-k="label" maxlength="2000" oninput="eeRefreshQuestionHeadings()">${safe(q.label)}</textarea></label>
 <div class="grid"><label>Tipo de pregunta<select data-k="type" onchange="eeUpdateQuestionFields(this.closest('[data-ee-question]'))">${eeQuestionTypes.map(([v,l])=>`<option value="${v}"${q.type===v?' selected':''}>${l}</option>`).join('')}</select></label><label>Dimensión<input data-k="dimension" value="${safe(q.dimension||'')}"></label></div>
 <div class="grid" data-ee-visible="numeric" ${show(numeric)}><label>Valor mínimo<input data-k="min" type="number" step="any" value="${q.min??0}" ${fixed?'readonly':''}></label><label>Valor máximo<input data-k="max" type="number" step="any" value="${q.max??10}" ${fixed?'readonly':''}></label></div>
 <label data-ee-visible="options" ${show(choice)}>Alternativas configuradas (una por línea)<textarea data-k="options">${safe(options.join('\n'))}</textarea></label>
 <label data-ee-visible="correct" ${show(q.type==='knowledge')}>Respuesta correcta<input data-k="correct" value="${safe(q.correct||'')}"></label>
 <label><input data-k="required" type="checkbox" ${q.required?'checked':''}> Pregunta obligatoria</label>
 <details class="ee-question-settings"><summary>⚙ Configuración de esta pregunta</summary>
 <div data-ee-visible="numeric" ${show(numeric)}><p class="muted">Personaliza el texto debajo de la escala. Si lo dejas vacío, se sugiere automáticamente.</p><div class="grid"><label>Etiqueta inferior<input data-k="minLabel" maxlength="120" placeholder="Ej. Nada satisfecho" value="${safe(q.minLabel||'')}"></label><label>Etiqueta superior<input data-k="maxLabel" maxlength="120" placeholder="Ej. Muy satisfecho" value="${safe(q.maxLabel||'')}"></label></div><label><input data-k="hideScaleLabels" type="checkbox" ${q.hideScaleLabels?'checked':''}> Ocultar etiquetas de la escala</label></div>
 <label data-ee-visible="reverse" ${show(q.type==='scale')}><input data-k="reverse" type="checkbox" ${q.reverse?'checked':''}> Invertir escala (un número alto significa mayor dificultad)</label>
 <div data-ee-visible="scoring" ${show(scored)}><label><input data-k="scoreEnabled" type="checkbox" ${scoring.enabled?'checked':''}> Asignar valores a las opciones de respuesta</label><div class="triple"><label>Mínimo<input data-k="scoreMin" type="number" step="any" value="${scoring.min??0}"></label><label>Máximo<input data-k="scoreMax" type="number" step="any" value="${scoring.max??10}"></label><label>Mejor resultado<select data-k="scoreDirection"><option value="higher"${scoring.direction!=='lower'?' selected':''}>Valor alto</option><option value="lower"${scoring.direction==='lower'?' selected':''}>Valor bajo</option></select></label></div><div data-ee-score-rows>${(candidates.length?candidates:['','']).map(o=>eeInlineScoreRow(o,scoring.options?.find(v=>v.option===o)?.value??'')).join('')}</div><button type="button" class="secondary" onclick="eeAddInlineScore(this)">+ Añadir opción</button><p class="muted">Los valores son internos y no se muestran a quienes responden.</p></div>
 <label>Identificador<input data-k="id" value="${safe(q.id)}" ${locked?'readonly':''}></label></details>`;
}
function eeInlineScoreRow(option='',value=''){return `<div class="grid" data-option-score><label>Opción<input data-option-text value="${safe(option)}" maxlength="5000"></label><label>Valor interno${value!==''?': '+safe(value):''}<input data-option-value type="number" step="any" value="${safe(value)}"></label><button type="button" class="secondary" onclick="this.closest('[data-option-score]').remove()">Quitar opción</button></div>`;}
function eeAddInlineScore(button){const el=document.createElement('div');el.innerHTML=eeInlineScoreRow();button.closest('[data-ee-question]').querySelector('[data-ee-score-rows]').append(el.firstElementChild);}
function eeReadQuestionCard(el,prior={}){
 const get=k=>el.querySelector('[data-k="'+k+'"]'),value=k=>get(k).value.trim(),checked=k=>get(k).checked;
 const q={...prior,id:value('id'),label:value('label'),type:value('type'),required:checked('required'),dimension:value('dimension'),reverse:false};
 if(!q.label||q.label.length>2000)throw Error('Escribe un texto de hasta 2000 caracteres.');
 const numeric=['scale','nps','cnps'].includes(q.type),choices=['choice','knowledge'].includes(q.type);
 if(numeric){q.min=q.type==='scale'?Number(value('min')):0;q.max=q.type==='scale'?Number(value('max')):10;if(q.type==='scale'&&(!value('min')||!value('max')))throw Error('Completa el mínimo y el máximo.');q.reverse=q.type==='scale'&&checked('reverse');for(const key of ['minLabel','maxLabel']){if(value(key))q[key]=value(key);else delete q[key];}if(checked('hideScaleLabels'))q.hideScaleLabels=true;else delete q.hideScaleLabels;}
 else for(const key of ['min','max','minLabel','maxLabel','hideScaleLabels'])delete q[key];
 if(choices){q.options=value('options').split('\n').map(v=>v.trim()).filter(Boolean);if(q.type==='knowledge')q.correct=value('correct');else delete q.correct;}else{delete q.options;delete q.correct;}
 if(!choices||!q.options?.some(v=>/^Completar opción\b/i.test(v)))delete q.missingChoiceOptions;
 if(q.type!=='choice')delete q.priorityRandomized;
 if(['text','choice'].includes(q.type)&&checked('scoreEnabled')){
 const options=[...el.querySelectorAll('[data-option-score]')].flatMap(row=>{const option=row.querySelector('[data-option-text]').value.trim(),raw=row.querySelector('[data-option-value]').value.trim();if(!raw)return [];if(!option)throw Error('Escribe el texto de cada opción con valor.');return [{option,value:Number(raw)}];});
 if(!value('scoreMin')||!value('scoreMax'))throw Error('Completa la escala de valores por opción.');
 q.optionScoring={enabled:true,min:Number(value('scoreMin')),max:Number(value('scoreMax')),direction:value('scoreDirection'),options};
 }else if(prior.optionScoring&&['text','choice'].includes(q.type))q.optionScoring={...prior.optionScoring,enabled:false};else delete q.optionScoring;
 EE.validateQuestions([q]);return q;
}
function eeQuestionEditor(q,i){return `<details class="ee-question ee-question-fold" name="ee-question-editor" data-ee-question ontoggle="eeQuestionToggled(this)"><summary><strong>${String(i+1).padStart(2,'0')} · ${safe(String(q.label||'').trim()||'Pregunta sin título')}</strong><span>Editar</span></summary><div class="ee-question-fields">${eeQuestionFields(q,null)}</div><div class="ee-q-actions"><button class="secondary" type="button" onclick="this.closest('[data-ee-question]').remove();eeRefreshQuestionHeadings()">Quitar pregunta</button></div></details>`;}
function eeRefreshQuestionHeadings(){
 const container=document.getElementById("ee-questions");if(!container)return;
 const questions=container.querySelectorAll("details[data-ee-question]");
 questions.forEach((question,i)=>{const heading=question.querySelector(":scope > summary strong");const label=question.querySelector('[data-k="label"]')?.value.trim();if(heading)heading.textContent=String(i+1).padStart(2,"0")+" · "+(label||"Pregunta sin título");});
 const count=document.getElementById("ee-question-count");if(count)count.textContent="Banco de preguntas · "+questions.length;
}
function eeQuestionToggled(question){
 if(!question)return;
 const action=question.querySelector(':scope > summary span');if(action)action.textContent=question.open?'Cerrar':question.classList.contains('ee-locked-question')?'Ver detalle':'Editar';
 if(!question.open)return;
 const container=question.closest('#ee-questions');if(!container)return;
 container.querySelectorAll('details[data-ee-question]').forEach(other=>{if(other!==question)other.open=false;});
}
function eeUpdateQuestionFields(question){
 if(!question)return;
 const type=question.querySelector('[data-k="type"]')?.value;
 const show=(field,visible)=>{question.querySelectorAll('[data-ee-visible="'+field+'"]').forEach(el=>{el.hidden=!visible;});};
 const numeric=['scale','nps','cnps'].includes(type);
 show('numeric',numeric);
 show('options',['choice','knowledge'].includes(type));
 show('correct',type==='knowledge');
 show('reverse',type==='scale');
 show('scoring',['text','choice'].includes(type));
 const fixed=['nps','cnps'].includes(type);for(const k of ['min','max']){const input=question.querySelector('[data-k="'+k+'"]');if(input)input.readOnly=fixed;}
 const reverse=question.querySelector('[data-k="reverse"]');
 if(reverse&&type!=='scale')reverse.checked=false;
 const caption=question.querySelector('[data-ee-settings-summary]');
 if(caption)caption.textContent=numeric?'Identificador y escala · opcional':'Identificador · opcional';
 if(type==='nps'||type==='cnps'){
   const min=question.querySelector('[data-k="min"]'),max=question.querySelector('[data-k="max"]');
   if(min)min.value=0;
   if(max)max.value=10;
 }
}
function eeAddQuestion(){const s=eeSurvey();if(s.status!=='draft')return;const el=document.createElement('div');el.innerHTML=eeQuestionEditor({id:'q_'+EE.uid().replaceAll('-','').slice(0,8),label:'',type:'text'},document.querySelectorAll('[data-ee-question]').length);$('ee-questions').querySelectorAll('details[data-ee-question]').forEach(other=>{other.open=false;});$('ee-questions').append(el.firstElementChild);el.firstElementChild.open=true;eeRefreshQuestionHeadings();}
function eeClearDesignFeedback(form){if(eeSaveNotice.status==='success'||eeSaveNotice.status==='error'){const el=form.querySelector('#ee-save-feedback');if(el){el.textContent='';el.dataset.status='';}eeSaveNotice={surveyId:'',message:'',status:''};}}
function eeDesignInvalid(input){const s=eeSurvey(),card=input.closest('[data-ee-question]');if(card)card.open=true;eeSaveFeedback(input.validationMessage||'Revisa los campos del diseño.','error',s?.id);}
function eeSaveDesign(e){e.preventDefault();const s=eeSurvey();if(!s||s.status!=='draft'||s.responses.length)return false;try{const f=new FormData(e.target);const title=String(f.get('title')||'').trim();if(!title)throw Error('Escribe el nombre del instrumento.');let qs;
 qs=[...e.target.querySelectorAll('[data-ee-question]')].map((el,i)=>{try{return eeReadQuestionCard(el,s.questions.find(v=>v.id===el.querySelector('[data-k="id"]').value.trim())||{});}catch(err){el.open=true;throw Error('Pregunta '+(i+1)+': '+err.message);}});
 const cards=[...e.target.querySelectorAll('[data-ee-question]')],ids=new Set();if(Array.isArray(qs))qs.forEach((q,i)=>{try{EE.validateQuestions([q]);if(ids.has(q.id))throw Error('El identificador de la pregunta está repetido.');ids.add(q.id);}catch(err){if(cards[i])cards[i].open=true;throw Error('Pregunta '+(i+1)+': '+err.message);}});EE.validateQuestions(qs);if(eeIsPriority(s))qs.forEach(q=>{if(q.type==='choice')q.priorityRandomized=true;});Object.assign(s,{title,description:f.get('description'),questions:qs,updatedAt:EE.now()});save();eeDesignOpen='questions';render();void eeVerifySave('Diseño',s.id);return true;}catch(err){eeSaveFeedback('No se guardó el diseño. '+err.message,'error',s.id);return false;}}

function eeRestoreCnpsBank(){
 const s=eeSurvey();
 if(!s||s.kind!=='CNPS')return eeMsg('Esta acción solo aplica a la plantilla CNPS.',true);
 if(s.responses?.length||s.publication?.id)return eeMsg('Este instrumento tiene respuestas o un enlace. Duplica la encuesta y restaura el banco en la nueva versión.',true);
 if(!confirm('¿Cargar las 10 preguntas de la plantilla CNPS? Las preguntas actuales quedarán respaldadas en el historial.'))return;
 s.questionBankHistory ||= [];
 s.questionBankHistory.push({savedAt:EE.now(),reason:'Restaurar banco desde archivo Excel',questions:structuredClone(s.questions||[])});
 s.questions=EE.template('CNPS');
 s.instrumentNote='Instrumento CNPS: preguntas 5, 6, 7 y 8 con opciones. Los valores 6, 8, 9 y 10 de las preguntas 5 y 7 son internos y no se muestran a quienes responden.';
 s.status='draft';
 s.updatedAt=EE.now();
 save();render();eeMsg('Se cargaron las 10 preguntas. Completa las alternativas 5 y 7 y guarda el diseño.');
}
function eeClone(){const x=current(),s=eeSurvey(),z=structuredClone(s);Object.assign(z,{id:EE.uid(),previousSurveyId:s.id,familyId:s.familyId||s.id,title:s.title+' · nueva versión',version:s.version+1,status:'draft',responses:[],createdAt:EE.now()});delete z.measurementGroupId;delete z.measurementMoment;delete z.measurementOrder;delete z.measurementDate;delete z.publication;delete z.syncedAt;delete z.metricLinks;delete z.importHistory;delete z.lastImportedAt;EE.init(x).push(z);eeSelected=z.id;eeTab='diseño';eeDesignOpen='';save();render();}
async function eeStatus(status){const s=eeSurvey();if(s.status==='draft'){const form=document.querySelector('form[onsubmit="eeSaveDesign(event)"]');if(form&&(!form.reportValidity()||!eeSaveDesign({preventDefault(){},target:form})))return;}try{EE.validateQuestions(s.questions);if(status==='active'&&eeHasUnfinishedChoices(s))throw Error('Completa las alternativas de selección de todas las preguntas antes de activar.');if(eeHasUnfinishedChoices(s))throw Error('Completa las alternativas pendientes de las preguntas 5 y 7 antes de publicar.');if(eeIsPriority(s)&&(typeof priorityScoreReady!=='function'||!priorityScoreReady(s)))throw Error('Revisa Impacto, Esfuerzo y los valores de las opciones antes de activar el instrumento.');if(s.publication){eeMsg('Actualizando captura pública…');const {error}=await sb.from('ee_publications').update({active:status==='active'&&!s.publication.revoked}).eq('id',s.publication.id);if(error)throw error;}s.status=status;save();eeDesignOpen='apply';render();void eeVerifySave('Estado de encuesta',s.id);}catch(e){eeMsg(e.message,true);}}
function eeQuestionInput(q){const attrs=`name="${safe(q.id)}" ${q.required?'required':''}`;if(q.type==='text')return `<textarea ${attrs} maxlength="5000"></textarea>`;if(['choice','knowledge'].includes(q.type))return `<div class="ee-choice-options" role="radiogroup" aria-label="${safe(q.label)}">${EE.shuffleChoices(q).map((o,i)=>`<label class="ee-choice-option"><input type="radio" name="${safe(q.id)}" value="${safe(o)}" ${q.required?'required':''}><span>${safe(o)}</span></label>`).join('')}</div>`;return EE.scaleMarkup(q,safe);}

function eeResponsePanel(x,s){
 if(s.status!=='active')return '<section class="panel empty">Activa el instrumento en Diseño antes de registrar respuestas.</section>';
 const schedule=eeApplicationCheck(s);
 if(!schedule.ok)return '<section class="panel empty"><h3>Aplicación no disponible</h3><p>'+safe(schedule.message)+'</p></section>';
 const audiences=eeTargetAudiences(x,s),waves=eeResponseWaves(s);
 const audienceSelect=audiences.length?'<label>Audiencia<select name="audienceId" required>'+audiences.map((a,i)=>'<option value="'+safe(a.id)+'">'+safe(a.name)+'</option>').join('')+'</select></label>':'<input type="hidden" name="audienceId" value="">';
 const waveSelect=waves.length>1?'<label>Ola<select name="wave">'+waves.map(w=>'<option value="'+safe(w)+'">'+safe(w)+'</option>').join('')+'</select></label>':'<input type="hidden" name="wave" value="'+safe(waves[0])+'">';
 const changeable=audiences.length>1||waves.length>1;
 const segmentation=changeable?
   '<details class="ee-internal-scope" open><summary>Asignar audiencia y ola de esta captura · solo facilitador</summary><div class="ee-response-meta">'+audienceSelect+waveSelect+'</div></details>':
   '<div class="ee-response-scope">Esta captura se asociará a '+safe(audiences[0]?.name||'la audiencia no segmentada')+' · '+safe(waves[0])+'.</div>'+audienceSelect+waveSelect;
 const identity=s.anonymous===false?'<label class="ee-internal-identity">'+safe(s.identityLabel||'Nombre o identificación')+'<input name="respondent" maxlength="100" required></label>':'';
 return '<section class="panel ee-response-card"><h3>Registrar respuesta</h3>'+
 '<p class="muted">Captura interna para facilitadores. Las personas que reciben el enlace no deben escoger audiencia ni ola.</p>'+
 '<form onsubmit="eeSubmit(event)">'+segmentation+identity+eeSegmentInputs(s)+
 (eeIsPriority(s)&&typeof priorityQuestionMarkup==='function'?priorityQuestionMarkup(s):
 s.questions.map(q=>'<div class="ee-response-question"><p class="ee-response-question-label">'+safe(q.label)+(q.required?' <span aria-hidden="true">*</span>':'')+'</p>'+eeQuestionInput(q)+'</div>').join(''))+
 '<button class="primary">Guardar respuesta</button></form></section>';
}
function eeSubmit(e){
 e.preventDefault();
 const s=eeSurvey(),x=current();
 if(s.status!=='active')return eeMsg('El instrumento no está activo.',true);
 const windowStatus=eeApplicationCheck(s);
 if(!windowStatus.ok)return eeMsg(windowStatus.message,true);
 const f=Object.fromEntries(new FormData(e.target)),allowedAudiences=eeTargetAudiences(x,s),allowedWaves=eeResponseWaves(s);
 if(allowedAudiences.length&&!allowedAudiences.some(a=>String(a.id)===String(f.audienceId)))
  return eeMsg('Selecciona una de las audiencias habilitadas.',true);
 if(!allowedWaves.includes(f.wave))return eeMsg('Selecciona una ola habilitada.',true);
 if(s.anonymous===false&&(!String(f.respondent||'').trim()||String(f.respondent).length>100))
  return eeMsg('Completa el campo de identificación indicado para esta encuesta.',true);
 const v=EE.validateResponse(s,f),segments=EE.validateResponse({questions:eeSegmentQuestions(s)},f);
 if(v.errors.length||segments.errors.length)return eeMsg([...v.errors,...segments.errors].join('\n'),true);
 s.responses.push({id:EE.uid(),date:EE.now(),respondent:s.anonymous===false?String(f.respondent||'').trim():'',audienceId:f.audienceId||'',wave:f.wave,answers:v.answers,segments:eeSegmentValues(segments.answers),source:'internal'});
 eeIntegrate(x,s);save();render();eeMsg('Respuesta registrada.');if(typeof eeVerifySave==='function')void eeVerifySave('Respuesta',s.id);
}
function eeIntegrate(x,s){
 const a=EE.summarize(s),stamp=EE.now();x.indicators ||= [];x.diagnosisFindings ||= [];x.evidenceRecords ||= [];x.surveyPriorities ||= [];
 eeSyncSelectedIndicators(x,s);
 for(const m of a.metrics){const sourceKey=`ee:${s.id}:${m.key}`;const ind=x.indicators.find(i=>i.sourceKey===sourceKey);
  let finding=x.diagnosisFindings.find(f=>f.sourceKey===sourceKey);if(!finding){finding={id:EE.uid(),sourceKey,surveyId:s.id,evidenceType:'Cuantitativa',role:'Observación',categories:[],behaviors:[],factors:[],createdAt:stamp,source:`Encuesta · ${s.title}`};x.diagnosisFindings.push(finding);}finding.text=`${m.label}: ${m.value??'Sin datos'} ${m.unit}; n=${m.n}. Resultado descriptivo de ${s.title}, versión ${s.version}.`;finding.indicator=ind?.name||'';finding.updatedAt=stamp;
 }
 for(const t of a.texts){const sourceKey=`ee:${s.id}:text:${t.responseId}:${t.question}`;if(!x.diagnosisFindings.some(f=>f.sourceKey===sourceKey))x.diagnosisFindings.push({id:EE.uid(),sourceKey,surveyId:s.id,text:t.text,evidenceType:'Cualitativa',role:'Sin determinar',source:`Encuesta · ${s.title} · ${t.question}`,categories:[],behaviors:[],factors:[],createdAt:t.date,wave:t.wave,audienceId:t.audienceId});}
 const key='ee:'+s.id;let ev=x.evidenceRecords.find(e=>e.sourceKey===key);const record={sourceKey:key,source:'Encuestas y experiencias',surveyId:s.id,type:'survey',variable:s.title,kind:'declarado',date:stamp.slice(0,10),value:a.metrics.map(m=>m.label+': '+(m.value??'Sin datos')+' '+m.unit+' (n='+m.n+')').join('; '),title:s.title,sampleSize:a.n,metrics:a.metrics,updatedAt:stamp};if(ev)Object.assign(ev,record);else x.evidenceRecords.push({id:EE.uid(),...record});
 const signals=a.metrics.filter(m=>m.value!==null&&(m.unit==='puntos'?m.value<0:m.direction==='lower'?m.value>=60:m.value<40)).map(m=>({sourceKey:`${key}:${m.key}`,surveyId:s.id,label:m.label,value:m.value,n:m.n,reason:m.direction==='lower'?'Desgaste elevado':m.unit==='puntos'?'Balance negativo':'Nivel descriptivo bajo',status:'Revisar con evidencia'}));x.surveyPriorities=x.surveyPriorities.filter(p=>p.surveyId!==s.id).concat(signals);
 x.changeCapacityInputs=EE.simulation(x);if(eeIsPriority(s)&&typeof priorityApplySummary==='function')priorityApplySummary(x);s.syncedAt=stamp;
}
function eeResults(x,s){if(!eeFilter.wave)return eeEvolutionResults(x,s);const a=EE.summarize(s,eeFilter),waves=[...new Set(s.responses.map(r=>r.wave))];return `<section class="panel"><div class="flex" style="justify-content:space-between"><h3>Resultados · ${a.n} respuestas</h3><div class="flex"><button class="secondary" onclick="eeExportResponses()">↓ Respuestas CSV</button><button class="secondary" onclick="eeExportSummary()">↓ Resultados JSON</button></div></div><div class="grid"><label>Momento / categoría<select onchange="eeFilter.wave=this.value;render()"><option value="">Todos los momentos / categorías</option>${eeOptions(waves,eeFilter.wave)}</select></label><label>Audiencia de la respuesta<select ${!eeHasResponseAudiences(s)?'disabled ':''}onchange="eeFilter.audienceId=this.value;render()">${eeResultAudienceOptions(x,s)}</select></label></div><details class="ee-results-group" open><summary>Resultados, distribuciones y gráficos</summary>${eeDetailedPanel(x,s)}</details><details><summary>Resumen original del instrumento y comparación temporal</summary><div class="ee-metrics">${a.metrics.map(m=>`<article class="ee-metric"><span>${safe(m.label)}</span><strong>${m.value??'—'}<small>${m.unit}</small></strong><small>n = ${m.n} · ${m.direction==='lower'?'Mayor = más desgaste':'Mayor = más favorable'}</small>${m.unit==='puntos'?`<small>Promotores ${m.promoters} · Pasivos ${m.passives} · Detractores ${m.detractors}</small>`:`<div class="bar"><span style="width:${m.value??0}%;${m.direction==='lower'?'background:#efac73':''}"></span></div>`}</article>`).join('')||'<p>Esta encuesta recoge experiencias cualitativas.</p>'}</div></details>${eeDistributionSelector(s)}<details><summary>Cómo calculamos los resultados</summary><p class="muted">No se imputan respuestas faltantes. En los niveles nuevos cada participante tiene igual peso. El resumen original conserva su cálculo por ítem respondido, por compatibilidad con mediciones previas. Conocimiento = porcentaje de aciertos. NPS/CNPS: 9–10 promotores, 7–8 pasivos, 0–6 detractores; rango −100 a 100.</p></details>${eeSegmentResults(x,s)}${eeResponseManagement(x,s)}<div class="flex"><button class="secondary" onclick="go('Diagnóstico')">Ver Diagnóstico</button><button class="secondary" onclick="go('Indicadores')">Ver Indicadores</button><button class="secondary" onclick="eeExportSimulation()">↓ Entradas para simulación</button></div></section>`;}
/* Resultados descriptivos por campo de segmentación; no modifica las respuestas. */
const EE_SEGMENT_MIN_BASE=5;
let eeSegmentResultState={surveyId:'',field:'',metric:'summary',open:false};
function eeSegmentResultFields(s){
 return typeof eeSegmentExportFields==='function'?eeSegmentExportFields(s).filter(f=>s.segmentOptions?.[f.key]?.length||s.responses.some(r=>r.segments?.[f.key])):[];
}
function eeSegmentGroupResults(s,field,filter={}){
 const groups=new Map();
 const add=(kind,value)=>{const key=JSON.stringify([kind,value]);if(!groups.has(key))groups.set(key,{kind,label:value,rows:[]});return groups.get(key);};
 for(const option of s.segmentOptions?.[field]||[])add(option==='Prefiero no responder'?'declined':'group',option);
 for(const r of s.responses){
  if(filter.wave&&(r.wave||'Base')!==filter.wave||filter.audienceId&&String(r.audienceId||'')!==String(filter.audienceId))continue;
  const value=String(r.segments?.[field]||'').trim();
  add(!value?'missing':value==='Prefiero no responder'?'declined':'group',value||'Sin dato registrado').rows.push(r);
 }
 return [...groups.values()].map(g=>{
  const scoped={...s,responses:g.rows},n=g.rows.length;
  return {kind:g.kind,label:g.label,n,composition:EE.composition(scoped),detailed:EE.detailed(scoped)};
 }).sort((a,b)=>((a.kind==='group'?0:a.kind==='declined'?1:2)-(b.kind==='group'?0:b.kind==='declined'?1:2))||a.label.localeCompare(b.label,'es'));
}
function eeSegmentMetricOptions(s){
 const comp=EE.composition({...s,responses:[]});
 return [{key:'summary',label:'Resumen · NPS y Global'},...(comp.cnpsReference.questionIds.length?[{key:'balance-cnps',label:'CNPS'}]:[]),...comp.dimensions.map(m=>({key:m.key,label:'Dimensión · '+m.label})),...s.questions.filter(q=>q.type!=='text'||q.optionScoring?.enabled).map(q=>({key:'question:'+q.id,label:'Pregunta · '+q.label}))];
}
function eeSegmentGroupCells(g,metric){
 const blocked=g.n<EE_SEGMENT_MIN_BASE,cell=(v,n,unit='')=>{
  if(n<EE_SEGMENT_MIN_BASE||blocked||v===null||v===undefined)return {text:'—',value:'',n,limited:!!n&&n<EE_SEGMENT_MIN_BASE};
  return {text:eeNumber(v)+(unit==='%'?'%':''),value:v,n,unit};
 };
 if(metric==='summary')return [cell(g.composition.npsReference.balance,g.composition.npsReference.n,'puntos'),cell(g.composition.instrumentGlobal.balance,g.composition.instrumentGlobal.n,'puntos')];
 const m=metric==='balance-cnps'?g.composition.cnpsReference:g.composition.dimensions.find(m=>m.key===metric);
 if(m)return [cell(m.balance,m.n,'puntos')];
 const q=g.detailed.questions.find(q=>q.key===metric);
 if(!q)return [{text:'—',value:'',n:0}];
 if(q.value!==null||q.unit)return [cell(q.value,q.scoredOptions?q.scoredN:q.n,q.unit)];
 // Las opciones sin puntuación se presentan como distribuciones agregadas.
 if(blocked||q.n<EE_SEGMENT_MIN_BASE)return [{text:'—',value:'',n:q.n,limited:!!q.n}];
 const values=q.distribution.filter(v=>v.count>=EE_SEGMENT_MIN_BASE);
 // Evitar mostrar una categoría residual pequeña por diferencia.
 const hidden=q.distribution.some(v=>v.count<EE_SEGMENT_MIN_BASE);
 const result=hidden?'Distribución reservada (base pequeña por opción)':values.map(v=>v.answer+': '+v.count+' ('+eeNumber(v.percent)+'%)').join(' · ');
 return [{text:result||'—',value:hidden?'':result,n:q.n}];
}
function eeSegmentResults(x,s){
 const fields=eeSegmentResultFields(s);if(!fields.length)return '';
 if(eeSegmentResultState.surveyId!==s.id)eeSegmentResultState={surveyId:s.id,field:fields[0].key,metric:'summary',open:false};
 const st=eeSegmentResultState,metrics=eeSegmentMetricOptions(s);
 if(!fields.some(f=>f.key===st.field))st.field=fields[0].key;
 if(!metrics.some(m=>m.key===st.metric))st.metric='summary';
 const groups=eeSegmentGroupResults(s,st.field,eeFilter),label=fields.find(f=>f.key===st.field).label;
 const cols=st.metric==='summary'?['NPS','Global']:['Resultado'];
 const opts=(items,key)=>items.map(m=>'<option value="'+safe(m.key)+'" '+(m.key===key?'selected':'')+'>'+safe(m.label)+'</option>').join('');
 return '<details class="ee-results-group ee-segment-results" '+(st.open?'open':'')+' ontoggle="eeSegmentResultState.open=this.open"><summary>Resultados por segmento</summary><p class="muted">Compara grupos del instrumento seleccionado. Se respetan los filtros de momento y audiencia de esta vista.</p>'+
 '<div class="ee-segment-results-controls"><label>Segmentar por<select onchange="eeSegmentResultState.field=this.value;eeSegmentResultState.open=true;render()">'+opts(fields,st.field)+'</select></label><label>Resultado a comparar<select onchange="eeSegmentResultState.metric=this.value;eeSegmentResultState.open=true;render()">'+opts(metrics,st.metric)+'</select></label></div>'+
 '<p class="muted">Por privacidad, se muestran resultados solo con al menos '+EE_SEGMENT_MIN_BASE+' respuestas válidas. Los grupos pequeños conservan su conteo, sin mostrar puntuaciones ni distribuciones. Esto no garantiza por sí solo el anonimato.</p>'+
 (groups.length?'<div class="ee-segment-results-scroll"><table><thead><tr><th>'+safe(label)+'</th><th>Respuestas</th>'+cols.map(col=>'<th>'+safe(col)+'</th>').join('')+'</tr></thead><tbody>'+groups.map(g=>'<tr><td>'+safe(g.label)+'</td><td>'+g.n+'</td>'+eeSegmentGroupCells(g,st.metric).map(v=>'<td>'+safe(v.text)+'<small class="muted">'+(v.limited?'Base insuficiente':v.n?'n = '+v.n:'Sin datos')+'</small></td>').join('')+'</tr>').join('')+'</tbody></table></div>':'<p class="muted">No hay respuestas en los filtros actuales.</p>')+
 '<p class="muted">“Prefiero no responder” y los registros antiguos sin dato se conservan como grupos separados cuando existen. NPS, CNPS y Global usan la misma lógica de cálculo por participante que los resultados generales.</p><button type="button" class="secondary" onclick="eeExportSegmentResults()">Descargar resultados por segmento</button></details>';
}
function eeExportSegmentResults(){
 const s=eeSurvey(),st=eeSegmentResultState,field=eeSegmentResultFields(s).find(f=>f.key===st.field);if(!field)return;
 const groups=eeSegmentGroupResults(s,field.key,eeFilter),cols=st.metric==='summary'?['NPS','Global']:[eeSegmentMetricOptions(s).find(m=>m.key===st.metric)?.label||'Resultado'];
 const headers=[field.label,'respuestas','momento','audiencia',...cols.flatMap(c=>[c,c+' · base válida'])];
 const rows=groups.map(g=>[g.label,g.n,eeFilter.wave||'Todos',eeFilter.audienceId||'Todas',...eeSegmentGroupCells(g,st.metric).flatMap(v=>[v.value,v.n])]);
 eeDownload('segmentos-'+s.id+'.csv',EE.csv([headers,...rows]),'text/csv;charset=utf-8');
}
let eeResponseManagerSurvey='',eeResponseManagerOpen=false,eeResponseManagerLimit=20,eeDeletingResponse=false;
function eeResponseManagement(x,s){
 if(eeResponseManagerSurvey!==s.id){eeResponseManagerSurvey=s.id;eeResponseManagerOpen=false;eeResponseManagerLimit=20;}
 const rows=s.responses.map((r,i)=>({r,i})).reverse().slice(0,eeResponseManagerLimit),fields=eeSegmentExportFields(s);
 return '<div class="ee-manage-responses"><details '+(eeResponseManagerOpen?'open':'')+' ontoggle="eeResponseManagerOpen=this.open"><summary>Gestionar respuestas <small>· '+s.responses.length+'</small></summary><p class="muted">Consulta o elimina una respuesta de prueba sin cambiar el instrumento, sus preguntas ni su enlace.</p>'+
 (rows.length?'<div class="ee-response-manager-list">'+rows.map(({r,i})=>{
  const d=new Date(r.date),date=Number.isFinite(d.getTime())?d.toLocaleString('es-CO',{timeZone:'America/Bogota',dateStyle:'medium',timeStyle:'short'}):'Sin fecha';
  const scope=[r.wave,x.audiences?.find(a=>String(a.id)===String(r.audienceId))?.name,...fields.map(f=>r.segments?.[f.key])].filter(Boolean);
  return '<article class="ee-response-manager-row"><details><summary>Respuesta '+(i+1)+' <small>· '+safe(date)+'</small></summary><p class="muted">'+safe([r.source==='public'?'Enlace público':r.source==='import'?'Importada':'Captura interna',...scope].join(' · '))+'</p>'+
   (r.respondent?'<p>Identificación: '+safe(r.respondent)+'</p>':'')+
   '<dl>'+fields.filter(f=>r.segments?.[f.key]).map(f=>'<dt>'+safe(f.label)+'</dt><dd>'+safe(r.segments[f.key])+'</dd>').join('')+
   s.questions.map(q=>'<dt>'+safe(q.label)+'</dt><dd>'+safe(r.answers?.[q.id]??'Sin respuesta')+'</dd>').join('')+'</dl></details>'+
   '<button type="button" class="secondary ee-response-delete" data-response-id="'+safe(r.id)+'" onclick="eeDeleteResponse(this.dataset.responseId)" '+(eeDeletingResponse?'disabled':'')+'>Eliminar respuesta</button></article>';
 }).join('')+'</div>':'<p class="muted">Este instrumento no tiene respuestas registradas.</p>')+
 (s.responses.length>rows.length?'<button type="button" class="secondary" onclick="eeResponseManagerLimit+=20;eeResponseManagerOpen=true;render()">Ver más respuestas</button>':'')+'</details></div>';
}
function eeRemoveResponseLocal(x,s,id){
 const key='ee:'+s.id+':text:'+id+':';
 s.responses=s.responses.filter(r=>String(r.id)!==String(id));
 x.diagnosisFindings=(x.diagnosisFindings||[]).filter(f=>!(f.surveyId===s.id&&String(f.sourceKey||'').startsWith(key)));
}
async function eeDeleteResponse(id){
 const x=current(),s=eeSurvey(),r=s?.responses.find(v=>String(v.id)===String(id));
 if(!x||!r||eeDeletingResponse)return;
 if(eePulling)return eeMsg('Se están sincronizando las respuestas. Vuelve a intentar cuando termine.',true);
 if(typeof cloudReady==='undefined'||!cloudReady||!cloudOrgId)return eeMsg('Conéctate a HACERLO antes de eliminar una respuesta.',true);
 if(!confirm('¿Eliminar esta respuesta de «'+s.title+'» de forma permanente? Se recalcularán los resultados. Las demás respuestas, las preguntas y el enlace se conservarán.'))return;
 eeDeletingResponse=true;
 try{
  const {data:allowed,error:permissionError}=await sb.rpc('can_edit_org',{p_org:cloudOrgId});
  if(permissionError||allowed!==true)throw Error('No tienes permiso para eliminar respuestas de esta organización.');
  if(r.source==='public'){
   if(!s.publication?.id)throw Error('No se encontró la publicación de esta respuesta.');
   const {data:removed,error}=await sb.from('ee_submissions').delete().eq('publication_id',s.publication.id).eq('id',r.id).select('id');
   if(error)throw Error(error.message);
   if(removed?.length!==1)throw Error('No se pudo confirmar la eliminación en el servidor. Actualiza las respuestas y revisa tus permisos.');
  }
  eeRemoveResponseLocal(x,s,r.id);eeIntegrate(x,s);save();
  if(current()?.id===x.id&&eeSurvey()?.id===s.id){eeResponseManagerOpen=true;eeDeletingResponse=false;render();eeMsg('Respuesta eliminada. Resultados recalculados.');}
  if(typeof eeVerifySave==='function')await eeVerifySave('Eliminación de respuesta',s.id);
 }catch(err){eeMsg('No se pudo eliminar la respuesta: '+err.message,true);}
 finally{eeDeletingResponse=false;}
}
function eeFilteredResponses(s){return s.responses.filter(r=>(!eeFilter.wave||r.wave===eeFilter.wave)&&(!eeFilter.audienceId||r.audienceId===eeFilter.audienceId));}
function eeExportResponses(){const s=eeSurvey(),fields=eeSegmentExportFields(s),keys=['response_id','fecha','codigo','audiencia_id','ola','importado_el','lote_importacion',...fields.map(f=>f.key.startsWith('extra_')?'segmento: '+f.label:f.key),...s.questions.map(q=>q.id)];eeDownload('respuestas-'+s.id+'.csv',EE.csv([keys,...eeFilteredResponses(s).map(r=>[r.id,r.date,r.respondent,r.audienceId,r.wave,r.importedAt||'',r.importBatchId||'',...fields.map(f=>r.segments?.[f.key]||''),...s.questions.map(q=>r.answers[q.id]??'')])]),'text/csv;charset=utf-8');}
function eeExportSummary(){const s=eeSurvey();eeDownload('resultados-'+s.id+'.json',JSON.stringify({initiativeId:current().id,surveyId:s.id,version:s.version,filters:eeFilter,analysisAudienceIds:s.analysisAudienceIds??null,readingScale:eeBalanceRanges(),evolution:EE.evolution(s,eeFilter.audienceId),linkedSurveys:eeChainMembers(current(),s).map(z=>({id:z.id,title:z.title,moment:eeChainMoment(z)})),importHistory:s.importHistory||[],...EE.summarize(s,eeFilter),detailed:EE.detailed(s,eeFilter),composition:EE.composition(s,eeFilter)},null,2),'application/json');}
function eeExportSimulation(){eeDownload('capacidad-cambio-entradas.json',JSON.stringify(EE.simulation(current()),null,2),'application/json');}
function eeImportPanel(s){return `<section class="panel"><h3>Importar respuestas de Excel / CSV</h3><p>Tipo de encuesta: <b>${safe(s.kind)}</b> · Puedes cambiarlo en Diseño.</p><label>Ola de esta importación<select id="ee-import-moment">${eeOptions(['Antes','Durante','Después'],s.waveMode==='Todas'?'Antes':(eeResponseWaves(s)[0]||'Antes'))}</select></label><p class="muted">Se usa si el Excel no trae Momento / ola. La fecha y hora de importación se registran al confirmar.</p>${s.status==='draft'?'<p class="notice">¿La encuesta ya está en tu Excel? Carga el archivo aquí para crear un instrumento nuevo con todas las preguntas y respuestas.</p><input type="file" accept=".xlsx,.csv" onchange="eeQuickRead(this)">':''}<p class="muted">XLSX: primera hoja, encabezados en la primera fila. CSV: UTF-8, coma, punto y coma o tabulación. Máximo 10 MB y 10.000 filas. Guarda fechas como texto ISO. No admite .xls antiguo.</p><button class="secondary" onclick="eeTemplateCSV()">↓ Plantilla CSV para Excel</button><label>Archivo<input type="file" accept=".xlsx,.csv" onchange="eeReadImport(this)"></label><div id="ee-import-content"></div></section>`;}
function eeTemplateCSV(){const s=eeSurvey();eeDownload('plantilla-'+s.id+'.csv',EE.csv([['response_id','fecha','codigo','audiencia_id','ola',...s.questions.map(q=>q.id)],['','','',s.audienceId,s.wave,...s.questions.map(()=> '')]]),'text/csv;charset=utf-8');}
async function eeReadImport(input){const file=input.files?.[0],s=eeSurvey(),id=s.id,initiativeId=current().id,importMoment=document.getElementById('ee-import-moment')?.value.trim()||s.wave||'Antes';eeImport=null;if(!file)return;try{if(s.status!=='active')throw Error('Activa la encuesta antes de importar.');if(file.size>10*1024*1024)throw Error('Máximo 10 MB.');const data=/\.xlsx$/i.test(file.name)?await eeReadXLSX(file):EE.records(EE.parseCSV(await file.text()));if(current()?.id!==initiativeId||eeSurvey()?.id!==id)return;if(data.rows.length>10000)throw Error('Máximo 10000 filas.');eeImport={...data,surveyId:id,initiativeId,accepted:null,importMoment,fileName:file.name};const fields=[['response_id','ID externo (recomendado)'],['fecha','Fecha ISO (opcional)'],['codigo','Código (opcional)'],['audiencia_id','ID audiencia (opcional)'],['ola','Ola (opcional)'],...s.questions.map(q=>[q.id,q.label])];$('ee-import-content').innerHTML=`<h3>Relacionar columnas · ${data.rows.length} filas</h3><p class="muted">IDs estables permiten detectar repetidos. Sin ID, se compara el contenido de la fila.</p>${fields.map(([key,label])=>{const match=data.headers.includes(key)?key:data.headers.includes(label)?label:'';return `<label>${safe(label)}<select data-ee-map="${safe(key)}"><option value="">Sin columna</option>${eeOptions(data.headers,match)}</select></label>`;}).join('')}<button class="primary" onclick="eePreviewImport()">Validar y ver vista previa</button><div id="ee-preview"></div>`;}catch(e){eeMsg(e.message,true);}}
async function eeDigest(text){const buffer=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text));return [...new Uint8Array(buffer)].map(b=>b.toString(16).padStart(2,'0')).join('');}
async function eePreviewImport(){const state=eeImport,s=eeSurvey(),x=current();if(!state||state.surveyId!==s.id)return;try{const mapping=Object.fromEntries([...document.querySelectorAll('[data-ee-map]')].map(el=>[el.dataset.eeMap,el.value]));const cols=Object.values(mapping).filter(Boolean);if(new Set(cols).size!==cols.length)throw Error('Una columna no puede usarse para dos campos.');for(const q of s.questions)if(q.required&&!mapping[q.id])throw Error('Falta columna obligatoria: '+q.label);const seen=new Set(s.responses.flatMap(r=>[r.id,r.externalId,r.importKey].filter(Boolean))),accepted=[],errors=[];let duplicates=0;
 for(let i=0;i<state.rows.length;i++){const row=state.rows[i],get=k=>mapping[k]?row[mapping[k]]?.trim()||'':'',v=EE.validateResponse(s,Object.fromEntries(s.questions.map(q=>[q.id,get(q.id)])));let audienceId=get('audiencia_id')||s.audienceId,wave=get('ola')||state.importMoment||s.wave,date=get('fecha'),externalId=get('response_id');
  if(audienceId&&!(x.audiences||[]).some(a=>String(a.id)===audienceId))v.errors.push('Audiencia desconocida: '+audienceId);const allowed=eeAssignedAudiences(x,s);if(allowed.length&&(!audienceId||!allowed.includes(String(audienceId))))v.errors.push('Audiencia fuera de las seleccionadas para el instrumento.');if(eeApplicationMode(s)==='Todas'&&get('ola')&&!['Antes','Durante','Después'].includes(wave))v.errors.push('Ola no válida.');
  if(date&&(!/^\d{4}-\d{2}-\d{2}(T.*)?$/.test(date)||!Number.isFinite(Date.parse(date))))v.errors.push('Fecha inválida; usa ISO (AAAA-MM-DD)');
  if(v.errors.length){errors.push({row:i+2,message:v.errors.join('; ')});continue;}
  const importKey=externalId||'sha256:'+await eeDigest(JSON.stringify([get('codigo'),audienceId,wave,date,v.answers]));if(seen.has(importKey)){duplicates++;continue;}seen.add(importKey);accepted.push({id:externalId||EE.uid(),externalId,importKey,date:date||EE.now(),respondent:get('codigo'),audienceId,wave,answers:v.answers,source:'import'});
 }
 if(eeImport!==state||eeSurvey()?.id!==s.id||current()?.id!==x.id)return;state.accepted=accepted;state.errors=errors;$('ee-preview').innerHTML=`<p>${accepted.length} válidas · ${duplicates} repetidas · ${errors.length} con errores</p>${errors.slice(0,30).map(er=>`<p class="notice">Fila ${er.row}: ${safe(er.message)}</p>`).join('')}<div style="overflow:auto"><table><tr><th>Ola</th><th>Audiencia</th><th>Respuestas (primeras 5 filas)</th></tr>${accepted.slice(0,5).map(r=>`<tr><td>${safe(r.wave)}</td><td>${safe(r.audienceId)}</td><td>${safe(JSON.stringify(r.answers))}</td></tr>`).join('')}</table></div><button class="primary" ${!accepted.length||errors.length?'disabled':''} onclick="eeCommitImport()">Confirmar importación</button><p class="muted">Si hay errores, corrige el archivo y vuelve a cargarlo. La validación no guarda datos.</p>`;
 }catch(e){eeMsg(e.message,true);}}
function eeCommitImport(){const s=eeSurvey();if(!eeImport?.accepted||eeImport.errors.length||eeImport.surveyId!==s.id||eeImport.initiativeId!==current().id||s.status!=='active')return;const seen=new Set(s.responses.flatMap(r=>[r.id,r.externalId,r.importKey].filter(Boolean)));const rows=eeImport.accepted.filter(r=>!seen.has(r.importKey)&&!seen.has(r.id));eeStampImport(s,rows,eeImport.fileName||'',eeImport.importMoment||s.wave);s.responses.push(...rows);eeIntegrate(current(),s);eeImport=null;save();eeTab='resultados';render();eeMsg(rows.length+' respuestas importadas.');}
function eeSummaryPanel(x){if(typeof page==='string'&&page==='Indicadores')return '';const list=EE.init(x).filter(s=>s.responses.length);if(!list.length)return '';return `<section class="panel"><div class="flex" style="justify-content:space-between"><h2>Evidencia de encuestas y experiencias</h2><button class="secondary" onclick="go('Encuestas y experiencias')">Abrir módulo →</button></div>${list.map(s=>{const a=EE.summarize(s);return `<p><b>${safe(s.title)}</b> · ${a.n} respuestas · ${a.metrics.map(m=>safe(m.label)+': '+(m.value??'—')+safe(m.unit)).join(' · ')}</p>`;}).join('')}${(x.surveyPriorities||[]).length?`<h3>Señales para priorizar</h3>${x.surveyPriorities.map(p=>`<p>${safe(p.label)}: ${p.value} · ${safe(p.reason)} · n=${p.n}</p>`).join('')}<p class="muted">Señales descriptivas; conservan la priorización manual de impacto y esfuerzo.</p>`:''}<button class="secondary" onclick="eeExportSimulation()">↓ Entradas para Simulación de Capacidad de Cambio</button></section>`;}
function eePublicationProblem(s){
 if(!String(s.title||'').trim())return {section:'questions',message:'Escribe y guarda el nombre de la encuesta.'};
 if(!Array.isArray(s.questions)||!s.questions.length||s.questions.length>100)return {section:'questions',message:'Agrega y guarda entre 1 y 100 preguntas.'};
 for(const [index,q] of s.questions.entries()){
  if(q.type==='choice'&&(q.missingChoiceOptions||(Array.isArray(q.options)&&q.options.some(v=>/^Completar opción\b/i.test(v)))))return {section:'questions',message:'Completa las alternativas de la pregunta '+(index+1)+' y guarda el diseño.'};
  try{EE.validateQuestions([q]);}catch(err){return {section:'questions',message:'Pregunta '+(index+1)+': '+err.message+' Revisa y guarda el diseño.'};}
 }
 try{EE.validateQuestions(s.questions);}catch(err){return {section:'questions',message:err.message+' Revisa y guarda el diseño.'};}
 if(eeIsPriority(s)&&(typeof priorityScoreReady!=='function'||!priorityScoreReady(s)))return {section:'questions',message:'Completa los valores de respuesta para Impacto y Esfuerzo.'};
 if(s.anonymous!==false&&s.segmentedIdentity===true){
  for(const f of eeSegmentFields(s)){
   const options=s.segmentOptions?.[f.key];
   if(!Array.isArray(options)||!options.length||options.length>200||options.some(o=>typeof o!=='string'||!o.trim()||o.length>120))
    return {section:'apply',message:'Configura las opciones de '+f.label+' y pulsa Guardar aplicación.'};
  }
 }
 if(Boolean(s.applicationStart)!==Boolean(s.applicationEnd)||(s.applicationStart&&(!Number.isFinite(Date.parse(s.applicationStart))||!Number.isFinite(Date.parse(s.applicationEnd))||Date.parse(s.applicationEnd)<=Date.parse(s.applicationStart))))
  return {section:'apply',message:'Corrige las fechas de inicio y fin, o déjalas ambas vacías, y guarda la aplicación.'};
 return null;
}
function eeGoShareDesign(section){
 eeTab='diseño';eeDesignOpen=section==='questions'?'questions':'apply';eeImport=null;render();
}
function eeShareReadiness(s){
 const problem=eePublicationProblem(s);
 const state=s.status==='draft'?'Encuesta en borrador. Puedes activarla y generar el enlace aquí.':s.status==='closed'?'Captura cerrada. Reabrirla permite recibir nuevas respuestas.':'';
 const window=eeApplicationCheck(s);
 const messages=[problem?.message||state,!window.ok?window.message:'',!s.publication?.id?'Aún no hay enlace guardado. Recuperar respuestas buscará si ya existe uno en el servidor.':''].filter(Boolean);
 if(!messages.length)return '';
 return '<div class="ee-share-readiness"><span>'+messages.map(safe).join(' ')+'</span>'+
  (problem?'<button type="button" class="secondary" onclick="eeGoShareDesign(\''+problem.section+'\')">'+(problem.section==='questions'?'Revisar preguntas':'Revisar aplicación')+'</button>':'')+'</div>';
}
function eeShareFeedback(message,error=false){
 const el=$('ee-share-feedback');
 if(!el)return eeMsg(message,error);
 el.textContent=message;el.setAttribute('role',error?'alert':'status');el.setAttribute('data-error',String(error));
}
function eeShareError(error){
 const message=error?.message||'Revisa la conexión e inténtalo nuevamente.';
 if(error?.code==='42501'||error?.status===403||/row.level security|permission denied/i.test(message))return 'No tienes permiso para esta operación en la empresa. Solicita acceso al administrador.';
 if(error?.status===401||['PGRST301','PGRST302'].includes(error?.code))return 'Tu sesión no está autorizada. Vuelve a iniciar sesión e inténtalo de nuevo.';
 if(/failed to fetch|networkerror|network request failed/i.test(message))return 'No se pudo conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.';
 return message;
}
let eePublishing=false;
function eeShareBusy(busy){
 for(const id of ['ee-publish-button','ee-pull-button','ee-revoke-button']){const el=$(id);if(el)el.disabled=busy;}
}
function eeSharePanel(s){
 const x=current(),audiences=x?.audiences||[],selected=eeAssignedAudiences(x,s);
 const audienceSettings=audiences.length?
  '<form class="ee-share-target-form" onsubmit="eeSaveShareTargets(event)">'+
    '<div class="ee-share-target-heading"><h4>Audiencias del enlace general</h4><p class="muted">Elige a cuáles audiencias se destina el mismo enlace o QR. Quienes respondan no necesitan seleccionarlas.</p></div>'+
    '<div class="ee-share-target-list">'+audiences.map(a=>'<label class="ee-share-target-option"><input type="checkbox" name="audienceIds" value="'+safe(a.id)+'"'+(selected.includes(String(a.id))?' checked':'')+'><span>'+safe(a.name)+'</span></label>').join('')+'</div>'+
    '<p class="muted ee-share-target-hint">Si no marcas ninguna, el enlace general se destina a todas las audiencias existentes.</p>'+
    '<label class="ee-share-select-audience"><input type="checkbox" name="collectAudience" value="true"'+(s.collectAudience===true?' checked':'')+'><span><strong>Preguntar audiencia a quien responde</strong><small>Opcional: actívalo únicamente si necesitas diferenciar resultados por audiencia con un solo enlace.</small></span></label>'+
    '<div class="ee-share-target-actions"><button class="secondary" type="submit">Guardar audiencias del enlace</button></div>'+
    '<p class="muted ee-share-target-hint">La selección define las audiencias destinatarias. Si no se pregunta o identifica la audiencia, sus respuestas solo pueden analizarse de forma global.</p>'+
   '</form>':
  '<p class="muted">No hay audiencias registradas; el enlace puede compartirse sin segmentación.</p>';
 return '<section class="panel ee-share-panel"><h3>Compartir instrumento</h3>'+
 '<p class="muted">Un enlace general y un solo QR para las audiencias que definas. Los enlaces específicos por audiencia y ola siguen disponibles como opción avanzada.</p>'+
 audienceSettings+
 eeShareReadiness(s)+
 '<div class="ee-share-actions flex"><button type="button" id="ee-publish-button" class="primary" '+(eePublishing||eePulling?'disabled':'')+' onclick="eePublish()">'+
 (s.status==='draft'?'Activar y generar enlace':s.status==='closed'?'Reabrir y habilitar enlace':s.publication&&!s.publication.revoked?'Actualizar enlace':'Generar enlace')+'</button>'+
 '<button type="button" id="ee-pull-button" class="secondary" '+(eePublishing||eePulling?'disabled':'')+' onclick="eePull()">Recuperar respuestas</button>'+
 (s.publication?.id&&!s.publication.revoked?'<button type="button" id="ee-revoke-button" class="secondary" '+(eePublishing||eePulling?'disabled':'')+' onclick="eeRevoke()">Cerrar enlace</button>':'')+'</div>'+
 '<div id="ee-share-feedback" class="ee-share-feedback" role="status" aria-live="polite"></div>'+
 '<div id="ee-public-link">'+(s.publication?.id&&s.publication.token&&!s.publication.revoked?eePublishLinks(s):'')+'</div>'+
 '<details class="ee-share-optional-settings"><summary>Otras condiciones de aplicación</summary><p class="muted">Las fechas, la ola y la identificación se configuran en Diseño → Aplicación del instrumento.</p><button class="secondary" type="button" onclick="eeSetTab(\'diseño\')">Ir al diseño</button></details></section>';
}
async function eeSaveShareTargets(event){
 event.preventDefault();
 const x=current(),s=eeSurvey();if(!x||!s)return;
 const fd=new FormData(event.target),allowed=new Set((x.audiences||[]).map(a=>String(a.id)));
 const audienceIds=[...new Set(fd.getAll('audienceIds').map(String))];
 if(audienceIds.some(id=>!allowed.has(id)))return eeMsg('Hay una audiencia que ya no existe. Actualiza la selección.',true);
 const collectAudience=fd.get('collectAudience')==='true';
 const updated={...s,audienceIds,audienceId:audienceIds.length===1?audienceIds[0]:'',collectAudience,updatedAt:EE.now()};
 try{
  if(s.publication?.id){
   const {data:rows,error}=await sb.from('ee_publications').update({snapshot:eePublicSnapshot(updated)}).eq('id',s.publication.id).select('id');
   if(error)throw Error('No fue posible actualizar el enlace general: '+error.message);
   if(!rows?.length)throw Error('Supabase no confirmó la actualización del enlace.');
  }
  Object.assign(s,updated);save();render();
  if(typeof eeVerifySave==='function')void eeVerifySave('Audiencias del enlace',s.id);
  else eeMsg('Audiencias guardadas. El enlace general no cambia.');
 }catch(error){eeMsg(error.message,true);}
}
function eeResultsAudienceScope(x,s){
 const all=x?.audiences||[];
 if(!all.length)return '';
 const configured=Array.isArray(s.analysisAudienceIds)?s.analysisAudienceIds.map(String):null;
 const suggested=eeAssignedAudiences(x,s);
 const ids=configured===null?suggested:configured.filter(id=>all.some(a=>String(a.id)===id));
 const names=all.filter(a=>ids.includes(String(a.id))).map(a=>a.name);
 const audienceSummary=names.length?names.join(' · '):'Sin asociar';
 return '<details class="ee-analysis-audiences-mini">'+
  '<summary><span class="ee-analysis-label">Audiencias</span><span class="ee-analysis-selection" title="'+safe(audienceSummary)+'">'+safe(audienceSummary)+'</span><span class="ee-analysis-edit">Editar <span aria-hidden="true">⌄</span></span></summary>'+
  '<form onsubmit="eeSaveAnalysisAudiences(event)">'+
   '<div class="ee-analysis-choices">'+all.map(a=>'<label class="ee-analysis-choice"><input type="checkbox" name="analysisAudienceIds" value="'+safe(a.id)+'"'+(ids.includes(String(a.id))?' checked':'')+'><span>'+safe(a.name)+'</span></label>').join('')+'</div>'+
   '<div class="ee-analysis-save"><small>Asociación para el análisis global. No identifica respuestas individuales ni modifica enlaces.</small><button class="secondary" type="submit">Guardar</button></div>'+
  '</form></details>';
}
function eeSaveAnalysisAudiences(event){
 event.preventDefault();
 const x=current(),s=eeSurvey();if(!x||!s)return;
 const valid=new Set((x.audiences||[]).map(a=>String(a.id)));
 const ids=[...new Set(new FormData(event.target).getAll('analysisAudienceIds').map(String))];
 if(ids.some(id=>!valid.has(id)))return eeMsg('Hay una audiencia que ya no existe. Vuelve a seleccionar.',true);
 s.analysisAudienceIds=ids;s.updatedAt=EE.now();
 save();render();
 if(typeof eeVerifySave==='function')void eeVerifySave('Asociación de audiencias',s.id);
 else eeMsg('Audiencias asociadas sin modificar respuestas ni enlaces.');
}
function eePublicSnapshot(s){
 const x=current();
 return {id:s.id,title:s.title,kind:s.kind,version:s.version,
 description:s.description,wave:s.wave,waveMode:eeApplicationMode(s),
 audienceId:s.audienceId,audienceIds:eeAssignedAudiences(x,s),
 audiences:eeTargetAudiences(x,s).map(a=>({id:String(a.id),name:String(a.name)})),
 collectAudience:s.collectAudience===true,
 anonymous:s.anonymous!==false,identityLabel:s.identityLabel||'Nombre o identificación',
 applicationStart:s.applicationStart||null,applicationEnd:s.applicationEnd||null,
 questions:[...eeSegmentQuestions(s),...s.questions.map(q=>{
  const z={...q};
  // La puntuación por opción es solo interna; nunca enviarla al formulario público.
  delete z.correct;delete z.optionScoring;delete z.missingChoiceOptions;
  if(eeIsPriority(s)&&z.type==='choice')z.priorityRandomized=true;
  return z;
 })]};
}
function eePublishLinks(s){
 const x=current(),audiences=eeTargetAudiences(x,s);
 const groups=audiences.length?audiences.map(a=>({id:String(a.id),name:String(a.name)})):[{id:'',name:'Sin segmentación'}];
 const waves=eeResponseWaves(s);
 const general=new URL('responder.html',location.href);general.searchParams.set('t',s.publication.token);
 const row=(label,url,description)=>'<div class="ee-share-link"><span>'+safe(label)+'</span>'+
 '<input type="text" readonly value="'+safe(url.href)+'" aria-label="'+safe(description)+'">'+
 '<button type="button" class="secondary" onclick="eeCopyLink(this)">Copiar</button>'+
 '<a href="'+safe(url.href)+'" target="_blank" rel="noopener">Abrir</a></div>';
 let html='<div class="ee-share-general"><h4>Enlace general</h4>'+
 '<p class="muted">Un único enlace. '+(s.collectAudience===true?'La persona selecciona su audiencia.':'No se solicita audiencia.')+
 (waves.length>1?' La persona selecciona la ola.':'')+'</p>'+
 row('General',general,'Enlace general de respuesta')+'</div>';
 if(audiences.length){
  html+='<details class="ee-share-advanced"><summary>Opcional · enlaces por audiencia y ola</summary>'+
  '<p class="muted">Úsalos solo si quieres distribuir enlaces diferenciados; ya llevan esos datos seleccionados.</p>'+
  groups.map(a=>'<details class="ee-share-group"><summary>'+safe(a.name)+' · '+waves.length+' '+(waves.length===1?'enlace':'enlaces')+'</summary>'+
    waves.map(w=>{const url=new URL('responder.html',location.href);url.searchParams.set('t',s.publication.token);
     if(a.id)url.searchParams.set('a',a.id);url.searchParams.set('w',w);
     return row(w,url,'Enlace de '+a.name+' en '+w);
    }).join('')+'</details>').join('')+'</details>';
 }
 return html;
}
async function eeEnsureShareCloud(x,flush=false){
 if(typeof cloudReady==='undefined'||!cloudReady||!cloudOrgId||typeof sb==='undefined')throw Error('Conéctate a HACERLO y comprueba tu conexión antes de continuar.');
 const org=cloudOrgId;
 if((flush||!x._cloudId)&&typeof confirmCloudSave==='function'){
  const result=await confirmCloudSave();
  if(!result?.ok)throw Error(result?.message||'No se pudo guardar la iniciativa. Reintenta el guardado.');
 }
 if(org!==cloudOrgId||!x._cloudId)throw Error('La iniciativa aún no está sincronizada. Revisa el estado de guardado y vuelve a intentar.');
 return org;
}
function eePublicationQuery(x,s,org){
 return sb.from('ee_publications').select('id,token,active,survey_local_id')
  .eq('organization_id',org).eq('initiative_id',x._cloudId).eq('survey_local_id',s.id);
}
async function eeFindPublication(x,s,org){
 // Primero valida el enlace conocido; si se perdió la referencia local,
 // busca el mismo instrumento dentro de su iniciativa y empresa.
 if(s.publication?.id){
  const known=await eePublicationQuery(x,s,org).eq('id',s.publication.id).maybeSingle();
  if(known.error)throw known.error;
  if(known.data)return known.data;
 }
 const result=await eePublicationQuery(x,s,org).maybeSingle();
 if(result.error){
  if(result.error.code==='PGRST116')throw Error('Hay más de un enlace asociado al instrumento. No se creará otro; contacta soporte para recuperar el correcto.');
  throw result.error;
 }
 return result.data;
}
function eeRememberPublication(s,pub){
 if(!pub?.id||!pub.token)throw Error('El servidor no confirmó los datos del enlace.');
 const prior=s.publication||{},revoked=pub.active===true?false:prior.id===pub.id&&s.status==='closed'?!!prior.revoked:true;
 const publication={...prior,id:pub.id,token:pub.token,revoked};
 const changed=JSON.stringify(prior)!==JSON.stringify(publication);
 s.publication=publication;
 return changed;
}
async function eePublish(){
 const s=eeSurvey(),x=current();if(!s||!x)return;
 if(eePublishing||eePulling||eeDeletingResponse)return eeShareFeedback('Hay una operación en curso. Espera un momento.',true);
 const problem=eePublicationProblem(s);
 if(problem)return eeShareFeedback(problem.message,true);
 if(!['draft','active','closed'].includes(s.status))return eeShareFeedback('Revisa el estado de la encuesta en Diseño.',true);
 eePublishing=true;eeShareBusy(true);
 const same=()=>current()?.id===x.id&&eeSurvey()?.id===s.id;
 try{
  eeShareFeedback('Verificando el instrumento y la conexión…');
  const org=await eeEnsureShareCloud(x,true);
  if(!same())return;
  const snapshot=eePublicSnapshot(s);
  let publication=await eeFindPublication(x,s,org);
  let created=false;
  if(!same()||cloudOrgId!==org)return;
  if(!publication){
   if(s.publication?.id)throw Error('No se encontró el enlace guardado de esta encuesta. Revisa la conexión o los permisos antes de crear otro.');
   eeShareFeedback('Creando enlace…');
   const result=await sb.from('ee_publications').insert({initiative_id:x._cloudId,organization_id:org,survey_local_id:s.id,snapshot,active:true}).select('id,token,active,survey_local_id').single();
   if(result.error?.code==='23505'){
    publication=await eeFindPublication(x,s,org);
    if(!publication)throw Error('Ya existe un enlace, pero no fue posible recuperarlo. Revisa tus permisos.');
   }else if(result.error)throw result.error;
   else {publication=result.data;created=true;}
  }
  // Un enlace existente conserva su token y todas las respuestas.
  if(!publication?.id)throw Error('El servidor no confirmó la publicación.');
  if(!created){
   const updated=await sb.from('ee_publications').update({snapshot,active:true})
   .eq('id',publication.id).eq('organization_id',org).eq('initiative_id',x._cloudId).eq('survey_local_id',s.id)
   .select('id,token,active,survey_local_id').maybeSingle();
   if(updated.error)throw updated.error;
   if(!updated.data)throw Error('El servidor no confirmó la actualización. Revisa si tienes permiso de edición.');
   publication=updated.data;
  }
  if(cloudOrgId!==org||!EE.init(x).some(v=>v.id===s.id))return;
  eeRememberPublication(s,publication);
  s.status='active';s.updatedAt=EE.now();save();
  if(same()){
   render();
   const window=eeApplicationCheck(s);
   eeShareFeedback('Enlace general listo para compartir.'+(!window.ok?' '+window.message:''));
  }
  if(typeof confirmCloudSave==='function'){
   const synced=await confirmCloudSave();
   if(!synced?.ok&&same())eeShareFeedback('El enlace se creó en el servidor, pero no se confirmó su guardado en la iniciativa. Usa Recuperar respuestas para volver a localizarlo. '+(synced?.message||''),true);
  }
 }catch(e){if(same())eeShareFeedback('No se pudo compartir: '+eeShareError(e),true);}
 finally{eePublishing=false;eeShareBusy(eePulling);}
}
async function eeCopyLink(button){const input=button?.closest('.ee-share-link')?.querySelector('input');if(!input)return;try{await navigator.clipboard.writeText(input.value);eeMsg('Enlace de aplicación copiado.');}catch{input.select();eeMsg('Selecciona y copia el enlace.');}}
async function eeRevoke(){const s=eeSurvey();if(!s?.publication)return;if(eePublishing||eePulling)return eeShareFeedback('Hay una operación en curso. Espera un momento.',true);try{const token=EE.uid();const {error}=await sb.from('ee_publications').update({active:false,token}).eq('id',s.publication.id);if(error)throw error;s.publication.token=token;s.publication.revoked=true;save();render();eeMsg('Enlace revocado. Todas las respuestas se conservan y pueden recuperarse.');}catch(e){eeMsg(e.message,true);}}
let eePulling=false;
async function eePull(quiet=false){
 const s=eeSurvey(),x=current();
 if(!s||!x)return;
 if(quiet&&!s.publication?.id)return;
 if(eePulling||eePublishing||eeDeletingResponse){if(!quiet)eeShareFeedback('Hay una operación en curso. Espera un momento.',true);return;}
 eePulling=true;eeShareBusy(true);
 const same=()=>current()?.id===x.id&&eeSurvey()?.id===s.id;
 try{
  if(!quiet)eeShareFeedback('Buscando el enlace y recuperando respuestas…');
  const org=await eeEnsureShareCloud(x);
  const publication=await eeFindPublication(x,s,org);
  if(!publication){
   if(!quiet&&same())eeShareFeedback(s.publication?.id?'No se encontró el enlace guardado. Revisa tu conexión y los permisos de esta encuesta.':'Esta encuesta aún no tiene un enlace publicado. Genera el enlace primero; si tienes respuestas de otro formulario, usa Importar.',true);
   return;
  }
  if(cloudOrgId!==org||!EE.init(x).some(v=>v.id===s.id))return;
  if(eeRememberPublication(s,publication))save();
  const seen=new Set(s.responses.map(r=>r.id)),rows=[];let start=0;
  while(true){const {data,error}=await sb.from('ee_submissions').select('id,answers,respondent,created_at,audience_id,wave').eq('publication_id',publication.id).order('created_at').order('id').range(start,start+499);if(error)throw error;if(!Array.isArray(data))throw Error('El servidor no confirmó la consulta de respuestas.');rows.push(...data);if(data.length<500)break;start+=500;if(start>=100000)throw Error('Más de 100000 respuestas: exporta desde Supabase por lotes.');}
 if(cloudOrgId!==org||!EE.init(x).some(z=>z.id===s.id))return;let added=0,rejected=0,removed=0;
 // Reconciliar registros públicos eliminados desde otra sesión, sin tocar capturas internas ni importadas.
 const live=new Set(rows.map(r=>String(r.id))),missing=s.responses.filter(r=>r.source==='public'&&!live.has(String(r.id)));
 if(missing.length){
  const {data:pub,error:pubError}=await sb.from('ee_publications').select('id').eq('id',s.publication.id).maybeSingle();
  if(!pubError&&pub?.id){
   for(let offset=0;offset<missing.length;offset+=100){
    const batch=missing.slice(offset,offset+100),{data:stillPresent,error:checkError}=await sb.from('ee_submissions').select('id').eq('publication_id',s.publication.id).in('id',batch.map(r=>r.id));
    if(checkError||!Array.isArray(stillPresent))continue;
    const present=new Set(stillPresent.map(r=>String(r.id)));
    for(const r of batch)if(!present.has(String(r.id))){eeRemoveResponseLocal(x,s,r.id);removed++;}
   }
  }
 }
 for(const r of rows){if(seen.has(r.id))continue;const v=EE.validateResponse(s,r.answers);if(v.errors.length){rejected++;continue;}s.responses.push({id:r.id,date:r.created_at,respondent:r.respondent||'',audienceId:r.audience_id||'',wave:r.wave||s.wave,answers:v.answers,segments:eeSegmentValues(r.answers),source:'public'});seen.add(r.id);added++;}
 if(added||removed){eeIntegrate(x,s);save();}
 if(same()&&(!quiet||added||rejected||removed)){
  eePulling=false;render();
  const message=rows.length?`${added} respuestas nuevas · ${s.responses.length} registradas${rejected?' · '+rejected+' no compatibles con el diseño actual':''}${removed?' · '+removed+' eliminadas':''}.`:'El enlace existe, pero no tiene respuestas públicas disponibles.'+(removed?' Se actualizaron '+removed+' respuestas eliminadas.':' Las respuestas internas e importadas se conservan.');
  eeShareFeedback(message+(quiet?' Actualización automática.':''));
 }
 }catch(e){if(!quiet&&same())eeShareFeedback('No se pudieron recuperar respuestas: '+eeShareError(e),true);}
 finally{eePulling=false;eeShareBusy(eePublishing);}
}

function eeWaveComparison(s){
 const waves=[...new Set(s.responses.map(r=>r.wave))];if(waves.length<2)return '';
 const list=waves.map(wave=>({wave,result:EE.summarize(s,{wave,audienceId:eeFilter.audienceId})}));const keys=[...new Set(list.flatMap(z=>z.result.metrics.map(m=>m.key)))];
 return `<h3>Comparación entre olas</h3><p class="muted">Orden de primera captura. La diferencia usa la primera y última ola; no representa cambio causal ni comparación pareada de personas.</p><div style="overflow:auto"><table><tr><th>Índice</th>${list.map(z=>`<th>${safe(z.wave)}</th>`).join('')}<th>Diferencia (puntos)</th></tr>${keys.map(key=>{const first=list[0].result.metrics.find(m=>m.key===key),last=list.at(-1).result.metrics.find(m=>m.key===key);return `<tr><td>${safe(first?.label||key)}</td>${list.map(z=>{const m=z.result.metrics.find(m=>m.key===key);return `<td>${m?.value??'—'} (n=${m?.n??0})</td>`;}).join('')}<td>${first?.value!=null&&last?.value!=null?Math.round((last.value-first.value)*100)/100:'—'}</td></tr>`;}).join('')}</table></div>`;
}

function eeAllDetailedMetrics(s){const d=EE.detailed(s);const c=EE.composition(s);return [...d.questions.filter(q=>q.unit),...d.dimensions,...d.overall,...[...c.questions,...c.dimensions,c.global,c.npsReference,c.cnpsReference,c.instrumentGlobal].map(m=>({key:m.key,label:'Balance tipo NPS · '+m.label,value:m.balance,n:m.n,unit:'puntos',direction:'higher',min:-100,max:100}))];}
function eeDetailedPanel(x,s){const d=EE.detailed(s,eeFilter);const cards=arr=>arr.map(m=>`<article class="ee-metric"><span>${safe(m.label)}</span><strong class="${eeTone(m.value,m).cls}">${m.value??'—'}<small>${safe(eeUnitLabel(m.unit))}</small></strong><small>n = ${m.n}${m.questionCount?' · '+m.questionCount+' preguntas':''}</small></article>`).join('')||'<p class="muted">No hay preguntas cuantitativas compatibles.</p>';return `${eeCompositionPanel(x,s)}<h3>Resultados por dimensión</h3><div class="ee-metrics">${cards(d.dimensions)}</div>${eeCommentsDashboard(s)}${eeQuestionResultsSelector(s)}<details><summary>Cómo calculamos los promedios</summary><p class="muted">${safe(d.method)}</p></details><button class="secondary" onclick="eeExportDetailedCSV()">↓ Resultados por niveles CSV</button><details><summary>Elegir resultados para Indicadores</summary><p class="muted">Elige solo los resultados que deseas seguir. Cada indicador recibe una sola fuente de esta encuesta. Sus metas y asociaciones con comportamientos se conservan. Los indicadores creados en versiones anteriores se conservan sin actualización automática hasta que los vincules aquí.</p><form onsubmit="eeSaveMetricLinks(event)">${eeAllDetailedMetrics(s).map((m,i)=>`<label>${safe(m.label)} · ${safe(eeUnitLabel(m.unit))}<select name="link_${i}"><option value="">Solo en Encuestas</option><option value="__new__">Crear indicador para este resultado</option>${x.indicators.map((r,j)=>`<option value="${j}"${s.metricLinks?.[m.key]===r.id?' selected':''}>${safe(r.name)}${r.unit?' ('+safe(r.unit)+')':''}</option>`).join('')}</select></label>`).join('')}<button class="primary">Guardar vínculos</button></form></details>`;}
function eeSyncSelectedIndicators(x,s){for(const m of eeAllDetailedMetrics(s)){const id=s.metricLinks?.[m.key];if(!id)continue;const ind=x.indicators.find(i=>i.id===id);if(!ind)continue;const signature=JSON.stringify([s.version,m.value,m.n,s.responses.length,m.key.startsWith('balance-')?s.compositionConfig||{}:null]);if(ind.eeLinkSignature!==signature){if(m.value!==null){ind.history ||= [];ind.history.push({date:EE.now(),value:m.value,n:m.n,surveyId:s.id,metricKey:m.key,compositionConfig:m.key.startsWith('balance-')?structuredClone(s.compositionConfig||{}):null});}Object.assign(ind,{value:m.value,n:m.n,unit:m.unit,eeLinkSignature:signature,eeMetricKey:m.key,eeSurveyId:s.id});}}}
function eeSaveMetricLinks(e){e.preventDefault();const x=current(),s=eeSurvey(),fd=new FormData(e.target),metrics=eeAllDetailedMetrics(s),entries=metrics.map((m,i)=>({m,value:fd.get('link_'+i)||''})),used=new Set();for(const {m,value} of entries){if(!value||value==='__new__')continue;const ind=x.indicators[Number(value)];if(!ind)return eeMsg('Indicador no disponible',true);if(used.has(value))return eeMsg('Selecciona un indicador diferente para cada resultado.',true);used.add(value);if(ind.unit&&ind.unit!==m.unit)return eeMsg('La unidad de '+ind.name+' no coincide con '+m.unit,true);if(EE.init(x).some(other=>other.id!==s.id&&Object.values(other.metricLinks||{}).includes(ind.id)))return eeMsg('Ese indicador ya recibe resultados de otra encuesta.',true);}
 const old=s.metricLinks||{},links={};for(const {m,value} of entries){if(!value)continue;let ind;if(value==='__new__'){ind={id:EE.uid(),name:s.title+' · '+m.label,type:'Resultados',definition:'Resultado de encuesta · '+m.label,baseline:m.value,target:'',history:[],unit:m.unit};x.indicators.push(ind);}else{ind=x.indicators[Number(value)];ind.id ||= EE.uid();}if(old[m.key]!==ind.id||ind.eeMetricKey!==m.key)delete ind.eeLinkSignature;links[m.key]=ind.id;}s.metricLinks=links;eeSyncSelectedIndicators(x,s);save();render();eeMsg('Vínculos guardados. Los demás resultados permanecen en Encuestas.');}
function eeExportDetailedCSV(){const s=eeSurvey(),d=EE.detailed(s,eeFilter);eeDownload('resultados-niveles-'+s.id+'.csv',EE.csv([['nivel','resultado','n','valor','unidad','promedio_original','ola','audiencia'],...['questions','dimensions','overall'].flatMap(level=>d[level].map(m=>[level,m.label,m.n,m.value??'',m.unit,m.mean??'',eeFilter.wave,eeFilter.audienceId]))]),'text/csv;charset=utf-8');}

async function eeQuickRead(input){const file=input.files?.[0];if(!file)return;const initiativeId=current().id;try{if(file.size>10*1024*1024)throw Error('Máximo 10 MB.');const data=/\.xlsx$/i.test(file.name)?await eeReadXLSX(file):EE.records(EE.parseCSV(await file.text()));if(current()?.id!==initiativeId)return;if(!data.rows.length||data.rows.length>10000)throw Error('El archivo debe tener entre 1 y 10000 respuestas.');eePickerOpen=false;eeQuickState={initiativeId,title:file.name.replace(/\.(xlsx|csv)$/i,''),fileName:file.name,data,columns:eeSuggestColumns(data)};render();document.getElementById('ee-quick-panel')?.scrollIntoView({block:'start'});}catch(e){eeMsg(e.message,true);}}
function eeSuggestColumns(data){return data.headers.map((header,i)=>{const key=header.normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase(),values=data.rows.map(r=>String(r[header]??'').trim()).filter(Boolean),nums=values.map(v=>Number(v.replace(',','.'))),numeric=values.length&&nums.every(Number.isFinite);let role='question';if(/^(nombre|nombres|apellido|apellidos|correo|email|documento|cedula|telefono|hora de inicio|hora de finalizacion)$/.test(key))role='ignore';if(/^(response_id|id respuesta|id)$/.test(key))role='response_id';if(/^(codigo|codigo participante|alias)$/.test(key))role='codigo';if(/^(fecha|fecha respuesta)$/.test(key))role='fecha';if(/^(audiencia_id|audiencia)$/.test(key))role='audiencia_id';if(/^(ola|momento)$/.test(key))role='ola';const min=numeric?Math.min(...nums):0,max=numeric?Math.max(...nums):0,scaleMin=min>=1&&max<=5?1:0,scaleMax=max<=5&&min>=1?5:max<=10?10:Math.max(max,1);let type=numeric?'scale':'text';if(numeric&&min>=0&&max<=10&&nums.every(Number.isInteger)&&/nps|recomendar/.test(key))type=/cnps/.test(key)?'cnps':'nps';return {header,role,type,min:scaleMin,max:scaleMax,dimension:'',reverse:false,sample:values.slice(0,2).join(' / '),id:'q_'+String(i+1).padStart(3,'0')};});}
function eeQuickPanel(){const st=eeQuickState;if(st.initiativeId!==current().id){eeQuickState=null;return '';}return `<section id="ee-quick-panel" class="panel"><h2>Crear encuesta e importar desde Excel</h2><p>${st.data.rows.length} filas · ${st.columns.length} columnas. Revisa las propuestas en esta tabla; las preguntas se crearán automáticamente.</p><p class="notice">Las escalas propuestas se basan en los valores observados: confirma sus límites reales. NPS/CNPS solo corresponden a preguntas 0–10 con ese propósito. Puedes excluir columnas personales o administrativas.</p><form onsubmit="eeQuickConfirm(event)"><label>Tipo de encuesta<select name="kind" required><option value="">Selecciona el tipo</option>${eeOptions(['SENTIR','NPS','CNPS','Conocimiento','Libre'],'')}</select></label><label>Nombre del instrumento<input name="title" required value="${safe(st.title)}"></label><label>Momento / categoría de medición<input name="wave" required value="Antes" list="ee-moment-options" placeholder="Ej. Diagnóstico inicial, después de formación, resultado final"></label><datalist id="ee-moment-options"><option value="Antes"><option value="Durante"><option value="Después"></datalist><p class="muted">Si asignas una columna como Momento / ola, sus valores se conservarán; este momento se usa donde falten.</p><label>Audiencia por defecto<select name="audienceId">${eeAudienceOptions(current(),'')}</select></label><div class="flex"><label>Tipo para todas las preguntas<select id="ee-quick-bulk-type">${eeOptions(['scale','nps','cnps','text'],'scale')}</select></label><label>Mínimo<input id="ee-quick-bulk-min" type="number" step="any" value="0"></label><label>Máximo<input id="ee-quick-bulk-max" type="number" step="any" value="10"></label><button type="button" class="secondary" onclick="eeQuickBulk()">Aplicar a preguntas</button></div><div style="overflow:auto"><table><thead><tr><th>Columna / pregunta</th><th>Usar como</th><th>Tipo</th><th>Mín.</th><th>Máx.</th><th>Dimensión</th><th>Invertir</th><th>Ejemplo</th></tr></thead><tbody>${st.columns.map((col,i)=>`<tr data-quick-col="${i}"><td>${safe(col.header)}</td><td><select data-q="role">${[['question','Pregunta'],['ignore','Excluir columna'],['response_id','ID de respuesta'],['codigo','Código participante'],['fecha','Fecha'],['audiencia_id','ID de audiencia'],['ola','Momento / ola']].map(([v,label])=>`<option value="${v}"${col.role===v?' selected':''}>${label}</option>`).join('')}</select></td><td><select data-q="type">${eeOptions(['scale','nps','cnps','text'],col.type)}</select></td><td><input style="width:75px" data-q="min" type="number" step="any" value="${col.min}"></td><td><input style="width:75px" data-q="max" type="number" step="any" value="${col.max}"></td><td><input data-q="dimension" placeholder="Opcional"></td><td><input data-q="reverse" type="checkbox" style="width:auto"></td><td>${safe(col.sample)}</td></tr>`).join('')}</tbody></table></div><p class="muted">Las audiencias de una columna deben usar los IDs registrados en HACERLO. Fechas: AAAA-MM-DD. Se creará un instrumento nuevo; los existentes se conservan.</p><button class="primary">Crear encuesta e importar respuestas</button><button class="secondary" type="button" onclick="eeQuickState=null;eePickerOpen=true;render()">Cancelar</button></form><p id="ee-quick-error" role="alert"></p></section>`;}
function eeQuickBulk(){const root=document.getElementById('ee-quick-panel');root.querySelectorAll('[data-quick-col]').forEach(row=>{if(row.querySelector('[data-q="role"]').value!=='question')return;for(const k of ['type','min','max'])row.querySelector('[data-q="'+k+'"]').value=document.getElementById('ee-quick-bulk-'+k).value;});}
async function eeQuickConfirm(e){e.preventDefault();const st=eeQuickState,x=current();if(!st||st.initiativeId!==x.id||st.busy)return;st.busy=true;const button=e.target.querySelector('button.primary');button.disabled=true;try{const fd=new FormData(e.target),columns=[...e.target.querySelectorAll('[data-quick-col]')].map(row=>{const original=st.columns[Number(row.dataset.quickCol)],get=k=>row.querySelector('[data-q="'+k+'"]');return {...original,role:get('role').value,type:get('type').value,min:Number(get('min').value),max:Number(get('max').value),dimension:get('dimension').value.trim(),reverse:get('reverse').checked};});const metadata=columns.filter(c=>!['question','ignore'].includes(c.role));if(new Set(metadata.map(c=>c.role)).size!==metadata.length)throw Error('Cada campo administrativo debe asignarse a una sola columna.');const questions=columns.filter(c=>c.role==='question').map(c=>{const q={id:c.id,label:c.header,type:c.type,dimension:c.dimension,required:false};if(c.type!=='text'){q.min=c.type==='scale'?c.min:0;q.max=c.type==='scale'?c.max:10;}if(c.reverse){if(c.type!=='scale')throw Error('Invertir solo aplica a scale.');q.reverse=true;}return q;});EE.validateQuestions(questions);const kind=String(fd.get('kind')||'');if(!['SENTIR','NPS','CNPS','Conocimiento','Libre'].includes(kind))throw Error('Selecciona el tipo de encuesta.');const survey=EE.create(kind,String(fd.get('title')||'').trim());if(!survey.title)throw Error('Indica el nombre.');Object.assign(survey,{questions,wave:String(fd.get('wave')||'Base'),audienceId:fd.get('audienceId')||'',status:'active'});const accepted=[],seen=new Set();let duplicates=0;for(let i=0;i<st.data.rows.length;i++){const row=st.data.rows[i],get=role=>String(row[metadata.find(c=>c.role===role)?.header]??'').trim(),v=EE.validateResponse(survey,Object.fromEntries(columns.filter(c=>c.role==='question').map(c=>[c.id,row[c.header]])));if(v.errors.length)throw Error('Fila '+(i+2)+': '+v.errors.join('; '));if(!Object.keys(v.answers).length)continue;const audienceId=get('audiencia_id')||survey.audienceId,date=get('fecha'),wave=get('ola')||survey.wave,externalId=get('response_id');if(audienceId&&!x.audiences.some(a=>String(a.id)===audienceId))throw Error('Fila '+(i+2)+': audiencia desconocida; usa su ID o excluye esa columna.');if(date&&(!/^\d{4}-\d{2}-\d{2}(T.*)?$/.test(date)||!Number.isFinite(Date.parse(date))))throw Error('Fila '+(i+2)+': fecha inválida; usa AAAA-MM-DD o excluye esa columna.');const importKey=externalId||'sha256:'+await eeDigest(JSON.stringify([i,get('codigo'),audienceId,wave,date,v.answers]));if(seen.has(importKey)){duplicates++;continue;}seen.add(importKey);accepted.push({id:externalId||EE.uid(),externalId,importKey,date:date||EE.now(),respondent:get('codigo'),audienceId,wave,answers:v.answers,source:'import'});}if(!accepted.length)throw Error('No hay respuestas válidas.');if(current()?.id!==st.initiativeId||eeQuickState!==st)return;eeStampImport(survey,accepted,st.fileName||st.title,survey.wave);survey.responses=accepted;EE.init(x).push(survey);eeIntegrate(x,survey);eeSelected=survey.id;eeQuickState=null;eeTab='resultados';eeFilter={wave:'',audienceId:''};save();render();eeMsg(accepted.length+' respuestas importadas. '+duplicates+' repetidas omitidas.');}catch(err){document.getElementById('ee-quick-error').textContent=err.message;}finally{st.busy=false;if(button.isConnected)button.disabled=false;}}

function eeCompositionPanel(x,s){const c=EE.composition(s,eeFilter),g=c.global,fmt=v=>v===null?'—':Number(v).toLocaleString('es-CO',{maximumFractionDigits:2}),signed=v=>v===null?'—':(v>0?'+':'')+fmt(v),pct=v=>v===null?'—':fmt(v)+'%',cell=(n,p)=>`${n} <small>(${pct(p)})</small>`,row=q=>`<tr><td>${safe(q.label)}${q.reverse?'<br><small>Sentido invertido</small>':''}</td><td>${q.n}</td><td>${fmt(q.mean)}</td><td>${cell(q.promoters,q.promotersPercent)}</td><td>${cell(q.passives,q.passivesPercent)}</td><td>${cell(q.detractors,q.detractorsPercent)}</td><td class="${eeTone(q.balance,{unit:'puntos'}).cls}">${signed(q.balance)}</td></tr>`,table=rows=>`<div style="overflow:auto"><table class="ee-composition-table"><thead><tr><th>Pregunta / componente</th><th>Base válida</th><th>Promedio</th><th>Promotores ≥9</th><th>Pasivos 7–&lt;9</th><th>Detractores &lt;7</th><th>Balance tipo NPS</th></tr></thead><tbody>${rows.map(row).join('')}</tbody></table></div>`;
 return `<section class="panel"><h2>Tu resultado</h2>${eeColorGuide()}<details><summary>Cómo leer estos resultados</summary><p class="muted">${c.mode==='original'?'Puntuaciones originales de escalas 0–10 o 1–10.':'Escalas convertidas linealmente a 0–10; el mínimo equivale a 0 y el máximo a 10.'} ${c.totalRows} filas en el filtro. Los balances de satisfacción u otros componentes son medidas descriptivas tipo NPS; El NPS promedia automáticamente todas las preguntas de recomendación por persona; el CNPS del instrumento utiliza el Global.</p></details><details><summary>Configurar composición global y escalas</summary><form onsubmit="eeSaveComposition(event)"><label>Tratamiento de escala<select name="mode"><option value="original"${c.mode==='original'?' selected':''}>Original: solo 0–10 y 1–10</option><option value="normalized"${c.mode==='normalized'?' selected':''}>Normalizar escalas a 0–10</option></select></label><p class="muted">Para incluir escalas 1–5, guarda primero Normalizar y luego selecciona sus preguntas. Los resultados originales se conservan.</p><p class="muted">NPS y CNPS se calculan automáticamente. Las preguntas NPS de recomendación no integran el Global.</p><p>Preguntas que integran el Global:</p>${c.questions.map(q=>`<label style="display:flex;gap:10px"><input style="width:auto" type="checkbox" name="questionIds" value="${safe(q.questionIds[0])}"${q.included?' checked':''}${s.questions.find(v=>v.id===q.questionIds[0])?.type==='nps'?' disabled':''}><span>${safe(q.label)}<input name="dimension_${safe(q.questionIds[0])}" value="${safe(s.compositionDimensions?.[q.questionIds[0]]||s.questions.find(z=>z.id===q.questionIds[0])?.dimension||'')}" placeholder="Dimensión para el índice agrupado"></span></label>`).join('')||'<p>Sin preguntas 0–10 / 1–10; puedes habilitar la normalización.</p>'}<label style="display:flex;gap:10px"><input style="width:auto" type="checkbox" name="allowPartial"${c.allowPartial?' checked':''}> Admitir respuestas parciales en índices compuestos</label><p class="muted">Por defecto solo participan quienes respondieron todas las preguntas seleccionadas. Una pregunta complementaria puede quedar fuera del global y seguir apareciendo en la tabla.</p><button class="primary">Guardar composición</button></form></details>${c.questions.length?table(c.questions):'<p>No hay preguntas compatibles con el modo elegido.</p>'}<p><b>${c.positive} positivos · ${c.negative} negativos · ${c.neutral} neutros</b> (preguntas con balance calculable).</p>${eeCompositionCards(c,c.npsReference,'NPS','Promedio de todas las preguntas NPS por participante; luego se clasifica una sola vez.')}${c.cnpsReference.questionIds.length?eeCompositionCards(c,c.cnpsReference,'CNPS','Promedio por participante; en un instrumento CNPS se usa la misma composición del Global.'):''}${eeCompositionCards(c,c.instrumentGlobal,'Global','Se calcula el promedio de las preguntas seleccionadas para cada participante; después se clasifica a cada persona una sola vez. El NPS consolidado es el porcentaje de promotores menos el de detractores. No se suman personas repetidas entre preguntas.')}${c.dimensions.length?'<h3>NPS global por dimensión · balance compuesto</h3><p class="muted">Se calcula un índice por participante dentro de cada dimensión y luego se clasifican sus resultados. Asigna los grupos en Configurar composición global y escalas.</p><div class="ee-metrics">'+c.dimensions.map(d=>`<article class="ee-metric"><span>${safe(d.label)}</span><strong class="${eeTone(d.balance,{unit:'puntos'}).cls}">${signed(d.balance)}<small> índice</small></strong><small>Personas que respondieron: ${d.n} · ${d.questionIds.length} preguntas</small><small>Promotores: ${d.promoters} de ${d.n} personas (${pct(d.promotersPercent)})</small><small>Pasivos: ${d.passives} de ${d.n} personas (${pct(d.passivesPercent)})</small><small>Detractores: ${d.detractors} de ${d.n} personas (${pct(d.detractorsPercent)})</small></article>`).join('')+'</div>'+table(c.dimensions):''}<button class="secondary" onclick="eeExportComposition()">↓ Composición completa CSV</button></section>`;}
function eeSaveComposition(e){e.preventDefault();const s=eeSurvey(),fd=new FormData(e.target),config={mode:fd.get('mode'),method:'composite',questionIds:fd.getAll('questionIds'),allowPartial:fd.get('allowPartial')==='on'};if(config.mode!==(s.compositionConfig?.mode||'original')){delete config.questionIds;}else if(!config.questionIds.length&&!s.questions.every(q=>q.type==='nps'||!['scale','cnps'].includes(q.type)&&!q.optionScoring?.enabled))return eeMsg('Selecciona al menos una pregunta para el Global.',true);s.compositionConfig=config;s.compositionDimensions ||= {};for(const q of s.questions){const value=fd.get('dimension_'+q.id);if(value!==null)s.compositionDimensions[q.id]=String(value).trim();}eeSyncSelectedIndicators(current(),s);save();render();eeMsg('Composición actualizada.');}
function eeExportComposition(){const s=eeSurvey(),c=EE.composition(s,eeFilter);eeDownload('composicion-'+s.id+'.csv',EE.csv([['nivel','resultado','base_valida','promedio','promotores','promotores_pct','pasivos','pasivos_pct','detractores','detractores_pct','balance','etiqueta','modo_escala','metodo_global','ola','audiencia','preguntas'],...[[...c.questions,'pregunta'],[...c.dimensions,'dimension'],[c.npsReference,'nps'],[c.cnpsReference,'cnps'],[c.instrumentGlobal,'global_instrumento']].flatMap(items=>{const level=items.pop();return items.map(q=>[level,q.label,q.n,q.mean??'',q.promoters,q.promotersPercent??'',q.passives,q.passivesPercent??'',q.detractors,q.detractorsPercent??'',q.balance??'',eeBalanceBand(q.balance).label,c.mode,c.method,eeFilter.wave,eeFilter.audienceId,q.questionIds.join('|')]);})]),'text/csv;charset=utf-8');}

function eeTrashPanel(x){const trash=x.surveyTrash||[];return trash.length?`<details><summary>Papelera · ${trash.length}</summary>${trash.map((entry,i)=>`<div class="panel"><b>${safe(entry.survey.title)}</b><p>${entry.survey.responses.length} respuestas conservadas</p><button class="secondary" onclick="eeRestoreSurvey(${i})">Restaurar</button></div>`).join('')}</details>`:'';}
async function eeRenameSurvey(e){e.preventDefault();const x=current(),s=eeSurvey();if(!s)return;const title=String(new FormData(e.target).get('title')||'').trim();if(!title||title.length>160)return eeMsg('Indica un nombre de hasta 160 caracteres.',true);try{if(s.publication){const snapshot={...eePublicSnapshot(s),title};const {error}=await sb.from('ee_publications').update({snapshot}).eq('id',s.publication.id);if(error)throw error;}if(!EE.init(x).includes(s))return;const old=s.title;s.title=title;s.updatedAt=EE.now();s.titleHistory ||= [];s.titleHistory.push({previous:old,current:title,date:s.updatedAt});for(const f of x.diagnosisFindings||[])if(f.surveyId===s.id&&f.sourceKey?.startsWith('ee:'))f.source=String(f.source||'').replace(old,title);for(const ev of x.evidenceRecords||[])if(ev.surveyId===s.id){ev.title=title;ev.variable=title;}save();render();eeMsg('Nombre actualizado; preguntas y respuestas conservadas.');}catch(err){eeMsg('No se pudo cambiar el nombre: '+err.message,true);}}
async function eeDeleteSurvey(){const x=current(),s=eeSurvey();if(!s)return;if(!confirm('¿Eliminar «'+s.title+'»? Se enviará a la papelera con sus respuestas. Si tiene enlace público se cerrará. Los indicadores se conservarán.'))return;try{if(s.publication){const token=EE.uid();const {error}=await sb.from('ee_publications').update({active:false,token}).eq('id',s.publication.id);if(error)throw error;s.publication.token=token;s.publication.revoked=true;s.status='closed';}if(!EE.init(x).includes(s))return;const bundle={survey:s,deletedAt:EE.now(),related:{}};for(const key of ['diagnosisFindings','evidenceRecords','surveyPriorities']){bundle.related[key]=(x[key]||[]).filter(r=>r.surveyId===s.id&&r.sourceKey?.startsWith('ee:'));x[key]=(x[key]||[]).filter(r=>!bundle.related[key].includes(r));}x.surveyTrash ||= [];x.surveyTrash.push(bundle);x.surveys=x.surveys.filter(z=>z.id!==s.id);x.changeCapacityInputs=EE.simulation(x);if(eeIsPriority(s)&&typeof priorityApplySummary==='function')priorityApplySummary(x);if(current()?.id===x.id){eeSelected=null;eePickerOpen=true;eeImport=null;}save();render();eeMsg('Encuesta eliminada. Puedes recuperarla desde Papelera.');}catch(err){eeMsg('No se pudo eliminar: '+err.message,true);}}
function eeRestoreSurvey(i){const x=current(),entry=x.surveyTrash?.[i];if(!entry)return;if(EE.init(x).some(s=>s.id===entry.survey.id))return eeMsg('Esta encuesta ya está activa.',true);EE.init(x).push(entry.survey);for(const key of ['diagnosisFindings','evidenceRecords','surveyPriorities']){x[key] ||= [];for(const row of entry.related[key]||[])if(!x[key].some(r=>r.sourceKey===row.sourceKey))x[key].push(row);}x.surveyTrash.splice(i,1);x.changeCapacityInputs=EE.simulation(x);if(eeIsPriority(entry.survey)&&typeof priorityApplySummary==='function')priorityApplySummary(x);eePickerOpen=false;eeSelected=entry.survey.id;eeTab='resultados';save();render();eeMsg('Encuesta restaurada. Si tenía enlace público, permanece cerrado hasta reabrirlo.');}

function eeStampImport(s,rows,fileName,moment){if(!rows.length)return;const date=EE.now(),batchId=EE.uid();for(const r of rows){r.importedAt=date;r.importBatchId=batchId;}s.lastImportedAt=date;s.importHistory ||= [];s.importHistory.push({id:batchId,importedAt:date,fileName,moment:moment||'',waves:[...new Set(rows.map(r=>r.wave))],count:rows.length});}
function eeImportHistory(s){const history=s.importHistory||[];if(!history.length)return (s.responses||[]).some(r=>r.source==='import')?'<p class="muted">Carga anterior: fecha y hora de importación no registradas.</p>':'';const fmt=value=>new Date(value).toLocaleString('es-CO',{timeZone:'America/Bogota'});return `<p class="muted">Última importación: ${safe(fmt(history.at(-1).importedAt))} · hora Colombia</p><details><summary>Momentos e historial de importación</summary><div style="overflow:auto"><table><tr><th>Momento de medición</th><th>Importado el · Colombia</th><th>Archivo</th><th>Respuestas</th></tr>${history.slice().reverse().map(batch=>`<tr><td>${batch.waves.map(safe).join(', ')}</td><td>${safe(fmt(batch.importedAt))}</td><td>${safe(batch.fileName)}</td><td>${batch.count}</td></tr>`).join('')}</table></div></details>`;}

function eeMomentEditor(s){const values=[...new Set([s.wave||'Base',...s.responses.map(r=>r.wave||'Base')])];return `<details><summary>Definir o cambiar momento / categoría</summary><p class="muted">Etiqueta esta medición para contrastarla con otras: Diagnóstico inicial, después de formación, resultado final u otra categoría propia.</p><form onsubmit="eeSaveMoment(event)"><label>Momento / categoría actual<select name="previous">${eeOptions(values,s.wave||'Base')}</select></label><label>Nuevo momento / categoría<input name="moment" required maxlength="80" placeholder="Ej. Diagnóstico inicial · octubre 2026"></label><p class="muted">Se cambiará la etiqueta de las respuestas de ese grupo. Los demás grupos se conservan. Para registrar una medición posterior, importa sus respuestas con otra etiqueta.</p><button class="primary">Guardar momento / categoría</button></form></details>`;}
async function eeSaveMoment(e){e.preventDefault();const s=eeSurvey(),x=current();if(!s)return;const fd=new FormData(e.target),previous=String(fd.get('previous')||'Base'),moment=String(fd.get('moment')||'').trim();if(!moment||moment.length>80)return eeMsg('Escribe una categoría de hasta 80 caracteres.',true);if(moment===previous)return eeMsg('La categoría ya tiene ese nombre.');try{if((s.wave||'Base')===previous&&s.publication){const snapshot={...eePublicSnapshot(s),wave:moment};const {error}=await sb.from('ee_publications').update({snapshot}).eq('id',s.publication.id);if(error)throw error;}if(!EE.init(x).includes(s))return;let count=0;for(const r of s.responses)if((r.wave||'Base')===previous){r.wave=moment;count++;}if((s.wave||'Base')===previous)s.wave=moment;if(s.baselineMoment===previous)s.baselineMoment=moment;if(s.momentSettings?.[previous]){s.momentSettings[moment]=s.momentSettings[previous];delete s.momentSettings[previous];}s.momentHistory ||= [];s.momentHistory.push({previous,current:moment,count,changedAt:EE.now()});x.changeCapacityInputs=EE.simulation(x);if(eeFilter.wave===previous)eeFilter.wave=moment;save();render();eeMsg('Momento / categoría actualizado en '+count+' respuestas.');}catch(err){eeMsg('No se pudo cambiar la categoría: '+err.message,true);}}

function eeLockedQuestion(s,q,i){return `<details class="ee-locked-question" name="ee-locked-question" data-ee-question ontoggle="eeQuestionToggled(this)"><summary><strong>${String(i+1).padStart(2,'0')} · ${safe(q.label)}</strong><span>Ver detalle</span></summary><div class="ee-locked-question-body">${eeQuestionFields(q,s,true)}<div class="ee-q-actions"><button class="primary" type="submit">Guardar cambios</button>${!s.responses.length&&!s.publication?'<button class="secondary" type="button" onclick="eeRemoveUnpublishedQuestion(this)">Quitar pregunta</button>':''}</div><p class="muted">Los cambios se validan con las respuestas registradas antes de guardarse.</p></div></details>`;}
function eeRemoveUnpublishedQuestion(button){const s=eeSurvey();if(!s||s.publication||s.responses.length)return;const card=button.closest('[data-ee-question]');if(card&&confirm('¿Quitar esta pregunta del instrumento?')){card.remove();eeRefreshQuestionHeadings();}}
function eeQuestionEditHistory(s){
 return '<details class="ee-locked-history"><summary>Historial de edición de preguntas</summary>'+
 (s.questionTextHistory||[]).slice().reverse().map(entry=>'<article class="ee-question"><small>'+safe(new Date(entry.changedAt).toLocaleString('es-CO',{timeZone:'America/Bogota'}))+' · Colombia</small>'+
 (entry.changes||[]).map(change=>'<p><b>'+safe(change.questionId)+'</b> · Anterior: '+safe(change.previous)+' · Actual: '+safe(change.current)+'</p>').join('')+'</article>').join('')+
 (s.questionTextHistory?.length?'':'<p class="muted">Sin ediciones registradas.</p>')+'</details>';
}
function eeCaptureControls(s){
 const status=s.status;
 const action=status==='draft'?'Activar encuesta':status==='active'?'Cerrar captura':'Reabrir captura';
 const next=status==='active'?'closed':'active';
 return '<section class="panel ee-app-config"><div class="ee-app-top"><div><h3>Recepción de respuestas</h3><p class="muted">'+(status==='active'?'La captura está abierta, sujeta a las fechas de aplicación.':status==='closed'?'La captura está cerrada. Las respuestas registradas se conservan.':'Activa el instrumento cuando esté listo para recibir respuestas.')+'</p></div><button type="button" class="'+(status==='active'?'secondary':'primary')+'" onclick="eeStatus(&quot;'+next+'&quot;)">'+action+'</button></div></section>';
}
function eeLockedDesigner(s){
 return '<section class="panel ee-locked-designer"><div class="ee-locked-header"><div><h3 id="ee-question-count">Banco de preguntas · '+s.questions.length+'</h3>'+
 '<p class="muted">Abre una pregunta para revisar su texto, alternativas y configuración. Solo una permanece abierta a la vez.</p></div>'+
 '<span class="ee-locked-active">Instrumento '+safe(({active:'activo',closed:'cerrado',draft:'borrador'})[s.status]||s.status)+'</span></div>'+
 '<form onsubmit="eeSaveQuestionTexts(event)" oninput="eeClearDesignFeedback(this)"><div id="ee-questions">'+
 s.questions.map((q,i)=>eeLockedQuestion(s,q,i)).join('')+'</div>'+
 '<div class="ee-locked-actions"><button class="primary" type="submit">Guardar cambios</button><span id="ee-save-feedback" class="ee-save-inline" role="status"></span>'+
 '<button type="reset" class="secondary">Descartar cambios</button></div></form>'+
 '</section>';
}
async function eeSaveQuestionTexts(e){
 e.preventDefault();const x=current(),s=eeSurvey();if(!s)return;const form=e.target;if(form.dataset.saving==='true')return;const buttons=[...form.querySelectorAll('button[type="submit"]')];form.dataset.saving='true';buttons.forEach(b=>b.disabled=true);
 try{
 const cards=[...form.querySelectorAll('[data-ee-question]')],previous=s.questions,changes=[],types=[],directions=[],scores=[],stamp=EE.now();
 const questions=cards.map((el,i)=>{try{
 const id=el.querySelector('[data-k="id"]').value.trim(),prior=previous.find(q=>q.id===id);if(!prior)throw Error('Pregunta no encontrada.');const next=eeReadQuestionCard(el,prior);
 if(next.type!==prior.type||next.min!==prior.min||next.max!==prior.max||JSON.stringify(next.options)!==JSON.stringify(prior.options)){
 const baseline={...s,questions:previous.map(q=>q.id===id?{...q,reverse:false}:q)};
 eeQuestionsWithType(baseline,id,next.type,{min:next.min,max:next.max,options:next.options,correct:next.correct});}
 if(next.label!==prior.label)changes.push({questionId:id,previous:prior.label,current:next.label});
 if(next.type!==prior.type)types.push({questionId:id,previous:prior.type,type:next.type,changedAt:stamp});
 if(!!next.reverse!==!!prior.reverse)directions.push({questionId:id,previous:!!prior.reverse,reverse:!!next.reverse,changedAt:stamp});
 if(JSON.stringify(next.optionScoring)!==JSON.stringify(prior.optionScoring))scores.push({questionId:id,changedAt:stamp,config:structuredClone(next.optionScoring||{enabled:false})});
 if(eeIsPriority(s)&&next.type==='choice')next.priorityRandomized=true;return next;
 }catch(err){el.open=true;throw Error('Pregunta '+(i+1)+': '+err.message);}});
 if((s.responses.length||s.publication)&&previous.some(q=>!questions.some(v=>v.id===q.id)))throw Error('No se pueden eliminar preguntas publicadas o con respuestas.');
 EE.validateQuestions(questions);
 if(eeHasUnfinishedChoices({...s,questions})&&s.publication)throw Error('Completa las opciones pendientes antes de actualizar el instrumento publicado.');
 if(s.publication){const snapshot=eePublicSnapshot({...s,questions});const {data,error}=await sb.from('ee_publications').update({snapshot}).eq('id',s.publication.id).select('id');if(error)throw error;if(!data?.length)throw Error('El servidor no confirmó el cambio del formulario publicado.');}
 if(!EE.init(x).includes(s))return;s.questions=questions;s.compositionConfig ||= {};
 delete s.compositionConfig.referenceId;
 if(Array.isArray(s.compositionConfig.questionIds)){s.compositionConfig.questionIds=s.compositionConfig.questionIds.filter(id=>questions.some(q=>q.id===id&&q.type!=='nps'));for(const q of questions)if(q.optionScoring?.enabled&&!previous.find(v=>v.id===q.id)?.optionScoring?.enabled&&!s.compositionConfig.questionIds.includes(q.id))s.compositionConfig.questionIds.push(q.id);}
 if(changes.length){s.questionTextHistory ||= [];s.questionTextHistory.push({changedAt:stamp,changes});}if(types.length){s.questionTypeHistory ||= [];s.questionTypeHistory.push(...types);}if(directions.length){s.questionDirectionHistory ||= [];s.questionDirectionHistory.push(...directions);}if(scores.length){s.optionScoringHistory ||= [];s.optionScoringHistory.push(...scores);}
 s.updatedAt=stamp;eeIntegrate(x,s);save();eeDesignOpen='questions';render();void eeVerifySave('Diseño',s.id);
 }catch(err){eeSaveFeedback('No se guardaron los cambios. '+err.message,'error',s.id);}finally{delete form.dataset.saving;buttons.forEach(b=>b.disabled=false);}
}
function eeCompositionCards(c,m,title,explanation){if(title==='NPS'&&!m.questionIds.length)return '<h3>NPS</h3><div class="ee-metrics"><article class="ee-metric"><strong class="ee-tone-empty">—</strong><span>Sin preguntas NPS</span></article></div>';const fmt=v=>v===null?'—':Number(v).toLocaleString('es-CO',{maximumFractionDigits:2}),signed=v=>v===null?'—':(v>0?'+':'')+fmt(v);return `<h3>${safe(title)}</h3><details><summary>Cómo se calcula</summary><p class="muted">${safe(explanation)}</p></details><div class="ee-metrics"><article class="ee-metric"><span>${title==='Global'?'Balance global del instrumento':title==='CNPS'?'CNPS':'NPS de recomendación'} · índice de −100 a 100</span><strong class="${eeTone(m.balance,{unit:'puntos'}).cls}">${signed(m.balance)}<small> índice</small></strong><span class="ee-reading ${eeTone(m.balance,{unit:'puntos'}).cls}">${eeTone(m.balance,{unit:'puntos'}).label}</span><small>Personas que respondieron: ${m.n} participantes de ${c.totalRows} filas</small><small>${c.totalRows-m.n} registros sin las respuestas requeridas para este cálculo</small><small>Promedio: ${fmt(m.mean)} / 10 · ${m.questionIds.length} preguntas</small></article>${[['Promotores ≥9',m.promoters,m.promotersPercent,'ee-positive'],['Pasivos ≥7 y <9',m.passives,m.passivesPercent,''],['Detractores <7',m.detractors,m.detractorsPercent,'ee-negative']].map(([label,n,percent,cls])=>`<article class="ee-metric"><span>${safe(label)}</span><strong class="${cls}">${n}</strong><small>${n} de ${m.n} personas · ${fmt(percent)}${percent===null?'':'%'}</small></article>`).join('')}</div><details><summary>Ver cálculo y preguntas incluidas</summary><p>${m.n?`(${m.promoters} − ${m.detractors}) ÷ ${m.n} × 100 = <b>${signed(m.balance)}</b>`:'Sin base válida para calcular este resultado.'}</p>${title==='Global'?`<p class="muted">${c.allowPartial?'Se admiten respuestas parciales.':'Se incluyen solo participantes con todas las preguntas seleccionadas respondidas.'} La clasificación usa el índice sin redondearlo. El NPS y este Global pueden tener bases distintas.</p>`:''}<p class="muted">Preguntas incluidas: ${m.questionIds.map(id=>safe(c.questions.find(q=>q.questionIds[0]===id)?.label||id)).join(' · ')||'Ninguna'}</p></details>`;}

let eeEvolutionMetric='evo:global';
function eeNumber(v){return v===null||v===undefined?'—':Number(v).toLocaleString('es-CO',{maximumFractionDigits:2});}
function eeChange(v){return v===null?'Sin comparación':v>0?'↑ '+eeNumber(v):v<0?'↓ '+eeNumber(Math.abs(v)):'Sin cambio';}
function eeEvolutionFilters(x,s,e){return `<div class="grid"><label>Momento<select onchange="eeFilter.wave=this.value;render()"><option value="">Todos los momentos</option>${eeOptions(e.series.map(m=>m.wave),eeFilter.wave)}</select></label><label>Audiencia de la respuesta<select ${!eeHasResponseAudiences(s)?'disabled ':''}onchange="eeFilter.audienceId=this.value;render()">${eeResultAudienceOptions(x,s)}</select></label></div>`;}
function eeEvolutionChart(e,keys){const colors=['#f2ca68','#52d4c7','#a7a0ff'];const min=-100,max=100,left=54,right=700,top=25,bottom=180,x=i=>left+i*(right-left)/Math.max(1,e.series.length-1),y=v=>bottom-(v-min)*(bottom-top)/(max-min);return `<div class="ee-chart-scroll"><svg class="ee-evolution-chart" viewBox="0 0 750 250" role="img" aria-label="Evolución de NPS y Global por momento">${[-100,-50,0,50,100].map(v=>`<line x1="${left}" y1="${y(v)}" x2="${right}" y2="${y(v)}" stroke="${v===0?'#688598':'#244556'}"/><text x="44" y="${y(v)+4}" text-anchor="end" fill="#abc5d4" font-size="11">${v}</text>`).join('')}${e.series.map((m,i)=>`<text x="${x(i)}" y="205" text-anchor="${i===0?'start':i===e.series.length-1?'end':'middle'}" fill="#d9edf4" font-size="11">${safe(m.wave.slice(0,23))}</text>`).join('')}${keys.map((key,k)=>{const points=e.series.map((m,i)=>({i,m:m.metrics.find(v=>v.key===key)}));return points.map((p,i)=>{const next=points[i+1];return p.m?.value!==null&&p.m?.value!==undefined?`${next?.m?.value!==null&&next?.m?.value!==undefined?`<line x1="${x(p.i)}" y1="${y(p.m.value)}" x2="${x(next.i)}" y2="${y(next.m.value)}" stroke="${colors[k]}" stroke-width="3"/>`:''}<circle cx="${x(p.i)}" cy="${y(p.m.value)}" r="5" fill="${colors[k]}"><title>${safe(e.series[p.i].wave)} · ${safe(p.m.label)}: ${p.m.value}; ${p.m.n} personas</title></circle>`:'';}).join('');}).join('')}${keys.map((key,i)=>`<text x="${54+i*106}" y="238" fill="${colors[i]}" font-size="12">● ${safe(e.comparisons.find(v=>v.key===key)?.label||key.replace('evo:','').toUpperCase())}</text>`).join('')}</svg></div>`;}
function eeMetricChart(e,key){const metrics=e.series.map(m=>m.metrics.find(v=>v.key===key)),ref=metrics.find(Boolean);if(!ref)return '<p>Sin resultados para esta variable.</p>';const min=ref.min,max=ref.max,x=i=>55+i*645/Math.max(1,e.series.length-1),y=v=>175-(v-min)*145/(max-min||1);return `<div class="ee-chart-scroll"><svg class="ee-evolution-chart" viewBox="0 0 750 225" role="img" aria-label="Evolución de ${safe(ref.label)}">${[min,(min+max)/2,max].map(v=>`<line x1="55" y1="${y(v)}" x2="700" y2="${y(v)}" stroke="#305166"/><text x="45" y="${y(v)+4}" text-anchor="end" fill="#abc5d4" font-size="11">${eeNumber(v)}</text>`).join('')}${e.series.map((m,i)=>{const v=metrics[i],next=metrics[i+1];return `<text x="${x(i)}" y="205" text-anchor="${i===0?'start':i===e.series.length-1?'end':'middle'}" fill="#d9edf4" font-size="11">${safe(m.wave.slice(0,23))}</text>${v?.value!==null&&v?.value!==undefined?`${next?.value!==null&&next?.value!==undefined?`<line x1="${x(i)}" y1="${y(v.value)}" x2="${x(i+1)}" y2="${y(next.value)}" stroke="#52d4c7" stroke-width="3"/>`:''}<circle cx="${x(i)}" cy="${y(v.value)}" r="5" fill="#f2ca68"><title>${safe(m.wave)}: ${v.value} · ${v.n} personas</title></circle>`:''}`;}).join('')}</svg></div>`;}
function eeEvolutionTable(e,keys){return `<div style="overflow:auto"><table class="ee-evolution-table"><thead><tr><th>Resultado</th>${e.series.map(m=>`<th>${safe(m.wave)}${m.date?'<small>'+safe(m.date)+'</small>':''}</th>`).join('')}<th>Cambio desde ${safe(e.baseline)}</th></tr></thead><tbody>${keys.map(key=>{const comp=e.comparisons.find(v=>v.key===key);return `<tr><td>${safe(comp?.label||key)}</td>${e.series.map(m=>{const metric=m.metrics.find(v=>v.key===key);return `<td>${eeScore(metric?.value,metric)}<small>${safe(eeUnitLabel(metric?.unit))} · ${metric?.n||0} personas</small></td>`;}).join('')}<td>${eeDelta(comp?.delta??null)}<small>${comp?.delta!==null?safe(eeUnitLabel(comp?.unit,true)):''}</small></td></tr>`;}).join('')}</tbody></table></div>`;}
function eeEvolutionResults(x,s){const e=EE.evolution(s,eeFilter.audienceId);if(!e.series.some(m=>m.metrics.some(v=>v.key===eeEvolutionMetric)))eeEvolutionMetric='evo:global';const summary=EE.composition(s),summaryKeys=[...(summary.npsReference.questionIds.length||!summary.cnpsReference.questionIds.length?['evo:nps']:[]),'evo:global',...(summary.cnpsReference.questionIds.length?['evo:cnps']:[])];const cards=summaryKeys.map(key=>{const m=e.comparisons.find(v=>v.key===key);if(key==='evo:nps'&&!EE.composition(s).npsReference.questionIds.length)return '<article class="ee-metric"><span>NPS</span><strong class="ee-tone-empty">—</strong><span>Sin preguntas NPS</span></article>';return `<article class="ee-metric"><span>${safe(m?.label||key)} · índice de −100 a 100</span><strong class="${eeTone(m?.latestValue,{unit:'puntos'}) .cls}">${eeNumber(m?.latestValue)}<small>índice</small></strong><span class="ee-reading ${eeTone(m?.latestValue,{unit:'puntos'}).cls}">${eeTone(m?.latestValue,{unit:'puntos'}).label}</span><b>${eeDelta(m?.delta??null)}</b><small>${e.series.length>1?'Desde '+safe(e.baseline)+' · ':''}${m?.latestN||0} personas en ${safe(e.latest||s.measurementMoment||s.wave||'la medición')}</small></article>`;}).join('');const allKeys=[...new Set(e.series.flatMap(m=>m.metrics.map(v=>v.key)))],selected=e.comparisons.find(m=>m.key===eeEvolutionMetric);const linkedIntro=typeof eeLinkedEvolutionDashboard==='function'?eeLinkedEvolutionDashboard(x,s,eeFilter.audienceId):'';const linkedNotice=typeof eeChainResultsNotice==='function'?eeChainResultsNotice(x,s,eeFilter.audienceId):'';const momentSummary=e.series.length>1?e.series.length+' momentos · '+safe(e.baseline)+' → '+safe(e.latest):'Momento: '+safe(e.latest||s.measurementMoment||s.wave||'Sin definir');return `<section class="panel ee-evolution"><div class="flex ee-original-survey-heading" style="justify-content:space-between"><div><h2>Resultados propios de la encuesta seleccionada</h2><p class="muted">${safe(s.title)} · ${s.responses.length} respuestas · ${momentSummary}</p></div><div class="flex"><button class="primary" onclick="eeChainCreateNext()">＋ Crear siguiente medición</button><button class="secondary" onclick="eeSetTab(&quot;importar&quot;)">Importar respuestas</button><button class="secondary" onclick="eeExportEvolution()">Descargar evolución</button></div></div>${eeEvolutionFilters(x,s,e)}${linkedNotice||(e.series.length<2?'<p class="notice">'+(e.series.length?'Esta encuesta tiene respuestas de un solo momento. Crea o vincula otra medición para comparar.':'Esta encuesta aún no tiene respuestas.')+'</p>':'')}<div class="ee-metrics">${cards}</div>${eeColorGuide()}<details class="ee-results-group" open><summary>Índices en el tiempo</summary>${eeEvolutionChart(e,summaryKeys)}${eeEvolutionTable(e,summaryKeys)}</details><details class="ee-results-group" open><summary>Explora una dimensión o pregunta</summary><label>Resultado<select onchange="eeEvolutionMetric=this.value;render()">${allKeys.map(key=>`<option value="${safe(key)}"${key===eeEvolutionMetric?' selected':''}>${safe(e.comparisons.find(m=>m.key===key)?.label||key)}</option>`).join('')}</select></label><p class="muted">${safe(selected?.label||'Global')} · ${safe(eeUnitLabel(selected?.unit||'puntos'))}</p>${eeMetricChart(e,eeEvolutionMetric)}${eeEvolutionTable(e,[eeEvolutionMetric])}</details><details class="ee-results-group" open><summary>¿Cómo cambia el grupo?</summary><div class="flex"><span class="ee-positive">Promotores</span><span style="color:#f2ca68">Pasivos</span><span class="ee-negative">Detractores</span></div>${e.series.map(m=>{const g=m.global;return `<div class="ee-evolution-group"><b>${safe(m.wave)}</b><div class="ee-evolution-stack">${[['#8bcc63',g.promoters,g.promotersPercent],['#f2ca68',g.passives,g.passivesPercent],['#ed8b8b',g.detractors,g.detractorsPercent]].map(([color,n,p])=>`<span style="background:${color};width:${p||0}%" title="${n} personas · ${p??0}%">${p>=10?n:''}</span>`).join('')}</div><small>${g.promoters} promotores · ${g.passives} pasivos · ${g.detractors} detractores · ${g.n} personas</small></div>`;}).join('')}</details><details class="ee-results-group" open><summary>Comentarios y experiencias</summary>${eeCommentsDashboard(s)}</details><details><summary>Ordenar momentos y elegir la base</summary>${eeMomentSettings(s,e)}</details><details><summary>Ver todas las preguntas y dimensiones</summary>${eeEvolutionTable(e,allKeys.filter(key=>!summaryKeys.includes(key)))}</details><details><summary>Qué debes tener en cuenta</summary><p>La diferencia compara la última medición con la base elegida. Las cantidades de participantes pueden cambiar. No significa que sean las mismas personas ni demuestra por sí sola qué causó el cambio.</p><p>Este detalle conserva los resultados originales de la encuesta seleccionada. Si hay instrumentos vinculados, el seguimiento comparable se visualiza abajo sin alterar las respuestas ni recalcular un índice CNPS diferente.</p></details>${eeSegmentResults(x,s)}${eeResponseManagement(x,s)}<div class="flex"><button class="secondary" onclick="eeFilter.wave=${JSON.stringify(e.latest).replaceAll('"','&quot;')};render()">Ver detalle de ${safe(e.latest||'la medición')}</button><button class="secondary" onclick="eeExportResponses()">Descargar respuestas</button><button class="secondary" onclick="eeExportSummary()">Resultados completos</button></div></section>${linkedIntro}${eeChainPanel(x,s)}`;}
function eeMomentSettings(s,e){return `<form onsubmit="eeSaveMomentSettings(event)"><label>Comparar contra<select name="baseline">${eeOptions(e.series.map(m=>m.wave),e.baseline)}</select></label>${e.series.map((m,i)=>`<div class="grid"><label>${safe(m.wave)} · orden<input name="order_${i}" type="number" min="1" step="1" required value="${i+1}"></label><label>Fecha de medición<input name="date_${i}" type="date" value="${safe(m.date)}"></label></div>`).join('')}<button class="primary">Guardar orden y base</button></form>`;}
function eeSaveMomentSettings(ev){ev.preventDefault();const s=eeSurvey(),e=EE.evolution(s),fd=new FormData(ev.target),settings={},orders=new Set();for(const [i,m] of e.series.entries()){const order=Number(fd.get('order_'+i)),date=String(fd.get('date_'+i)||'');if(!Number.isInteger(order)||order<1||orders.has(order))return eeMsg('Usa un número de orden diferente para cada momento.',true);if(date&&(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date))))return eeMsg('Revisa la fecha de medición.',true);orders.add(order);settings[m.wave]={order,date};}s.momentSettings=settings;s.baselineMoment=fd.get('baseline');save();render();eeMsg('Orden y base guardados.');}
function eeExportEvolution(){const s=eeSurvey(),e=EE.evolution(s,eeFilter.audienceId);eeDownload('evolucion-'+s.id+'.csv',EE.csv([['momento','fecha_medicion','audiencia','resultado','valor','unidad','personas','base','cambio_desde_base'],...e.series.flatMap(m=>m.metrics.map(v=>{const base=e.series.find(z=>z.wave===e.baseline)?.metrics.find(z=>z.key===v.key);return [m.wave,m.date,eeFilter.audienceId,v.label,v.value??'',v.unit,v.n,e.baseline,v.value!==null&&base?.value!==null&&base?.value!==undefined?Math.round((v.value-base.value)*100)/100:''];}))]),'text/csv;charset=utf-8');}

function eeTogglePicker(){eePickerOpen=!eePickerOpen;render();}
function eeTone(value,metric={}){if(value===null||value===undefined||!Number.isFinite(Number(value)))return {cls:'ee-tone-empty',label:'Sin datos'};const v=Number(value);if(metric.unit==='puntos')return eeBalanceBand(v);if(!Number.isFinite(metric.min)||!Number.isFinite(metric.max)||metric.min>=metric.max)return {cls:'ee-tone-empty',label:'Sin criterio de color'};let score=(v-metric.min)/(metric.max-metric.min);if(metric.direction==='lower')score=1-score;return score>=.8?{cls:'ee-tone-good',label:'Favorable'}:score>=.6?{cls:'ee-tone-neutral',label:'Intermedio'}:score>=.4?{cls:'ee-tone-watch',label:'Atención'}:{cls:'ee-tone-critical',label:'Crítico'};}
function eeScore(value,metric){const tone=eeTone(value,metric||{});return `<span class="ee-score ${tone.cls}">${eeNumber(value)}<small class="ee-reading ${tone.cls}">${tone.label}</small></span>`;}
function eeDelta(value){const cls=value===null?'ee-tone-empty':value>0?'ee-tone-good':value<0?'ee-tone-critical':'ee-tone-neutral';return `<span class="${cls}">${eeChange(value)}</span>`;}
function eeColorGuide(){return `<details class="ee-color-guide"><summary>Rangos y colores</summary><div class="ee-reading-ranges">${eeBalanceRanges().map(b=>`<article class="${b.cls}"><b>${b.label}</b><small>${b.range}</small><p>${b.description}</p></article>`).join('')}</div><p>Esta escala se usa en NPS, CNPS, Global y balances por dimensión. Es el criterio de lectura de HACERLO. Las flechas indican cuánto subió o bajó; no cambian el nivel del resultado.</p><details><summary>Colores en otras escalas</summary><p>En promedios y porcentajes se conserva la lectura según su rango: favorable desde 80%, intermedio desde 60%, atención desde 40% y crítico por debajo, respetando el sentido de la variable.</p></details></details>`;}
function eeBalanceRanges(){return [{min:-100,max:15,includeMax:false,label:'Crítico',cls:'ee-tone-critical',range:'−100 a menos de 15',description:'Recuperar las condiciones básicas y atender las barreras prioritarias.'},{min:15,max:35,includeMax:false,label:'Alerta',cls:'ee-tone-alert',range:'15 a menos de 35',description:'Revisar qué frena el avance y redefinir las acciones.'},{min:35,max:55,includeMax:false,label:'Acelerar',cls:'ee-tone-accelerate',range:'35 a menos de 55',description:'Reforzar las condiciones para convertir la disposición en acción.'},{min:55,max:75,includeMax:false,label:'Consolidar',cls:'ee-tone-consolidate',range:'55 a menos de 75',description:'Afianzar los avances y corregir los puntos débiles.'},{min:75,max:100,includeMax:true,label:'Sostener',cls:'ee-tone-sustain',range:'75 a 100',description:'Mantener los resultados y extender las prácticas que funcionan.'}];}
function eeBalanceBand(value){if(value===null||value===undefined||value===''||!Number.isFinite(Number(value)))return {cls:'ee-tone-empty',label:'Sin datos'};return eeBalanceRanges().find(b=>Number(value)>=b.min&&(b.includeMax?Number(value)<=b.max:Number(value)<b.max))||{cls:'ee-tone-empty',label:'Fuera de rango'};}

function eeUnitLabel(unit,change=false){if(unit==='puntos')return change?'Cambio del índice':'Índice (−100 a 100)';if(unit==='%')return change?'Cambio en puntos porcentuales':'Porcentaje';return unit||'';}
function eeQuestionResultsSelector(s){return `<details class="ee-detail"><summary>Resultados por pregunta</summary><label>Elige una pregunta<select onchange="eeShowQuestionResult(this.value)"><option value="">Selecciona una pregunta</option>${s.questions.map(q=>`<option value="${safe(q.id)}">${safe(q.label)}</option>`).join('')}</select></label><div id="ee-question-result"><p class="muted">Aquí verás solo la pregunta que elijas.</p></div></details>`;}
function eeOneQuestion(s,id,distributionOnly=false){const q=EE.detailed(s,eeFilter).questions.find(v=>v.questionId===id);if(!q)return '<p class="muted">Selecciona una pregunta.</p>';const balance=EE.composition(s,eeFilter).questions.find(v=>v.questionIds[0]===id);return `<article class="ee-question"><h3>${safe(q.label)}</h3><p class="muted">${q.n} respuestas${q.scoredOptions?' · '+q.scoredN+' con valor · '+q.unscoredN+' sin valor':''}${q.scale?' · escala '+q.scale.join(' a '):''}</p>${distributionOnly?'':`<div class="ee-metrics">${q.mean!==null?`<article class="ee-metric"><span>Promedio</span><strong>${eeNumber(q.mean)}</strong></article>`:''}${balance?`<article class="ee-metric"><span>Balance · índice de −100 a 100</span><strong class="${eeBalanceBand(balance.balance).cls}">${eeNumber(balance.balance)}</strong><span class="ee-reading ${eeBalanceBand(balance.balance).cls}">${eeBalanceBand(balance.balance).label}</span><small>${balance.promoters} promotores · ${balance.passives} pasivos · ${balance.detractors} detractores</small></article>`:q.unit?`<article class="ee-metric"><span>Resultado</span><strong>${eeNumber(q.value)} ${safe(eeUnitLabel(q.unit))}</strong></article>`:''}</div>`}<h4>Cómo respondieron</h4>${q.type==='text'&&!q.scoredOptions?'<p class="muted">Consulta los textos desde Ver comentarios en detalle.</p>':q.distribution.slice().sort((a,b)=>a.answer.localeCompare(b.answer,'es',{numeric:true})).map(v=>`<div class="ee-answer-row"><div><span>${safe(v.answer)}${q.scoredOptions?' · '+(v.score===null?'Sin valor':eeNumber(v.score)):''}</span><b>${v.count} · ${eeNumber(v.percent)}%</b></div><div class="ee-answer-track"><span style="width:${v.percent}%"></span></div></div>`).join('')||'<p class="muted">Sin respuestas para este filtro.</p>'}</article>`;}
function eeShowQuestionResult(id){$('ee-question-result').innerHTML=eeOneQuestion(eeSurvey(),id);}
function eeDistributionSelector(s){return `<details class="ee-detail"><summary>Distribución por pregunta</summary><label>Elige una pregunta<select onchange="eeShowDistribution(this.value)"><option value="">Selecciona una pregunta</option>${s.questions.map(q=>`<option value="${safe(q.id)}">${safe(q.label)}</option>`).join('')}</select></label><div id="ee-distribution-result"><p class="muted">Elige una pregunta para ver sus respuestas.</p></div></details>`;}
function eeShowDistribution(id){$('ee-distribution-result').innerHTML=eeOneQuestion(eeSurvey(),id,true);}
function eeTextSummary(s,filter=eeFilter){const normalize=v=>String(v).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim(),shortAnswers=new Set(['si','no','ninguno','ninguna','nada','na','n/a','no aplica','sin comentarios','ninguna observacion','sin observaciones','ok','bien']),stop=new Set('a al algo alguna algunas algunos ante antes asi aun aunque bajo cada casi como con contra cual cuando de del desde donde durante e el ella ellas ellos en entre era es esa esas ese eso esos esta estaba estaban estar estas este esto estos fue fuera fueron ha habia hacia han hasta hay hice la las le les lo los mas me mi mis misma mismo muy ni no nos nosotros nuestra nuestro o otra otras otro otros para pero por porque pues que quien se sea ser si sido sin sobre son su sus tal tambien tan te tengo tener tiene tienen toda todas todo todos tras tu tus un una unas uno unos usted ustedes va vamos vez ya yo plataforma herramienta conectados crecer experiencia proceso'.split(' '));const entries=[],closed=new Map();s.responses.forEach((r,index)=>{if(filter.wave&&(r.wave||'Base')!==filter.wave||filter.audienceId&&String(r.audienceId)!==String(filter.audienceId))return;for(const q of s.questions.filter(q=>q.type==='text'||q.type==='choice'&&q.optionScoring?.enabled)){const text=String(r.answers[q.id]??'').trim();if(!text||EE.optionScore(q,text)!==null)continue;const n=normalize(text);if(shortAnswers.has(n)){closed.set(n,(closed.get(n)||0)+1);continue;}entries.push({responseId:r.id,responseIndex:index,questionId:q.id,question:q.label,text,wave:r.wave||'Base',respondent:r.respondent||''});}});const counts=new Map();entries.forEach(entry=>{const words=new Set(normalize(entry.text).match(/[a-zñ]{3,}/g)||[]);for(const word of words)if(!stop.has(word))counts.set(word,(counts.get(word)||0)+1);});return {entries,closed:[...closed].map(([label,count])=>({label,count})),words:[...counts].map(([word,count])=>({word,count})).sort((a,b)=>b.count-a.count||a.word.localeCompare(b.word)).slice(0,24),people:new Set(entries.map(e=>e.responseIndex)).size};}
function eeCommentsDashboard(s){const t=eeTextSummary(s),max=t.words[0]?.count||1,participants=s.responses.map((r,i)=>({r,i})).filter(({r})=>(!eeFilter.wave||(r.wave||'Base')===eeFilter.wave)&&(!eeFilter.audienceId||String(r.audienceId)===String(eeFilter.audienceId))&&s.questions.some(q=>q.type==='text'&&String(r.answers[q.id]??'').trim()));return `<section class="panel ee-comments-board"><h3>Lo que cuentan las personas</h3><p class="muted">${t.entries.length} comentarios · ${t.people} participantes con comentarios.</p><div class="ee-word-cloud">${t.words.map(({word,count})=>`<span style="font-size:${14+Math.round(16*count/max)}px" title="Aparece en ${count} comentarios">${safe(word)} <small>${count}</small></span>`).join('')||'<p class="muted">Todavía no hay suficientes palabras para un resumen.</p>'}</div><small class="muted">El número indica en cuántos comentarios aparece la palabra.</small>${t.closed.length?`<details><summary>Respuestas cortas · ${t.closed.reduce((sum,v)=>sum+v.count,0)}</summary><div class="ee-short-answers">${t.closed.map(v=>`<span>${safe(v.label)}: <b>${v.count}</b></span>`).join('')}</div></details>`:''}<details class="ee-detail ee-comment-accordion" ontoggle="if(this.open && $('ee-comment-detail')?.dataset.visible==='0')eeUpdateCommentDetail(true)"><summary>Ver comentarios en detalle</summary><div class="grid"><label>Pregunta<select id="ee-comment-question" onchange="eeUpdateCommentDetail(true)"><option value="">Todas las preguntas</option>${s.questions.filter(q=>q.type==='text').map(q=>`<option value="${safe(q.id)}">${safe(q.label)}</option>`).join('')}</select></label><label>Participante / respuesta<select id="ee-comment-person" onchange="eeUpdateCommentDetail(true)"><option value="">Selecciona un participante o una pregunta</option>${participants.map(({r,i})=>`<option value="${i}">${safe(r.respondent?'Código '+r.respondent:'Respuesta '+(i+1))} · ${safe(r.wave||'Base')}</option>`).join('')}</select></label></div><div id="ee-comment-detail" data-visible="0"><p class="muted">Abre el detalle para ver los comentarios de la encuesta.</p></div></details></section>`;}
function eeCommentEntries(s,questionId='',personIndex=''){
 const entries=[];
 // Las respuestas se agregan a s.responses según llegan; conservar ese orden
 // permite que los comentarios recientes aparezcan debajo de los anteriores.
 s.responses.forEach((r,i)=>{
  if(personIndex!==''&&i!==Number(personIndex))return;
  if(eeFilter.wave&&(r.wave||'Base')!==eeFilter.wave||
   eeFilter.audienceId&&String(r.audienceId)!==String(eeFilter.audienceId))return;
  for(const q of s.questions){
   if(q.type!=='text'||questionId&&q.id!==questionId)continue;
   const value=String(r.answers?.[q.id]??'').trim();
   if(!value)continue;
   entries.push({text:value,question:q.label,
    person:r.respondent?'Código '+r.respondent:'Respuesta '+(i+1),
    wave:r.wave||'Base'});
  }
 });
 return entries;
}
function eeCommentCard(entry){
 return '<article class="ee-question ee-comment-card"><small>'+safe(entry.person)+' · '+safe(entry.wave)+'</small>'+
  '<b>'+safe(entry.question)+'</b><p>'+safe(entry.text)+'</p></article>';
}
function eeCommentDetail(s,questionId='',personIndex='',visible=5){
 const entries=eeCommentEntries(s,questionId,personIndex);
 const shown=Math.min(entries.length,Math.max(5,Number(visible)||5));
 const remaining=entries.length-shown;
 return '<p class="muted ee-comment-progress" id="ee-comment-progress" role="status" aria-live="polite">'+
  (entries.length?'Mostrando '+shown+' de '+entries.length+' comentarios · del más antiguo al más reciente':'No hay comentarios para esta selección.')+'</p>'+
  '<div id="ee-comment-list" class="ee-comment-list">'+entries.slice(0,shown).map(eeCommentCard).join('')+'</div>'+
  '<div class="ee-comment-more-actions"><button type="button" class="secondary" id="ee-comment-more"'+
  (remaining?'':' hidden')+' onclick="eeCommentMore()">Ver '+Math.min(5,remaining)+' comentarios más ↓</button></div>';
}
function eeUpdateCommentDetail(reset=false){
 const target=$('ee-comment-detail');if(!target)return;
 const count=reset?5:Math.max(5,Number(target.dataset.visible)||5);
 const entries=eeCommentEntries(eeSurvey(),$('ee-comment-question').value,$('ee-comment-person').value);
 target.dataset.visible=String(Math.min(entries.length,count));
 target.innerHTML=eeCommentDetail(eeSurvey(),$('ee-comment-question').value,$('ee-comment-person').value,count);
}
function eeCommentMore(){
 const target=$('ee-comment-detail'),list=$('ee-comment-list');
 if(!target||!list)return;
 const entries=eeCommentEntries(eeSurvey(),$('ee-comment-question').value,$('ee-comment-person').value);
 const previous=Math.min(entries.length,Math.max(0,Number(target.dataset.visible)||0));
 const next=Math.min(entries.length,previous+5);
 if(next===previous)return;
 // Añadir al final del listado existente, sin reemplazar tarjetas ni desplazar al inicio.
 list.insertAdjacentHTML('beforeend',entries.slice(previous,next).map(eeCommentCard).join(''));
 target.dataset.visible=String(next);
 $('ee-comment-progress').textContent='Mostrando '+next+' de '+entries.length+' comentarios · del más antiguo al más reciente';
 const more=$('ee-comment-more');
 if(more){
  more.hidden=next>=entries.length;
  if(!more.hidden)more.textContent='Ver '+Math.min(5,entries.length-next)+' comentarios más ↓';
 }
}

function eeOptionScoringPanel(s){return `<section class="panel"><details><summary><b>Valores por opción</b></summary><p class="muted">Asigna un número a cada respuesta. También puedes hacerlo después de importar.</p><label>Pregunta<select onchange="eeShowOptionScoring(this.value)"><option value="">Selecciona una pregunta</option>${s.questions.filter(q=>['text','choice'].includes(q.type)).map(q=>`<option value="${safe(q.id)}">${safe(q.label)}${q.optionScoring?.enabled?' · Con valores':''}</option>`).join('')}</select></label><div id="ee-option-scoring"></div></details></section>`;}
function eeScoreOptionRow(option='',value=''){return `<div class="grid" data-option-score><label>Opción<input data-option-text value="${safe(option)}" maxlength="5000"></label><label>Valor<input data-option-value type="number" step="any" value="${value}"></label><button type="button" class="secondary" onclick="this.closest('[data-option-score]').remove()">Quitar opción</button></div>`;}
function eeShowOptionScoring(id){const s=eeSurvey(),q=s.questions.find(q=>q.id===id),el=$('ee-option-scoring');if(!q){el.innerHTML='';return;}const c=q.optionScoring||{},options=[...new Set([...(q.options||[]),...(c.options||[]).map(o=>o.option),...s.responses.map(r=>String(r.answers[q.id]??'').trim()).filter(Boolean)])];el.innerHTML=`<form onsubmit="eeSaveOptionScoring(event)"><input name="questionId" type="hidden" value="${safe(id)}"><label><input name="enabled" type="checkbox" ${c.enabled?'checked':''}> Usar valores por opción</label><div class="triple"><label>Mínimo de la escala<input name="min" type="number" step="any" required value="${c.min??0}"></label><label>Máximo de la escala<input name="max" type="number" step="any" required value="${c.max??10}"></label><label>Mejor resultado<select name="direction"><option value="higher"${c.direction!=='lower'?' selected':''}>Un valor más alto</option><option value="lower"${c.direction==='lower'?' selected':''}>Un valor más bajo</option></select></label></div><div id="ee-option-score-rows">${(options.length?options:['','']).map(option=>eeScoreOptionRow(option,c.options?.find(o=>o.option===option)?.value??'')).join('')}</div><button type="button" class="secondary" onclick="eeAddScoreOption()">Añadir opción</button><p class="muted">Con valor: se usa el número. Sin valor: se conserva como texto. En escala 0–10 o 1–10 entra en el Global y en promotores, pasivos y detractores. Para otras escalas, activa Normalizar en Resultados. Los cambios recalculan todos los momentos.</p><button class="primary">Guardar valores</button></form>`;}
function eeAddScoreOption(){const el=document.createElement('div');el.innerHTML=eeScoreOptionRow();$('ee-option-score-rows').append(el.firstElementChild);}
async function eeSaveOptionScoring(e){e.preventDefault();const s=eeSurvey(),x=current(),fd=new FormData(e.target),id=fd.get('questionId'),q=s.questions.find(q=>q.id===id);if(!q)return;try{const options=[...e.target.querySelectorAll('[data-option-score]')].flatMap(row=>{const option=row.querySelector('[data-option-text]').value.trim(),raw=row.querySelector('[data-option-value]').value.trim();if(!raw)return [];if(!option)throw Error('Escribe el texto de cada opción con valor.');return [{option,value:Number(raw)}];}),config={enabled:fd.get('enabled')==='on',min:Number(fd.get('min')),max:Number(fd.get('max')),direction:fd.get('direction'),options};EE.validateOptionScoring(config);q.optionScoring=config;if(config.enabled&&Array.isArray(s.compositionConfig?.questionIds)&&!s.compositionConfig.questionIds.includes(id))s.compositionConfig.questionIds.push(id);s.optionScoringHistory ||= [];s.optionScoringHistory.push({questionId:id,changedAt:EE.now(),config:structuredClone(config)});s.updatedAt=EE.now();eeIntegrate(x,s);save();render();eeMsg('Valores guardados. Puedes ver el promedio y la evolución en Resultados.');}catch(err){eeMsg(err.message,true);}}

function eeDirectionPanel(s){return `<section class="panel"><details><summary><b>Sentido de las preguntas</b></summary><p class="muted">Si una puntuación alta significa más dificultad, activa Invertir escala. Se recalculan todos los momentos conservando las respuestas originales.</p><label>Pregunta<select onchange="eeShowDirection(this.value)"><option value="">Selecciona una pregunta</option>${s.questions.filter(q=>q.type==='scale').map(q=>`<option value="${safe(q.id)}">${safe(q.label)}${q.reverse?' · Invertida':''}</option>`).join('')}</select></label><div id="ee-direction-editor"></div></details></section>`;}
function eeShowDirection(id){const q=eeSurvey().questions.find(q=>q.id===id&&q.type==='scale'),el=$('ee-direction-editor');el.innerHTML=q?`<form onsubmit="eeSaveDirection(event)"><input type="hidden" name="questionId" value="${safe(q.id)}"><label><input type="checkbox" name="reverse" ${q.reverse?'checked':''}> Invertir escala</label><p class="muted">Escala ${q.min}–${q.max}: al invertir, ${q.min} se interpreta como ${q.max} y ${q.max} como ${q.min}. La respuesta registrada no cambia.</p><button class="primary">Guardar sentido y recalcular</button></form>`:'';}
async function eeSaveDirection(e){e.preventDefault();const x=current(),s=eeSurvey();if(!s)return;const fd=new FormData(e.target),id=fd.get('questionId'),q=s.questions.find(q=>q.id===id&&q.type==='scale');if(!q)return;const reverse=fd.get('reverse')==='on';if(reverse===!!q.reverse)return eeMsg('La pregunta ya tiene ese sentido.');try{const questions=s.questions.map(v=>v.id===id?{...v,reverse}:v);EE.validateQuestions(questions);if(s.publication){const snapshot={...eePublicSnapshot(s),questions:questions.map(v=>{const p={...v};delete p.correct;return p;})};const {error}=await sb.from('ee_publications').update({snapshot}).eq('id',s.publication.id);if(error)throw error;}if(!EE.init(x).includes(s))return;const previous=!!q.reverse;s.questions=questions;s.updatedAt=EE.now();s.questionDirectionHistory ||= [];s.questionDirectionHistory.push({questionId:id,previous,reverse,changedAt:s.updatedAt});eeIntegrate(x,s);save();render();eeMsg('Sentido actualizado y resultados recalculados. Las respuestas originales se conservan.');}catch(err){eeMsg('No se pudo actualizar el sentido: '+err.message,true);}}

const eeQuestionTypes=[['scale','Escala numérica'],['nps','NPS · recomendación'],['cnps','CNPS · apoyo al cambio'],['text','Texto abierto'],['choice','Selección única'],['knowledge','Conocimiento']];
function eeQuestionTypePanel(s){return `<section class="panel"><details><summary><b>Tipo de pregunta y NPS</b></summary><p class="muted">Selecciona cualquier pregunta para corregir su tipo y recalcular los resultados. Las respuestas originales se conservan.</p><label>Pregunta<select onchange="eeShowQuestionType(this.value)"><option value="">Selecciona una pregunta</option>${s.questions.map(q=>`<option value="${safe(q.id)}">${safe(q.label)} · ${safe(eeQuestionTypes.find(([v])=>v===q.type)?.[1]||q.type)}</option>`).join('')}</select></label><div id="ee-type-editor"></div></details></section>`;}
function eeShowQuestionType(id){
 const s=eeSurvey(),q=s?.questions.find(q=>q.id===id),el=$('ee-type-editor');if(!el)return;
 if(!q){el.innerHTML='';return;}
 const values=[...new Set(s.responses.map(r=>r.answers?.[id]).filter(v=>v!==undefined&&v!==null&&v!=='').map(String))];
 const options=q.options?.length?q.options:values.length<=100?values:[];
 el.innerHTML=`<form onsubmit="eeSaveQuestionType(event)"><input type="hidden" name="questionId" value="${safe(id)}"><label>Tipo<select name="type" onchange="eeTypeFields(this.form)">${eeQuestionTypes.map(([v,l])=>`<option value="${v}"${v===q.type?' selected':''}>${l}</option>`).join('')}</select></label><div class="grid" data-ee-type-fields="scale"><label>Mínimo<input name="min" type="number" step="any" value="${q.min??0}"></label><label>Máximo<input name="max" type="number" step="any" value="${q.max??10}"></label></div><label data-ee-type-fields="options">Opciones de respuesta (una por línea)<textarea name="options">${safe(options.join('\n'))}</textarea></label><label data-ee-type-fields="correct">Respuesta correcta<input name="correct" value="${safe(q.correct||'')}"></label><p class="muted">NPS y CNPS requieren respuestas enteras de 0 a 10. El NPS se muestra por separado del Global. Si las respuestas no coinciden con el tipo elegido, no se realizará el cambio.</p><button class="primary" type="submit">Guardar tipo y recalcular</button><p data-ee-type-feedback role="status"></p></form>`;
 eeTypeFields(el.querySelector('form'));
}
function eeTypeFields(form){
 const type=form.elements.type.value;
 for(const group of form.querySelectorAll('[data-ee-type-fields]')){
  const kind=group.dataset.eeTypeFields,show=kind==='scale'?type==='scale':kind==='options'?['choice','knowledge'].includes(type):type==='knowledge';
  group.hidden=!show;group.style.display=show?'':'none';for(const input of group.querySelectorAll('input,textarea'))input.disabled=!show;
 }
}
function eeQuestionsWithType(s,id,type,config={}){
 if(!eeQuestionTypes.some(([v])=>v===type))throw Error('Tipo no permitido.');
 const q=s.questions.find(q=>q.id===id);if(!q)throw Error('Pregunta no encontrada.');
 const next={...q,type},numeric=['scale','nps','cnps'].includes(type),choices=['choice','knowledge'].includes(type);
 if(type!==q.type){delete next.optionScoring;delete next.priorityRandomized;delete next.missingChoiceOptions;}
 if(!numeric){delete next.min;delete next.max;delete next.minLabel;delete next.maxLabel;}
 if(type!=='scale')next.reverse=false;
 if(!choices){delete next.options;delete next.correct;}else{
  next.options=Array.isArray(config.options)?config.options:q.options||[];
  if(type==='knowledge')next.correct=config.correct??q.correct??'';else delete next.correct;
 }
 if(numeric){
  if(type!=='scale'&&q.reverse)throw Error('Desactiva Invertir escala antes de convertir a NPS o CNPS.');
  next.min=type==='scale'?Number(config.min??q.min??0):0;next.max=type==='scale'?Number(config.max??q.max??10):10;
  if(type!==q.type){delete next.minLabel;delete next.maxLabel;}
 }
 const questions=s.questions.map(v=>v.id===id?next:v);EE.validateQuestions(questions);
 for(const r of s.responses){
  const raw=r.answers?.[id];if(raw===undefined||raw===null||raw==='')continue;
  if(numeric){
   const v=Number(raw);
   if(!['number','string'].includes(typeof raw)||String(raw).trim()===''||!Number.isFinite(v)||v<next.min||v>next.max||(type!=='scale'&&!Number.isInteger(v)))throw Error(type==='scale'?'Hay respuestas que no son números dentro de la escala elegida.':'Hay respuestas que no son enteros de 0 a 10. No se modificó ninguna respuesta.');
  }else if(choices&&!next.options.includes(String(raw)))throw Error('Las opciones deben incluir todas las respuestas existentes. No se modificó ninguna respuesta.');
 }
 return questions;
}
async function eeSaveQuestionType(e){
 e.preventDefault();const x=current(),s=eeSurvey();if(!s)return;const form=e.target,feedback=form.querySelector('[data-ee-type-feedback]'),button=form.querySelector('button[type="submit"]');if(button?.disabled)return;
 try{
  if(button)button.disabled=true;
  const fd=new FormData(form),id=fd.get('questionId'),type=fd.get('type'),q=s.questions.find(q=>q.id===id);if(!q)return;
  const config={min:fd.get('min')??undefined,max:fd.get('max')??undefined,options:fd.has('options')?String(fd.get('options')).split('\n').map(v=>v.trim()).filter(Boolean):undefined,correct:fd.get('correct')?.trim()};
  const questions=eeQuestionsWithType(s,id,type,config),previous=q.type;
  if(s.publication){const snapshot={...eePublicSnapshot(s),questions:questions.map(q=>{const p={...q};delete p.correct;delete p.optionScoring;delete p.missingChoiceOptions;return p;})};const {error}=await sb.from('ee_publications').update({snapshot}).eq('id',s.publication.id);if(error)throw error;}
  if(!EE.init(x).includes(s))return;s.questions=questions;s.compositionConfig ||= {};
  delete s.compositionConfig.referenceId;if(Array.isArray(s.compositionConfig.questionIds)){if(type==='nps')s.compositionConfig.questionIds=s.compositionConfig.questionIds.filter(value=>value!==id);else if(['scale','cnps'].includes(type)&&!s.compositionConfig.questionIds.includes(id))s.compositionConfig.questionIds.push(id);}
  s.updatedAt=EE.now();s.questionTypeHistory ||= [];s.questionTypeHistory.push({questionId:id,previous,type,changedAt:s.updatedAt});eeIntegrate(x,s);save();eeDesignOpen='advanced';render();eeMsg('Tipo actualizado y resultados recalculados. Respuestas conservadas.');void eeVerifySave('Diseño',s.id);
 }catch(err){if(feedback){feedback.textContent='No se pudo cambiar el tipo: '+err.message;feedback.setAttribute('role','alert');}eeSaveFeedback('No se pudo cambiar el tipo: '+err.message,'error',s.id);}finally{if(button)button.disabled=false;}
}

function eeHomeSourceOptions(x){return (x.surveys||[]).flatMap(s=>{const c=EE.composition({...s,responses:[]}),options=[];if(c.npsReference.questionIds.length)options.push({surveyId:s.id,key:'nps',label:s.title+' · NPS',type:'nps'});if(c.cnpsReference.questionIds.length)options.push({surveyId:s.id,key:'cnps',label:s.title+' · CNPS',type:'cnps'});options.push(...s.questions.filter(q=>['nps','cnps'].includes(q.type)).map(q=>({surveyId:s.id,key:'question:'+q.id,label:s.title+' · Pregunta individual · '+q.label,type:'question'})));options.push({surveyId:s.id,key:'global',label:s.title+' · Global del instrumento',type:'global'});return options;});}
function eeHomeSourcesPanel(x){const options=eeHomeSourceOptions(x);return `<section class="panel"><details><summary><b>Resultados que se muestran en Inicio</b></summary><form onsubmit="eeSaveHomeSources(event)">${[['ins_personas','INS Personas'],['ins_proceso','INS Proceso'],['cnps','CNPS']].map(([key,label])=>`<label>${label}<select name="${key}"><option value="">Automático / medición manual</option><option value="__manual__"${x.surveyHomeSources?.[key]?.manual?' selected':''}>Solo medición manual</option>${options.map(o=>`<option value="${safe(JSON.stringify([o.surveyId,o.key]))}"${x.surveyHomeSources?.[key]?.surveyId===o.surveyId&&x.surveyHomeSources[key].key===o.key?' selected':''}>${safe(o.label)}</option>`).join('')}</select></label>`).join('')}<p class="muted">Se muestra el último momento de la encuesta elegida. Automático usa el NPS o CNPS compuesto de una encuesta; si hay varias encuestas compatibles, elige una aquí.</p><button class="primary">Guardar fuentes de Inicio</button></form></details></section>`;}
function eeSaveHomeSources(e){e.preventDefault();try{const x=current(),fd=new FormData(e.target),available=eeHomeSourceOptions(x),sources={};for(const key of ['ins_personas','ins_proceso','cnps']){const value=fd.get(key);if(value==='__manual__'){sources[key]={manual:true};continue;}if(!value)continue;const [surveyId,metric]=JSON.parse(value);if(!available.some(o=>o.surveyId===surveyId&&o.key===metric))throw Error('La fuente seleccionada ya no existe.');sources[key]={surveyId,key:metric};}x.surveyHomeSources=sources;save();render();eeMsg('Fuentes de Inicio actualizadas.');}catch(err){eeMsg(err.message,true);}}
function eeHomeMetric(x,key){const selected=x.surveyHomeSources?.[key];if(selected?.manual)return null;let source=selected;if(!source){const type=key==='ins_personas'?'nps':key==='cnps'?'cnps':null;if(!type)return null;const candidates=eeHomeSourceOptions(x).filter(o=>o.type===type);if(candidates.length!==1)return candidates.length?{value:null,n:0,note:'Elige la fuente en Encuestas → Diseño'}:null;source=candidates[0];}const s=(x.surveys||[]).find(s=>s.id===source.surveyId);if(!s)return {value:null,n:0,note:'Encuesta de origen no disponible'};const e=EE.evolution(s),latest=e.series.at(-1);if(!latest)return {value:null,n:0,note:s.title+' · Sin respuestas'};const scoped={...s,responses:s.responses.filter(r=>(r.wave||'Base')===latest.wave)};const c=EE.composition(scoped);let metric;if(source.key==='global')metric=c.instrumentGlobal;else if(source.key==='nps')metric=c.npsReference;else if(source.key==='cnps')metric=c.cnpsReference;else{const id=source.key.slice(9),q=s.questions.find(q=>q.id===id);if(!q||!['nps','cnps'].includes(q.type))return {value:null,n:0,note:'Revisa el tipo de la pregunta de origen'};metric=c.questions.find(v=>v.questionIds[0]===id);if(!metric)return {value:null,n:0,note:'Pregunta sin escala compatible'};}return {value:metric.balance,n:metric.n,date:latest.date||'',period:latest.wave,note:s.title+' · '+latest.wave+' · '+metric.n+' personas',surveyId:s.id};}

async function eeUpdateSurveyKind(select){
 const s=eeSurvey(),x=current();if(!s||!x)return;
 const previous=s.kind,kind=String(select.value||'');
 const allowed=['SENTIR','NPS','CNPS','Conocimiento','Libre'];
 if(kind===previous)return;
 if(eeIsPriority(s)){select.value=previous;return eeMsg('La categoría de este instrumento de priorización es fija.',true);}
 if(!allowed.includes(kind)){select.value=previous;return eeMsg('Categoría no válida.',true);}
 select.disabled=true;
 try{
  if(s.publication?.id){
   const {data,error}=await sb.from('ee_publications')
    .update({snapshot:{...eePublicSnapshot(s),kind}})
    .eq('id',s.publication.id).select('id');
   if(error)throw error;
   if(!data?.length)throw Error('No se confirmó la actualización del enlace público.');
  }
  if(!EE.init(x).includes(s))throw Error('El instrumento seleccionado ya no está disponible.');
  s.kind=kind;s.updatedAt=EE.now();save();render();
  if(typeof eeVerifySave==='function')void eeVerifySave('Categoría de encuesta',s.id);
  else eeMsg('Categoría actualizada sin modificar preguntas ni respuestas.');
 }catch(error){
  if(select.isConnected){select.value=previous;select.disabled=false;}
  eeMsg('No se pudo cambiar la categoría: '+error.message,true);
 }
}
function eeSurveyKindPanel(s){return `<section class="panel"><details><summary><b>Tipo de encuesta</b></summary><form onsubmit="eeSaveSurveyKind(event)"><label>Tipo<select name="kind" required>${eeOptions(['SENTIR','NPS','CNPS','Conocimiento','Libre'],s.kind)}</select></label><p class="muted">Describe el instrumento. Cada pregunta conserva su propio tipo y sus respuestas.</p><button class="primary">Guardar tipo de encuesta</button></form></details></section>`;}
async function eeSaveSurveyKind(e){e.preventDefault();const s=eeSurvey(),x=current();if(!s)return;try{const kind=String(new FormData(e.target).get('kind')||'');if(!['SENTIR','NPS','CNPS','Conocimiento','Libre'].includes(kind))throw Error('Tipo de encuesta inválido.');if(s.publication){const {error}=await sb.from('ee_publications').update({snapshot:{...eePublicSnapshot(s),kind}}).eq('id',s.publication.id);if(error)throw error;}if(!EE.init(x).includes(s))return;s.kind=kind;s.updatedAt=EE.now();save();render();eeMsg('Tipo de encuesta actualizado. Preguntas y respuestas conservadas.');}catch(err){eeMsg(err.message,true);}}
