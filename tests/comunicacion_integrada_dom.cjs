/* Interacción en DOM con datos ficticios; no genera IA externa ni envíos. */
const {JSDOM}=require('jsdom'),fs=require('node:fs'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const dom=new JSDOM('<!doctype html><div id="app"></div>',{runScripts:'dangerously',url:'https://fixture.invalid/'}),w=dom.window,d=w.document,errors=[];
const x={id:1,name:'Iniciativa',audiences:[{id:'a1',name:'Líderes'},{id:'a2',name:'Equipo'}],behaviors:[{id:'b1',name:'Acompañar',scope:'specific',audienceIds:['a1']},{id:'b2',name:'Registrar',scope:'all'}],actions:[],audiencePeople:[],indicators:[]};
w.addEventListener('error',e=>errors.push(e.error));w.HTMLElement.prototype.scrollIntoView=()=>{};
if(!w.crypto.randomUUID)w.crypto.randomUUID=crypto.randomUUID;
w.safe=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
Object.assign(w,{current:()=>x,save:()=>{},hcxHero:t=>'<h1>'+t+'</h1>',cloudReady:false,dims:['Entendimiento','Disposición','Aprendizaje'],page:'Diseño comunicacional',hcxPrepareNavigation:()=>true,alert:m=>{throw Error(m)},confirm:()=>true,atDate:v=>/^\d{4}-\d{2}-\d{2}$/.test(v),fetch:()=>{throw Error('No network')}});
for(const path of ['src/modules/implementacion/flujo-activacion.js','src/modules/implementacion/estudio-media.js','src/modules/implementacion/estudio-contenidos.js','src/core/personas-audiencias.js','src/modules/implementacion/mecanismos.js','src/modules/implementacion/centro-activacion.js','src/modules/diseno/disenos-activacion.js','src/modules/diseno/malla-curricular.js','src/modules/implementacion/filtros-intervenciones.js']){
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
q('[name="purpose"]').value='Dar sentido';q('[name="plannedDate"]').value='2027-02-10';
submit(q('#dd-design-form'));
assert.match(q('.dd-road').textContent,/Dar sentido/);
assert.equal(x.communicationDesignV1[0].plannedDate,'2027-02-10');
assert.ok(w.ddRouteMatches(x,{audienceIds:['__transversal__'],behaviorIds:['__transversal__']},{audience:['a2'],behavior:['b1']}));
assert.ok(!w.ddRouteMatches(x,{audienceIds:['a1'],behaviorIds:['b2']},{audience:['a2']}));
assert.equal(x.communicationDesignV1[0].biases.join(','),'framing,reciprocity');assert.equal(x.communicationDesignV1[0].behaviorIds.slice().sort().join(','),'b1,b2');
// Pulso y transmisión comparten las cuatro dimensiones. La ficha forma parte de la cuadrícula.
{
 const tx=w.ddState(x,'communication'),saved=x.communicationDesignV1,actions=x.actions,groups=x.audienceGroupsV1;
 const msg=(id,audience,behavior,group)=>({id,topic:'Prueba',purpose:'Mensaje '+id,message:'Ejemplo',audienceIds:[audience],behaviorIds:[behavior],audienceGroupIds:group?[group]:[],biases:['framing']});
 x.audienceGroupsV1=[{id:'g1',name:'Grupo piloto',audienceId:'a1',personIds:[]}];
 x.communicationDesignV1=[msg('m1','a1','b1','g1'),msg('m2','a2','b2'),msg('m3','__transversal__','__transversal__')];
 x.actions=[{name:'Publicación',designOrigin:{kind:'communication',id:'m1'},communicationDesign:{channel:'Correo'}},
  {name:'Aviso',designOrigin:{kind:'communication',id:'m2'},communicationDesign:{channel:'Correo'},communicationExecutionV1:{channel:'Teams'}}];
 const original=JSON.stringify([x.communicationDesignV1,x.actions]);
 tx.openId=null;w.render();
 const filter=k=>q('.ddtx-filters [name="'+k+'"]'),visible=()=>Array.from(d.querySelectorAll('[data-ddtx-station]'),b=>b.dataset.ddtxStation);
 assert.deepEqual(Array.from(d.querySelectorAll('.dd-road .cp-filters select'),sel=>sel.options[0].textContent),['Todas las audiencias','Todos los grupos','Todos los comportamientos','Todos los canales']);
 q('[data-ddtx-station="0"]').click();
 assert.equal(q('.ddtx-layout.ddtx-has-detail > .ddtx-detail').tagName,'SECTION');
 assert.equal(q('.ddtx-detail').previousElementSibling.hasAttribute('data-ddtx-content'),true);
 q('[data-ddtx-view=behavior]').click();
 assert.match(q('[data-ddtx-world]').textContent,/Acompañar/);
 q('[data-ddtx-view=group]').click();assert.match(q('[data-ddtx-world]').textContent,/Grupo piloto/);
 q('[data-ddtx-orientation=vertical]').click();
 const vertical=w.ddTxModel(x,tx);
 assert.equal(vertical.vertical,true);assert.ok(vertical.stations[1].y>vertical.stations[0].y);
 assert.equal(w.ddTxPaths(vertical).some(p=>/NaN|undefined/.test(p.d)),false);
 change(filter('group'),'g1');assert.deepEqual(visible(),['0','2']);
 change(filter('behavior'),'b2');assert.deepEqual(visible(),['2']);
 assert.equal(q('.ddtx-detail'),null);assert.equal(q('.ddtx-has-detail'),null);
 change(filter('channel'),'Teams');assert.deepEqual(visible(),[]);
 q('[data-ddtx-reset]').click();assert.deepEqual(visible(),['0','1','2']);
 change(filter('channel'),'Teams');assert.deepEqual(visible(),['1']);
 q('[onclick="ddTxToggleList()"]').click();assert.equal(d.querySelectorAll('[data-road]:not([hidden])').length,1);
 change(filter('channel'),'Por definir');assert.equal(q('[data-road]:not([hidden])').dataset.road,'2');
 q('[onclick="ddTxToggleList()"]').click();assert.deepEqual(visible(),['2']);
 q('[data-ddtx-reset]').click();
 const select=filter('audience');select.selectedIndex=select.options.length-1;select.dispatchEvent(new w.Event('change',{bubbles:true}));
 q('.ddtx-checks [value=a1]').click();assert.deepEqual(visible(),['0','2']);
 q('.ddtx-checks [value=a2]').click();assert.deepEqual(visible(),['0','1','2']);
 assert.equal(select.selectedOptions[0].textContent,'2 audiencias');
 q('.ddtx-checks button').click();assert.equal(q('.ddtx-checks').hidden,true);
 q('[data-ddtx-reset]').click();q('[data-ddtx-orientation=horizontal]').click();q('[data-ddtx-view=audience]').click();
 assert.equal(JSON.stringify([x.communicationDesignV1,x.actions]),original);
 x.communicationDesignV1=saved;x.actions=actions;x.audienceGroupsV1=groups;tx.openId=saved[0].id;w.render();
}
assert.equal(q('.dd-action-fold [name="name"]').value,'Comunicado 1');
submit(q('.dd-action-fold form'));assert.equal(q('.dd-action-fold [name="name"]').value,'Comunicado 2');
submit(q('.dd-action-fold form'));assert.equal(x.actions.length,2);assert.ok(x.actions.every(a=>a.dimension==='Entendimiento'&&!a.activationSequence&&a.behaviorIds.slice().sort().join(',')==='b1,b2'));
q('.dd-tabs button[onclick*="plan"]').click();assert.equal(d.querySelectorAll('.dd-plan-row').length,2);
assert.equal(q('.dd-comm-accordion').open,false,'Lista de acciones inicialmente cerrada');
q('.dd-comm-accordion summary').click();q('.dd-plan-row').click();
assert.equal(d.querySelectorAll('.dd-single').length,1);assert.equal(d.querySelectorAll('.dd-plan-row').length,2,'El listado permanece al abrir una acción');assert.equal(q('.dd-single form'),null);assert.equal(q('.dd-single details[open]'),null);
assert.equal(q('.dd-comm-selected .dd-session-title').textContent,'Comunicado 1');q('.dd-single [onclick="ddCommClose()"]').click();assert.equal(d.querySelectorAll('.dd-plan-row').length,2);
d.querySelectorAll('.dd-plan-row')[1].click();assert.equal(q('.dd-comm-selected .dd-session-title').textContent,'Comunicado 2');q('.dd-single button[onclick^="ddOpenActivation"]').click();
assert.equal(w.page,'Centro de activación');assert.equal(q('textarea[name="message"]').value,'Pide apoyo para el nuevo proceso.');assert.ok(q('#cac-ai-create'));assert.equal(x.actions[0].activationSequence,undefined);assert.equal(x.actions[1].activationSequence.length,1);
assert.ok(q('.ca-context .dd-brain'));
assert.equal(d.querySelectorAll('[name="biases"]:checked').length,2);
q('[name="biases"][value="none"]').click();
// Una sola ficha. Revisar la selección no guarda una acción nueva ni envía un correo.
{
 const form=q('#cac-form'),field=name=>form.elements.namedItem(name);
 const set=(name,value)=>{field(name).value=value;field(name).dispatchEvent(new w.Event('input',{bubbles:true}));};
 const view=n=>{
  assert.equal(q('.cac-compose-guide [aria-selected="true"]').id,'cac-tab-'+n);
  assert.deepEqual(Array.from(form.querySelectorAll('[role=tabpanel]:not([hidden])'),el=>el.id),['cac-panel-'+n]);
  assert.equal(q('.cac-preview-panel').hidden,false);
  assert.equal(q('#cac-send').closest('[role=tabpanel]').hidden,n!==3);
  assert.equal(q('#cac-form'),form);
 };
 const move=(n,expected=n)=>{q('#cac-tab-'+n).click();view(expected);};
 const problem=(n,name)=>{
  move(3,n);assert.equal(d.activeElement,field(name));assert.ok(q('#cac-panel-error'));
  assert.equal(field(name).getAttribute('aria-invalid'),'true');
 };
 const initialTitle=field('subject').value,initialBody=field('message').value;
 const audienceSelection=Array.from(form.querySelectorAll('[name=audience_ids]:checked'));
 assert.ok(audienceSelection.length);
 view(1);
 q('#cac-tab-1').dispatchEvent(new w.KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true}));
 assert.equal(d.activeElement.id,'cac-tab-2');
 set('subject','   ');set('message','');
 q('[data-cac-next]').click();view(2);problem(1,'subject');
 set('subject','Revisión <equipo>');problem(1,'message');
 set('message','Hola {{nombre}}, ¿nos ayudas?');move(3,2);
 assert.match(q('#cac-panel-error').textContent,/correos válidos/);
 const people=x.audiencePeople;
 x.audiencePeople=Array.from({length:257},(_,i)=>({id:'p'+i,name:'Persona '+i,email:'p'+i+'@example.invalid',audienceId:audienceSelection[0].value}));
 x.audiencePeople.push({...x.audiencePeople[0],id:'repetida',email:'P0@EXAMPLE.INVALID'});
 move(3);
 assert.match(q('#cac-recipient-check').textContent,/257 correos únicos/);
 move(2);x.audiencePeople=people;
 audienceSelection.forEach(el=>el.click());problem(2,'manualEmail');
 set('manualEmail','incompleto@');problem(2,'manualEmail');
 set('manualEmail','ana@example.invalid');problem(2,'manualName');
 set('manualName','Ana');move(1);assert.equal(field('message').value,'Hola {{nombre}}, ¿nos ayudas?');
 move(3);assert.equal(q('[data-cac-subject]').textContent,'Revisión <equipo>');
 assert.match(q('#cac-preview').textContent,/Hola Ana/);
 assert.match(q('[data-cac-targets]').textContent,/ana@example.invalid/);
 field('authorized').click();q('[data-cac-prev]').click();view(2);
 assert.equal(field('authorized').checked,false);
 set('manualName','Lina');set('manualEmail','lina@example.invalid');move(3);
 assert.match(q('[data-cac-targets]').textContent,/Lina/);
 assert.doesNotMatch(q('[data-cac-targets]').textContent,/ana@example/);
 field('authorized').click();set('scheduledFor','2030-12-24T12:00');
 assert.equal(field('authorized').checked,false);
 move(2);move(3);assert.equal(field('scheduledFor').value,'2030-12-24T12:00');
 assert.equal(x.actions[1].activationSequence.length,1);
 assert.equal(x.actions[1].activationSequence[0].status,'draft');
 set('scheduledFor','');set('manualEmail','');set('manualName','');
 audienceSelection.forEach(el=>el.click());set('subject',initialTitle);set('message',initialBody);
 move(1);assert.deepEqual(errors,[]);
}
w.cacBackToCenter();
assert.equal(x.actions[1].activationSequence[0].biases.join(','),'none');
assert.equal(x.communicationDesignV1[0].biases.join(','),'framing,reciprocity');
assert.equal(d.querySelectorAll('.ca-job').length,2);
async function checkDrafts(){
 x._cloudId='fixture';w.cloudReady=true;w.SUPABASE_URL='https://fixture.invalid';w.SUPABASE_PUBLISHABLE_KEY='fixture';w.confirmCloudSave=async()=>({ok:true});w.sb={auth:{getSession:async()=>({data:{session:{access_token:'fixture'}}})}};
 w.page='Diseño comunicacional';w.ddResetCommunication();w.render();w.ddSelectTab('messages');
 const form=q('#dd-design-form');form.querySelector('[name="audienceIds"][value="a1"]').click();form.querySelector('[name="behaviorIds"][value="b1"]').checked=true;form.querySelector('[name="behaviorIds"][value="b2"]').checked=true;form.querySelector('[name="topic"]').value='Acompañamiento';form.querySelector('[value="framing"]').click();
 assert.equal(form.querySelector('[name="message"]').required,false);
 let release;const wait=new Promise(r=>{release=r});w.fetch=async(url,options)=>{assert.deepEqual(JSON.parse(options.body).payload.behavior_ids,['b1','b2']);await wait;return {ok:true,json:async()=>({messages:[{message:'Mensaje generado de prueba'}]})}};
 const job=w.ddGenerateMessages(form.querySelector('[data-dd-generate]'));
 w.ddSelectTab('plan');release();await job;w.ddResetCommunication();w.render();w.ddSelectTab('messages');
 assert.equal(q('[name="topic"]').value,'Acompañamiento');assert.equal(q('[name="message"]').value,'Mensaje generado de prueba','La propuesta completa el campo vacío aunque se cambie de pestaña');
 assert.equal(q('.dd-suggestions button'),null);
 const draftField=q('[name="message"]');
 draftField.value='Mensaje escrito manualmente';draftField.dispatchEvent(new w.Event('input',{bubbles:true}));
 await w.ddGenerateMessages(q('[data-dd-generate]'));
 assert.equal(draftField.value,'Mensaje escrito manualmente','Se conserva el texto propio');
 q('.dd-suggestions button').click();assert.equal(q('[name="message"]').value,'Mensaje generado de prueba');
 w.page='Diseño del aprendizaje';
 w.render=()=>{d.getElementById('app').innerHTML=w.page==='Centro de activación'?w.renderCentroActivacion(x):w.ddDesignPage(x,'learning')};w.render();
 assert.equal(q('.dd-session-card'),null);
 assert.equal(q('#dd-design-form'),null,'No hay un segundo diseño ni contenedores de temas');
 q('button[onclick="ddSessionOpen(null,\'new\')"]').click();
 let session=q('.dd-session-form');assert.equal(session.querySelectorAll('[required]').length,1);assert.equal(session.querySelector('[required]').name,'name');
 session.querySelector('[name="audienceIds"][value="a1"]').click();
 session.querySelector('[name="behaviorIds"][value="b1"]').click();
 session.querySelector('[name="behaviorIds"][value="b2"]').click();
 session.elements.topic.value='Escucha activa';session.elements.name.value='Sesión de líderes';session.elements.subtopics.value='Escucha de barreras\nPreguntas abiertas';session.elements.gap.value='Escuchar antes de responder';session.elements.format.value='Metodología propia';
 assert.equal(session.querySelectorAll('.dd-bias-picker > summary > small').length,0,'Cada selector solo tiene la flecha de CSS');
 assert.equal(session.querySelector('[data-session-ai]'),null);
 session.elements.moment.value='2';
 submit(session);assert.equal(x.actions.length,3);const action=x.actions[2],actionId=action.id;
 assert.equal(action.learningDesign.moment,2);assert.equal(action.status,'Pendiente');assert.equal(x.learningDesignV1,undefined);
 assert.equal(d.querySelectorAll('.dd-session-card').length,1);
 w.cloudReady=false;w.csOpen(2);w.cloudReady=true;
 session=q('#cs-instruction-form');assert.ok(session);session.closest('details').open=true;
 w.fetch=async()=>({ok:false,status:502,json:async()=>({detail:'No se pudieron generar propuestas.'})});
 await w.ddSessionSuggest(session.querySelector('[data-session-ai]'));
 assert.match(session.querySelector('[data-session-ai-status]').textContent,/Tu diseño se conserva/);assert.equal(session.elements.subtopics.value,'Escucha de barreras\nPreguntas abiertas');
 assert.match(session.closest('details').querySelector('summary').textContent,/Diseño instruccional/);
 w.fetch=async(url,options)=>{const p=JSON.parse(options.body).payload;assert.equal(p.learning,true);assert.equal(p.instructional_design,true);assert.equal(p.learning_topic,'Escucha activa');assert.equal(p.topic,'Escuchar antes de responder');assert.equal(p.learning_subtopics.join(','),'Escucha de barreras,Preguntas abiertas');assert.equal(p.learning_format,'Metodología propia');return {ok:true,json:async()=>({instructionalDesign:{objective:'Practicar escucha',steps:[{title:'Caso guiado',activity:'Practicar con un caso',minutes:10,resources:'Guía validada'}],measurement:'Demostración'}})}};
 await w.ddSessionSuggest(session.querySelector('[data-session-ai]'));
 assert.equal(session.querySelectorAll('[data-dd-step]').length,0,'La propuesta no cambia el diseño antes de revisar');
 assert.equal(session.elements.instructionObjective.value,'');
 session.querySelector('[data-session-ai-results] button').click();
 assert.equal(session.elements.instructionObjective.value,'Practicar escucha');assert.equal(session.elements.measurement.value,'Demostración');assert.equal(session.querySelector('[name="instructionTitle"]').value,'Caso guiado');
 assert.equal(session.elements.name.value,'Sesión de líderes');assert.equal(session.elements.topic.value,'Escucha activa');assert.equal(session.elements.subtopics.value,'Escucha de barreras\nPreguntas abiertas');
 // Dejar la acción manual vacía para probar la edición de pasos después.
 session.querySelector('[aria-label="Quitar paso"]').click();session.elements.instructionObjective.value='';session.elements.measurement.value='';
 assert.equal(action.learningDesign.topic,'Escucha activa');assert.equal(action.learningDesign.subtopics.join(','),'Escucha de barreras,Preguntas abiertas');
 session.elements.instructionObjective.value='Escuchar y practicar';session.elements.measurement.value='Demostración en pares';
 const addStep=()=>session.querySelector('[data-dd-add-step]').click(),stepRows=()=>Array.from(session.querySelectorAll('[data-dd-step]'));
 addStep();addStep();addStep();let steps=stepRows();assert.equal(steps.length,3);
 assert.equal(session.querySelectorAll('[data-dd-step-extra]:not([open])').length,6);
 const activity=steps[0].querySelector('[data-dd-step-extra="activity"]');activity.querySelector('summary').click();assert.ok(activity.open);
 const textarea=activity.querySelector('textarea');textarea.value='Resolver un caso';textarea.dispatchEvent(new w.Event('input',{bubbles:true}));assert.ok(!activity.querySelector('[data-dd-field-filled]').hidden);activity.querySelector('summary').click();
 steps[0].querySelector('[name="instructionTitle"]').value='Práctica';steps[0].querySelector('[name="instructionMinutes"]').value='30';
 steps[1].querySelector('[name="instructionTitle"]').value='Introducción';steps[1].querySelector('[name="instructionMinutes"]').value='10';
 steps[1].querySelector('[data-dd-step-extra="resources"] input').value='Guía';steps[1].querySelector('[data-dd-step-up]').click();steps=stepRows();
 steps[2].querySelector('[aria-label="Quitar paso"]').click();assert.equal(stepRows().length,2);
 w.fetch=async(url,options)=>{const p=JSON.parse(options.body).payload;assert.equal(p.instructional_objective,'Escuchar y practicar');assert.equal(p.instructional_steps.length,2);return {ok:true,json:async()=>({instructionalDesign:{objective:'Objetivo alternativo',steps:[{title:'Introducción',activity:'No repetir',minutes:5},{title:'Retroalimentación',activity:'Reflexionar sobre el caso',minutes:10}],measurement:'Otra evidencia'}})}};
 await w.ddSessionSuggest(session.querySelector('[data-session-ai]'));session.querySelector('[data-session-ai-results] button').click();
 assert.equal(session.elements.instructionObjective.value,'Escuchar y practicar');assert.equal(session.elements.measurement.value,'Demostración en pares');
 assert.equal(stepRows().length,3);assert.equal(stepRows()[0].querySelector('[name="instructionTitle"]').value,'Introducción');
 assert.equal(stepRows()[2].querySelector('[name="instructionTitle"]').value,'Retroalimentación');
 stepRows()[2].querySelector('[aria-label="Quitar paso"]').click();

 submit(session);assert.equal(x.actions.length,3);assert.equal(action.id,actionId);assert.equal(action.learningDesign.instructionalDesignV1.steps[0].title,'Introducción');assert.equal(action.learningDesign.instructionalDesignV1.steps[1].activity,'Resolver un caso');
 // Se puede volver a editar sin cambiar la identidad de la acción.
 const implForm=q('#cs-instruction-form');assert.equal(implForm.elements.instructionObjective.value,'Escuchar y practicar');
 implForm.elements.instructionObjective.value='Objetivo completado desde Implementación';
 assert.equal(implForm.querySelector('[data-dd-step] [name="instructionTitle"]').value,'Introducción');
 submit(implForm);assert.equal(x.actions.length,3);assert.equal(x.actions[2].id,actionId);
 assert.equal(x.actions[2].learningDesign.instructionalDesignV1.objective,'Objetivo completado desde Implementación');
 assert.equal(x.actions[2].learningDesign.instructionalDesignV1.steps[0].title,'Introducción');
 assert.equal(x.actions[2].instructionObjective,undefined);
 w.faDesign('learning',2);session=q('.dd-session-form');
 assert.equal(session.querySelector('[name=instructionObjective]'),null);
 assert.equal(session.querySelectorAll('details.dd-session-fold[open]').length,0);
 session.elements.format.value='Aprendizaje experiencial propio';submit(session);
 assert.equal(action.learningDesign.instructionalDesignV1.steps.length,2);

 // La sesión copiada tiene un nuevo ID, conserva el diseño y no copia resultados.
 x.audienceGroupsV1=[{id:'grupo',name:'Día 1',audienceId:'a2',personIds:[]},{id:'grupo2',name:'Día 2',audienceId:'a2',personIds:[]},{id:'grupo3',name:'Día 3',audienceId:'a2',personIds:[]}];action.results={score:80};action.status='Completada';w.render();
 const before=JSON.stringify(action);q('.dd-session-card button[title="Duplicar acción"]').click();
 session=q('.dd-session-form');assert.equal(session.elements.start.value,'');assert.equal(session.elements.name.value,action.name);
 assert.ok(session.querySelector('[data-session-macro]'));assert.ok(session.querySelector('[data-session-groups]'));
 session.querySelector('[name="audienceIds"][value="a2"]').click();
 session.querySelector('[name="audienceGroupIds"][value="grupo"]').click();session.querySelector('[name="audienceGroupIds"][value="grupo3"]').click();
 assert.ok(session.querySelector('[name="audienceIds"][value="a2"]').checked);assert.equal(session.querySelectorAll('[data-session-groups] input:checked').length,2);
 session.elements.start.value='2026-12-23';session.elements.end.value='2026-12-23';submit(session);
 assert.equal(x.actions.length,4);const copy=x.actions[3];assert.notEqual(copy.id,actionId);assert.equal(copy.name,action.name);assert.equal(copy.learningDesign.subtopics.join(','),'Escucha de barreras,Preguntas abiertas');
 assert.equal(copy.audienceGroupIds.join(','),'grupo,grupo3');assert.equal(copy.learningDesign.audienceSelectionIds.slice().sort().join(','),'a1,a2');assert.equal(copy.audienceIds.join(','),'a2');assert.equal(copy.status,'Pendiente');assert.equal(copy.results,undefined);assert.equal(copy.activationSequence,undefined);assert.equal(JSON.stringify(action),before);assert.equal(JSON.stringify(copy.learningDesign.instructionalDesignV1),JSON.stringify(action.learningDesign.instructionalDesignV1));
 assert.equal(d.querySelectorAll('.dd-session-card').length,2);
 // Malla: exactamente dos puntos aunque compartan nombre y tema.
 assert.equal(d.querySelectorAll('[data-lc-node]').length,2);assert.ok(q('.dd-session-list'));assert.equal(q('.dd-session-tabs'),null);
 assert.ok(q('.lc-panel').compareDocumentPosition(q('.dd-session-accordion'))&w.Node.DOCUMENT_POSITION_FOLLOWING);
 assert.equal(q('.dd-session-accordion').open,true);q('.dd-session-accordion > summary').click();assert.equal(q('.dd-session-accordion').open,false);
 const target=Array.from(d.querySelectorAll('[data-lc-node]')).find(b=>b.getAttribute('aria-pressed')==='true')||q('[data-lc-node]');target.click();
 assert.equal(q('.dd-session-accordion').open,true);assert.equal(d.querySelectorAll('.dd-session-card').length,2);assert.equal(d.querySelectorAll('.dd-session-selected').length,1);assert.equal(q('.lc-detail .dd-session-card'),null);assert.equal(q('.lc-source'),null);
 q('.dd-session-selected button[title="Editar acción de aprendizaje"]').click();session=q('.dd-session-selected .dd-session-form');assert.equal(session.querySelectorAll('details.dd-session-fold[open]').length,0);const selected=w.ddSessionByRef(x,w.ddState(x,'learning').sessionRef).action;
 session.elements.moment.value='5';
 assert.equal(session.querySelectorAll('[data-session-groups] input:checked').length,2,'Grupos previamente guardados siguen seleccionados');
 Array.from(session.querySelectorAll('[data-session-groups] input:checked')).forEach(b=>b.click());
 for(const id of ['a1','a2']){const box=session.querySelector('[name="audienceIds"][value="'+id+'"]');if(!box.checked)box.click();}
 submit(session);
 assert.equal(x.actions.length,4);assert.equal(selected.learningDesign.moment,5);assert.equal(selected.audienceIds.slice().sort().join(','),'a1,a2');assert.equal(selected.audienceGroupIds.length,0);
 assert.equal(w.lcModel(x).nodes.filter(n=>n.moment===5).length,1);
 // Crear otra acción directamente por nombre; borrar solo tras confirmación.
 q('button[onclick="ddSessionOpen(null,\'new\')"]').click();session=q('.dd-session-form');session.elements.name.value='Pendiente';submit(session);assert.equal(x.actions.length,5);
 const pending=x.actions[4];assert.equal(pending.audienceIds.length,0);assert.equal(pending.behaviorIds.length,0);
 let last=Array.from(d.querySelectorAll('.dd-session-card')).find(el=>el.querySelector('.dd-session-title').textContent==='Pendiente');
 w.confirm=()=>false;last.querySelector('[title="Eliminar acción"]').click();assert.equal(x.actions.length,5);w.confirm=()=>true;last.querySelector('[title="Eliminar acción"]').click();assert.equal(x.actions.length,4);
 // Las ideas antiguas se mantienen como borradores recuperables, sin crearlas automáticamente.
 x.learningDesignV1=[{id:'old-design',audienceIds:['a1'],behaviorIds:['b1'],gap:'Necesidad',topics:['Tema antiguo']}];w.render();
 assert.equal(x.actions.length,4);assert.equal(q('.dd-session-ideas').querySelector('strong').textContent,'Tema antiguo');
 q('.dd-session-idea button').click();session=q('.dd-session-form');assert.equal(session.elements.name.value,'Tema antiguo');assert.ok(session.querySelector('[name="audienceIds"][value="a1"]').checked);submit(session);
 assert.equal(x.actions.length,5);assert.equal(q('.dd-session-ideas'),null);assert.equal(x.learningDesignV1[0].topics[0],'Tema antiguo');
 // Comunicaciones: acciones directas y editor plegado, sin duplicar ni enviar.
 w.cloudReady=false;w.page='Diseño comunicacional';w.ddResetCommunication();w.render=()=>{d.querySelector('#app').innerHTML=w.ddDesignPage(x,'communication')};w.render();w.ddSelectTab('plan');
 const commBefore=x.actions.length;w.ddCommOpen(null,'new');let cf=q('.dd-comm-form');
 assert.equal(cf.querySelectorAll('[required]').length,1);assert.equal(cf.querySelectorAll('details[open]').length,0);cf.elements.name.value='Acción comunicacional libre';submit(cf);
 assert.equal(x.actions.length,commBefore+1);const ca=x.actions.at(-1),ci=x.actions.length-1;assert.equal(ca.activationSequence,undefined);
 w.ddCommOpen(ci,'edit');cf=q('.dd-comm-form');assert.equal(cf.querySelectorAll('details[open]').length,0);cf.elements.message.value='Mensaje de prueba';cf.elements.channel.value='Teams';cf.querySelector('[name="audienceIds"][value="a1"]').click();cf.querySelector('[name="audienceIds"][value="a2"]').click();submit(cf);
 assert.equal(x.actions.length,commBefore+1);assert.equal(ca.communicationDesign.message,'Mensaje de prueba');assert.equal(ca.audienceIds.slice().sort().join(','),'a1,a2');
 w.ddCommOpen(ci,'copy');cf=q('.dd-comm-form');assert.equal(cf.elements.message.value,'Mensaje de prueba');cf.elements.name.value='Copia';submit(cf);
 assert.equal(x.actions.length,commBefore+2);assert.notEqual(x.actions.at(-1).id,ca.id);assert.equal(x.actions.at(-1).activationSequence,undefined);
 const narrativeScript=d.createElement('script');
 narrativeScript.textContent=fs.readFileSync('src/modules/implementacion/plan-narrativa.js','utf8');d.body.append(narrativeScript);
 w.planExecMakeSlides=()=>[];w.planExecEsc=w.safe;w.cloudReady=true;x._cloudId='fixture';
 const narrativeBefore=JSON.stringify(x.planPresentation);
 d.getElementById('app').innerHTML=w.planNarrativeEditorUI(x,'design');
 const title=q('[name="title"]');title.value='Trazos';
 q('[name="theme"]').value='violeta';
 w.fetch=async(url,options)=>{
  const payload=JSON.parse(options.body).payload;
  assert.equal(payload.narrative.title,'Trazos');assert.equal(payload.include_guide_image,false);
  assert.equal(payload.narrative.theme,undefined);
  return {ok:true,json:async()=>({narratives:[
   {metaphor:'Lienzo',message:'Cada trazo cuenta'},
   {metaphor:'Mapa',message:'Traza el camino'},
   {metaphor:'Mural',message:'Construyamos juntos'}
  ]})};
 };
 await w.planSuggestNarrative(q('.plan-ai button'));
 const offers=d.querySelectorAll('[data-plan-proposal] button');
 assert.equal(offers.length,6);assert.equal(q('[name="metaphor"]').value,'');
 assert.equal(q('[data-plan-proposal] [data-part="theme"]'),null);
 offers[0].click();assert.equal(q('[name="metaphor"]').value,'Lienzo');
 assert.equal(q('[name="message"]').value,'');offers[3].click();
 assert.equal(q('[name="message"]').value,'Traza el camino');
 assert.equal(offers[3].getAttribute('aria-pressed'),'true');
 assert.equal(q('[name="theme"]').value,'violeta');
 assert.equal(d.querySelectorAll('[data-plan-proposal] button').length,6);
 assert.equal(JSON.stringify(x.planPresentation),narrativeBefore,'No guardar hasta confirmar');
 assert.equal(errors.length,0,errors.map(String).join('; '));dom.window.close();
}
checkDrafts().catch(err=>{console.error(err);process.exitCode=1;});
console.log('DOM comunicación integrada OK: selección, sesgos, dos acciones únicas, plan y reutilización en Activación.');
