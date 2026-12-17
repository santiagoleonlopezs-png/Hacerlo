/* HACERLO: regresiones de programacion y banco CNPS. */
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const {randomUUID}=require('node:crypto');
const read=path=>fs.readFileSync(path,'utf8');
const x={id:1,name:'Cambio de ejemplo',audiences:[{id:'g1',name:'Gestores'},{id:'g2',name:'Administradores'}],surveys:[],surveyTrash:[]};
const ctx={console,structuredClone,crypto:{randomUUID},current:()=>x,save:()=>{},render:()=>{},diagModuleMenu:()=>'<nav></nav>',
 $:()=>({textContent:'',setAttribute(){}}),confirm:()=>true,alert:message=>{throw Error(message)},
 safe:v=>String(v??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]))
};
vm.createContext(ctx);
for(const path of ['src/modules/encuestas/motor.js','src/modules/encuestas/programacion.js','src/modules/encuestas/encuestas.js'])
 vm.runInContext(read(path),ctx);
const template=vm.runInContext("EE.template('CNPS')",ctx);
assert.equal(template.length,10,'El banco Excel contiene exactamente diez preguntas');
assert.equal(template.filter(q=>q.type==='scale').length,5);
assert.equal(template.filter(q=>q.type==='choice').length,4);
assert.equal(template.filter(q=>q.type==='text').length,1);
assert.equal(template.filter(q=>q.missingChoiceOptions).length,0,'Las alternativas originales ya están completas');
for(const index of [4,5,6,7]){
 assert.equal(template[index].type,'choice');
 assert.equal(template[index].options.length,4,'La pregunta '+(index+1)+' tiene cuatro alternativas');
 assert.match(ctx.eeQuestionInput(template[index]),/ee-choice-option/,'Opciones visibles para pregunta '+(index+1));
}
assert.match(template[7].options[0],/muchos riesgos/);
assert.match(template[4].options[0],/Estoy en pausa/);
assert.match(template[5].label,/me quita tiempo/);
assert.deepEqual(Array.from(template[5].options),['Nada o muy poco','Algo','Bastante','Totalmente']);
assert.equal(template[5].optionScoring,undefined,'Sin puntuación no especificada en P6');
const optionScore=vm.runInContext('EE.optionScore',ctx);
for(const n of [4,6]){
 const q=template[n];
 assert.equal(q.optionScoring.enabled,true);
 assert.deepEqual(Array.from(q.optionScoring.options,x=>x.value),[6,8,9,10]);
 assert.equal(optionScore(q,q.options[0]),6);
 assert.equal(optionScore(q,q.options[3]),10);
}
assert.equal(template.filter(q=>q.type==='cnps').length,0,'No inventar una pregunta CNPS ausente del archivo');
assert.match(template[0].label,/Tengo claridad sobre qué está cambiando/);
assert.match(template[9].label,/¿Qué necesitarías para avanzar un paso más/);
const create=vm.runInContext('EE.create',ctx),survey=create('CNPS','Cómo va el cambio');
x.surveys.push(survey);
ctx.eePage(x);
const html=ctx.eePage(x);
for(const text of ['Inicio de aplicación','Fin de aplicación','name="audienceIds"','name="waveMode"',
  'Antes','Durante','Después','Todas','ee-question-fold'])
 assert.ok(html.includes(text),'Falta control '+text);
