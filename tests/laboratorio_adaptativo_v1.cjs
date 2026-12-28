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

// El selector consulta las acciones y los temas registrados de la iniciativa, no una lista fija.
const initiative={id:'learning-topics',behaviors:[{id:'b'}],audiences:[{id:'c'}],actions:[
 {id:'a1',name:'Sesión 1',dimension:'Aprendizaje',learningDesign:{topic:'Crear un Nexo',subtopics:['Buscar usuario','Confirmar registro']}},
 {id:'a2',name:'Sesión 2',learningDesign:{topic:' crear un nexo ',subtopics:'Buscar usuario\n<Aprender filtros>'}},
 {id:'a3',name:'Atención de solicitudes',dimension:'Aprendizaje',learningDesign:{topic:''}},
 {id:'a4',name:'Comunicación interna',dimension:'Comunicación'}
],learningDesignV1:[{topics:['Tema anterior']} ]};
box.current=()=>initiative;
const topics=box.labAdaptiveGet(initiative);
topics.behavior='b';topics.audienceIds=['c'];
assert.deepEqual(Array.from(box.labAdaptiveTopics(initiative)),['Crear un Nexo','Atención de solicitudes','Tema anterior','Buscar usuario','Confirmar registro','<Aprender filtros>']);
let html=box.renderAdaptiveLabPanel(initiative);
assert.match(html,/<select id="hla-topic-select"/);
assert.match(html,/<option value="topic:Crear un Nexo"/);
assert.match(html,/&lt;Aprender filtros&gt;/);
assert.doesNotMatch(html,/Comunicación interna|<Aprender filtros>/);
assert.equal(box.labAdaptiveCanGenerate(initiative,topics),false);
box.labAdaptiveChooseTopic({value:'topic:Crear un Nexo'});
assert.equal(topics.topic,'Crear un Nexo');
assert.equal(box.labAdaptiveCanGenerate(initiative,topics),true);
assert.match(box.renderAdaptiveLabPanel(initiative),/value="topic:Crear un Nexo" selected/);
initiative.actions.push({id:'a5',name:'Validar expediente',dimension:'Aprendizaje'});
assert.match(box.renderAdaptiveLabPanel(initiative),/value="topic:Validar expediente"/);
initiative.actions.pop();
assert.doesNotMatch(box.renderAdaptiveLabPanel(initiative),/Validar expediente/);
box.labAdaptiveChooseTopic({value:'topic:No existe'});
assert.equal(topics.topic,'Crear un Nexo');
box.document={getElementById:id=>id==='hla-topic'?{focus(){}}:null};
box.labAdaptiveChooseTopic({value:'custom'});
assert.match(box.renderAdaptiveLabPanel(initiative),/Otro tema o habilidad/);
box.labAdaptiveTopic({value:'Tema libre'});
assert.equal(topics.topic,'Tema libre');
assert.equal(box.labAdaptiveCanGenerate(initiative,topics),true);
assert.match(box.renderAdaptiveLabPanel(initiative),/value="Tema libre"/);
box.document={getElementById:id=>id==='hla-difficulty'?{value:'alta'}:id==='hla-training'?{value:'behavior'}:null};
box.labAdaptiveSelection();
assert.equal(topics.topic,'Tema libre');
assert.match(box.renderAdaptiveLabPanel(initiative),/Situación o tema \(opcional\)/);
// La ruta real de Diseño del aprendizaje excluye las ideas ya eliminadas/convertidas.
box.ddSessionRows=i=>i.actions.filter(a=>a.dimension==='Aprendizaje'||a.learningDesign).map(action=>({action}));
box.ddSessionIdeas=()=>[{topic:'Idea vigente'}];
assert.ok(box.labAdaptiveTopics(initiative).includes('Idea vigente'));
assert.ok(!box.labAdaptiveTopics(initiative).includes('Tema anterior'));
box.current=()=>({id:'empty'});
box.ddSessionRows=()=>[];box.ddSessionIdeas=()=>[];
const empty=box.current();
assert.match(box.renderAdaptiveLabPanel(empty),/No hay temas registrados/);
assert.doesNotMatch(box.renderAdaptiveLabPanel(empty),/Crear un Nexo/);
console.log('Catálogo dinámico: temas, subtemas, ideas vigentes, deduplicación, selección, entrada libre y aislamiento OK.');

