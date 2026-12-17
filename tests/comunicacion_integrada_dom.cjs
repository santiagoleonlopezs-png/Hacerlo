/* Interacción en DOM con datos ficticios; no genera IA externa ni envíos. */
const {JSDOM}=require('jsdom'),fs=require('node:fs'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const dom=new JSDOM('<!doctype html><div id="app"></div>',{runScripts:'dangerously',url:'https://fixture.invalid/'}),w=dom.window,d=w.document,errors=[];
const x={id:1,name:'Iniciativa',audiences:[{id:'a1',name:'Líderes'},{id:'a2',name:'Equipo'}],behaviors:[{id:'b1',name:'Acompañar',scope:'specific',audienceIds:['a1']},{id:'b2',name:'Registrar',scope:'all'}],actions:[],audiencePeople:[],indicators:[]};
w.addEventListener('error',e=>errors.push(e.error));w.HTMLElement.prototype.scrollIntoView=()=>{};
if(!w.crypto.randomUUID)w.crypto.randomUUID=crypto.randomUUID;
w.safe=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
Object.assign(w,{current:()=>x,save:()=>{},hcxHero:t=>'<h1>'+t+'</h1>',cloudReady:false,dims:['Entendimiento','Disposición','Aprendizaje'],page:'Diseño comunicacional',hcxPrepareNavigation:()=>true,alert:m=>{throw Error(m)},confirm:()=>true,atDate:v=>/^\d{4}-\d{2}-\d{2}$/.test(v),fetch:()=>{throw Error('No network')}});
for(const path of ['src/core/personas-audiencias.js','src/modules/implementacion/mecanismos.js','src/modules/implementacion/centro-activacion.js','src/modules/diseno/disenos-activacion.js','src/modules/diseno/malla-curricular.js','src/modules/implementacion/filtros-intervenciones.js']){
 const script=d.createElement('script');script.textContent=fs.readFileSync(path,'utf8');d.body.append(script);
}
w.render=()=>{d.getElementById('app').innerHTML=w.page==='Centro de activación'?w.renderCentroActivacion(x):w.ddDesignPage(x,'communication')};
w.go=n=>{if(!w.cacPrepareNavigation(n))return false;w.page=n;w.render()};
const q=s=>d.querySelector(s),change=(el,value)=>{el.value=value;el.dispatchEvent(new w.Event('change',{bubbles:true}))},submit=form=>form.dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));
w.render();assert.deepEqual(Array.from(d.querySelectorAll('.dd-tabs button'),b=>b.textContent),['Narrativa y concepto visual','Mensajes y sesgos','Acciones de comunicación']);
assert.equal(q('.dd-tabs button.active').textContent,'Narrativa y concepto visual');q('.dd-tabs button[onclick*="messages"]').click();q('#dd-editor').open=true;
assert.equal(q('[name="behaviorIds"][value="b1"]').disabled,false);
q('[name="behaviorIds"][value="b1"]').click();q('[name="behaviorIds"][value="b2"]').click();q('[name="audienceIds"][value="a2"]').click();
assert.deepEqual(Array.from(d.querySelectorAll('[name="behaviorIds"]:checked'),b=>b.value).sort(),['b1','b2']);assert.match(q('[data-dd-pair-hint]').textContent,/no tenía un vínculo/);
q('[name="topic"]').value='Nuevo proceso';
q('[value="framing"]').click();q('[value="reciprocity"]').click();assert.match(q('[data-dd-bias-count]').textContent,/2 seleccionados/);
q('[value="none"]').click();assert.equal(d.querySelectorAll('[name="biases"]:checked').length,1);
q('[value="framing"]').click();q('[value="reciprocity"]').click();assert.equal(d.querySelectorAll('[name="biases"]:checked').length,2);
q('[name="message"]').value='Pide apoyo para el nuevo proceso.';
submit(q('#dd-design-form'));
assert.equal(x.communicationDesignV1[0].biases.join(','),'framing,reciprocity');assert.equal(x.communicationDesignV1[0].behaviorIds.slice().sort().join(','),'b1,b2');
assert.equal(q('.dd-action-fold [name="name"]').value,'Comunicado 1');
submit(q('.dd-action-fold form'));assert.equal(q('.dd-action-fold [name="name"]').value,'Comunicado 2');
submit(q('.dd-action-fold form'));assert.equal(x.actions.length,2);assert.ok(x.actions.every(a=>a.dimension==='Entendimiento'&&a.activationSequence.length===1&&a.behaviorIds.slice().sort().join(',')==='b1,b2'));
q('.dd-tabs button[onclick*="plan"]').click();assert.equal(d.querySelectorAll('.dd-plan-row').length,2);
q('.dd-plan-row').click();assert.equal(d.querySelectorAll('.dd-single').length,1);assert.equal(q('.dd-plan-row'),null);assert.equal(q('.dd-single form'),null);
assert.equal(q('.dd-single h2').textContent,'Comunicado 1');q('.dd-single button').click();assert.equal(d.querySelectorAll('.dd-plan-row').length,2);
d.querySelectorAll('.dd-plan-row')[1].click();assert.equal(q('.dd-single h2').textContent,'Comunicado 2');q('.dd-single button[onclick^="ddOpenActivation"]').click();
assert.equal(w.page,'Centro de activación');assert.equal(q('textarea[name="message"]').value,'Pide apoyo para el nuevo proceso.');assert.equal(q('#cac-ai-create'),null);assert.equal(x.actions[0].activationSequence.length,1);
async function checkDrafts(){
 x._cloudId='fixture';w.cloudReady=true;w.SUPABASE_URL='https://fixture.invalid';w.SUPABASE_PUBLISHABLE_KEY='fixture';w.confirmCloudSave=async()=>({ok:true});w.sb={auth:{getSession:async()=>({data:{session:{access_token:'fixture'}}})}};
 w.page='Diseño comunicacional';w.ddResetCommunication();w.render();w.ddSelectTab('messages');
 const form=q('#dd-design-form');form.querySelector('[name="audienceIds"][value="a1"]').click();form.querySelector('[name="behaviorIds"][value="b1"]').checked=true;form.querySelector('[name="behaviorIds"][value="b2"]').checked=true;form.querySelector('[name="topic"]').value='Acompañamiento';form.querySelector('[value="framing"]').click();
 assert.equal(form.querySelector('[name="message"]').required,false);
 let release;const wait=new Promise(r=>{release=r});w.fetch=async(url,options)=>{assert.deepEqual(JSON.parse(options.body).payload.behavior_ids,['b1','b2']);await wait;return {ok:true,json:async()=>({messages:[{message:'Mensaje generado de prueba'}]})}};
 const job=w.ddGenerateMessages(form.querySelector('[data-dd-generate]'));
 w.ddSelectTab('plan');release();await job;w.ddResetCommunication();w.render();w.ddSelectTab('messages');
 assert.equal(q('[name="topic"]').value,'Acompañamiento');assert.equal(q('[name="message"]').value,'');
 q('.dd-suggestions button').click();assert.equal(q('[name="message"]').value,'Mensaje generado de prueba');
 w.render=()=>{d.getElementById('app').innerHTML=w.ddDesignPage(x,'learning')};w.render();
 assert.ok(!q('[name="gap"]').required&&!q('[name="topics"]').required);
 w.fetch=async(url,options)=>{assert.equal(JSON.parse(options.body).payload.learning,true);return {ok:true,json:async()=>({topics:[{message:'Escucha activa',reason:'Simula una conversación'}]})}};
 await w.ddGenerateMessages(q('[data-dd-generate]'));q('.dd-suggestions button').click();q('.dd-suggestions button').click();
 assert.equal(q('[name="topics"]').value,'Escucha activa');assert.equal(x.actions.length,2);
 // Desde una estación diseñamos la sesión sin fijar una metodología ni etapas.
 submit(q('#dd-design-form'));assert.equal(x.learningDesignV1.length,1);q('[data-lc-node]').click();
 q('.lc-instruction').open=true;let guide=q('.lc-instruction form');guide.elements.method.value='Aprendizaje experiencial propio';guide.elements.instructionObjective.value='Escuchar y practicar una conversación';guide.elements.evidence.value='Demostración en pares';
 const addStep=()=>guide.querySelector('[data-dd-add-step]').click();const stepRows=()=>Array.from(guide.querySelectorAll('[data-dd-step]'));
 addStep();addStep();addStep();let steps=stepRows();assert.equal(steps.length,3);
 steps[0].querySelector('[name="instructionTitle"]').value='Práctica';steps[0].querySelector('[name="instructionActivity"]').value='Resolver un caso';steps[0].querySelector('[name="instructionMinutes"]').value='30';
 steps[1].querySelector('[name="instructionTitle"]').value='Introducción';steps[1].querySelector('[name="instructionMinutes"]').value='10';steps[1].querySelector('[name="instructionResources"]').value='Guía';
 steps[1].querySelector('[data-dd-step-up]').click();steps=stepRows();assert.equal(steps[0].querySelector('[name="instructionTitle"]').value,'Introducción');assert.equal(steps[0].querySelector('[data-dd-step-number]').textContent,'1');
 steps[2].querySelector('[aria-label="Quitar paso"]').click();assert.equal(stepRows().length,2);assert.match(guide.querySelector('[data-dd-instruction-total]').textContent,/2 pasos · 40 min/);
 submit(guide);const ref=w.lcRef(x.learningDesignV1[0],'Escucha activa'),stored=w.lcPlace(x,ref);assert.equal(stored.instructionalDesignV1.steps[0].title,'Introducción');assert.equal(stored.instructionalDesignV1.steps[1].minutes,30);assert.equal(x.actions.length,2,'La guía no crea acciones');
 let create=q('.lc-source .dd-action-fold form');create.elements.name.value='Sesión de líderes';submit(create);assert.equal(x.actions.length,3);const action=x.actions[2];assert.equal(action.learningDesign.instructionalDesignV1.steps[0].title,'Introducción');
 let session=q('.lc-source .dd-instruction-session form');session.querySelector('[name="instructionTitle"]').value='Inicio personalizado';submit(session);
 assert.equal(action.learningDesign.instructionalDesignV1.steps[0].title,'Inicio personalizado');assert.equal(w.lcPlace(x,ref).instructionalDesignV1.steps[0].title,'Introducción');
 create=q('.lc-source .dd-action-fold form');create.elements.name.value='Otra sesión';submit(create);assert.equal(x.actions[3].learningDesign.instructionalDesignV1.steps[0].title,'Introducción');
 assert.equal(JSON.parse(JSON.stringify(x)).actions[2].learningDesign.instructionalDesignV1.steps[0].title,'Inicio personalizado');

 assert.equal(errors.length,0,errors.map(String).join('; '));dom.window.close();
}
checkDrafts().catch(err=>{console.error(err);process.exitCode=1;});
console.log('DOM comunicación integrada OK: selección, sesgos, dos acciones únicas, plan y reutilización en Activación.');
