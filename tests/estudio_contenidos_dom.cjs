const {JSDOM}=require('jsdom'),fs=require('node:fs'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const dom=new JSDOM('<div id="app"></div>',{runScripts:'dangerously',url:'https://fixture.invalid/'}),w=dom.window,d=w.document,errors=[];
w.addEventListener('error',e=>errors.push(e.error));w.HTMLElement.prototype.scrollIntoView=()=>{};
if(!w.crypto.randomUUID)w.crypto.randomUUID=crypto.randomUUID;
const x={id:1,actions:[{id:'ac1',name:'Sesión',learningDesign:{topic:'Escucha'},audienceIds:['a'],behaviorIds:['b'],mechanisms:['ninguno']},{id:'ac2',name:'Otro taller',mechanisms:['ninguno']}],audiences:[{id:'a',name:'Equipo'}],behaviors:[{id:'b',name:'Escuchar'}],audiencePeople:[],indicators:[]};
Object.assign(w,{current:()=>x,safe:v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),
 cloudReady:false,page:'Centro de activación',hcxHero:()=>'<h2>Centro de activación</h2>',save:()=>{},confirm:()=>true,alert:m=>{throw Error(m)}});
for(const path of ['src/core/personas-audiencias.js','src/modules/implementacion/mecanismos.js','src/modules/implementacion/estudio-media.js','src/modules/implementacion/estudio-contenidos.js','src/modules/implementacion/centro-activacion.js','src/modules/implementacion/laboratorio-adaptativo.js']){
 const script=d.createElement('script');script.textContent=fs.readFileSync(path,'utf8');d.body.append(script);
}
w.render=()=>{d.querySelector('#app').innerHTML=w.renderCentroActivacion(x)};w.go=n=>{if(!w.cacPrepareNavigation(n))return false;w.page=n;w.render()};
const q=s=>d.querySelector(s),all=s=>Array.from(d.querySelectorAll(s)),input=(s,value)=>{const e=q(s);e.value=value;e.dispatchEvent(new w.Event('input',{bubbles:true}));};
async function run(){
 w.render();assert.deepEqual(all('.cs-launch-card strong').map(x=>x.textContent),['Comunicaciones','Reconocimiento','Aprendizaje']);
 q('.cs-learning').click();assert.ok(q('.cs-studio'));assert.equal(x.actions.length,2);assert.equal(x.actions[0].activationSequence,undefined);
 q('.cs-tile[onclick="csNew(\'guide\')"]').click();
 input('[data-cs-field="heading"]','Mi paso');input('[data-cs-field="body"]','Mi actividad');
 x._cloudId='fixture'; // Simulate sync without switching a real initiative; reload first to establish cloud key.
 w.csClear();w.csOpen(0);q('.cs-tile[onclick="csNew(\'guide\')"]').click();
 input('[data-cs-field="heading"]','Mi paso');input('[data-cs-field="body"]','Mi actividad');
 w.cloudReady=true;w.SUPABASE_URL='https://fixture.invalid';w.SUPABASE_PUBLISHABLE_KEY='fixture';w.confirmCloudSave=async()=>({ok:true});w.sb={auth:{getSession:async()=>({data:{session:{access_token:'fixture'}}})}};
 w.fetch=async()=>({ok:false,status:502,json:async()=>({detail:'Error temporal'})});
 await w.csGenerate();assert.equal(q('[data-cs-field="heading"]').value,'Mi paso');assert.match(q('[data-cs-notice]').textContent,/se conservan/);
 w.fetch=async(url,options)=>{const p=JSON.parse(options.body).payload;assert.equal(p.studio_kind,'guide');assert.equal(p.studio_action_id,'ac1');return {ok:true,json:async()=>({studioResource:{title:'Guía IA',summary:'Objetivo',sections:[{heading:'Caso',body:'Practicar',narration:''}]}})}};
 await w.csGenerate();assert.equal(q('[data-cs-field="heading"]').value,'Mi paso');assert.ok(q('.cs-proposal'));
 q('[onclick="csUseProposal()"]').click();assert.equal(q('[data-cs-field="heading"]').value,'Caso');assert.equal(x.actions[0].contentStudioV1,undefined);
 q('[onclick="csSave()"]').click();assert.equal(x.actions[0].contentStudioV1.length,1);assert.equal(x.actions[0].contentStudioV1[0].content.title,'Guía IA');
 q('[onclick="csReuse()"]').click();assert.equal(x.actions[1].contentStudioV1.length,1);assert.notEqual(x.actions[0].contentStudioV1[0].id,x.actions[1].contentStudioV1[0].id);
 q('[onclick="csPhase(2)"]').click();assert.match(q('.cs-limits').textContent,/proveedor adicional/);
 q('[onclick="csPhase(3)"]').click();assert.ok(q('[onclick="csSimulation()"]'));assert.equal(all('.cs-phase-icon').length,3);
 q('[onclick="csSimulation()"]').click();assert.equal(w.page,'Centro de activación');assert.equal(w.labAdaptivePage(),true);assert.ok(q('.cs-simulation .hla'));assert.ok(q('.cs-phases .is-active').textContent.includes('Practicar'));
 assert.equal(w.labAdaptiveGet(x).topic,'Escucha');assert.equal(w.labAdaptiveGet(x).freeOnly,true);
 q('[onclick="csCloseSimulation()"]').click();assert.equal(w.labAdaptivePage(),false);assert.ok(q('[onclick="csSimulation()"]'));
 q('[onclick="csNew(\'quiz\')"]').click();input('[data-cs-field="question"]','¿Qué harías?');input('[data-cs-field="options"]','Escuchar\nActuar\nPreguntar');input('[data-cs-field="feedback"]','Escucha primero.');
 q('[onclick="csPreview()"]').click();q('[onclick="csAnswer(0,0)"]').click();assert.match(q('.cs-quiz-score').textContent,/1\/1 correctas/);
 q('[onclick="csPhase(1)"]').click();q('.cs-tile[onclick="csNew(\'video\')"]').click();input('[data-cs-field="heading"]','Escucha');input('[data-cs-field="body"]','Conversa con tu equipo');q('[onclick="csPreview()"]').click();assert.equal(all('.cs-media-fold').length,2);assert.match(q('.cs-editor').textContent,/Importar imagen o video/);assert.match(q('.cs-editor').textContent,/Grabar mi voz/);assert.equal(q('[data-cs-export-video]').textContent,'Exportar video sin audio');
 // Return without fetching provider stats in the fixture.
 w.cloudReady=false;delete x._cloudId;w.csClear();w.render();assert.ok(q('.cs-learning'));assert.equal(errors.length,0);
 console.log('Estudio de contenidos DOM: navegación, propuesta editable, error sin pérdida, guardar, reutilizar, fases y quiz local OK');
}
run().catch(e=>{console.error(e);process.exitCode=1});