assert.equal(vm.runInContext('eeHasUnfinishedChoices',ctx)(survey),false);
survey.status='active';
const activeDesigner=ctx.eeLockedDesigner(survey);
assert.equal((activeDesigner.match(/class="ee-locked-question"/g)||[]).length,10,'Las diez preguntas deben aparecer en diseño activo');
assert.match(activeDesigner,/Alternativas configuradas/,'Las opciones deben verse en instrumento activo');
assert.match(activeDesigner,/Estoy en pausa: hoy tengo otras prioridades más urgentes/);
assert.match(activeDesigner,/Nada o muy poco/);
assert.match(activeDesigner,/Valor interno: 6/,'El administrador ve la puntuación interna');
assert.match(activeDesigner,/Valor interno: 10/);
assert.match(activeDesigner,/name="ee-locked-question"/,'Solo una pregunta se abre a la vez');
for(const control of ['Configuración de esta pregunta','data-k="type"','data-k="minLabel"','data-k="maxLabel"','data-k="hideScaleLabels"','data-k="scoreEnabled"','Guardar cambios'])assert.ok(activeDesigner.includes(control),'Falta edición contextual: '+control);
assert.match(activeDesigner,/data-k="type"/);
assert.doesNotMatch(activeDesigner,/Historial de edición de preguntas|Duplicar \/ nueva versión|Cerrar captura/,'El banco no repite acciones generales');
assert.doesNotMatch(html.split('Aplicación del instrumento')[0],/Activar encuesta/,'Activación fuera del banco');
assert.match(ctx.eeQuestionEditHistory(survey),/Historial de edición de preguntas/);
assert.match(ctx.eeCaptureControls(survey),/Cerrar captura/);
assert.match(ctx.eeCaptureControls({...survey,status:'closed'}),/Reabrir captura/);
assert.match(ctx.eeCaptureControls({...survey,status:'draft'}),/Activar encuesta/);
const activePage=ctx.eePage(x);
assert.equal((activePage.match(/Duplicar \/ nueva versión/g)||[]).length,1,'Una sola acción de duplicar');
assert.equal((activePage.match(/Historial de edición de preguntas/g)||[]).length,1,'Historial único');
assert.equal((activePage.match(/Cerrar captura/g)||[]).length,1,'Acción de cierre única');
const publicScale=vm.runInContext('EE.scaleMarkup',ctx);
assert.ok(publicScale({id:'q',label:'Satisfacción',type:'scale',min:0,max:10,minLabel:'Nada',maxLabel:'Mucho'}).includes('Mucho'));
assert.ok(!publicScale({id:'q',label:'Satisfacción',type:'scale',min:0,max:10,hideScaleLabels:true}).includes('ee-scale-ends'));
survey.status='draft';

survey.applicationStart=vm.runInContext('eeParseApplicationTime',ctx)('2026-11-04T08:00');
survey.applicationEnd=vm.runInContext('eeParseApplicationTime',ctx)('2026-11-04T10:00');
const check=vm.runInContext('eeApplicationCheck',ctx);
assert.equal(check(survey,Date.parse('2026-11-04T12:30:00Z')).ok,false,'Bloquea antes del inicio');
assert.equal(check(survey,Date.parse('2026-11-04T14:00:00Z')).ok,true,'Admite durante la ventana');
assert.equal(check(survey,Date.parse('2026-11-04T15:30:00Z')).ok,false,'Bloquea después del fin');
assert.equal(vm.runInContext('eeLocalApplicationTime',ctx)(survey.applicationStart),'2026-11-04T08:00');
survey.audienceIds=['g1','g2'];survey.waveMode='Todas';survey.wave='Antes';
assert.deepEqual(Array.from(vm.runInContext('eeResponseWaves',ctx)(survey)),['Antes','Durante','Después']);
const snapshot=ctx.eePublicSnapshot(survey);
assert.equal(snapshot.audiences.length,2);
assert.equal(snapshot.audienceIds.length,2);
assert.equal(snapshot.applicationStart,survey.applicationStart);
assert.equal(snapshot.waveMode,'Todas');
assert.equal(snapshot.collectAudience,false,'La audiencia es opcional por defecto');
assert.ok(snapshot.questions.every(q=>!('optionScoring' in q)),'Puntuaciones no se filtran al público');
assert.equal(snapshot.anonymous,true,'Las encuestas nuevas son anónimas por defecto');
survey.anonymous=false;survey.identityLabel='Cédula';
const identified=ctx.eePublicSnapshot(survey);
assert.equal(identified.anonymous,false);
assert.equal(identified.identityLabel,'Cédula');
survey.publication={token:'77daac42-5e6f-4510-8dc0-17ed03be2add'};
ctx.URL=URL;ctx.location={href:'https://example.org/Hacerlo/index.html'};
const links=ctx.eePublishLinks(survey);
assert.equal((links.match(/class="ee-share-link"/g)||[]).length,7,'Un enlace general más seis enlaces segmentados opcionales');
assert.match(links,/Enlace general/);
assert.match(links,/Opcional · enlaces por audiencia y ola/);
assert.equal((links.match(/Enlace general/g)||[]).length>=1,true);
assert.match(links,/a=g1/);
assert.match(links,/w=Durante/);
assert.doesNotMatch(links,/Selecciona tu audiencia/);

