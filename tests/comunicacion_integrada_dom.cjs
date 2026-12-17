/* Interacción en DOM con datos ficticios; no genera IA externa ni envíos. */
const {JSDOM}=require('jsdom'),fs=require('node:fs'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const dom=new JSDOM('<!doctype html><div id="app"></div>',{runScripts:'dangerously',url:'https://fixture.invalid/'}),w=dom.window,d=w.document,errors=[];
const x={id:1,name:'Iniciativa',audiences:[{id:'a1',name:'Líderes'},{id:'a2',name:'Equipo'}],behaviors:[{id:'b1',name:'Acompañar',scope:'specific',audienceIds:['a1']},{id:'b2',name:'Registrar',scope:'all'}],actions:[],audiencePeople:[],indicators:[]};
w.addEventListener('error',e=>errors.push(e.error));w.HTMLElement.prototype.scrollIntoView=()=>{};
if(!w.crypto.randomUUID)w.crypto.randomUUID=crypto.randomUUID;
w.safe=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
Object.assign(w,{current:()=>x,save:()=>{},hcxHero:t=>'<h1>'+t+'</h1>',cloudReady:false,dims:['Entendimiento','Disposición','Aprendizaje'],page:'Diseño comunicacional',hcxPrepareNavigation:()=>true,alert:m=>{throw Error(m)},confirm:()=>true,atDate:v=>/^\d{4}-\d{2}-\d{2}$/.test(v),fetch:()=>{throw Error('No network')}});
for(const path of ['src/core/personas-audiencias.js','src/modules/implementacion/mecanismos.js','src/modules/implementacion/centro-activacion.js','src/modules/diseno/disenos-activacion.js','src/modules/implementacion/filtros-intervenciones.js']){
 const script=d.createElement('script');script.textContent=fs.readFileSync(path,'utf8');d.body.append(script);
}
w.render=()=>{d.getElementById('app').innerHTML=w.page==='Centro de activación'?w.renderCentroActivacion(x):w.ddDesignPage(x,'communication')};
w.go=n=>{if(!w.cacPrepareNavigation(n))return false;w.page=n;w.render()};
const q=s=>d.querySelector(s),change=(el,value)=>{el.value=value;el.dispatchEvent(new w.Event('change',{bubbles:true}))},submit=form=>form.dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));
w.render();assert.deepEqual(Array.from(d.querySelectorAll('.dd-tabs button'),b=>b.textContent),['Narrativa y concepto visual','Mensajes y sesgos','Acciones de comunicación']);
assert.equal(q('.dd-tabs button.active').textContent,'Narrativa y concepto visual');q('.dd-tabs button[onclick*="messages"]').click();q('#dd-editor').open=true;
assert.equal(q('[name="behaviorId"]').disabled,false);
change(q('[name="behaviorId"]'),'b1');change(q('[name="audienceId"]'),'a2');
assert.equal(q('[name="behaviorId"]').value,'b1');assert.match(q('[data-dd-pair-hint]').textContent,/no tenía un vínculo/);
q('[name="topic"]').value='Nuevo proceso';
q('[value="framing"]').click();q('[value="reciprocity"]').click();assert.match(q('[data-dd-bias-count]').textContent,/2 seleccionados/);
q('[value="none"]').click();assert.equal(d.querySelectorAll('[name="biases"]:checked').length,1);
q('[value="framing"]').click();q('[value="reciprocity"]').click();assert.equal(d.querySelectorAll('[name="biases"]:checked').length,2);
q('[name="message"]').value='Pide apoyo para el nuevo proceso.';
submit(q('#dd-design-form'));
assert.equal(x.communicationDesignV1[0].biases.join(','),'framing,reciprocity');
assert.equal(q('.dd-action-fold [name="name"]').value,'Comunicado 1');
submit(q('.dd-action-fold form'));assert.equal(q('.dd-action-fold [name="name"]').value,'Comunicado 2');
submit(q('.dd-action-fold form'));assert.equal(x.actions.length,2);assert.ok(x.actions.every(a=>a.dimension==='Entendimiento'&&a.activationSequence.length===1));
q('.dd-tabs button[onclick*="plan"]').click();assert.equal(d.querySelectorAll('.dd-plan-row').length,2);
q('.dd-plan-row').click();assert.equal(d.querySelectorAll('.dd-single').length,1);assert.equal(q('.dd-plan-row'),null);assert.equal(q('.dd-single form'),null);
assert.equal(q('.dd-single h2').textContent,'Comunicado 1');q('.dd-single button').click();assert.equal(d.querySelectorAll('.dd-plan-row').length,2);
d.querySelectorAll('.dd-plan-row')[1].click();assert.equal(q('.dd-single h2').textContent,'Comunicado 2');q('.dd-single button[onclick^="ddOpenActivation"]').click();
assert.equal(w.page,'Centro de activación');assert.equal(q('textarea[name="message"]').value,'Pide apoyo para el nuevo proceso.');assert.equal(q('#cac-ai-create'),null);assert.equal(x.actions[0].activationSequence.length,1);
assert.equal(errors.length,0,errors.map(String).join('; '));dom.window.close();
console.log('DOM comunicación integrada OK: selección, sesgos, dos acciones únicas, plan y reutilización en Activación.');