// Vista de llamada: los mensajes se procesan en memoria, pero no se muestran como chat.
box.current=()=>initiative;box.labAdaptiveClear();const call=box.labAdaptiveGet(initiative);
call.scenario={title:'Crear un Nexo',role:'Colega',situation:'Una duda',opening:'Hola, ¿me ayudas?',criteria:['Primero','Segundo'],techniques:['practice']};
call.mode='practice';call.voice=true;call.responseMode='voice';call.history=[{role:'character',text:'Texto del personaje privado'}];call.audioState='idle';
let callHtml=box.renderAdaptiveLabPanel(initiative);
assert.match(callHtml,/Llamada de práctica/);assert.match(callHtml,/Hablar/);assert.match(callHtml,/Colgar/);
assert.doesNotMatch(callHtml,/id="hla-input"|id="hla-chat"|Texto del personaje privado|Responder<\/button>/);
call.history.push({role:'participant',text:'Respuesta privada'});callHtml=box.renderAdaptiveLabPanel(initiative);
assert.match(callHtml,/Reintentar respuesta/);assert.doesNotMatch(callHtml,/Respuesta privada|id="hla-input"/);
call.voice=false;assert.match(box.renderAdaptiveLabPanel(initiative),/id="hla-chat"/);
call.mode='design';call.responseMode='voice';assert.match(box.renderAdaptiveLabPanel(initiative),/Iniciar llamada de práctica/);
console.log('Voz: llamada dedicada, controles y reintento sin transcript visible; chat separado.');

// Una caída de transporte conserva el turno y sólo cambia de ruta al reintentar explícitamente.
(async()=>{
 const netBox={safe:box.safe,cloudUserId:'u',current:()=>({id:'i',_cloudId:'00000000-0000-0000-0000-000000000001'}),cloudReady:true,
  sb:{auth:{getSession:async()=>({data:{session:{access_token:'test'}}})}},
  SUPABASE_URL:'https://gateway.example',SUPABASE_PUBLISHABLE_KEY:'public-test',HACERLO_ENGINE_URL:'https://engine.example',AbortController,setTimeout,clearTimeout};
 vm.createContext(netBox);vm.runInContext(fs.readFileSync('src/modules/implementacion/laboratorio-adaptativo.js','utf8'),netBox);
 const x=netBox.current(),s=netBox.labAdaptiveGet(x);s.behavior='b';s.audienceIds=['c'];s.topic='Nexo';s.history=[{role:'character',text:'Hola'},{role:'participant',text:'Mi respuesta'}];s.scenario=call.scenario;
 const seen=[];netBox.fetch=async(url,opts)=>{seen.push([url,JSON.parse(opts.body)]);if(seen.length===1)throw new TypeError('Failed to fetch');return {ok:true,json:async()=>({reply:'Gracias'})}};
 await assert.rejects(netBox.labAdaptiveRequest(x,s,'turn'),/Tu respuesta se conserva/);
 assert.equal(seen.length,1);assert.equal(s.history.length,2);assert.equal(s.retryDirect,'turn');
 const reply=await netBox.labAdaptiveRequest(x,s,'turn');assert.equal(reply.reply,'Gracias');assert.equal(seen.length,2);assert.match(seen[1][0],/engine.example/);assert.equal(seen[1][1].history[1].text,'Mi respuesta');assert.equal(s.retryDirect,'');
 console.log('Conectividad: alternativa autenticada sólo tras reintento explícito, sin duplicar automáticamente.');
})().catch(e=>{console.error(e);process.exitCode=1});