const old=create('CNPS','Instrumento anterior');
old.questions=[{id:'cnps',label:'Pregunta antigua',min:0,max:10,type:'cnps',required:true}];
old.status='active';x.surveys=[old];
vm.runInContext('eeSelected='+JSON.stringify(old.id),ctx);
ctx.eeRestoreCnpsBank();
assert.equal(old.questions.length,10,'Puede restaurar plantillas anteriores sin respuestas');
assert.equal(old.status,'draft','Exige validar alternativas antes de activar');
assert.equal(old.questionBankHistory.length,1,'Conserva el respaldo del banco anterior');
assert.match(read('responder.html'),/responder\.js\?v=\d+\.\d+\.\d+/,'Formulario externo con versión de caché');
const publicResponder=read('src/modules/encuestas/responder.js');
assert.ok(!publicResponder.includes('Versión '+"'"),'La versión no se muestra a quien responde');
const publicHtml=read('responder.html');
assert.doesNotMatch(publicHtml,/<div class="logo">/,'Sin marca grande en la cabecera');
assert.match(publicHtml,/<footer class="ee-public-brand">.*HACERLO.*Fábrica del Comportamiento.*<\/footer>/,'Marca discreta en el pie');
assert.ok(publicResponder.includes('Al enviar tus respuestas, aceptas que se utilicen para el análisis de esta iniciativa.'));
assert.ok(publicResponder.includes('aria-describedby="ee-submit-notice"'));
assert.ok(!publicResponder.includes('Acepto enviar mis respuestas'),'No se requiere marcar una casilla adicional');
assert.match(read('src/modules/encuestas/responder.js'),/ee-choice-option/,'Formulario público presenta las opciones');
assert.match(read('index.html'),/src="src\/modules\/encuestas\/programacion\.js\?v=\d+\.\d+\.\d+"/,'Módulo cargado en la plataforma con versión de caché');
const segmented={...survey,anonymous:true,segmentedIdentity:true,segmentOptions:{vicepresidencia:['Tecnología'],direccion:['Operaciones'],['extra_'+'a'.repeat(32)]:['Medellín']},extraSegmentFields:[{key:'extra_'+'a'.repeat(32),label:'Sede'}]};
const segmentedSnapshot=ctx.eePublicSnapshot(segmented);
const segmentQuestions=segmentedSnapshot.questions.filter(q=>q.segmentField);
assert.equal(segmentQuestions.length,3,'Dos campos base y uno adicional');
assert.equal(segmentedSnapshot.anonymous,true);
assert.ok(segmentQuestions.every(q=>q.required&&q.options.includes('Prefiero no responder')),'Cada campo exige una elección y admite abstención');
assert.equal(segmented.questions.length,10,'Segmentación no modifica el banco CNPS');
const capture=ctx.eeSegmentInputs(segmented);
assert.match(capture,/disabled selected hidden>Selecciona una opción/,'Sin respuesta preseleccionada');
assert.match(capture,/class="ee-segment-select"/,'Placeholder con estilo de segmentación');
assert.ok(publicResponder.includes('No solicitamos datos de identificación personal.'),'Texto público de anonimato acordado');
assert.equal(ctx.eePublicSnapshot({...segmented,segmentedIdentity:false}).questions.filter(q=>q.segmentField).length,0,'Sin segmentación cuando está desactivada');
assert.ok(read('src/modules/encuestas/responder.js').includes('type="hidden" name="_audienceId"'),'La audiencia no se pregunta al usuario');
assert.ok(!read('src/modules/encuestas/responder.js').includes('<details><summary>Sobre esta medición'),'No mostrar desplegable innecesario');

console.log('Encuestas: 10 preguntas Excel, programación, 4 olas, selección múltiple y compatibilidad OK.');

