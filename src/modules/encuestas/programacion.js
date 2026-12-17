/* HACERLO — Configuración unificada de aplicación para TODOS los instrumentos. */
const EE_APPLICATION_WAVES=['Antes','Durante','Después','Todas'];
function eeApplicationMode(s){
 return EE_APPLICATION_WAVES.includes(s?.waveMode)?s.waveMode:
   EE_APPLICATION_WAVES.includes(s?.wave)?s.wave:'Antes';
}
function eeAssignedAudiences(x,s){
 const all=x?.audiences||[];
 if(Array.isArray(s?.audienceIds))return s.audienceIds.map(String).filter(id=>all.some(a=>String(a.id)===id));
 const legacy=s?.audienceId?String(s.audienceId):'';
 return legacy&&all.some(a=>String(a.id)===legacy)?[legacy]:[];
}
function eeTargetAudiences(x,s){
 const ids=eeAssignedAudiences(x,s);
 return (x?.audiences||[]).filter(a=>!ids.length||ids.includes(String(a.id)));
}
function eeLocalApplicationTime(iso){
 if(!iso)return '';
 const d=new Date(iso);if(!Number.isFinite(d.getTime()))return '';
 const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Bogota',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(d);
 const o=Object.fromEntries(parts.map(p=>[p.type,p.value]));
 return o.year+'-'+o.month+'-'+o.day+'T'+o.hour+':'+o.minute;
}
function eeParseApplicationTime(text){
 const v=String(text||'').trim();
 if(!v)return null;
 if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v))throw Error('Indica una fecha y hora válidas.');
 const result=new Date(v+':00-05:00');
 if(!Number.isFinite(result.getTime())||eeLocalApplicationTime(result.toISOString())!==v)throw Error('La fecha u hora no es válida.');
 return result.toISOString();
}
function eeApplicationCheck(s,at=Date.now()){
 const start=s?.applicationStart?Date.parse(s.applicationStart):null;
 const end=s?.applicationEnd?Date.parse(s.applicationEnd):null;
 if(start!==null&&Number.isFinite(start)&&at<start)return {ok:false,message:'La aplicación comienza el '+new Date(start).toLocaleString('es-CO',{timeZone:'America/Bogota'})+'.'};
 if(end!==null&&Number.isFinite(end)&&at>end)return {ok:false,message:'El período de aplicación terminó el '+new Date(end).toLocaleString('es-CO',{timeZone:'America/Bogota'})+'.'};
 return {ok:true,message:''};
}
function eeResponseWaves(s){
 return eeApplicationMode(s)==='Todas'?EE_APPLICATION_WAVES.slice(0,3):[s.wave||eeApplicationMode(s)||'Antes'];
}
function eeApplicationAudienceOptions(x,s){
 const audiences=eeTargetAudiences(x,s);
 if(!audiences.length)return '<option value="">Sin segmentar</option>';
 return '<option value="">Selecciona una audiencia</option>'+
   audiences.map(a=>'<option value="'+safe(a.id)+'">'+safe(a.name)+'</option>').join('');
}
function eeApplicationWaveOptions(s){
 const waves=eeResponseWaves(s);
 return waves.map(w=>'<option value="'+safe(w)+'">'+safe(w)+'</option>').join('');
}
const EE_SEGMENT_FIELDS=[{key:'vicepresidencia',id:'_ee_segment_vp',label:'Vicepresidencia'},{key:'direccion',id:'_ee_segment_dir',label:'Dirección'}];
const EE_SEGMENT_EXTRA_LIMIT=3;
function eeSegmentFields(s){
 return [...EE_SEGMENT_FIELDS,...(Array.isArray(s?.extraSegmentFields)?s.extraSegmentFields:[]).filter(f=>/^extra_[a-f0-9]{32}$/.test(f.key)&&f.label).slice(0,EE_SEGMENT_EXTRA_LIMIT).map(f=>({key:f.key,id:'_ee_segment_'+f.key,label:f.label}))];
}
function eeSegmentQuestions(s){
 if(s.anonymous===false||s.segmentedIdentity!==true)return [];
 return eeSegmentFields(s).filter(f=>s.segmentOptions?.[f.key]?.length).map(f=>({id:f.id,label:f.label,type:'choice',required:true,segmentField:f.key,options:[...new Set([...s.segmentOptions[f.key],'Prefiero no responder'])]}));
}
function eeSegmentValues(answers){
 const entries=EE_SEGMENT_FIELDS.map(f=>[f.key,answers?.[f.id]]);
 for(const [id,value] of Object.entries(answers||{})){
  if(/^_ee_segment_extra_[a-f0-9]{32}$/.test(id))entries.push([id.slice('_ee_segment_'.length),value]);
 }
 return Object.fromEntries(entries.filter(([,v])=>typeof v==='string'&&v));
}
function eeSegmentExportFields(s){
 const fields=new Map();
 if(s.segmentedIdentity===true||s.responses.some(r=>Object.keys(r.segments||{}).length)){
  for(const f of EE_SEGMENT_FIELDS)fields.set(f.key,f);
  for(const f of [...(s.segmentFieldHistory||[]),...eeSegmentFields(s)])if(/^extra_[a-f0-9]{32}$/.test(f.key))fields.set(f.key,f);
 }
 for(const r of s.responses)for(const key of Object.keys(r.segments||{}))if(/^extra_[a-f0-9]{32}$/.test(key)&&!fields.has(key))fields.set(key,{key,label:key});
 return [...fields.values()];
}
function eeExtraSegmentMarkup(f,options=[],active=true){
 return '<div data-ee-extra-field="'+safe(f.key)+'" class="ee-app-audiences" style="margin-top:10px;padding:12px"><input type="hidden" name="extraSegmentKeys" value="'+safe(f.key)+'"><div class="ee-app-grid"><label>Nombre del campo<input name="segment_label_'+safe(f.key)+'" value="'+safe(f.label||'')+'" maxlength="80" placeholder="Ej. Sede, equipo o región" '+(active?'required':'')+'></label><label>Opciones<textarea name="segment_'+safe(f.key)+'" rows="3" placeholder="Una opción por línea" '+(active?'required':'')+'>'+safe(options.join('\n'))+'</textarea></label></div><button type="button" class="secondary" onclick="eeRemoveSegmentField(this)">Quitar campo</button></div>';
}
function eeUpdateSegmentAddButton(form){
 const list=form?.querySelector('[data-ee-extra-list]'),button=form?.querySelector('[data-ee-extra-add]');
 if(button&&list)button.disabled=list.querySelectorAll('[data-ee-extra-field]').length>=EE_SEGMENT_EXTRA_LIMIT;
}
function eeAddSegmentField(button){
 const form=button.form,list=form?.querySelector('[data-ee-extra-list]');
 if(!list||list.querySelectorAll('[data-ee-extra-field]').length>=EE_SEGMENT_EXTRA_LIMIT)return;
 const key='extra_'+EE.uid().replace(/-/g,'');
 list.insertAdjacentHTML('beforeend',eeExtraSegmentMarkup({key,label:''}));
 list.lastElementChild.querySelector('input:not([type=hidden])')?.focus();eeUpdateSegmentAddButton(form);
}
function eeRemoveSegmentField(button){
 const form=button.form;button.closest('[data-ee-extra-field]')?.remove();eeUpdateSegmentAddButton(form);
}
function eeSegmentInputs(s){
 const fields=eeSegmentQuestions(s);if(!fields.length)return '';
 return '<div class="ee-response-meta"><div class="ee-segment-heading"><span>Respuesta anónima · segmentada</span><small>Estos datos nos ayudarán a comprender mejor la experiencia de cada grupo y a orientar las acciones.</small></div>'+fields.map(q=>'<label>'+safe(q.label)+'<select class="ee-segment-select" name="'+safe(q.id)+'" required><option value="" disabled selected hidden>Selecciona una opción</option>'+q.options.map(o=>'<option value="'+safe(o)+'">'+safe(o)+'</option>').join('')+'</select></label>').join('')+'</div>';
}
function eeIdentityControls(form){
 const mode=form?.elements?.namedItem('anonymous')?.value;
 const label=form?.querySelector('[data-ee-identity-field]');
 if(label){label.hidden=mode!=='false';const input=label.querySelector('input');if(input)input.required=mode==='false';}
 const segment=form?.querySelector('[data-ee-segment-config]');if(segment){segment.hidden=mode!=='segmented';segment.querySelectorAll('textarea,input[name^="segment_label_"]').forEach(t=>{t.required=mode==='segmented';});}
}
function eeParseSegmentOptions(value){
 const options=[...new Set(String(value||'').split(/\r?\n/).map(v=>v.trim()).filter(Boolean))];
 if(!options.length||options.length>200||options.some(o=>o.length>120))throw Error('Agrega entre 1 y 200 opciones por campo, de máximo 120 caracteres cada una.');
 return options;
}
// Reutiliza únicamente etiquetas organizacionales del portafolio autorizado.
// No consulta respuestas, nombres ni correos de las personas.
function eeSegmentOptionKey(value){
 return value.trim().replace(/\s+/g,' ').toLocaleLowerCase('es').normalize('NFD').replace(/[\u0300\u0301\u0302\u0308]/g,'').normalize('NFC');
}
function eeCollectRegisteredSegments(x,s,scope,portfolio=[]){
 const values={vicepresidencia:new Map(),direccion:new Map()};
 const add=(field,value)=>{
  if(typeof value!=='string')return;
  const label=value.trim(),key=eeSegmentOptionKey(label);
  if(!key||/[\r\n]/.test(label)||label.length>120||key==='prefiero no responder')return;
  if(!values[field].has(key))values[field].set(key,label);
 };
 const initiatives=scope==='portfolio'?[x,...portfolio.filter(i=>i!==x&&String(i.id)!==String(x.id))]:[x];
 for(const i of initiatives){
  for(const previous of i.surveys||[]){
   if(i===x&&(previous===s||previous.id===s?.id))continue;
   for(const f of EE_SEGMENT_FIELDS)for(const label of (Array.isArray(previous.segmentOptions?.[f.key])?previous.segmentOptions[f.key]:[]))add(f.key,label);
  }
  for(const item of [...(i.audiences||[]),...(i.audiencePeople||[])]){
   add('vicepresidencia',item.vicepresidency);
   add('direccion',item.direction);
  }
 }
 return Object.fromEntries(EE_SEGMENT_FIELDS.map(f=>[f.key,[...values[f.key].values()].sort((a,b)=>a.localeCompare(b,'es'))]));
}
function eeMergeRegisteredSegments(existing,registered){
 const lines=String(existing||'').split(/\r?\n/).map(v=>v.trim()).filter(Boolean);
 const known=new Set(lines.map(eeSegmentOptionKey));
 const added=[];
 for(const label of registered){
  const key=eeSegmentOptionKey(label);
  if(!known.has(key)){known.add(key);added.push(label);}
 }
 return {text:added.length?[...lines,...added].join('\n'):String(existing||''),added:added.length};
}
function eeImportRegisteredSegments(button){
 const form=button.form,x=current(),s=eeSurvey();
 if(!form||!x||!s)return;
 const status=form.querySelector('[data-ee-segment-import-status]');
 const scope=form.elements.namedItem('segmentImportScope').value;
 const portfolio=typeof db!=='undefined'&&Array.isArray(db.initiatives)?db.initiatives:[];
 const registered=eeCollectRegisteredSegments(x,s,scope,portfolio);
 const updates=EE_SEGMENT_FIELDS.map(f=>{
  const input=form.elements.namedItem('segment_'+f.key);
  return {input,...eeMergeRegisteredSegments(input.value,registered[f.key])};
 });
 if(updates.some(u=>u.added&&new Set(u.text.split(/\r?\n/).map(v=>v.trim()).filter(Boolean)).size>200)){
  status.textContent='La selección supera el límite de 200 opciones por campo. Prueba con esta iniciativa o reduce las opciones actuales.';
  return;
 }
 updates.forEach(u=>{if(u.added)u.input.value=u.text;});
 status.textContent=updates.some(u=>u.added)?'Se agregaron '+updates[0].added+' vicepresidencias y '+updates[1].added+' direcciones. Revisa las opciones y guarda la aplicación.':
  Object.values(registered).some(v=>v.length)?'Las opciones registradas ya están incluidas.':'No encontramos vicepresidencias ni direcciones registradas en este alcance. Puedes agregarlas manualmente.';
}
function eeSegmentReuseControls(){
 return '<div class="ee-segment-reuse"><label>Origen<select name="segmentImportScope"><option value="portfolio">Portafolio de la empresa</option><option value="initiative">Esta iniciativa</option></select></label>'+
 '<button type="button" class="secondary ee-segment-reuse-btn" aria-label="Traer vicepresidencias y direcciones ya registradas" title="Traer vicepresidencias y direcciones ya registradas" onclick="eeImportRegisteredSegments(this)">↓ Traer registradas</button></div>'+
 '<p class="muted ee-segment-import-status" data-ee-segment-import-status role="status" aria-live="polite"></p>';
}
function eeAppConfigPanel(x,s){
 const ids=eeAssignedAudiences(x,s),all=x.audiences||[],mode=eeApplicationMode(s);
 const options=EE_APPLICATION_WAVES;
 return '<section class="panel ee-app-config">'+
 '<div class="ee-app-top"><div><h3>Aplicación del instrumento</h3><p class="muted">Define a quién, cuándo y en qué ola se aplica.</p></div>'+
 '<span class="ee-app-state">'+(s.applicationStart&&s.applicationEnd?'Programada':'Sin fecha definida')+'</span></div>'+
 '<form onsubmit="eeSaveApplication(event)" class="ee-app-form">'+
 '<div class="ee-app-grid"><label>Inicio de aplicación (Colombia)<input type="datetime-local" name="applicationStart" value="'+safe(eeLocalApplicationTime(s.applicationStart))+'"></label>'+
 '<label>Fin de aplicación (Colombia)<input type="datetime-local" name="applicationEnd" value="'+safe(eeLocalApplicationTime(s.applicationEnd))+'"></label>'+
 '<label>Ola<select name="waveMode">'+options.map(w=>'<option value="'+safe(w)+'"'+(w===mode?' selected':'')+'>'+safe(w)+'</option>').join('')+'</select></label></div>'+
 '<div class="ee-app-identity"><label>Identificación de respuestas<select name="anonymous" onchange="eeIdentityControls(this.form)">'+
 '<option value="true"'+(s.anonymous!==false&&s.segmentedIdentity!==true?' selected':'')+'>Anónima · no solicitar identificación</option>'+
 '<option value="segmented"'+(s.anonymous!==false&&s.segmentedIdentity===true?' selected':'')+'>Anónima · segmentada</option>'+
 '<option value="false"'+(s.anonymous===false?' selected':'')+'>Identificada · solicitar un dato</option></select></label>'+
 '<label data-ee-identity-field '+(s.anonymous!==false?'hidden':'')+'>Nombre del dato a solicitar<input name="identityLabel" maxlength="80" value="'+safe(s.identityLabel||'Nombre o identificación')+'" '+(s.anonymous===false?'required':'')+' placeholder="Ej. Nombre, cédula o código"></label></div>'+
 '<div data-ee-segment-config '+(s.anonymous!==false&&s.segmentedIdentity===true?'':'hidden')+'><p class="muted">Agrega una opción por línea. No solicites nombres, correos ni otros identificadores personales. Cada campo requiere elegir una opción. Se incluirá automáticamente «Prefiero no responder».</p>'+eeSegmentReuseControls()+'<div class="ee-app-grid ee-segment-main">'+EE_SEGMENT_FIELDS.map(f=>'<label>'+safe(f.label)+'<textarea name="segment_'+f.key+'" rows="4" placeholder="Una opción por línea" '+(s.anonymous!==false&&s.segmentedIdentity===true?'required':'')+'>'+safe((s.segmentOptions?.[f.key]||[]).join('\n'))+'</textarea></label>').join('')+'</div>'+
 '<div data-ee-extra-list>'+eeSegmentFields(s).slice(EE_SEGMENT_FIELDS.length).map(f=>eeExtraSegmentMarkup(f,s.segmentOptions?.[f.key]||[],s.anonymous!==false&&s.segmentedIdentity===true)).join('')+'</div>'+
 '<button type="button" class="secondary" data-ee-extra-add onclick="eeAddSegmentField(this)" '+(eeSegmentFields(s).length>=EE_SEGMENT_FIELDS.length+EE_SEGMENT_EXTRA_LIMIT?'disabled':'')+'>+ Agregar campo de segmentación</button><p class="muted">Hasta 3 campos adicionales. Solo se mostrarán los que configures.</p></div>'+
 '<fieldset class="ee-app-audiences"><legend>Audiencias de la aplicación</legend>'+
 '<label class="ee-audience-toggle"><input type="checkbox" name="collectAudience" value="true" '+(s.collectAudience===true?'checked':'')+
 '><span><strong>Solicitar audiencia a quien responde</strong><small>Opcional. Si está desactivado, se comparte un enlace general y no se pregunta por audiencia.</small></span></label>'+
 (all.length?'<div class="ee-app-audlist">'+all.map(a=>'<label class="ee-app-auditem"><input type="checkbox" name="audienceIds" value="'+safe(a.id)+'"'+(ids.includes(String(a.id))?' checked':'')+'><span>'+safe(a.name)+'</span></label>').join('')+'</div><p class="muted">Marca una o varias. Sin marcas: disponible para todas las audiencias.</p>':'<p class="muted">No tienes audiencias creadas. El instrumento se registra sin segmentación.</p>')+
 '</fieldset><div class="ee-app-footer"><span class="muted">Horario de Colombia (UTC−5). El intervalo limita la recepción pública e interna; las respuestas históricas permanecen.</span>'+
 '<button class="primary" type="submit">Guardar aplicación</button></div></form></section>';
}
async function eeSaveApplication(event){
 event.preventDefault();
 const x=current(),s=eeSurvey();if(!x||!s)return;
 const form=event.target,fd=new FormData(form),mode=String(fd.get('waveMode')||'Antes');
 try{
  if(!EE_APPLICATION_WAVES.includes(mode))throw Error('Selecciona una ola permitida.');
  const start=eeParseApplicationTime(fd.get('applicationStart'));
  const end=eeParseApplicationTime(fd.get('applicationEnd'));
  if(Boolean(start)!==Boolean(end))throw Error('Selecciona ambas fechas: inicio y fin.');
  if(start&&end&&Date.parse(end)<=Date.parse(start))throw Error('El fin debe ser posterior al inicio.');
  const validIds=new Set((x.audiences||[]).map(a=>String(a.id)));
  const audienceIds=[...new Set(fd.getAll('audienceIds').map(String))];
  if(audienceIds.some(id=>!validIds.has(id)))throw Error('Hay una audiencia que ya no existe.');
  const anonymous=fd.get('anonymous')!=='false';
  const segmentedIdentity=fd.get('anonymous')==='segmented';
  let extraSegmentFields=s.extraSegmentFields||[],segmentFieldHistory=s.segmentFieldHistory||[],segmentOptions=s.segmentOptions||{};
  if(segmentedIdentity){
   const keys=fd.getAll('extraSegmentKeys').map(String);
   if(keys.length>EE_SEGMENT_EXTRA_LIMIT||new Set(keys).size!==keys.length||keys.some(k=>!/^extra_[a-f0-9]{32}$/.test(k)))throw Error('Puedes agregar hasta 3 campos adicionales.');
   extraSegmentFields=keys.map(key=>({key,label:String(fd.get('segment_label_'+key)||'').trim()}));
   const labels=[...EE_SEGMENT_FIELDS,...extraSegmentFields].map(f=>f.label.toLocaleLowerCase('es'));
   if(extraSegmentFields.some(f=>f.label.length<2||f.label.length>80)||new Set(labels).size!==labels.length)throw Error('Define nombres distintos para los campos de segmentación (2 a 80 caracteres).');
   segmentOptions=Object.fromEntries([...EE_SEGMENT_FIELDS,...extraSegmentFields].map(f=>[f.key,eeParseSegmentOptions(fd.get('segment_'+f.key))]));
   segmentFieldHistory=[...new Map([...segmentFieldHistory,...(s.extraSegmentFields||[]),...extraSegmentFields].map(f=>[f.key,f])).values()];
  }
  const identityLabel=String(fd.get('identityLabel')||'Nombre o identificación').trim();
  if(!anonymous&&(identityLabel.length<2||identityLabel.length>80))throw Error('Define el nombre del dato que solicitarás a la persona.');
  const collectAudience=fd.get('collectAudience')==='true';
  const updated={...s,anonymous,identityLabel,segmentedIdentity,segmentOptions,extraSegmentFields,segmentFieldHistory,collectAudience,audienceIds,audienceId:audienceIds.length===1?audienceIds[0]:'',
    waveMode:mode,wave:mode==='Todas'?(EE_APPLICATION_WAVES.includes(s.wave)?s.wave:'Antes'):mode,
    applicationStart:start,applicationEnd:end,
    updatedAt:EE.now()};
  if(s.publication?.id){
   const snapshot=eePublicSnapshot(updated);
   const {data:rows,error}=await sb.from('ee_publications').update({snapshot}).eq('id',s.publication.id).select('id');
   if(error)throw Error('No fue posible sincronizar el enlace público: '+error.message);
   if(!rows?.length)throw Error('Supabase no confirmó la actualización de la encuesta compartida.');
  }
  Object.assign(s,updated);save();render();if(typeof eeVerifySave==='function')void eeVerifySave('Configuración de aplicación',s.id);else eeMsg('Configuración actualizada.');
 }catch(error){eeMsg(error.message,true);}
}
