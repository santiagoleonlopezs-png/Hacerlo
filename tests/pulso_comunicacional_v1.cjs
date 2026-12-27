const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),crypto=require('node:crypto');
const x={id:'i',_cloudId:'cfake',audiences:[{id:'a1',name:'Líderes'},{id:'a2',name:'Equipo'}],behaviors:[{id:'b1',name:'Utilizar sistema'},{id:'b2',name:'Apoyar'}],actions:[
 {id:'act-1',name:'Lanzamiento',mechanisms:['comunicacion'],audienceIds:['a1','a2'],behaviorIds:['b1'],start:'2026-12-17',communicationDesign:{channel:'Correo'},activationSequence:[{id:'step1',kind:'comunicacion',status:'draft',title:'Lanzamiento'}]},
 {id:'act-2',name:'Espacio de conciencia',mechanisms:['comunicacion'],audienceIds:['__transversal__'],behaviorIds:['__transversal__'],start:'2026-12-19',communicationDesign:{channel:'Encuentro'}},
 {id:'act-3',name:'Seguimiento',mechanisms:['comunicacion'],audienceIds:['a2'],behaviorIds:['b2'],communicationDesign:{channel:'Teams'}},
 {id:'other',name:'No es una comunicación',mechanisms:['ninguno'],start:'2026-12-17'}
],surveys:[{id:'s1',title:'SENTIR en la conciencia',kind:'Libre',questions:[{id:'emotion',type:'scale',min:1,max:5,label:'¿Cómo te sientes?'}],responses:[{id:'r1',audienceId:'a1',wave:'Antes',answers:{emotion:5}},{id:'r2',audienceId:'a2',wave:'Después',answers:{emotion:1}}]}]};
let saved=0;
const ctx={console,crypto,TextEncoder,Date,Intl,current:()=>x,save:()=>saved++,render(){},safe:v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),document:{querySelector:()=>null,getElementById:()=>null},hcxPrepareNavigation:()=>true,hcxPendingForms:()=>[],hcxHero:t=>'<h1>'+t+'</h1>',alert:m=>{throw Error(m)},confirm:()=>true};
vm.createContext(ctx);
for(const f of ['src/modules/encuestas/motor.js','src/modules/diseno/disenos-activacion.js','src/modules/diseno/pulso-comunicacional.js'])vm.runInContext(fs.readFileSync(f,'utf8'),ctx);
const state=ctx.cpState(x);
assert.deepEqual([1,2,3,4,5].map(v=>ctx.cpEmotionScore(v)),[-100,-50,0,50,100]);
assert.deepEqual([1,2,3,4,5].map(v=>ctx.cpEmotionScore(v,1,5,true)),[100,50,-0,-50,-100]);
assert.deepEqual([0,2.5,5,7.5,10].map(v=>ctx.cpEmotionScore(v,0,10)),[-100,-50,0,50,100]);
assert.equal(ctx.cpEmotionScore(0),null);
assert.equal(ctx.cpEmotionScore(4),50);
assert.equal(ctx.cpValence(100),'+100 puntos');
assert.equal(ctx.cpValence(-100),'-100 puntos');