// Eliminar una sola respuesta conserva banco, configuración, enlace y demás respuestas.
const deletionSurvey={...survey,responses:[{id:'test-one',answers:{nps:10}},{id:'real-two',answers:{nps:8}}],publication:{id:'pub-test'},questions:[{id:'nps',type:'nps',min:0,max:10,label:'NPS'}]};
const deletionInitiative={diagnosisFindings:[{surveyId:deletionSurvey.id,sourceKey:'ee:'+deletionSurvey.id+':text:test-one:nps'},{surveyId:deletionSurvey.id,sourceKey:'ee:'+deletionSurvey.id+':text:real-two:nps'},{surveyId:'other',sourceKey:'manual'}]};
assert.match(ctx.eeResponseManagement(deletionInitiative,deletionSurvey),/Gestionar respuestas/);
ctx.eeRemoveResponseLocal(deletionInitiative,deletionSurvey,'test-one');
assert.equal(deletionSurvey.responses.length,1);
assert.equal(deletionSurvey.responses[0].id,'real-two');
assert.equal(deletionSurvey.publication.id,'pub-test');
assert.equal(deletionSurvey.questions.length,1);
assert.equal(deletionInitiative.diagnosisFindings.length,2);
assert.match(read('src/modules/encuestas/encuestas.js'),/\.delete\(\)\.eq\('publication_id',s\.publication\.id\)\.eq\('id',r\.id\)/,'Eliminación pública acotada a una publicación y respuesta');

// Comparación agregada por segmento, misma fórmula NPS, sin modificar los registros.
const segmentTest={...segmented,questions:[{id:'nps',label:'NPS',type:'nps',min:0,max:10,required:true}],responses:[...Array.from({length:5},(_,i)=>({id:'a'+i,wave:'Antes',answers:{nps:10},segments:{vicepresidencia:'Tecnología'}})),{id:'b',wave:'Después',answers:{nps:0},segments:{vicepresidencia:'Operaciones'}},{id:'c',wave:'Antes',answers:{nps:9},segments:{vicepresidencia:'Prefiero no responder'}},{id:'d',wave:'Antes',answers:{nps:8}}]};
const groups=ctx.eeSegmentGroupResults(segmentTest,'vicepresidencia',{});
const tech=groups.find(g=>g.label==='Tecnología'),small=groups.find(g=>g.label==='Operaciones');
assert.equal(tech.n,5);assert.equal(tech.composition.npsReference.balance,100);
assert.equal(ctx.eeSegmentGroupCells(tech,'summary')[0].value,100);
assert.equal(ctx.eeSegmentGroupCells(small,'summary')[0].value,'','No exponer el resultado de base pequeña');
assert.ok(groups.some(g=>g.kind==='declined'));assert.ok(groups.some(g=>g.kind==='missing'));
assert.equal(ctx.eeSegmentGroupResults(segmentTest,'vicepresidencia',{wave:'Antes'}).find(g=>g.label==='Tecnología').n,5);
assert.equal(segmentTest.responses.length,8);assert.match(ctx.eeSegmentResults(x,segmentTest),/Resultados por segmento/);

// NPS automático, CNPS y Global: una clasificación por persona, sin referencia manual.
const compose=vm.runInContext('EE.composition',ctx),evolve=vm.runInContext('EE.evolution',ctx);
const q=(id,type,dimension='Experiencia')=>({id,label:id,type,min:0,max:10,dimension});
const mixed={kind:'NPS',questions:[q('n1','nps'),q('n2','nps'),q('c','cnps'),q('s','scale')],compositionConfig:{referenceId:'__none__',method:'reference'},responses:[{wave:'Antes',audienceId:'a',answers:{n1:10,n2:8,c:6,s:10}},{wave:'Antes',audienceId:'b',answers:{n1:7,n2:5,c:10,s:10}},{wave:'Después',audienceId:'a',answers:{n1:9,n2:9,c:7,s:7}}]};
const mc=compose(mixed,{wave:'Antes'});assert.equal(mc.npsReference.n,2);assert.equal(mc.npsReference.promoters,1);assert.equal(mc.npsReference.detractors,1);assert.equal(mc.npsReference.balance,0);assert.equal(mc.instrumentGlobal.balance,50);assert.equal(mc.cnpsReference.balance,0);assert.equal(mc.dimensions[0].questionIds.length,4);assert.equal(compose(mixed,{wave:'Antes',audienceId:'a'}).npsReference.balance,100);assert.equal(evolve(mixed).series[0].global.n,2);assert.equal(evolve(mixed).series[0].cnps.n,2);
const cnpsScale={kind:'CNPS',questions:[q('a','scale'),q('b','scale')],responses:[{wave:'Antes',answers:{a:10,b:8}}]};const cc=compose(cnpsScale);assert.equal(cc.cnpsReference.balance,100);assert.equal(cc.instrumentGlobal.balance,100);assert.equal(cc.npsReference.n,0);assert.equal(cc.cnpsReference.n,1);
const npsOnly={kind:'NPS',questions:[q('n','nps')],compositionConfig:{referenceId:'__none__'},responses:[{wave:'Antes',answers:{n:9}}]};assert.equal(compose(npsOnly).npsReference.balance,100);assert.equal(compose(npsOnly).instrumentGlobal.n,0);

