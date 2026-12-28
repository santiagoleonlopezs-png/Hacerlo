/* P3: question assistant uses current draft and is explicit, isolated and reversible. */
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const initiative={id:'i',_cloudId:'cloud-i',actions:[{id:'a',name:'Aprender'}]};
const valid={question:'¿Qué se registra?',options:['Asistencia','Nombre de una mascota','Color'],correctIndex:0,feedback:'El contenido indica que se registra la asistencia.'};
const old={...valid,question:'Pregunta anterior'};
let accepts=true,fail=false,requests=[];
const ctx={console,current:()=>initiative,page:'Centro de activación',cloudReady:true,SUPABASE_URL:'https://fixture.invalid',SUPABASE_PUBLISHABLE_KEY:'fixture',AbortController,setTimeout,clearTimeout,
 save(){},render(){},confirm:()=>accepts,confirmCloudSave:async()=>({ok:true}),sb:{auth:{getSession:async()=>({data:{session:{access_token:'fixture'}}})}},
 fetch:async(_,req)=>{requests.push(JSON.parse(req.body));return {ok:!fail,status:fail?429:200,json:async()=>fail?{detail:'Límite de IA'}:{studioResource:{questions:[valid]}}}},
 document:{querySelector:()=>null,querySelectorAll:()=>[]}};
vm.createContext(ctx);for(const name of ['estudio-media','video-aprendizaje','estudio-contenidos','rutas-aprendizaje'])vm.runInContext(fs.readFileSync('src/modules/implementacion/'+name+'.js','utf8'),ctx);
(async()=>{
 ctx.csSwitch(true);ctx.csPrepare(0);ctx.csNew('capsuleQuiz');const s=ctx.csGet(initiative);
 s.draft={title:'Cápsula',summary:'',sections:[{heading:'Registro',body:'Registra la asistencia de cada participante al ingresar al evento.'}],questions:[old]};
 assert.match(ctx.csEditor(s),/Generar pregunta con IA/);
 accepts=false;await ctx.csGenerateQuestion();assert.equal(requests.length,0);
 accepts=true;await ctx.csGenerateQuestion();assert.equal(requests[0].payload.studio_kind,'question');assert.match(requests[0].payload.studio_question_source,/Registra la asistencia/);assert.ok(!requests[0].payload.studio_question_source.includes(old.question));
 assert.equal(s.draft.questions[0].question,old.question);assert.match(ctx.csEditor(s),/Usar esta pregunta/);
 s.draft.sections[0].body+=' Revisa la lista.';ctx.csUseQuestion();assert.equal(s.draft.questions[0].question,old.question);
 await ctx.csGenerateQuestion();ctx.csUseQuestion();assert.equal(s.draft.questions[0].question,valid.question);assert.equal(s.dirty,true);assert.equal(s.preview,false);assert.equal(ctx.csNormalize('capsuleQuiz',s.draft).questions[0].correctIndex,0);
 fail=true;await ctx.csGenerateQuestion();assert.equal(s.draft.questions[0].question,valid.question);assert.match(ctx.csEditor(s),/Límite de IA/);fail=false;
 ctx.csNew('video');s.draft={title:'Video',summary:'',sections:[{heading:'Escena',body:'Registra asistencia',narration:'Cuando cada persona llegue, registra su ingreso y valida su asistencia.'}]};
 await ctx.csGenerateQuestion();assert.match(requests.at(-1).payload.studio_question_source,/valida su asistencia/);ctx.csUseQuestion();assert.equal(s.draft.videoQuestion.at,'end');ctx.csGeneratedQuestionInput('moment','during');ctx.csGeneratedQuestionInput('at',8);
 const generated=ctx.csNormalize('video',s.draft);assert.equal(generated.videoQuestion.at,8);assert.match(ctx.csHTML('video',generated),/¿Qué se registra\?/);
 assert.throws(()=>ctx.lrResourceSteps({actionId:'a',resource:{id:'v',kind:'video',content:generated}},1),/expórtalo/);
 const h=await import('../supabase/functions/hacerlo-resource-links/handler.mjs'),id='12345678-1234-1234-1234-123456789abc',artifact={path:id+'/22345678-1234-1234-1234-123456789abc.mp4',mime:'video/mp4',duration:20,threshold:90,parts:[],question:{...valid,at:2}};
 const snap=h.snapshotOf({kind:'video',content:generated},id,artifact);assert.equal(snap.video.question.at,8);assert.equal(h.publicSnapshot(snap).video.question.correctIndex,undefined);assert.throws(()=>h.snapshotOf({kind:'video',content:generated},id,{...artifact,duration:5}),/momento/);
 ctx.csNew('video');s.draft={title:'Video importado',summary:'Objetivo genérico',sections:[],learningVideo:{...artifact,question:{...old,at:12}}};const before=requests.length;
 await ctx.csGenerateQuestion();assert.equal(requests.length,before);ctx.csQuestionNotes({value:'El video explica cómo registrar la asistencia y comprobar que los registros están completos.'});
 await ctx.csGenerateQuestion();assert.match(requests.at(-1).payload.studio_question_source,/registros están completos/);assert.ok(!requests.at(-1).payload.studio_question_source.includes('Objetivo genérico'));ctx.csUseQuestion();
 assert.equal(s.draft.learningVideo.question.at,12);assert.equal(s.draft.learningVideo.question.question,valid.question);
 assert.equal(ctx.lrResourceSteps({actionId:'a',resource:{id:'v',kind:'video',content:ctx.csNormalize('video',s.draft)}},1)[0].kind,'video');
 assert.match(ctx.csEditor(s),/Transcripción o notas/);assert.match(ctx.csEditor(s),/no analiza el archivo/);
 console.log('P3: consentimiento, fuente real, propuesta revisable, edición manual, error, video importado/generado, momento y aislamiento de claves OK (IA simulada).');
})().catch(err=>{console.error(err);process.exitCode=1});
