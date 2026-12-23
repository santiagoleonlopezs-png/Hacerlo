/* Player and server-confirmed recording of unique watched ranges. No audio or images recorded. */
let routeVideo=null;
function routeVideoHTML(s){
 const v=s.step.video,p=s.videoProgress||{},q=v.question;
 return '<section class="lr-video-watch"><video id="lr-video-player" controls playsinline preload="metadata" aria-label="Video de aprendizaje"></video><div class="lr-video-status"><strong id="lr-video-percent">'+Math.floor(100*(p.watchedSeconds||0)/v.duration)+'% visto</strong><span>'+v.threshold+'% requerido</span></div><progress id="lr-video-progress" max="100" value="0"></progress><small id="lr-video-message" role="status">Preparando video privado…</small><button class="secondary" id="lr-video-retry" type="button" hidden>Reintentar registro</button>'+(q?'<div class="lr-video-question" id="lr-video-question" hidden><strong>'+routeEsc(q.question)+'</strong><form id="lr-video-answer"><fieldset>'+q.options.map((o,i)=>'<label class="lr-choice"><input type="radio" name="answer" value="'+i+'" required><span>'+routeEsc(o)+'</span></label>').join('')+'</fieldset><button class="primary">Responder y continuar</button></form><p id="lr-video-feedback" role="status"></p></div>':'')+'<form id="route-step"><button class="primary" disabled>Completar actividad y continuar</button></form><small>Se registra el tiempo de reproducción y las respuestas, no lo que haces frente a la pantalla.</small></section>';
}
function routeVideoUpdate(c,p){
 if(routeVideo!==c||!c.el.isConnected)return;
 c.progress=p;const v=c.state.step.video,percent=Math.min(100,Math.floor((p.watchedSeconds||0)/v.duration*100+0.001)),get=id=>document.getElementById(id);
 get('lr-video-percent').textContent=percent+'% visto';get('lr-video-progress').value=percent;
 const panel=get('lr-video-question'),f=get('lr-video-answer'),feedback=get('lr-video-feedback');
 if(panel){panel.hidden=!p.questionReady&&p.answer==null;if(p.answer!=null){f.hidden=true;feedback.textContent=(p.correct?'¡Correcto! ':'Revisa este refuerzo: ')+(p.feedback||'');}else if(p.questionReady){c.el.pause();f.hidden=false;}}
 const button=get('route-step')?.querySelector('button');if(button)button.disabled=!p.completed;
 get('lr-video-message').textContent=p.completed?'Requisito cumplido. Puedes continuar.':p.questionReady&&p.answer==null?'Responde para seguir reproduciendo.':'Tu avance se está guardando automáticamente.';
}
function routeVideoRecord(c,from,to){
 if(!Number.isFinite(from)||!Number.isFinite(to)||to<=from||to-from>2.8)return;
 const last=c.segments.at(-1);
 if(last&&Math.abs(last.to-from)<0.1&&to-last.from<=10)last.to=to;
 else c.segments.push({from,to});
}
function routeVideoFlush(c=routeVideo){
 if(!c)return Promise.resolve();if(c.sending)return c.sending;
 c.sending=(async()=>{while(c.segments.length&&routeVideo===c){const seg=c.segments.shift();try{const r=await routeRequest({action:'video',session:routeSession,step:c.state.next,event:'watch',from:seg.from,to:seg.to},routeInfo.loginRequired);routeVideoUpdate(c,r.progress);c.failed=false;}catch(e){c.segments.unshift(seg);c.failed=true;c.el.pause();if(c.el.isConnected){document.getElementById('lr-video-message').textContent='No se pudo guardar el tramo. '+e.message;document.getElementById('lr-video-retry').hidden=false;}break;}}})().finally(()=>{c.sending=null;});return c.sending;
}
async function routeVideoMount(s){
 const el=document.getElementById('lr-video-player');if(!el)return;
 const c={state:s,el,progress:s.videoProgress||{},last:null,segments:[],sending:null,failed:false,ready:false,checkPause:false};routeVideo=c;
 const msg=document.getElementById('lr-video-message'),retry=document.getElementById('lr-video-retry'),v=s.step.video;
 const open=async()=>{try{if(!v.url&&!v.urls?.length)throw Error('El archivo de video no está disponible. Actualiza el avance o contacta al responsable.');if(v.urls?.length&&!el.src){
 await vlPlayParts(el,v.urls,v.mime,n=>{msg.textContent='Preparando video… '+n+'%';});
 if(!el.isConnected||routeVideo!==c)return;
 }
 const r=await routeRequest({action:'video',session:routeSession,step:s.next,event:'open'},routeInfo.loginRequired);if(routeVideo!==c||!el.isConnected)return;c.ready=true;retry.hidden=true;routeVideoUpdate(c,r.progress);if(v.url)el.src=v.url;else if(el.readyState&&c.progress.position>0)el.currentTime=c.progress.position;}catch(e){msg.textContent=e.message;retry.hidden=false;}};
 retry.addEventListener('click',async()=>{retry.hidden=true;if(!c.ready){await open();return;}c.failed=false;await routeVideoFlush(c);});
 el.addEventListener('loadedmetadata',()=>{if(Math.abs(el.duration-v.duration)>1){c.failed=true;el.pause();msg.textContent='La duración del archivo cambió. Solicita al responsable actualizar el recurso.';return;}if(c.progress.position>0&&c.progress.position<el.duration-0.2)el.currentTime=c.progress.position;});
 el.addEventListener('error',()=>{msg.textContent='No se pudo reproducir el archivo. Comprueba tu conexión o actualiza el avance.';});
 el.addEventListener('playing',()=>{if(!c.ready||c.failed||c.progress.questionReady&&c.progress.answer==null){el.pause();return;}c.last=el.currentTime;});
 el.addEventListener('seeking',()=>{c.last=null;void routeVideoFlush(c);});
 el.addEventListener('seeked',()=>{c.last=el.paused?null:el.currentTime;});
 const sample=c.sample=()=>{if(el.seeking||c.last==null)return;const now=Math.min(el.currentTime,v.duration);routeVideoRecord(c,c.last,now);c.last=now;};
 el.addEventListener('timeupdate',()=>{if(el.paused||el.seeking||c.failed)return;sample();const q=v.question;if(q&&q.at!=='end'&&c.progress.answer==null&&c.segments.some(t=>t.from<=Number(q.at)&&t.to>Number(q.at))&&!c.checkPause){c.checkPause=true;el.pause();void routeVideoFlush(c).finally(()=>{if(!c.progress.questionReady&&!c.failed){c.checkPause=false;}});}else if(c.segments.reduce((n,x)=>n+x.to-x.from,0)>=5)void routeVideoFlush(c);});
 el.addEventListener('pause',()=>{sample();c.last=null;if(!c.failed)void routeVideoFlush(c);});
 el.addEventListener('ended',()=>{sample();c.last=null;void routeVideoFlush(c);});
 document.getElementById('lr-video-answer')?.addEventListener('submit',async e=>{e.preventDefault();if(c.failed||routeBusy)return;const f=e.currentTarget,button=f.querySelector('button');button.disabled=true;try{await routeVideoFlush(c);if(c.failed)throw Error('Reintenta guardar el tramo primero.');const r=await routeRequest({action:'video',session:routeSession,step:s.next,event:'answer',answer:new FormData(f).get('answer')},routeInfo.loginRequired);routeVideoUpdate(c,r.progress);}catch(err){msg.textContent=err.message;}finally{button.disabled=false;}});
 await open();
}
async function routeVideoStop(){const c=routeVideo;if(!c)return;if(c.el.isConnected){c.sample?.();c.el.pause();}await routeVideoFlush(c);routeVideo=null;}