const cnpsSegment=ctx.eeSegmentGroupResults({...cnpsScale,responses:Array.from({length:5},()=>({wave:'Antes',answers:{a:10,b:8},segments:{direccion:'Tecnología'}}))},'direccion',{});assert.equal(ctx.eeSegmentGroupCells(cnpsSegment[0],'balance-cnps')[0].value,100);assert.ok(ctx.eeSegmentMetricOptions(cnpsScale).some(v=>v.key==='balance-cnps'));assert.equal(ctx.eeHomeSourceOptions({surveys:[mixed]}).filter(v=>v.type==='nps').length,1);

// Reutilización de segmentos: formulario editable, alcance y fuentes organizacionales.
const reusable={id:'new',anonymous:true,segmentedIdentity:true,segmentOptions:{vicepresidencia:['Mi VP'],direccion:['Mi dirección']},responses:[{id:'keep-me',segments:{vicepresidencia:'Mi VP'}}]};
const initiativeA={id:'a',surveys:[reusable,{id:'older',segmentOptions:{vicepresidencia:['Tecnología','Prefiero no responder','  '],direccion:['Operaciones']},responses:[{segments:{direccion:'No importar respuesta'}}]}],
 audiencePeople:[{name:'No importar nombre',email:'nadie@example.invalid',vicepresidency:'TECNOLOGIA',direction:'Servicio',team:'No mezclar equipo'}],
 audiences:[{name:'No importar audiencia',direction:'Finanzas'}],
 surveyTrash:[{segmentOptions:{direccion:['No importar eliminada']}}]};
const initiativeB={id:'b',surveys:[{id:'older-b',segmentOptions:{vicepresidencia:['Comercial'],direccion:['operaciones','Gestión Humana']}}],
 audiencePeople:[{vicepresidency:'Talento',direction:'Gestión Humana'}]};
