const {JSDOM}=require('jsdom'),fs=require('node:fs'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const dom=new JSDOM('<div id="app"></div>',{runScripts:'dangerously',url:'https://fixture.invalid/'}),w=dom.window,d=w.document,errors=[];
w.addEventListener('error',e=>errors.push(e.error));w.HTMLElement.prototype.scrollIntoView=()=>{};
if(!w.crypto.randomUUID)w.crypto.randomUUID=crypto.randomUUID;
const x={id:1,actions:[{id:'ac1',name:'Sesión',learningDesign:{topic:'Escucha'},audienceIds:['a'],behaviorIds:['b'],mechanisms:['ninguno']},{id:'ac2',name:'Otro taller',mechanisms:['ninguno']}],audiences:[{id:'a',name:'Equipo'}],behaviors:[{id:'b',name:'Escuchar'}],audiencePeople:[],indicators:[]};
Object.assign(w,{current:()=>x,safe:v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),
 cloudReady:false,page:'Centro de activación',hcxHero:()=>'<h2>Centro de activación</h2>',save:()=>{},confirm:()=>true,alert:m=>{throw Error(m)}});
for(const path of ['src/modules/implementacion/flujo-activacion.js','src/modules/diseno/disenos-activacion.js','src/modules/diseno/malla-curricular.js','src/core/personas-audiencias.js','src/modules/implementacion/mecanismos.js','src/modules/implementacion/compartir-activacion.js','src/modules/implementacion/estudio-media.js','src/modules/implementacion/estudio-contenidos.js','src/modules/implementacion/centro-activacion.js','src/modules/implementacion/centro-dashboard.js','src/modules/implementacion/laboratorio-adaptativo.js']){
 const script=d.createElement('script');script.textContent=fs.readFileSync(path,'utf8');d.body.append(script);
}
w.render=()=>{d.querySelector('#app').innerHTML=w.renderCentroActivacion(x)};w.go=n=>{if(!w.cacPrepareNavigation(n))return false;w.page=n;w.render()};
const q=s=>d.querySelector(s),all=s=>Array.from(d.querySelectorAll(s)),input=(s,value)=>{const e=q(s);e.value=value;e.dispatchEvent(new w.Event('input',{bubbles:true}));};
async function run(){
 w.render();assert.deepEqual(all('.cs-launch-card strong').map(x=>x.textContent),['Comunicaciones y reconocimientos','Aprendizaje']);
 assert.ok(!d.body.textContent.includes('Seguimiento de participantes'));
 assert.equal(all('.cac-launch-choose, .cac-technical, .cs-studio, .cac-direct-list').length,0);
 await Promise.resolve();
 assert.equal(all('.ad-cards article').length,4);
 assert.equal(all('.ad-filters select').length,2);
 assert.match(q('.ad-board').textContent,/Sincroniza la iniciativa/);
 x._cloudId='test';w.cloudReady=true;
 const query={select(){return this},eq(){return this},order(){return this},range(){return {data:[{kind:'comunicacion',submitted_at:'2025-01-01',status:'sent',accepted_count:1,subject:'<img src=x>'}]}}};
 w.sb={from:()=>query,rpc:async()=>({data:{records:[]}})};
 w.lrRequest=async()=>({routes:[]});
 w.render();await new Promise(resolve=>w.setTimeout(resolve,10));
 assert.equal(q('.ad-cards strong').textContent,'1');
 assert.equal(q('.ad-board img'),null);
 q('.ad-filters select').selectedIndex=1;q('.ad-filters select').dispatchEvent(new w.Event('change'));
 assert.equal(q('.ad-cards strong').textContent,'0');
 delete x._cloudId;w.cloudReady=false;delete w.lrRequest;delete w.sb;
 q('.cs-comm').click();assert.equal(q('.ad-board'),null);assert.equal(q('.cs-message-types'),null);
 assert.equal(q('.fa-open summary').textContent,'Producción abierta');assert.equal(q('.fa-links button').dataset.kind,'comunicacion');
 all('.ca-tabs button')[1].click();assert.equal(q('.fa-links button').dataset.kind,'reconocimiento');
 assert.equal(q('.cac-launch-choose'),null);
 assert.equal(x.actions[0].activationSequence,undefined);
 q('[onclick="cacBackHome()"]').click();assert.equal(q('.cs-message-types'),null);
 q('.cs-learning').click();assert.ok(q('.cs-studio'));assert.equal(x.actions.length,2);assert.equal(x.actions[0].activationSequence,undefined);
 assert.equal(q('.cs-tile'),null);q('.ca-job').click();
 assert.deepEqual(all('.cs-tile strong').map(e=>e.textContent),['Cápsula de lectura','Cápsula con pregunta','Guía práctica','Evaluación']);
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
 assert.deepEqual(all('.cs-tile strong').map(e=>e.textContent),['Audio o podcast','Video','Infografía']);
 q('[onclick="csPhase(3)"]').click();assert.ok(q('[onclick="csSimulation()"]'));assert.equal(all('.cs-phase-icon').length,3);
 assert.equal(all('.cs-tile').length,1);
 q('[onclick="csSimulation()"]').click();assert.equal(w.page,'Centro de activación');assert.equal(w.labAdaptivePage(),true);assert.ok(q('.cs-simulation .hla'));assert.ok(q('.cs-phases .is-active').textContent.includes('Practicar'));
 assert.equal(w.labAdaptiveGet(x).topic,'Escucha');assert.equal(w.labAdaptiveGet(x).freeOnly,true);
 q('[onclick="csCloseSimulation()"]').click();assert.equal(w.labAdaptivePage(),false);assert.ok(q('[onclick="csSimulation()"]'));
 q('[onclick="csPhase(1)"]').click(); q('[onclick="csNew(\'quiz\')"]').click();input('[data-cs-field="question"]','¿Qué harías?');input('[data-cs-field="options"]','Escuchar\nActuar\nPreguntar');input('[data-cs-field="feedback"]','Escucha primero.');
 q('[onclick="csPreview()"]').click();q('[onclick="csAnswer(0,0)"]').click();assert.match(q('.cs-quiz-score').textContent,/1\/1 correctas/);
 q('[onclick="csPhase(2)"]').click();q('.cs-tile[onclick="csNew(\'video\')"]').click();input('[data-cs-field="heading"]','Escucha');input('[data-cs-field="body"]','Conversa con tu equipo');q('[onclick="csPreview()"]').click();assert.equal(all('.cs-media-fold').length,2);assert.match(q('.cs-editor').textContent,/Importar imagen o video/);assert.match(q('.cs-editor').textContent,/Grabar mi voz/);assert.equal(q('[data-cs-export-video]').textContent,'Exportar video sin audio');
 // The share dialog receives a real video, not a script; web channels require attachment.
 assert.equal(q('[data-cs-share-video]').textContent,'Compartir video');assert.equal(q('.cs-slide > .cs-slide-brand').textContent,'✣ HACERLO');
 w.HTMLDialogElement.prototype.showModal=function(){this.open=true;};w.HTMLDialogElement.prototype.close=function(){this.open=false;this.dispatchEvent(new w.Event('close'));};
 const links=[],nativeShares=[];w.URL.createObjectURL=()=> 'blob:video-fixture';w.URL.revokeObjectURL=()=>{};
 w.HTMLAnchorElement.prototype.click=function(){links.push({href:this.href,download:this.download});};
 Object.defineProperty(w.navigator,'canShare',{value:({files})=>files[0].type==='video/mp4',configurable:true});
 Object.defineProperty(w.navigator,'share',{value:async data=>nativeShares.push(data),configurable:true});
 const file=new w.File(['fixture'],'recurso.mp4',{type:'video/mp4'});
 w.acShareOpen({title:'Recurso',body:'',file,mode:'video'});assert.equal(q('#ac-share-heading').textContent,'Compartir video');assert.equal(q('[data-body]').value,'');assert.equal(q('[data-copy]').hidden,true);assert.equal(q('[data-native]').hidden,false);
 q('[data-channel="whatsapp"]').click();assert.equal(links.length,0,'Sin autorización no se abre el canal ni se descarga');
 q('[data-consent]').checked=true;q('[data-phone]').value='3001234567';q('[data-channel="whatsapp"]').click();assert.equal(links.length,2);assert.equal(new URL(links[0].href).pathname,'/573001234567');assert.equal(new URL(links[0].href).searchParams.get('text'),'');assert.equal(links[1].download,'recurso.mp4');assert.match(q('[data-status]').textContent,/Adjunta el archivo/);
 q('[data-channel="gmail"]').click();assert.equal(links.length,3,'No duplicar la descarga al elegir otro canal');assert.equal(new URL(links[2].href).searchParams.get('su'),'Recurso');
 await q('[data-native]').onclick();assert.equal(nativeShares.length,1);assert.equal(nativeShares[0].files[0],file);assert.equal(nativeShares[0].text,undefined);
 q('[data-close]').click();assert.equal(q('#ac-share-dialog'),null);
 // Return without fetching provider stats in the fixture.
 w.cloudReady=false;delete x._cloudId;w.csClear();w.render();await Promise.resolve();assert.ok(q('.cs-learning'));assert.ok(q('.ad-board .ad-cards'));assert.equal(errors.length,0);
 w.close();console.log('Estudio de contenidos DOM: navegación, propuesta editable, error sin pérdida, guardar, reutilizar, fases y quiz local OK');
}
run().catch(e=>{console.error(e);process.exitCode=1});
