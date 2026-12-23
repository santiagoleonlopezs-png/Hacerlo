/* Video original de aprendizaje: almacenamiento privado, pregunta y umbral de reproducción. */
const VL_BUCKET='hacerlo-learning-video',VL_LIMIT=40*1024*1024;
const vlPath=/^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(mp4|webm)$/i;
function vlNormalize(v){
 const path=String(v?.path||''),mime=String(v?.mime||''),duration=Number(v?.duration),threshold=Number(v?.threshold??90);
 if(!vlPath.test(path)||!['video/mp4','video/webm'].includes(mime)||!path.endsWith(mime==='video/mp4'?'.mp4':'.webm')||!Number.isFinite(duration)||duration<1||duration>3600||![80,90,100].includes(threshold))throw Error('Carga un video MP4 o WebM válido y selecciona un porcentaje de finalización.');
 let question=null;
 if(v.question){
  const q=v.question,at=q.at==='end'?'end':Number(q.at),questionText=csClip(q.question,350),options=csList(q.options).map(a=>csClip(a,200)),correctIndex=Number(q.correctIndex),feedback=csClip(q.feedback,350);
  if(at!=='end'&&(!Number.isInteger(at)||at<1||at>=duration))throw Error('La pregunta debe ubicarse antes de finalizar el video.');
  if(!questionText||!feedback||options.length<2||options.length>5||options.some(a=>!a)||new Set(options.map(a=>a.toLowerCase())).size!==options.length||!Number.isInteger(correctIndex)||correctIndex<0||correctIndex>=options.length)throw Error('Completa la pregunta, opciones distintas, respuesta correcta y retroalimentación.');
  question={at,question:questionText,options,correctIndex,feedback};
 }
 return {path,mime,duration:Math.round(duration*1000)/1000,name:csClip(v.name,100),threshold,question};
}
function vlDirty(s){s.dirty=true;s.preview=false;s.answers={};}
function vlInput(k,v){const s=csGet(current()),d=s.draft?.learningVideo;if(!d||s.busy)return;
 if(k==='questionEnabled'){d.question=v?{at:'end',question:'',options:['','',''],correctIndex:0,feedback:''}:null;vlDirty(s);csRefresh();return;}
 if(k==='threshold')d.threshold=Number(v);
 else if(d.question){if(k==='moment'){d.question.at=v==='end'?'end':Math.max(1,Math.floor(d.duration/2));vlDirty(s);csRefresh();return;}if(k==='at')d.question.at=Number(v);else if(k==='options')d.question.options=v.split(/\r?\n/);else if(k==='correctIndex')d.question.correctIndex=Number(v)-1;else if(['question','feedback'].includes(k))d.question[k]=v;}
 vlDirty(s);const el=document.querySelector('[data-cs-draft-status]');if(el)el.textContent='Cambios sin guardar';
}
function vlDuration(file){return new Promise((resolve,reject)=>{const v=document.createElement('video'),url=URL.createObjectURL(file);let timer;
 const done=(err,result)=>{clearTimeout(timer);v.removeAttribute('src');v.load();URL.revokeObjectURL(url);err?reject(err):resolve(result);};
 v.preload='metadata';v.onloadedmetadata=()=>{const n=v.duration;done(!Number.isFinite(n)||n<1||n>3600?Error('El video debe durar entre 1 segundo y 60 minutos.'):null,n);};v.onerror=()=>done(Error('El navegador no puede leer este video. Usa MP4 (H.264) o WebM.'));timer=setTimeout(()=>done(Error('No se pudo leer la duración del video.')),15000);v.src=url;
});}
async function vlUpload(el){const file=el.files?.[0],x=current(),s=csGet(x);if(!file||s.busy||s.kind!=='video')return;el.value='';
 try{const ext=file.name.split('.').pop().toLowerCase(),mime=ext==='mp4'?'video/mp4':ext==='webm'?'video/webm':'';
 if(!mime||!file.size||file.size>VL_LIMIT)throw Error('Selecciona un MP4 o WebM de hasta 40 MB.');
 if(!cloudReady||!x._cloudId||!sb?.storage)throw Error('Inicia sesión y sincroniza la iniciativa antes de cargar.');
 if(!confirm('¿Tienes autorización para almacenar y compartir este video con los participantes de la ruta?'))return;
 s.busy=true;s.notice='Cargando video…';csRefresh();
 const duration=await vlDuration(file),path=x._cloudId+'/'+crypto.randomUUID()+'.'+ext;
 const {error}=await sb.storage.from(VL_BUCKET).upload(path,file,{contentType:mime,upsert:false});if(error)throw Error(error.message);
 if(csUI!==s||csKey(current())!==s.key)return;
 s.draft.learningVideo={path,mime,name:file.name,duration,threshold:s.draft.learningVideo?.threshold??90,question:null};
 vlDirty(s);s.preview=true;s.notice='Video cargado. Configura la pregunta y guarda el recurso.';
 }catch(e){if(csUI===s)s.notice='No se pudo cargar: '+e.message;}finally{if(csUI===s){s.busy=false;csRefresh();}}
}
function vlDetach(){const s=csGet(current());if(!s.draft?.learningVideo||s.busy||!confirm('¿Volver al editor de escenas? El archivo se conserva para las rutas ya publicadas.'))return;delete s.draft.learningVideo;if(!s.draft.sections?.length)s.draft.sections=[{heading:'',body:'',narration:''}];vlDirty(s);csRefresh();}
function vlEditor(s){const v=s.draft.learningVideo,q=v?.question,disabled=s.busy?'disabled':'',field=(label,key,value,rows=0)=>'<label>'+label+(rows?'<textarea rows="'+rows+'" oninput="vlInput(\''+key+'\',this.value)" '+disabled+'>'+csEsc(value)+'</textarea>':'<input value="'+csEsc(value)+'" oninput="vlInput(\''+key+'\',this.value)" '+disabled+'>')+'</label>';
 return '<div class="vl-panel"><div class="vl-head"><div><strong>Video de aprendizaje</strong><small>Sube un video terminado para medir su reproducción.</small></div><label class="vl-file secondary">'+(v?'Cambiar video':'Cargar MP4 o WebM')+'<input type="file" accept="video/mp4,video/webm,.mp4,.webm" onchange="vlUpload(this)" '+disabled+'></label></div><small>Máximo 40 MB · hasta 60 min · almacenamiento privado</small>'+(v?'<div class="vl-file-info"><strong>'+csEsc(v.name)+'</strong><small>'+Math.floor(v.duration/60)+' min '+Math.floor(v.duration%60)+' s</small><button class="secondary cs-small" type="button" onclick="vlDetach()" '+disabled+'>Volver a crear escenas</button></div><label>Porcentaje de video requerido<select onchange="vlInput(\'threshold\',this.value)" '+disabled+'>'+[80,90,100].map(a=>'<option value="'+a+'" '+(Number(v.threshold)===a?'selected':'')+'>'+a+'%</option>').join('')+'</select></label><label class="vl-check"><input type="checkbox" '+(q?'checked':'')+' onchange="vlInput(\'questionEnabled\',this.checked)" '+disabled+'> Agregar pregunta de comprobación</label>'+(q?'<div class="vl-question"><label>Momento de la pregunta<select onchange="vlInput(\'moment\',this.value)" '+disabled+'><option value="end" '+(q.at==='end'?'selected':'')+'>Al completar el porcentaje requerido</option><option value="during" '+(q.at!=='end'?'selected':'')+'>Durante el video</option></select></label>'+(q.at!=='end'?'<label>Segundo del video<input type="number" min="1" max="'+Math.ceil(v.duration-1)+'" value="'+csEsc(q.at)+'" oninput="vlInput(\'at\',this.value)" '+disabled+'></label>':'')+field('Pregunta','question',q.question,2)+field('Opciones (una por línea)','options',csList(q.options).join('\n'),3)+'<label>Opción correcta (número)<input type="number" min="1" max="5" value="'+(q.correctIndex+1)+'" oninput="vlInput(\'correctIndex\',this.value)" '+disabled+'></label>'+field('Retroalimentación','feedback',q.feedback,2)+'</div>':''):'<small>O continúa creando el guion y las escenas con las opciones de abajo.</small>')+'</div>';
}
function vlStudioPreview(d){return '<div class="vl-panel"><h3>'+csEsc(d.title)+'</h3><p>'+csEsc(d.summary)+'</p><video data-vl-preview controls playsinline preload="metadata" aria-label="Vista previa del video"></video><p class="cs-note">'+d.learningVideo.threshold+'% requerido'+(d.learningVideo.question?' · Pregunta '+(d.learningVideo.question.at==='end'?'al completar el video':'en el segundo '+d.learningVideo.question.at):'')+'. El avance se registra al publicarlo en una ruta.</p>'+(d.learningVideo.question?'<div class="vl-question"><strong>'+csEsc(d.learningVideo.question.question)+'</strong><ul>'+d.learningVideo.question.options.map(o=>'<li>'+csEsc(o)+'</li>').join('')+'</ul></div>':'')+'</div>';}
async function vlPreviewMount(){const s=csUI,el=document.querySelector('[data-vl-preview]'),v=s?.draft?.learningVideo;if(!el||!v||el.dataset.loaded)return;el.dataset.loaded='1';try{const {data,error}=await sb.storage.from(VL_BUCKET).createSignedUrl(v.path,1800);if(error)throw Error(error.message);if(csUI===s&&el.isConnected)el.src=data.signedUrl;}catch(e){if(csUI===s)csNotice('No se pudo reproducir: '+e.message);}}