const portfolio=[initiativeA,initiativeB];
const beforeReuse=JSON.stringify(portfolio);
const asPlain=value=>JSON.parse(JSON.stringify(value));
assert.deepEqual(asPlain(ctx.eeCollectRegisteredSegments(initiativeA,reusable,'initiative',portfolio)),{vicepresidencia:['Tecnología'],direccion:['Finanzas','Operaciones','Servicio']});
assert.deepEqual(asPlain(ctx.eeCollectRegisteredSegments(initiativeA,reusable,'portfolio',portfolio)),{vicepresidencia:['Comercial','Talento','Tecnología'],direccion:['Finanzas','Gestión Humana','Operaciones','Servicio']});
assert.match(ctx.eeAppConfigPanel(initiativeA,reusable),/Traer vicepresidencias y direcciones ya registradas/);
assert.match(ctx.eeAppConfigPanel(initiativeA,reusable),/name="segment_direccion"/);
assert.doesNotMatch(ctx.eeSegmentInputs(reusable),/Traer vicepresidencias/,'Control exclusivo del administrador');
ctx.current=()=>initiativeA;ctx.eeSurvey=()=>reusable;ctx.db={initiatives:portfolio};
const fields={segmentImportScope:{value:'initiative'},segment_vicepresidencia:{value:'Mi VP\n  tecnologia'},segment_direccion:{value:'Mi dirección'},segment_extra_test:{value:'Otro campo'}};
const reuseStatus={textContent:''},reuseButton={form:{elements:{namedItem:name=>fields[name]},querySelector:()=>reuseStatus}};
ctx.eeImportRegisteredSegments(reuseButton);
assert.equal(fields.segment_vicepresidencia.value,'Mi VP\n  tecnologia','Conserva el texto manual si ya contiene el segmento');
assert.equal(fields.segment_direccion.value,'Mi dirección\nFinanzas\nOperaciones\nServicio');
assert.match(reuseStatus.textContent,/0 vicepresidencias y 3 direcciones/);
fields.segmentImportScope.value='portfolio';ctx.eeImportRegisteredSegments(reuseButton);
assert.deepEqual(fields.segment_vicepresidencia.value.split('\n'),['Mi VP','tecnologia','Comercial','Talento']);
assert.deepEqual(fields.segment_direccion.value.split('\n'),['Mi dirección','Finanzas','Operaciones','Servicio','Gestión Humana']);
ctx.eeImportRegisteredSegments(reuseButton);assert.match(reuseStatus.textContent,/ya están incluidas/);
assert.equal(fields.segment_extra_test.value,'Otro campo');
assert.equal(JSON.stringify(portfolio),beforeReuse,'Importar no modifica encuestas ni respuestas sin guardar');
fields.segment_vicepresidencia.value=Array.from({length:200},(_,i)=>'VP '+i).join('\n');
fields.segment_direccion.value='Original';
ctx.eeImportRegisteredSegments(reuseButton);
assert.match(reuseStatus.textContent,/límite de 200/);
assert.equal(fields.segment_vicepresidencia.value.split('\n').length,200);
assert.equal(fields.segment_direccion.value,'Original','No se aplica una importación parcial');
ctx.current=()=>({id:'empty'});fields.segmentImportScope.value='initiative';ctx.eeImportRegisteredSegments(reuseButton);assert.match(reuseStatus.textContent,/No encontramos/);
console.log('Encuestas: reutilización de segmentos del portafolio, deduplicación y conservación de originales OK.');

