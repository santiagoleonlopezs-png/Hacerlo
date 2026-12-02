/* Fixtures only: graph workspace + optional variable sources + planned ABM actions. */
const {JSDOM}=require('jsdom'),fs=require('node:fs'),assert=require('node:assert/strict');
const dom=new JSDOM('<!doctype html><div id="app"></div>',{runScripts:'dangerously',url:'https://fixture.invalid/'}),w=dom.window,d=w.document,errors=[];
w.addEventListener('error',e=>errors.push(e.error));let saves=0,allow=true;
const x={id:'fixture',name:'Prueba',audiences:[],behaviors:[],nodes:[{_cloudNodeId:'n1',name:'Plataforma',type:'Tecnología'},{_cloudNodeId:'n2',name:'Proceso',type:'Proceso'}],edges:[{s:0,t:1,relation:'Apoya a',evidence:'Observada',measureType:'strength',measureValue:4,graphFactors:[{role:'Barrera',name:'Acceso'}]}],graphEdgeModelVersion:2,diagnosisFindings:[{id:'f1',text:'Se duplican los registros',evidence:'Entrevista'}],behaviorDiagnosis:{memory:{factor:'Memoria',role:'Barrera',dimension:'Capacidad'}},actions:[{id:'a1',name:'Simplificar el acceso',status:'Pendiente'}],integratedAIAnalysis:{generatedAt:'2026-11-01',interventions:[{name:'Probar una guía',why:'Apoyar la práctica'}]},networkAnalysis:null};
w.safe=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));w.current=()=>x;w.save=()=>saves++;w.hcxPrepareNavigation=()=>allow;w.confirm=()=>allow;w.alert=()=>{};w.matchMedia=()=>({matches:false});w.fetch=()=>{throw Error('No real network')};
for(const path of ['src/modules/analisis/grafos.js','src/modules/analisis/sistemico-lienzo.js','src/modules/analisis/agentes-experiencia.js']){const script=d.createElement('script');script.textContent=fs.readFileSync(path,'utf8');d.body.append(script);}
const app=d.getElementById('app');w.render=()=>w.renderAdoptionGraphPage(app,'<h1>Grafo</h1>',x);
const original=JSON.stringify({nodes:x.nodes,edges:x.edges});w.render();assert.equal(saves,0);assert.ok(d.querySelector('.hcg-drawer').hidden);assert.ok(d.getElementById('hcg-canvas'));assert.equal(d.querySelectorAll('circle[data-graph-node]').length,2);
w.graphWorkspaceOpen('add');assert.equal(d.querySelectorAll('.hcg-drawer details').length,2);assert.ok(d.querySelector('[onsubmit="graphImportExisting(event)"]'));assert.ok(d.querySelector('[onsubmit="addNode(event)"]'));
w.graphWorkspaceOpen('connect');const connection=d.getElementById('hcg-connect-form');assert.ok(connection);assert.equal(d.querySelectorAll('[name="measureValue"]').length,1);
assert.equal(connection.elements.source.value,'');assert.equal(connection.elements.target.value,'');
d.querySelector('[data-graph-node="0"]').dispatchEvent(new w.MouseEvent('click',{bubbles:true}));
assert.equal(connection.elements.source.value,'0');
d.querySelector('[data-graph-node="0"]').dispatchEvent(new w.MouseEvent('click',{bubbles:true}));
assert.equal(connection.elements.target.value,'','Do not connect a node to itself');
d.querySelector('[data-graph-node="1"]').dispatchEvent(new w.KeyboardEvent('keydown',{key:'Enter',bubbles:true}));
assert.equal(connection.elements.target.value,'1');assert.equal(connection.querySelector('button').disabled,false);
assert.equal(d.querySelector('[data-graph-node="0"]').getAttribute('aria-pressed'),'true');
assert.equal(d.querySelector('[data-graph-node="1"]').getAttribute('aria-pressed'),'true');assert.equal(saves,0);
w.graphWorkspaceOpen('layers');assert.ok(d.querySelector('.hcg-drawer select'));w.setGraphRelationFilter('Apoya a');w.graphToggleAlerts({checked:false});assert.equal(saves,0,'Views do not persist graph writes');
w.graphWorkspaceZoom(.8);assert.notEqual(d.getElementById('hcg-canvas').getAttribute('viewBox'),'0 0 600 420');w.graphWorkspaceFit();assert.equal(d.getElementById('hcg-canvas').getAttribute('viewBox'),'0 0 600 420');
w.graphOpenNodeEditor(0);assert.ok(d.querySelector('[onsubmit="graphSaveNode(event)"]'));
const another=[...d.querySelectorAll('.hcg-drawer button')].find(b=>b.textContent.includes('Crear otro nodo'));assert.ok(another);another.click();
assert.equal(x.graphSelectedNode,null);assert.ok(d.getElementById('hcg-create-node').open);
assert.equal(d.querySelector('#hcg-create-node input[name="name"]').value,'');assert.equal(saves,0);
w.graphOpenNodeEditor(0);allow=false;w.graphOpenEdgeEditor(0);assert.ok(d.querySelector('[onsubmit="graphSaveNode(event)"]'));allow=true;w.graphOpenEdgeEditor(0);assert.ok(d.querySelector('[onsubmit="graphSaveEdge(event)"]'));assert.equal(x.edges[0].measureValue,4);assert.equal(JSON.stringify({nodes:x.nodes,edges:x.edges}),original);
const edgeForm=d.querySelector('[onsubmit="graphSaveEdge(event)"]');edgeForm.elements.description.value='Contexto editado';edgeForm.dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));assert.equal(x.edges[0].description,'Contexto editado');assert.equal(x.edges[0].measureValue,4);
w.graphCloseEditor();assert.ok(d.querySelector('.hcg-drawer').hidden);
// Keyboard path on actor circles opens the original editor.
d.querySelector('[data-graph-node="1"]').dispatchEvent(new w.KeyboardEvent('keydown',{key:'Enter',bubbles:true}));assert.equal(x.graphSelectedNode,1);
// Dragging moves a node, its label and its connections without opening its editor.
w.graphCloseEditor();w.graphToggleAlerts({checked:true});
let svg=d.getElementById('hcg-canvas'),node=d.querySelector('circle[data-graph-node="0"]');
svg.getBoundingClientRect=()=>({left:0,top:0,width:600,height:420});
const edge=d.querySelector('line[data-graph-from="0"]'),alert=d.querySelector('g[data-graph-from="0"]'),oldEdge=edge.getAttribute('x1'),oldAlert=alert.getAttribute('transform'),beforeDrag=saves;
function pointer(target,type,cx,cy,id=1){const event=new w.MouseEvent(type,{bubbles:true,cancelable:true,button:0,clientX:cx,clientY:cy});Object.defineProperty(event,'pointerId',{value:id});target.dispatchEvent(event);}
pointer(node,'pointerdown',518,205);pointer(node,'pointermove',410,145);
assert.equal(Number(node.getAttribute('cx')),410);assert.equal(Number(d.querySelector('[data-graph-label="0"]').getAttribute('y')),172);
assert.notEqual(edge.getAttribute('x1'),oldEdge);assert.notEqual(alert.getAttribute('transform'),oldAlert);assert.equal(saves,beforeDrag);
pointer(node,'pointerup',410,145);node.dispatchEvent(new w.MouseEvent('click',{bubbles:true}));
assert.equal(x.graphSelectedNode,null);assert.equal(saves,beforeDrag+1);assert.equal(x.nodes[0].graphPosition.x,410);
assert.equal(x.edges[0].measureValue,4);
w.render();assert.equal(Number(d.querySelector('circle[data-graph-node="0"]').getAttribute('cx')),410,'Persisted position is rendered again');
svg=d.getElementById('hcg-canvas');svg.getBoundingClientRect=()=>({left:0,top:0,width:600,height:420});node=d.querySelector('circle[data-graph-node="0"]');
pointer(node,'pointerdown',410,145);pointer(node,'pointermove',330,90);pointer(node,'pointercancel',330,90);assert.equal(Number(node.getAttribute('cx')),410);assert.equal(saves,beforeDrag+1);
node.dispatchEvent(new w.KeyboardEvent('keydown',{key:'ArrowLeft',bubbles:true}));assert.equal(x.nodes[0].graphPosition.x,405);
const frozen=JSON.stringify(x.nodes[0].graphPosition);x.nodes.push({name:'Nuevo',type:'Tecnología'});w.render();assert.equal(JSON.stringify(x.nodes[0].graphPosition),frozen);x.nodes.pop();w.render();
w.graphAutoArrange();assert.ok(x.nodes.every(n=>!n.graphPosition));assert.equal(Number(d.querySelector('circle[data-graph-node="0"]').getAttribute('cx')),518);
w.render=()=>w.sdxRender(app,x);w.render();w.sdxOpen('variable');assert.ok(!d.querySelector('.sdx-source-picker').open,'Source picker starts collapsed');let form=d.querySelector('.sdx-detail form');assert.equal(form.elements.sourceRef.value,'');form.elements.name.value='Tiempo disponible';form.dispatchEvent(new w.Event('submit',{cancelable:true,bubbles:true}));assert.equal(w.sdxModel(x).variables[0].sourceRef,'','Free variables remain available');
w.sdxOpen('variable');form=d.querySelector('.sdx-detail form');form.elements.sourceRef.value='finding:f1';w.sdxSourceChoice(form.elements.sourceRef);assert.equal(form.elements.name.value,'Se duplican los registros');form.elements.name.value='Cantidad de registros duplicados';form.dispatchEvent(new w.Event('submit',{cancelable:true,bubbles:true}));const variable=w.sdxModel(x).variables.at(-1);assert.equal(variable.sourceRef,'finding:f1');x.diagnosisFindings[0].text='Duplicación de registros';w.render();assert.match(d.querySelector('.sdx-origin').textContent,/Duplicación de registros/);assert.equal(w.sdxModel(x).variables.at(-1).name,'Cantidad de registros duplicados');x.diagnosisFindings=[];w.render();assert.match(d.querySelector('.sdx-origin').textContent,/ya no está disponible/);assert.equal(d.querySelector('[name="sourceRef"]').value,'finding:f1');
w.sdxOpen('variable');form=d.querySelector('.sdx-detail form');form.elements.sourceRef.value='node:n1';w.sdxSourceChoice(form.elements.sourceRef);assert.equal(form.elements.name.value,'','Actor context is not a variable by itself');
// Selection of real plans requires an explicit supported mechanism; it creates no action.
const before=JSON.stringify(x.actions),beforeSaves=saves;app.innerHTML='<form id="abm-form">'+w.renderABMPlannedIntervention(x,{})+'<select name="scenario"><option value="friction">Fricción</option><option value="training">Formación</option></select></form><div id="abm-choice-hint"></div><div id="abm-output"></div>';
form=d.querySelector('form');const picker=form.elements.interventionRef;assert.equal(picker.options.length,4);picker.value='action:a1';w.abmPlannedChoice(picker);assert.match(w.abmReadPlannedIntervention(x,form).error,/palanca/);w.abmScenarioSelect('friction');assert.equal(w.abmReadPlannedIntervention(x,form).value.name,'Simplificar el acceso');
picker.value='custom';w.abmPlannedChoice(picker);assert.equal(form.querySelector('.abm-custom-intervention').hidden,false);form.elements.interventionName.value='Reducir pasos';w.abmScenarioSelect('friction');assert.equal(w.abmReadPlannedIntervention(x,form).value.kind,'Acción propuesta para el experimento');assert.equal(JSON.stringify(x.actions),before);assert.equal(saves,beforeSaves);
picker.value='action:a1';w.abmPlannedChoice(picker);x.actions=[];assert.match(w.abmReadPlannedIntervention(x,form).error,/ya no está disponible/);
x.networkAnalysis={intervention_hypotheses:[{title:'Puente',action:'Conectar equipos',rationale:'Aislamiento'}]};assert.ok(w.abmInterventionCatalog(x).some(a=>a.name==='Conectar equipos'));
assert.equal(errors.length,0);console.log('Módulos conectados OK: grafo sin cambios al explorar, editores originales, fuentes opcionales/libres y planes ABM con palanca explícita.');w.close();