let m=ctx.cpModel(x,state);
assert.equal(m.rows.length,3);assert.equal(m.count,2);assert.equal(m.moments[2].number,0);assert.equal(m.rows[0].moment,1);
const a=x.actions[0],b=x.actions[1],snapshot=ctx.cpSnapshot(x,a,'step1');
assert.equal(snapshot.anonymous,true);assert.equal(snapshot.questions.length,2);assert.equal(snapshot.audiences.length,3);
assert.equal(snapshot.communicationPulseV1.actionId,a.id);assert.equal(snapshot.communicationPulseV1.versionId,'step1');
assert.equal(ctx.cpSnapshot(x,b,'external').audiences.length,3);
assert.equal(ctx.cpPublicationMatches({snapshot,survey_local_id:snapshot.id},a,'step1'),true);
assert.equal(ctx.cpPublicationMatches({snapshot,survey_local_id:snapshot.id},b),false);
assert.equal(ctx.cpPublicationMatches({snapshot,survey_local_id:snapshot.id},a,'step2'),false);
state.pubs=[{id:'p1',token:'abc',snapshot,survey_local_id:snapshot.id,active:true}];
state.responses=[{id:'rr1',publication_id:'p1',audience_id:'a1',answers:{reaction:'Muy positiva',usefulness:5}},{id:'rr2',publication_id:'p1',audience_id:'a2',answers:{reaction:'Muy negativa'}},{id:'rr3',publication_id:'other',audience_id:'a1',answers:{reaction:'Muy positiva'}}];
state.loaded=true;
assert.equal(ctx.cpStats(state,a).mean,0);assert.equal(ctx.cpStats(state,a).n,2);assert.equal(ctx.cpStats(state,a,'a1').mean,100);assert.equal(ctx.cpStats(state,a).usefulnessN,1);
assert.equal(ctx.cpStats(state,b).mean,null);
const original=JSON.stringify(x.surveys);
ctx.cpLinkDiagnostic({preventDefault(){},target:{elements:{surveyId:{value:'s1'},questionId:{value:'emotion'},wave:{value:'Antes'},moment:{value:'2'},direction:{value:'positive'}}}},-1);
assert.equal(JSON.stringify(x.surveys),original);
assert.equal(x.communicationPulseV1.diagnosticLinks.length,1);
m=ctx.cpModel(x,state);assert.equal(m.moments[1].diagnostics[0].mean,100);assert.equal(m.moments[1].stats.mean,null);
state.audience='a2';m=ctx.cpModel(x,state);assert.equal(m.moments[1].diagnostics[0].mean,null);state.audience='';
state.channel='Correo';m=ctx.cpModel(x,state);assert.equal(m.moments[1].diagnostics.length,0);state.channel='';
ctx.cpLinkDiagnostic({preventDefault(){},target:{elements:{surveyId:{value:'s1'},questionId:{value:'emotion'},wave:{value:'Después'},direction:{value:'negative'}}}},1);
m=ctx.cpModel(x,state);assert.equal(m.moments[1].diagnostics.length,2);assert.equal(m.moments[1].diagnostics[1].mean,100);
ctx.cpMoveAction({preventDefault(){},target:{elements:{moment:{value:'4'}}}},1);m=ctx.cpModel(x,state);
assert.equal(m.count,4);assert.equal(m.moments[3].diagnostics.length,1);
assert.equal(m.moments[1].diagnostics.length,1);
const html=ctx.cpRender(x);assert.match(html,/Pulso del cambio/);assert.match(html,/Encuesta de diagnóstico/);assert.match(html,/data-cp-viewport/);assert.match(html,/Vincular encuesta/);
assert.doesNotMatch(html,/NaN/);assert.match(html,/\+100 Positiva/);assert.match(html,/−100 Negativa/);assert.doesNotMatch(html,/±2|−2 Negativa/);
// The chart uses the real action name (not the count as a peak label), and labels
// each diagnostic point with its actual score and survey title, including its wave.
assert.match(html, /class="cp-action"[^>]+><i aria-hidden="true"><\/i><span>Lanzamiento<\/span>/);
assert.match(html, /class="cp-survey-label"[^>]*><strong>\+100<\/strong><small>SENTIR en la conciencia · Antes<\/small>/);
assert.match(html, /title="SENTIR en la conciencia · ¿Cómo te sientes\? · Después · \+100 puntos · n=1"/);
assert.doesNotMatch(html, /font-size="12" fill="currentColor" text-anchor="middle">[0-9]+<\/text>/);
assert.equal(ctx.cpScoreLabel(0),'0');assert.equal(ctx.cpScoreLabel(-50),'-50');assert.equal(ctx.cpScoreLabel(12.34),'+12,3');
const lay=ctx.cpChartLayout({rows:[a,b],diagnostics:[{mean:100},{mean:100},{mean:null}]});
assert.equal(lay.measured.length,2);assert.ok(lay.size>=lay.actionWidth+300);
const detail=ctx.cpDetail(x,a,0);assert.match(detail,/2 respuestas/);assert.match(detail,/Enlaces de valoración/);assert.match(detail,/Crear encuesta de emocionalidad/);
ctx.cpUnlinkDiagnostic(x.communicationPulseV1.diagnosticLinks[0].id);assert.equal(JSON.stringify(x.surveys),original);assert.equal(x.communicationPulseV1.diagnosticLinks.length,1);
const edge=fs.readFileSync('supabase/functions/hacerlo-activation-email/index.ts','utf8');
assert.match(edge,/publication\.survey_local_id!=='pulse:v1:'\+String\(action.id\)\+':'+/);
assert.match(edge,/pulse\?\.versionId!==sequenceId/);
assert.match(edge,/eq\('organization_id',initiative.organization_id\)\.eq\('active',true\)/);
assert.match(edge,/Valorar comunicación/);
assert.match(fs.readFileSync('src/modules/encuestas/responder.js','utf8'),/ee-pulse-faces/);
assert.match(fs.readFileSync('src/modules/encuestas/encuestas.js','utf8'),/Vincular al Pulso del cambio/);
console.log('Pulso: acciones únicas, momentos, valoración por versión, filtros, diagnóstico vinculado sin modificación, normalización y permiso del enlace OK.');

