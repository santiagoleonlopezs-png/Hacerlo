/* P1: no pérdida de recursos, feedback local/nube y homologación de editores. */
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
let initiative={id:'i',_cloudId:'cloud-i',actions:[{id:'a',name:'Aprender',learningDesign:{topic:'Caso'}},{id:'b',name:'Otra acción'}]};
let count=0,failLocal=false,decision=true,confirmation='',snapshot;
const top={textContent:'',hidden:false,classList:{toggle(){}}},inline={textContent:'',classList:{toggle(){}}};
let pending=[];
const ctx={console,crypto:{randomUUID:()=>String(++count)},current:()=>initiative,page:'Centro de activación',cloudReady:true,
 save(){if(failLocal)throw Error('cuota');snapshot=JSON.stringify(initiative);},render(){},
 confirm:m=>{confirmation=m;return decision;},confirmCloudSave:()=>new Promise(resolve=>pending.push(resolve)),
 document:{querySelector:s=>s==='[data-cs-notice]'?top:s==='[data-cs-action-notice]'?inline:null,querySelectorAll:()=>[],getElementById:()=>({value:'1'})}};
vm.createContext(ctx);
for(const p of ['estudio-media','video-aprendizaje','estudio-contenidos'])vm.runInContext(fs.readFileSync('src/modules/implementacion/'+p+'.js','utf8'),ctx);
const tick=()=>new Promise(resolve=>setImmediate(resolve));
const complete=async(result={ok:true})=>{const resolvers=pending.splice(0);resolvers.forEach(r=>r(result));await tick();};
const text={heading:'Paso',body:'Contenido aplicable',narration:'Narración'};
const question={question:'¿Cuál es correcta?',options:['Primera','Segunda'],correctIndex:0,feedback:'Primera'};
const draft=(kind,title)=>({title,summary:'Objetivo',...(kind==='quiz'?{questions:[question]}:{sections:[text],...(kind==='capsuleQuiz'?{questions:[question]}:{})})});
(async()=>{
 ctx.csSwitch(true);ctx.csPrepare(0);
 for(const kind of ['capsule','capsuleQuiz','guide','quiz','podcast','video','infographic']){
  ctx.csNew(kind);const s=ctx.csGet(initiative);
  s.draft=JSON.parse(JSON.stringify(draft(kind,kind)));s.dirty=true;
  ctx.csPreview();assert.equal(s.preview,true);assert.match(ctx.csEditor(s),/Vista previa/);
  ctx.csSave();assert.match(s.notice,/Confirmando en la nube/);await complete();assert.match(s.notice,/en la nube\./);
  assert.match(ctx.csEditor(s),/onclick="csDelete\(\)"/);
 }
 const s=ctx.csGet(initiative);
 ctx.csNew('video');s.draft={title:'Video importado',summary:'',sections:[],learningVideo:{path:'12345678-1234-1234-1234-123456789abc/22345678-1234-1234-1234-123456789abc.mp4',mime:'video/mp4',duration:60,threshold:90,question:{...question,at:'end'}}};s.dirty=true;
 ctx.csSave();await complete();assert.match(ctx.csEditor(s),/onclick="csDelete\(\)"/);
 assert.equal(initiative.actions[0].contentStudioV1.length,8);
 assert.equal(new Set(initiative.actions[0].contentStudioV1.map(r=>r.id)).size,8);
 const before=Array.from(initiative.actions[0].contentStudioV1,r=>r.id);
 for(const phase of [1,2,3]){ctx.csPhase(phase);assert.equal((ctx.csStudio(initiative).match(/data-cs-id=/g)||[]).length,8,'Biblioteca completa en todas las fases');}
 // Rehydrate the saved state, then edit only the selected resource.
 initiative=JSON.parse(snapshot);ctx.csClear();ctx.csSwitch(true);ctx.csPrepare(0);ctx.csLoad(before[0]);
 const saved=ctx.csGet(initiative);saved.draft.title='Cápsula editada';saved.dirty=true;
 ctx.csSave();await complete({ok:false,message:'Supabase no respondió'});assert.match(saved.notice,/Supabase no respondió/);assert.match(inline.textContent,/Reintenta/);
 assert.deepEqual(Array.from(initiative.actions[0].contentStudioV1,r=>r.id),before);
 ctx.csSave();await complete();assert.match(saved.notice,/en la nube\./);
 // Validation errors are rendered beside Preview/Save without discarding the draft.
 ctx.csNew('capsuleQuiz');const invalid=ctx.csGet(initiative);invalid.draft={...draft('capsuleQuiz','Incompleta'),questions:[{...question,question:''}]};invalid.dirty=true;
 ctx.csPreview();assert.equal(invalid.preview,false);assert.match(inline.textContent,/pregunta/);
 ctx.csSave();assert.equal(initiative.actions[0].contentStudioV1.length,8);
 // A local persistence error rolls back the state without losing the draft.
 invalid.draft=draft('capsuleQuiz','Sin perder');failLocal=true;ctx.csSave();
 assert.equal(initiative.actions[0].contentStudioV1.length,8);assert.equal(invalid.draft.title,'Sin perder');assert.match(inline.textContent,/dispositivo/);failLocal=false;
 // Delete cancellation and local-failure rollback preserve every resource.
 ctx.csLoad(before[1]);decision=false;ctx.csDelete();assert.equal(initiative.actions[0].contentStudioV1.length,8);
 decision=true;failLocal=true;ctx.csDelete();assert.equal(initiative.actions[0].contentStudioV1.length,8);failLocal=false;
 ctx.csDelete();await complete();assert.match(confirmation,/ruta.*resultados/);assert.equal(initiative.actions[0].contentStudioV1.length,7);assert.ok(!initiative.actions[0].contentStudioV1.some(r=>r.id===before[1]));assert.equal(initiative.actions.length,2);
 const tabs=fs.readFileSync('src/modules/diseno/audiencias.js','utf8');assert.match(tabs,/ah-nav-tabs ah-distribution-tabs/);
 const css=fs.readFileSync('assets/css/audiencias-home.css','utf8');assert.match(css,/ah-distribution-tabs button\{[^}]*min-height:40px[^}]*font-size:12px/);
 console.log('P1: 8 recursos independientes, recarga, edición, validación, confirmación de nube, cancelación, rollback y pestañas compactas OK');
})().catch(e=>{console.error(e);process.exitCode=1});