// Compartir: controles accionables, validación específica y recuperación de enlaces del servidor.
(async()=>{
 const org='org-1',project={id:'local-initiative',_cloudId:'initiative-1',audiences:[],surveys:[]};
 const selected={id:'survey-1',title:'Encuesta de prueba',kind:'Libre',status:'draft',version:1,
   anonymous:true,questions:[{id:'q',label:'¿Cómo va?',type:'text',required:true}],responses:[]};
 project.surveys.push(selected);
 const other={id:'other-pub',token:'other-token',active:true,organization_id:'org-2',initiative_id:project._cloudId,survey_local_id:selected.id};
 const pubs=[other],submissions=[],notices=[],mutations=[],queries=[];
 let permissionError=false,cloudOk=true;
 const controls={};
 const context={console,crypto:{randomUUID},current:()=>project,save:()=>{},render:()=>{},safe:ctx.safe,
  cloudReady:true,cloudOrgId:org,confirmCloudSave:async()=>cloudOk?{ok:true}:{ok:false,message:'Guardado pendiente'},
  URL,location:{href:'https://example.invalid/index.html'},$:id=>id==='ee-share-feedback'?{
   set textContent(t){notices.push(t)},setAttribute(){}}:(controls[id]||null),
  alert:m=>{throw Error('Alerta inesperada: '+m)},sb:{from(table){
   const filters={},query={table,filters};queries.push(query);
   let op='read',payload;
   const rows=()=> (table==='ee_publications'?pubs:submissions).filter(r=>Object.keys(filters).every(k=>r[k]===filters[k]));
   const result=()=>{
    if(permissionError)return {data:null,error:{code:'42501',message:'permission denied'}};
    if(op==='insert'){const item={...payload,id:'published-'+(pubs.length+1),token:'token-'+(pubs.length+1)};pubs.push(item);mutations.push('insert');return {data:item,error:null};}
    if(op==='update'){const found=rows();found.forEach(r=>Object.assign(r,payload));mutations.push('update');return {data:found[0]||null,error:null};}
    const found=rows();return {data:found[0]||null,error:found.length>1?{code:'PGRST116',message:'Multiple rows'}:null};
   };
   const chain={select(){return chain},eq(k,v){filters[k]=v;return chain},insert(v){op='insert';payload=v;return chain},update(v){op='update';payload=v;return chain},
    maybeSingle:async()=>result(),single:async()=>result(),order(){return chain},range:async()=>({data:rows(),error:null})};
   return chain;
  }}};
 vm.createContext(context);
 for(const path of ['src/modules/encuestas/motor.js','src/modules/encuestas/programacion.js','src/modules/encuestas/encuestas.js'])vm.runInContext(read(path),context);
 context.eeSurvey=()=>selected;context.eeIntegrate=()=>{};
 let html=context.eeSharePanel(selected);
 assert.match(html,/Activar y generar enlace/);
 assert.match(html,/Encuesta en borrador/);
 assert.doesNotMatch(html,/id="ee-publish-button"[^>]*disabled/);
 assert.doesNotMatch(html,/id="ee-pull-button"[^>]*disabled/);
 await context.eePull();
 assert.match(notices.at(-1),/aún no tiene un enlace publicado/);
 assert.equal(mutations.length,0,'Recuperar sin enlace no publica ni modifica datos');
 selected.segmentedIdentity=true;selected.segmentOptions={vicepresidencia:['Tecnología'],direccion:[]};
 html=context.eeSharePanel(selected);assert.match(html,/Configura las opciones de Dirección/);assert.match(html,/Revisar aplicación/);
 await context.eePublish();assert.match(notices.at(-1),/Guarda[r]? aplicación/i);assert.equal(selected.status,'draft');assert.equal(mutations.length,0);
 selected.segmentOptions.direccion=['Operaciones'];
 selected.questions[0].label='';await context.eePublish();assert.match(notices.at(-1),/Pregunta 1/);assert.equal(mutations.length,0);selected.questions[0].label='¿Cómo va?';
 cloudOk=false;await context.eePublish();assert.match(notices.at(-1),/Guardado pendiente/);assert.equal(mutations.length,0);
 cloudOk=true;await context.eePublish();assert.equal(selected.status,'active');assert.equal(mutations.filter(m=>m==='insert').length,1);
 assert.match(notices.at(-1),/Enlace general listo/);assert.equal(pubs.length,2);
 const originalToken=selected.publication.token,originalId=selected.publication.id;
 assert.equal(pubs.find(p=>p.id===originalId).snapshot.questions.filter(q=>q.segmentField).length,2);
 // Un fallo en el guardado local no debe inutilizar la recuperación ni crear otro enlace.
 delete selected.publication;
 submissions.push({id:'r1',publication_id:originalId,answers:{q:'Bien',_ee_segment_vp:'Tecnología',_ee_segment_dir:'Operaciones'},created_at:'2026-12-17T13:00:00Z'});
 selected.status='closed';await context.eePull();
 assert.equal(selected.publication.id,originalId);
 assert.equal(selected.publication.token,originalToken);
 assert.equal(selected.status,'closed','Recuperar respuestas no reabre la captura');
 assert.equal(selected.responses[0].segments.direccion,'Operaciones');
 assert.match(notices.at(-1),/1 respuestas nuevas/);
 await context.eePull();assert.equal(selected.responses.length,1);
 delete selected.publication;await context.eePublish();
 assert.equal(selected.publication.token,originalToken);
 assert.equal(selected.status,'active');
 assert.equal(mutations.filter(m=>m==='insert').length,1,'Reutiliza la publicación encontrada sin duplicarla');
 assert.equal(selected.responses.length,1);assert.equal(other.token,'other-token');
 assert.ok(queries.filter(q=>q.table==='ee_publications'&&q.filters.survey_local_id).every(q=>q.filters.organization_id===org&&q.filters.initiative_id===project._cloudId),'Búsqueda acotada a empresa e iniciativa');
 permissionError=true;await context.eePublish();assert.match(notices.at(-1),/permiso.*administrador/);
 await context.eePull();assert.match(notices.at(-1),/permiso.*administrador/);assert.equal(selected.responses.length,1);
 console.log('Encuestas: activación directa, requisitos visibles, enlace recuperado sin duplicados, permisos y preservación de respuestas OK.');
})().catch(err=>{console.error(err);process.exitCode=1;});