// Voice: a final microphone result is sent without needing to type or click Responder.
const voiceBox={safe:box.safe,cloudUserId:'u',current:()=>({id:'voice'}),window:{},document:{},confirm:()=>true};
vm.createContext(voiceBox);vm.runInContext(fs.readFileSync('src/modules/implementacion/laboratorio-adaptativo.js','utf8'),voiceBox);
const vs=voiceBox.labAdaptiveGet(voiceBox.current());Object.assign(vs,{voice:true,mode:'practice',history:[{role:'character',text:'Hola'}]});
let microphone;voiceBox.window.SpeechRecognition=class{constructor(){microphone=this}start(){this.onstart()}stop(){this.onend()}abort(){}};
voiceBox.labAdaptivePage=()=>true;voiceBox.labAdaptiveRefresh=()=>{};let submitted;voiceBox.labAdaptiveSubmitSpeech=(s,text)=>{submitted=text};
voiceBox.labAdaptiveListen();assert.equal(vs.audioState,'listening');microphone.onresult({results:[{0:{transcript:'Busca el usuario'},isFinal:true}]});microphone.onend();
assert.equal(submitted,'Busca el usuario');assert.equal(vs.audioState,'idle');
console.log('Micrófono: respuesta final enviada automáticamente; sin duplicar y sin chat.');


// Roles explícitos, perfil emocional, apertura humana y pesos configurables.
{
 const x={id:'roles',behaviors:[{id:'b',name:'Servicio'}],audiences:[{id:'a',name:'Asesores'}]};
 const ctx={safe:box.safe,cloudUserId:'u',current:()=>x,confirm:()=>true,alert:m=>{throw Error(m)}};
 vm.createContext(ctx);vm.runInContext(fs.readFileSync('src/modules/implementacion/laboratorio-adaptativo.js','utf8'),ctx);
 const s=ctx.labAdaptiveGet(x);s.behavior='b';s.audienceIds=['a'];s.training='behavior';
 assert.match(ctx.renderAdaptiveLabPanel(x),/Rol del participante/);
 ctx.labAdaptiveDraftChange({dataset:{field:'role'},value:'Cliente'});
 ctx.labAdaptiveDraftChange({dataset:{field:'participantRole'},value:'Asesor'});
 assert.match(ctx.renderAdaptiveLabPanel(x),/value="Cliente"/);
 s.scenario={title:'Reclamo',role:'Cliente',participantRole:'Asesor',rolesExplicit:true,starter:'participant',situation:'Pedido atrasado',opening:'',criteria:['Escucha','Acuerdo'],weights:[70,30],techniques:[]};
 assert.match(ctx.renderAdaptiveLabPanel(x),/Perfil emocional/);
 assert.match(ctx.renderAdaptiveLabPanel(x),/70, 30/);
 const fields={title:'Reclamo',role:'Cliente',participantRole:'Asesor',starter:'participant',emotion:'Frustrado',intensity:'8',adaptiveEmotion:{checked:false},brief:'Pedido',intention:'Solución',boundaries:'No resolver por el asesor',situation:'Pedido atrasado',opening:'',criteria:'Escucha\nAcuerdo',weights:'70,30'};
 ctx.document={getElementById:id=>{const v=fields[id.slice(4)];return typeof v==='object'?v:v!==undefined?{value:v}:null}};
 assert.equal(ctx.labAdaptiveRead(s),true);
 assert.equal(s.scenario.intensity,8);assert.equal(s.scenario.adaptiveEmotion,false);
 assert.equal(s.scenario.weights.join(','),'70,30');
 ctx.labAdaptiveStart(true);assert.equal(s.history.length,0);assert.equal(ctx.labAdaptiveCanSpeak(s),true);
 const html=ctx.renderAdaptiveLabPanel(x);assert.match(html,/Tu rol: Asesor/);assert.match(html,/Tú inicias/);assert.doesNotMatch(html,/Volver a escuchar/);
 ctx.labAdaptiveTurn=()=>{};ctx.labAdaptiveSubmitSpeech(s,'Buenos días');assert.equal(s.history[0].role,'participant');assert.equal(ctx.labAdaptiveCanSpeak(s),false);
 ctx.labAdaptiveRepeat();assert.equal(s.history.length,0);
 console.log('Práctica por roles: formulario, pesos, perfil y apertura humana sin turno artificial OK.');
}


