/* Distribución independiente, transversal al Estudio de contenidos.
   Los archivos se mantienen privados. Publicar un enlace es una decisión explícita. */
function csLinkSource(x,s){
 const row=csRow(x,s),r=csResources(row?.action).find(v=>v.id===s.id);
 if(!row||!r||s.dirty||x.temporary||!x._cloudId||!row.action.id)throw Error('Guarda el recurso en una iniciativa antes de compartir un enlace.');
 return {resource:r,request:{initiativeId:x._cloudId,area:row.open?'open':'planned',actionId:String(row.action.id),resourceId:String(r.id)}};
}
async function csLinkRequest(body){
 if(typeof cloudReady==='undefined'||!cloudReady)throw Error('Inicia sesión para distribuir un recurso.');
 const {data:{session}}=await sb.auth.getSession();
 if(!session?.access_token)throw Error('Tu sesión ha expirado.');
 const r=await fetch(SUPABASE_URL+'/functions/v1/hacerlo-resource-links',{method:'POST',headers:{apikey:SUPABASE_PUBLISHABLE_KEY,Authorization:'Bearer '+session.access_token,'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(25000)});
 const data=await r.json().catch(()=>null);if(!r.ok||!data)throw Error(data?.detail||'No se pudo gestionar el enlace.');return data;
}
function csResourceLinkHTML(s){
 const canShare=!!s.id&&!s.dirty&&!s.busy&&!csVideoJob,meta=s.resourceLinkInfo,revision=csResources(csRow(current(),s)?.action).find(r=>r.id===s.id)?.updatedAt;
 return '<div class="cs-link-panel"><div class="cs-buttons"><button type="button" class="secondary cs-small" data-cs-resource-link onclick="csShareLink()" '+(canShare?'':'disabled')+'>Compartir enlace</button>'+(s.id&&!s.dirty?'<button type="button" class="secondary cs-small" onclick="csRevokeLink()" '+(s.busy?'disabled':'')+'>Desactivar enlace</button>':'')+'</div>'+
 (!s.id||s.dirty?'<small>Guarda el recurso antes de generar su enlace.</small>':meta?.active&&meta.revision!==revision?'<small>Enlace de la versión anterior. Actualízalo al compartir.</small>':meta?.active?'<small>Enlace activo · '+Number(meta.stats?.opens||0)+' aperturas anónimas · '+Number(meta.stats?.completed||0)+' finalizaciones declaradas</small>':'')+
 '<p data-cs-link-status role="status" aria-live="polite">'+csEsc(s.resourceLinkNotice||'')+'</p></div>';
}
function csLinkNotice(s,message){s.resourceLinkNotice=message;const el=document.querySelector('[data-cs-link-status]');if(el)el.textContent=message;}
async function csLinkArtifact(x,s,d,stillCurrent){
 let last=csMatchingExport(s,d);
 if(!last){
  if(csProduction(d).voice==='device'&&!confirm('La voz del navegador no se exporta. ¿Generar y publicar este video sin audio?'))throw Error('Publicación cancelada.');
  s.busy=false;await csExportVideo({forLink:true});if(!stillCurrent())throw Error('El recurso cambió durante la generación.');
  s.busy=true;last=csMatchingExport(s,d);
 }
 if(!last?.blob?.size)throw Error('No se generó el video. Reintenta desde un navegador compatible.');
 const mime=last.blob.type.includes('mp4')?'video/mp4':'video/webm',ext=mime==='video/mp4'?'mp4':'webm';
 const file=new File([last.blob],last.name,{type:mime});
 if(file.size>VL_LIMIT)throw Error('El video supera 1 GB.');
 csLinkNotice(s,'Cargando el video en la nube…');
 const duration=await vlDuration(file);
 if(d.videoQuestion?.at!=='end'&&d.videoQuestion&&d.videoQuestion.at>=duration)throw Error('La pregunta está configurada después de finalizar el video. Corrige el segundo y vuelve a guardar.');
 const [path,...parts]=await vlUploadParts(file,x,mime,ext,s);
 if(!stillCurrent())throw Error('El recurso cambió mientras se cargaba.');
 return {path,parts,mime,duration,threshold:90};
}
async function csShareLink(){
 const x=current(),s=csGet(x);if(s.busy||csVideoJob)return;
 let source;
 try{source=csLinkSource(x,s);}catch(e){csLinkNotice(s,e.message);return;}
 const {resource,request}=source,ref=s.ref,id=s.id,revision=resource.updatedAt;
 const stillCurrent=()=>csUI===s&&csKey(current())===s.key&&s.ref===ref&&s.id===id&&!s.dirty&&csResources(csRow(current(),s)?.action).find(r=>r.id===id)?.updatedAt===revision;
 s.busy=true;csLinkNotice(s,'Confirmando recurso guardado…');csRefresh();
 try{
  const synced=await confirmCloudSave();if(!synced?.ok)throw Error(synced?.message||'No se confirmó el guardado en la nube.');
  let meta=await csLinkRequest({...request,action:'status'});
  if(!stillCurrent())return;
  if(!meta.active||meta.revision!==revision){
   if(!confirm(meta.active?'¿Actualizar el contenido de este enlace? Los destinatarios verán la nueva versión.':'¿Publicar un enlace de este recurso? Cualquier persona que lo reciba podrá abrirlo hasta que lo desactives. Comparte solo contenido autorizado.'))return;
   let artifact;
   if(resource.kind==='video'&&!resource.content.learningVideo)artifact=await csLinkArtifact(x,s,resource.content,stillCurrent);
   if(!stillCurrent())return;
   csLinkNotice(s,'Publicando enlace seguro…');
   meta=await csLinkRequest({...request,action:'publish',revision,...(artifact?{artifact}:{})});
  }
  if(!stillCurrent())return;
  if(!meta.active||!/^https:\/\/app\.hacerlofc\.com\/recurso\.html#[a-f0-9]{64}$/.test(meta.url||''))throw Error('El servidor no confirmó un enlace válido.');
  s.resourceLinkInfo=meta;csLinkNotice(s,'Enlace disponible.');
  acShareOpen({title:resource.content.title,recipientScope:csRow(x,s)?.action,body:'Te comparto este recurso de aprendizaje: '+meta.url,note:'Enlace alojado en HACERLO. Puedes enviarlo por el canal que elijas. Se registran aperturas anónimas; la entrega no está confirmada.'});
 }catch(e){if(stillCurrent())csLinkNotice(s,e.message);}
 finally{if(csUI===s&&s.ref===ref){s.busy=false;csRefresh();}}
}
async function csRevokeLink(){
 const x=current(),s=csGet(x);if(s.busy)return;
 let source;try{source=csLinkSource(x,s);}catch(e){csLinkNotice(s,e.message);return;}
 if(!confirm('¿Desactivar el enlace de este recurso? Bloqueará nuevas aperturas. Los accesos registrados y archivos ya descargados se conservan; las URLs temporales de video pueden seguir funcionando hasta expirar.'))return;
 const ref=s.ref,id=s.id;
 s.busy=true;csRefresh();
 try{const meta=await csLinkRequest({...source.request,action:'revoke'});if(csUI===s&&s.ref===ref&&s.id===id){s.resourceLinkInfo=meta;csLinkNotice(s,'Enlace desactivado.');}}
 catch(e){if(csUI===s&&s.ref===ref&&s.id===id)csLinkNotice(s,e.message);}
 finally{if(csUI===s&&s.ref===ref){s.busy=false;csRefresh();}}
}

async function csDownloadImportedVideo(){
 const x=current(),s=csGet(x),v=s.draft?.learningVideo;if(s.busy||!v)return;
 const ref=s.ref,id=s.id;
 try{
  s.busy=true;csLinkNotice(s,'Preparando descarga…');csRefresh();
  if(vlRecent?.path===v.path){csDownload(vlRecent.file,csFilename(s.draft,v.mime==='video/mp4'?'mp4':'webm'));return;}
  if(!cloudReady||!x._cloudId)throw Error('Inicia sesión para descargar el video.');
  const paths=[v.path,...(v.parts||[])],{data,error}=await sb.storage.from(VL_BUCKET).createSignedUrls(paths,1800);
  const urls=paths.map(path=>data?.find(item=>item.path===path)?.signedUrl);
  if(error||urls.some(u=>!u))throw Error('El archivo de video no está disponible.');
  const parts=[];
  for(const url of urls){
   if(csUI!==s||csKey(current())!==s.key||s.ref!==ref||s.id!==id)return;
   const res=await fetch(url,{cache:'no-store'});if(!res.ok)throw Error('No se pudo descargar el video.');
   parts.push(await res.blob());csLinkNotice(s,'Descargando video… '+Math.floor(100*parts.length/urls.length)+'%');
  }
  if(csUI===s&&s.ref===ref&&s.id===id){csDownload(new Blob(parts,{type:v.mime}),csFilename(s.draft,v.mime==='video/mp4'?'mp4':'webm'));csLinkNotice(s,'Descarga iniciada.');}
 }catch(e){if(csUI===s&&s.ref===ref)csLinkNotice(s,e.message);}
 finally{if(csUI===s&&s.ref===ref){s.busy=false;csRefresh();}}
}
