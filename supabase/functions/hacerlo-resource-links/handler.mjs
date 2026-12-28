/* Pure validation; never copy initiative state or private media paths to the public response. */
export class Fault extends Error{constructor(message,status=400){super(message);this.status=status;}}
export const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
export const tokenPattern=/^[a-f0-9]{64}$/;
const kinds=['capsule','capsuleQuiz','quiz','guide','podcast','video','infographic'];
const clip=(v,n)=>typeof v==='string'?v.trim().slice(0,n):'';
const list=v=>Array.isArray(v)?v:[];
export function sourceIdentity(b){
 const initiativeId=clip(b.initiativeId,36),area=b.area,actionId=clip(b.actionId,100),resourceId=clip(b.resourceId,100);
 if(!uuid.test(initiativeId)||!['planned','open'].includes(area)||!/^[0-9A-Za-z_-]+$/.test(actionId)||!/^[0-9A-Za-z_-]+$/.test(resourceId)||actionId!==b.actionId||resourceId!==b.resourceId)throw new Fault('Selecciona un recurso guardado.');
 return {initiativeId,area,actionId,resourceId};
}
export function findSource(state,source){
 const rows=list(source.area==='open'?state?.openProductionsV1:state?.actions);
 const matches=rows.filter(a=>String(a?.id??'')===source.actionId&&(source.area!=='open'||a.openKind==='learning'));
 if(matches.length!==1)return null;
 const resources=list(matches[0].contentStudioV1).filter(r=>String(r?.id??'')===source.resourceId);
 return resources.length===1?resources[0]:null;
}
function question(q){
 const text=clip(q?.question,350),options=list(q?.options).map(o=>clip(o,200)),correctIndex=q?.correctIndex,feedback=clip(q?.feedback,350);
 if(!text||options.length<2||options.length>5||options.some(o=>!o)||new Set(options.map(o=>o.toLowerCase())).size!==options.length||!Number.isInteger(correctIndex)||correctIndex<0||correctIndex>=options.length||!feedback)throw new Fault('Completa la pregunta y las opciones del recurso.');
 return {question:text,options,correctIndex,feedback};
}
function video(v,id){
 const mime=clip(v?.mime,30),ext=mime==='video/mp4'?'mp4':mime==='video/webm'?'webm':'',path=clip(v?.path,100),parts=list(v?.parts);
 const valid=p=>typeof p==='string'&&p.startsWith(id+'/')&&uuid.test(p.slice(id.length+1,p.lastIndexOf('.')))&&p.endsWith('.'+ext);
 const duration=Number(v?.duration),threshold=Number(v?.threshold??90);
 if(!ext||!valid(path)||!Array.isArray(v?.parts??[])||parts.length>31||parts.some(p=>!valid(p))||new Set([path,...parts]).size!==parts.length+1||!Number.isFinite(duration)||duration<1||duration>3600||![80,90,100].includes(threshold))throw new Fault('Carga un video válido de esta iniciativa.');
 let q=null;
 if(v?.question){
  const at=v.question.at==='end'?'end':v.question.at;
  if(at!=='end'&&(!Number.isInteger(at)||at<1||at>=duration))throw new Fault('Revisa el momento de la pregunta.');
  q={...question(v.question),at};
 }
 return {path,parts,mime,duration,threshold,question:q};
}
export function snapshotOf(r,initiativeId,artifact){
 const kind=r?.kind,d=r?.content,title=clip(d?.title,150),summary=clip(d?.summary,450);
 if(!kinds.includes(kind)||!title)throw new Fault('El recurso no está completo.');
 const s={kind,title,summary};
 if(kind==='video')s.video=video(d.learningVideo||{...artifact,question:d.videoQuestion||null},initiativeId);
 if(kind!=='quiz'&&!(kind==='video'&&d.learningVideo)){
  s.sections=list(d.sections).map(b=>({heading:clip(b?.heading,120),body:clip(b?.body,1500)}));
  if(!s.sections.length||s.sections.length>8||s.sections.some(b=>!b.heading||!b.body))throw new Fault('Completa los bloques de contenido.');
 }
 if(kind==='quiz'||kind==='capsuleQuiz'){
  s.questions=list(d.questions).map(question);
  if(!s.questions.length||s.questions.length>(kind==='capsuleQuiz'?1:8))throw new Fault('Completa las preguntas del recurso.');
 }
 if(new TextEncoder().encode(JSON.stringify(s)).length>60000)throw new Fault('El recurso es demasiado extenso.');
 return s;
}
export function publicSnapshot(s,urls=[]){
 // Explicitly select visible fields; do not reveal inputs, answer keys, storage paths, scope or metadata.
 const view={kind:s.kind,title:s.title,summary:s.summary,...(s.sections?{sections:s.sections}:{}),
  ...(s.questions?{questions:s.questions.map(q=>({question:q.question,options:q.options}))}:{})};
 if(s.video)view.video={mime:s.video.mime,duration:s.video.duration,threshold:s.video.threshold,urls,question:s.video.question?{question:s.video.question.question,options:s.video.question.options,at:s.video.question.at}:null};
 return view;
}
export function answerOf(s,index,selected){
 const q=s.kind==='video'?(index===0?s.video?.question:null):s.questions?.[index];
 if(!q||!Number.isInteger(index)||!Number.isInteger(selected)||selected<0||selected>=q.options.length)throw new Fault('Selecciona una respuesta válida.');
 return {correct:selected===q.correctIndex,feedback:q.feedback};
}