// El botón principal permanece visible y usable: la validación muestra y enfoca
// los requisitos pendientes. Un guion base sirve como tema sin volver a escribirlo.
{
 const x={id:'generate-fix',behaviors:[{id:'b',name:'Orientar al cliente'}],audiences:[{id:'a',name:'Asesores'}]};
 const feedback={textContent:''};
 const details={tagName:'DETAILS',open:false,querySelector:()=>({focus:()=>{focused='behavior'}})};
 let focused='',calls=0;
 const doc={getElementById:id=>id==='hla-generate-feedback'?feedback:id==='hla-behavior-picker'?details:id==='hla-audience-picker'?{tagName:'DETAILS',querySelector:()=>({focus:()=>{focused='audience'}})}:id==='hla-participantRole'?{focus:()=>{focused='role'}}:null};
 const ctx={safe:box.safe,cloudUserId:'u',current:()=>x,document:doc,confirm:()=>true};
 vm.createContext(ctx);vm.runInContext(fs.readFileSync('src/modules/implementacion/laboratorio-adaptativo.js','utf8'),ctx);
 const s=ctx.labAdaptiveGet(x);
 const getButton=()=>ctx.renderAdaptiveLabPanel(x).match(/<button id="hla-generate"[^>]*>/)[0];
 assert.match(getButton(),/class="primary cs-small"/);assert.doesNotMatch(getButton(),/\bdisabled\b/);
 assert.match(ctx.renderAdaptiveLabPanel(x),/seleccionar un comportamiento objetivo.*seleccionar una audiencia.*seleccionar un tema o escribir el guion base/);
 ctx.labAdaptiveRun=(op,apply)=>{calls++;assert.equal(op,'generate');apply({scenario:{title:'Atender al cliente',role:'Cliente',participantRole:'Asesor',criteria:['Escuchar','Orientar'],techniques:[]}},s)};
 ctx.labAdaptiveGenerate();assert.equal(calls,0);assert.equal(details.open,true);assert.equal(focused,'behavior');
 s.behavior='b';ctx.labAdaptiveGenerate();assert.equal(calls,0);assert.equal(focused,'audience');
 s.audienceIds=['a'];
 ctx.labAdaptiveDraftChange({dataset:{field:'brief'},value:'Un cliente nuevo no sabe qué producto pedir y el asesor debe guiarlo.'});
 assert.equal(ctx.labAdaptiveCanGenerate(x,s),true);
 assert.match(feedback.textContent,/guion base se utilizará/);
 ctx.labAdaptiveDraftChange({dataset:{field:'role'},value:'Cliente'});
 ctx.labAdaptiveDraftChange({dataset:{field:'participantRole'},value:'cliente'});
 ctx.labAdaptiveGenerate();assert.equal(calls,0);assert.equal(focused,'role');assert.match(feedback.textContent,/distintos/);
 ctx.labAdaptiveDraftChange({dataset:{field:'participantRole'},value:'Asesor'});
 s.busy=true;assert.match(getButton(),/\bdisabled\b/);ctx.labAdaptiveGenerate();assert.equal(calls,0);s.busy=false;
 ctx.labAdaptiveGenerate();assert.equal(calls,1);assert.equal(s.topic,'Un cliente nuevo no sabe qué producto pedir y el asesor debe guiarlo.');
 assert.equal(s.scenario.rolesExplicit,true);
 assert.equal(ctx.labAdaptiveEffectiveTopic({...s,topic:'Tema elegido'}),'Tema elegido');
 assert.equal(ctx.labAdaptiveEffectiveTopic({...s,topic:'',scenario:{brief:'Guion guardado'}}),'Guion guardado');
 assert.equal(ctx.labAdaptiveCanGenerate({id:'empty',audiences:[],behaviors:[]},{behavior:'__transversal__',audienceIds:['__transversal__'],training:'learning',topic:'Tema'}),false);
 console.log('Generación de prácticas: botón homologado, foco de validación, guion como tema y protección contra doble envío OK.');
}
