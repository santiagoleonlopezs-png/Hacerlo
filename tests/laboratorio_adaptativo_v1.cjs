const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const box={safe:s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),cloudUserId:'u',current:()=>x};
const x={id:'a',behaviors:[{id:'b',name:'<script>comportamiento</script>'}],audiences:[{id:'c',name:'Equipo'}]};
vm.createContext(box);
vm.runInContext(fs.readFileSync('src/modules/implementacion/laboratorio-adaptativo.js','utf8'),box);
assert.match(box.renderAdaptiveLabPanel(null),/Selecciona una iniciativa/);
assert.match(box.renderAdaptiveLabPanel(x),/Simulación con IA/);
assert.doesNotMatch(box.renderAdaptiveLabPanel(x),/<script>comportamiento/);
const s=box.labAdaptiveGet(x);
x.audiences.push({id:'d',name:'Otra audiencia'});x.learningDesignV1=[{topics:['Práctica de módulo']}];
assert.match(box.renderAdaptiveLabPanel(x),/Audiencias transversales/);
assert.match(box.renderAdaptiveLabPanel(x),/Práctica de módulo/);
box.labAdaptivePick({dataset:{id:'c'},checked:true});box.labAdaptivePick({dataset:{id:'d'},checked:true});assert.equal(s.audienceIds.join(','),'c,d');
box.labAdaptivePick({dataset:{id:'__transversal__'},checked:true});assert.equal(s.audienceIds.join(','),'__transversal__');
box.labAdaptivePick({dataset:{id:'d'},checked:true});assert.equal(s.audienceIds.join(','),'d');
assert.equal(box.labAdaptiveAudienceValid(x,['otro']),false);
s.behavior='b';s.topic='';s.training='learning';assert.equal(box.labAdaptiveCanGenerate(x,s),false);
s.topic='Práctica';assert.equal(box.labAdaptiveCanGenerate(x,s),true);

s.behavior='b';s.audienceIds=['c'];s.training='behavior';s.mode='practice';s.scenario={title:'Ejemplo',role:'Cliente',situation:'Práctica',opening:'Hola',criteria:['Pregunta','Acuerdo'],techniques:['practice']};s.history=[{role:'character',text:'Hola'},{role:'participant',text:'<img src=x>'}];
assert.match(box.renderAdaptiveLabPanel(x),/&lt;img src=x&gt;/);
assert.doesNotMatch(box.renderAdaptiveLabPanel(x),/<img src=x>/);
assert.equal(x.adaptiveLabV1,undefined,'No se escribe la conversación en la iniciativa');
const n=box.labAdaptiveGet({id:'otro'});assert.equal(n.history.length,0,'No cruza conversaciones entre iniciativas');
box.labAdaptiveClear();
assert.equal(box.labAdaptiveGet(x).history.length,0);
const index=fs.readFileSync('index.html','utf8');assert.match(index,/laboratorio-adaptativo.js/);
console.log('Laboratorio adaptativo: interfaz, escape y aislamiento OK.');

const multi=box.labAdaptiveGet(x);x.behaviors.push({id:'b2',name:'Otra práctica'});
box.labAdaptiveBehaviorPick({dataset:{id:'b'},checked:true});box.labAdaptiveBehaviorPick({dataset:{id:'b2'},checked:true});
assert.equal(multi.behaviorIds.join(','),'b,b2');multi.audienceIds=['c'];multi.topic='Tema';assert.equal(box.labAdaptiveCanGenerate(x,multi),true);
box.labAdaptiveBehaviorPick({dataset:{id:'__transversal__'},checked:true});assert.equal(multi.behaviorIds.join(','),'__transversal__');
box.labAdaptiveBehaviorPick({dataset:{id:'b2'},checked:true});assert.equal(multi.behaviorIds.join(','),'b2');
console.log('Simulación: múltiples comportamientos, alcance transversal y validación OK.');

// Actualizar la apertura de una simulación existente conserva el contenido pedagógico.
multi.training='learning';multi.topic='Crear un Nexo';multi.scenario={title:'Ejemplo Nexo',role:'Facilitador de sesión',situation:'Ayudar a crear un Nexo',opening:'Bienvenido, describa el proceso.',criteria:['Identifica el primer paso','Explica cómo confirmar'],techniques:['practice']};
const first=JSON.stringify(multi.scenario);multi.mode='design';assert.match(box.renderAdaptiveLabPanel(x),/Hacer más natural/);
const raw={title:multi.scenario.title,role:multi.scenario.role,situation:multi.scenario.situation,opening:multi.scenario.opening,criteria:multi.scenario.criteria.join('\n')};
box.document={getElementById:id=>({value:raw[id.replace('hla-','')]||''})};box.confirm=()=>true;box.alert=()=>{throw Error('No debería alertar')};
let operation;box.labAdaptiveRun=(op,apply)=>{operation=op;apply({scenario:{role:'Compañero de equipo',opening:'Hola, hoy necesito crear un Nexo. ¿Me ayudas a empezar?',title:'No debe cambiar',criteria:['No debe cambiar']}},multi)};
box.labAdaptiveNaturalize();assert.equal(operation,'refine');assert.equal(multi.scenario.role,'Compañero de equipo');assert.match(multi.scenario.opening,/¿Me ayudas/);assert.equal(multi.scenario.title,JSON.parse(first).title);assert.equal(multi.scenario.situation,JSON.parse(first).situation);assert.equal(JSON.stringify(multi.scenario.criteria),JSON.stringify(JSON.parse(first).criteria));assert.equal(x.adaptiveLabV1,undefined,'Sin guardado automático');
console.log('Apertura conversacional: mejora solo rol e inicio, mantiene criterios y contexto.');