// The pulse counts an action once and does not silently turn plans into deliveries.
Object.assign(ctx,{
 audAdoptionRecords:(p,id)=>p.adoptionHistory.filter(r=>id==='__general__'?r.scope==='general':r.behaviorId===id),
 audApplicable:()=>true,audPersonAudienceIds:p=>p.audienceIds,
 audGroupMembers:(x,g)=>x.audiencePeople.filter(p=>g.personIds.includes(p.id)),
 audGroupNames:()=>['Equipo'],audGroupScope:()=>['a1']
});
const sent={id:'s',kind:'comunicacion',status:'sent',activatedAt:'2025-01-03T01:00:00Z'};
a.activationSequence=[sent,{...sent,id:'s2'}];a.audienceGroupIds=['g'];
b.activationSequence=[{...sent,status:'scheduled',scheduledFor:'2025-01-06'}];
delete a.communicationExecutionV1;delete b.communicationExecutionV1;
x.audienceGroupsV1=[{id:'g',name:'Grupo',personIds:['private']}];
x.audiencePeople=[{id:'private',audienceIds:['a1'],adoptionHistory:[
 {scope:'general',stage:'understands',observedOn:'2025-01-02'},
 {scope:'general',stage:'performs',observedOn:'2025-01-04'},
 {scope:'general',stage:'sustains',observedOn:'2025-01-04',recordedAt:'2025-01-05'},
 {behaviorId:'b1',stage:'tries',observedOn:'2025-01-05'},
 {scope:'general',stage:'tries',observedOn:'2099-01-05'}
]}];
Object.assign(state,{group:'g',mode:'history',audience:'',behavior:'',channel:'',moment:null,detail:'2025-01-02'});
const timeline=()=>ctx.cpTimeline(x,ctx.cpModel(x,state),state,'2025-01-10');
assert.equal(ctx.cpExecuted(b,'','2025-01-10'),'');
assert.equal(timeline().length,2);
assert.equal(timeline()[0].rows.length,1);
assert.equal(timeline()[0].adoption.percent,0);
assert.equal(timeline()[1].adoption.percent,100);
assert.equal(timeline()[1].adoption.evaluated,1);
assert.equal(timeline()[1].adoption.sustains,1);
assert.doesNotMatch(ctx.cpAggregate(timeline()),/private|Lanzamiento/);
assert.match(ctx.cpRender(x),/Lanzamiento/);
state.behavior='b1';
assert.equal(timeline()[1].adoption.tries,1);
state.audience='a2';
assert.ok(timeline().every(d=>!d.adoption));
console.log('Pulso histórico y privacidad OK');

// The plan confirms completion, never the actual day. A scheduled send needs evidence.
const past='2025-02-15',planned={id:'p',name:'Aviso',mechanisms:['comunicacion'],start:'2025-01-01',status:'Completada'};
const sample={id:'check',actions:[planned],audiences:[],behaviors:[]};
const view=ctx.cpState(sample);
const pulse=()=>ctx.cpRender(sample);
assert.doesNotMatch(pulse(),/stroke-dasharray="5 4"/);
assert.match(pulse(),/Completada en el Plan de Cambio/);
view.mode='history';
assert.match(pulse(),/Realizadas sin fecha de ejecución · 1/);
assert.equal(ctx.cpTimeline(sample,ctx.cpModel(sample,view),view,past).length,0);
view.mode='plan';
planned.status='En ejecución';
assert.match(pulse(),/stroke-dasharray="5 4"/);
planned.activationSequence=[{id:'q',logId:'123',kind:'comunicacion',status:'scheduled',scheduledFor:'2025-01-03',activatedAt:'2024-12-01'}];
const receipt={status:'scheduled',accepted_count:5,delivered_count:0,scheduled_for:'2025-01-03'};
view.logs=new Map([['log:123',receipt]]);
assert.match(pulse(),/stroke-dasharray="5 4"/);
receipt.delivered_count=1;
assert.doesNotMatch(pulse(),/stroke-dasharray="5 4"/);
planned.status='Completado';
assert.equal(ctx.cpTimeline(sample,ctx.cpModel(sample,view),view,past)[0].rows.length,1);
assert.equal(ctx.cpExecuted(planned,'',past,view.logs),'2025-01-03');
assert.equal(ctx.cpExecuted(planned,'','2025-01-02',view.logs),'');
assert.equal(ctx.cpExecution(planned,'other',past,view.logs).done,false);
planned.status='Pendiente';
receipt.status='failed';
assert.equal(ctx.cpExecution(planned,'',past,view.logs).done,false);
console.log('Pulso sincronizado con Plan de Cambio y entregas del Centro de Activación OK');
