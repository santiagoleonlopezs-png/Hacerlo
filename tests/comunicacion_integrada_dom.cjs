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
 // El mismo formulario crea y completa una acción; solo exige el nombre.
 submit(q('#dd-design-form'));assert.equal(x.learningDesignV1.length,1);q('[data-lc-node]').click();
 assert.equal(q('.lc-instruction'),null);assert.equal(q('.dd-instruction-session'),null);
 let create=q('.lc-source .dd-action-fold form');assert.equal(create.querySelectorAll('[required]').length,1);assert.equal(create.querySelector('[required]').name,'name');assert.equal(create.querySelector('.dd-learning-action-optional').open,true);create.elements.name.value='Sesión de líderes';submit(create);
 assert.equal(x.actions.length,3);const action=x.actions[2],actionId=action.id;assert.equal(action.learningDesign.topic,'Escucha activa');assert.equal(action.learningDesign.instructionalDesignV1.steps.length,0);assert.equal(action.status,'Pendiente');
 q('.lc-source button[onclick^="ddOpenLearningAction"]').click();let session=q('.lc-source .dd-learning-action-editor form');assert.equal(session.querySelectorAll('[required]').length,1);assert.equal(session.elements.name.value,'Sesión de líderes');assert.equal(session.querySelector('.dd-learning-action-optional').open,true,'El diseño instruccional se abre al editar');
 session.elements.format.value='Aprendizaje experiencial propio';session.elements.instructionObjective.value='Escuchar y practicar una conversación';session.elements.measurement.value='Demostración en pares';
 const addStep=()=>session.querySelector('[data-dd-add-step]').click();const stepRows=()=>Array.from(session.querySelectorAll('[data-dd-step]'));
 addStep();addStep();addStep();let steps=stepRows();assert.equal(steps.length,3);
 assert.equal(session.querySelectorAll('[data-dd-step-extra]:not([open])').length,6,'Cada campo adicional comienza plegado');
 const entryActivity=steps[0].querySelector('[data-dd-step-extra="activity"]'),entryResources=steps[0].querySelector('[data-dd-step-extra="resources"]');
 entryActivity.querySelector('summary').click();assert.ok(entryActivity.open);assert.ok(!entryResources.open);
 entryResources.querySelector('summary').click();assert.ok(entryActivity.open&&entryResources.open,'Los desplegables son independientes');
 const activity=entryActivity.querySelector('textarea');activity.value='Resolver un caso';activity.dispatchEvent(new w.Event('input',{bubbles:true}));assert.ok(!entryActivity.querySelector('[data-dd-field-filled]').hidden);
 entryActivity.querySelector('summary').click();assert.ok(!entryActivity.open&&entryResources.open);entryResources.querySelector('summary').click();
 steps[0].querySelector('[name="instructionTitle"]').value='Práctica';steps[0].querySelector('[name="instructionMinutes"]').value='30';
 steps[1].querySelector('[name="instructionTitle"]').value='Introducción';steps[1].querySelector('[name="instructionMinutes"]').value='10';
 const material=steps[1].querySelector('[data-dd-step-extra="resources"]');material.querySelector('summary').click();material.querySelector('input').value='Guía';material.querySelector('input').dispatchEvent(new w.Event('input',{bubbles:true}));assert.ok(!material.querySelector('[data-dd-field-filled]').hidden);material.querySelector('summary').click();
 steps[1].querySelector('[data-dd-step-up]').click();steps=stepRows();assert.equal(steps[0].querySelector('[name="instructionTitle"]').value,'Introducción');assert.equal(steps[0].querySelector('[data-dd-step-number]').textContent,'1');
 steps[2].querySelector('[aria-label="Quitar paso"]').click();assert.equal(stepRows().length,2);assert.match(session.querySelector('[data-dd-instruction-total]').textContent,/2 pasos · 40 min/);
 submit(session);assert.equal(x.actions.length,3);assert.equal(x.actions[2].id,actionId);assert.equal(action.learningDesign.instructionalDesignV1.steps[0].title,'Introducción');assert.equal(action.learningDesign.instructionalDesignV1.steps[1].minutes,30);assert.equal(action.learningDesign.instructionalDesignV1.steps[1].activity,'Resolver un caso','Lo escrito permanece al cerrar el desplegable');assert.equal(action.learningDesign.instructionalDesignV1.steps[0].resources,'Guía');
 q('.lc-source button[onclick^="ddOpenLearningAction"]').click();session=q('.lc-source .dd-learning-action-editor form');assert.equal(session.querySelectorAll('[data-dd-step-extra][open]').length,0);assert.equal(session.querySelector('[data-dd-step-extra="resources"] input').value,'Guía');assert.ok(!session.querySelector('[data-dd-step-extra="resources"] [data-dd-field-filled]').hidden);q('.lc-source .dd-learning-action-editor button[onclick="ddCancelLearningAction()"]').click();
 // También es posible completar todo desde la creación, sin otra ficha separada.
 create=q('.lc-source .dd-action-fold form');create.elements.name.value='Otra sesión';create.querySelector('.dd-learning-action-optional').open=true;create.querySelector('[data-dd-add-step]').click();create.querySelector('[name="instructionTitle"]').value='Sesión independiente';submit(create);
 assert.equal(x.actions.length,4);assert.equal(x.actions[3].learningDesign.instructionalDesignV1.steps[0].title,'Sesión independiente');assert.equal(action.learningDesign.instructionalDesignV1.steps[0].title,'Introducción');
 // Desde la gestión global también se permite crear solo el nombre, y asociar el tema después.
 const legacy=q('.lc-legacy');legacy.open=true;legacy.querySelector('.dd-record').open=true;create=legacy.querySelector('.dd-action-fold form');create.elements.name.value='Pendiente por definir';submit(create);const pending=x.actions[4];assert.equal(pending.learningDesign.topic,'');assert.equal(pending.status,'Pendiente');
 const pendingRow=Array.from(q('.lc-legacy').querySelectorAll('.dd-learning-actions li')).find(li=>li.textContent.includes('Pendiente por definir'));pendingRow.querySelector('button[onclick^="ddOpenLearningAction"]').click();session=q('.lc-legacy .dd-learning-action-editor form');session.elements.learningTopic.value='Escucha activa';submit(session);assert.equal(pending.learningDesign.topic,'Escucha activa');assert.equal(x.actions.length,5);
 assert.equal(JSON.parse(JSON.stringify(x)).actions[2].learningDesign.instructionalDesignV1.steps[0].title,'Introducción');
 // El botón Editar diseño del enfoque también conduce a cada sesión, sin formularios anidados.
 w.ddEdit('learning',0);
 assert.equal(q('#dd-editor').open,true);
 const actionRow=Array.from(q('#dd-editor .dd-design-linked-actions').querySelectorAll('.dd-learning-actions li')).find(li=>li.textContent.includes('Sesión de líderes'));
 assert.ok(actionRow);actionRow.querySelector('button[onclick^="ddOpenLearningAction"]').click();
 session=q('#dd-editor .dd-learning-action-editor form');
 assert.ok(session);assert.equal(session.querySelector('.dd-learning-action-optional').open,true);
 assert.equal(d.querySelectorAll('.dd-learning-action-editor').length,1);
 session.elements.instructionObjective.value='Objetivo actualizado desde Editar diseño';submit(session);
 assert.equal(x.actions[2].id,actionId);assert.equal(x.actions[2].learningDesign.instructionalDesignV1.objective,'Objetivo actualizado desde Editar diseño');
 assert.equal(x.actions.length,5);


 // Implementación edita exactamente el mismo diseño, sin duplicar la acción.
 const script=d.createElement('script');script.textContent=fs.readFileSync('src/modules/implementacion/operaciones.js','utf8');d.body.append(script);
 d.getElementById('app').innerHTML='<details id="action-editor"><summary>Editar</summary><h3 id="action-form-title"></h3><form id="action-form" onsubmit="addAction(event)"><input name="editIndex" value=""><input name="name"><select name="dimension"><option>Entendimiento</option><option>Aprendizaje</option></select><input name="owner"><input name="start"><input name="end"><input name="source"><input name="hypothesis"><div data-action-learning hidden></div><button id="action-submit"></button><button type="button" id="action-cancel"></button></form></details>';
 const implForm=q('#action-form');w.editAction(2);
 assert.equal(q('[data-action-learning]').hidden,false);
 assert.equal(q('[data-action-learning] details').open,true);
 assert.equal(implForm.elements.instructionObjective.value,'Objetivo actualizado desde Editar diseño');
 implForm.elements.instructionObjective.value='Objetivo completado desde Implementación';
 assert.equal(implForm.querySelector('[data-dd-step] [name="instructionTitle"]').value,'Introducción');
 submit(implForm);
 assert.equal(x.actions.length,5);assert.equal(x.actions[2].id,actionId);
 assert.equal(x.actions[2].learningDesign.instructionalDesignV1.objective,'Objetivo completado desde Implementación');
 assert.equal(x.actions[2].learningDesign.instructionalDesignV1.steps[0].title,'Introducción');
 assert.equal(x.actions[2].instructionObjective,undefined,'No persiste campos de formulario duplicados');
 // Duplicar el diseño a otro grupo desde la misma lista, sin volver a diligenciarlo.
 x.audienceGroupsV1=[{id:'grupo-copia',name:'Grupo abastecimiento',audienceId:'a2',personIds:[]}];
 const oldAction=JSON.stringify(x.actions[2]);
 w.ddEdit('learning',0);
 const rowToCopy=Array.from(q('#dd-editor .dd-design-linked-actions').querySelectorAll('.dd-learning-actions li')).find(li=>li.textContent.includes('Sesión de líderes'));
 rowToCopy.querySelector('button[onclick^="ddOpenLearningCopy"]').click();
 const copyForm=q('.dd-learning-copy-form');assert.ok(copyForm);assert.equal(copyForm.elements.name.value,'Sesión de líderes');assert.equal(copyForm.elements.start.value,'');
 assert.equal(copyForm.querySelector('[data-dd-steps]'),null,'No se debe digitar otra vez el diseño');
 copyForm.querySelector('.dd-audience-picker').open=true;
 copyForm.querySelector('[name="audienceGroupIds"][value="grupo-copia"]').click();
 copyForm.elements.start.value='2026-12-23';copyForm.elements.end.value='2026-12-23';submit(copyForm);
 assert.equal(x.actions.length,6);const copy=x.actions[5];assert.equal(copy.name,'Sesión de líderes');assert.notEqual(copy.id,actionId);
 assert.equal(copy.audienceGroupIds.join(','),'grupo-copia');assert.equal(copy.audienceIds.join(','),'a2');
 assert.equal(copy.start,'2026-12-23');assert.equal(copy.status,'Pendiente');assert.equal(JSON.stringify(x.actions[2]),oldAction);
 assert.equal(JSON.stringify(copy.learningDesign.instructionalDesignV1),JSON.stringify(x.actions[2].learningDesign.instructionalDesignV1));
 assert.equal(w.lcModel(x,'group').routes[0].id,'grupo-copia');
 // Cambiar el destino de la misma sesión sin crear otra acción; conservar las otras sesiones.
 const copiedId=copy.id,copiedPlan=JSON.stringify(copy.learningDesign.instructionalDesignV1),sourceRecord=x.learningDesignV1.find(r=>r.id===copy.designOrigin.id);
 w.ddEdit('learning',x.learningDesignV1.indexOf(sourceRecord));
 const reassignRow=q('#dd-editor .dd-learning-actions > li');
 reassignRow.querySelector('button[onclick^="ddOpenLearningAction"]').click();
 session=q('#dd-editor .dd-learning-action-editor form');
 assert.ok(session.querySelector('[name="audienceGroupIds"][value="grupo-copia"]').checked);
 session.querySelector('[name="audienceIds"][value="a1"]').click();
 session.querySelector('[name="audienceIds"][value="a2"]').click();submit(session);
 assert.equal(x.actions.length,6);assert.equal(copy.id,copiedId);assert.equal(copy.audienceGroupIds.length,0);assert.equal(copy.audienceIds.join(','),'a1,a2');
 assert.equal(JSON.stringify(copy.learningDesign.instructionalDesignV1),copiedPlan);assert.equal(JSON.stringify(x.actions[2]),oldAction);
 assert.equal(sourceRecord.audienceIds.join(','),'a1,a2','La malla acompaña el cambio de audiencia');
 // Cambiar una sesión de un diseño compartido no altera el resto de las acciones.
 w.ddEdit('learning',0);
 const reassignOriginal=Array.from(q('#dd-editor .dd-learning-actions').children).find(li=>li.querySelector('strong').textContent==='Sesión de líderes');
 reassignOriginal.querySelector('button[onclick^="ddOpenLearningAction"]').click();
 session=q('#dd-editor .dd-learning-action-editor form');session.querySelector('[name="audienceGroupIds"][value="grupo-copia"]').click();submit(session);
 assert.equal(x.actions.length,6);assert.equal(action.id,actionId);assert.equal(action.audienceGroupIds.join(','),'grupo-copia');assert.equal(action.audienceIds.join(','),'a2');
 assert.notEqual(action.designOrigin.id,x.actions[3].designOrigin.id);assert.equal(x.actions[3].name,'Otra sesión');
 assert.equal(w.lcModel(x,'group').routes[0].id,'grupo-copia');
 // Eliminar es explícito, cancelable, y no elimina temas ni las sesiones restantes.
 w.ddEdit('learning',x.learningDesignV1.indexOf(sourceRecord));
 const remove=q('#dd-editor .dd-learning-actions button[onclick^="ddDeleteLearningAction"]');
 assert.ok(remove);assert.equal(remove.textContent,'Eliminar');
 w.confirm=()=>false;remove.click();assert.equal(x.actions.length,6);
 w.confirm=()=>true;remove.click();assert.equal(x.actions.length,5);assert.ok(!x.actions.some(a=>a.id===copiedId));assert.ok(x.actions.some(a=>a.id===actionId));
 assert.ok(x.learningDesignV1.includes(sourceRecord));assert.ok(sourceRecord.topics.includes('Escucha activa'));

 assert.equal(errors.length,0,errors.map(String).join('; '));dom.window.close();
}
checkDrafts().catch(err=>{console.error(err);process.exitCode=1;});
console.log('DOM comunicación integrada OK: selección, sesgos, dos acciones únicas, plan y reutilización en Activación.');
