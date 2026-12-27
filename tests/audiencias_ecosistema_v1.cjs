/* HACERLO · Formación de audiencias: formación, representación fiel y navegación existente. */
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const read=p=>fs.readFileSync(p,'utf8');
const project={id:'eco-1',name:'Conectados <para> crecer',
 audiences:[{id:'a',name:'Líderes',kind:'Grupo',population:'12',authority:'Decisor'},{id:'b',name:'Operaciones',kind:'Grupo',population:'0'},{id:'c',name:'Audiencia sin registro',kind:'Grupo',population:15},{id:'d',name:'Persona anterior',kind:'Persona'}],
 behaviors:[{id:'all',name:'Comportamiento general',scope:'all'},{id:'specific',name:'Aplicar módulo',scope:'specific',audienceIds:['a']}],
 audiencePeople:[{id:'p1',name:'Persona 1',authority:'Influenciador Directo',audienceId:'a',additionalAudienceIds:['b','a'],adoptionHistory:[
  {scope:'general',stage:'tries',observedOn:'2026-04-01',recordedAt:'2026-04-01T12:00:00'},
  {scope:'general',stage:'performs',observedOn:'2026-04-02',recordedAt:'2026-04-02T12:00:00'},
  {scope:'behavior',behaviorId:'specific',stage:'sustains',observedOn:'2026-04-02',recordedAt:'2026-04-02T12:00:00'}
 ]},{id:'p2',name:'Persona 2',audienceId:'b',adoptionHistory:[]}]};
let html='',saveCount=0;
const doc={getElementById:()=>null,querySelector:()=>null,querySelectorAll:()=>[]};
const ctx={console,Date,Intl,document:doc,current:()=>project,save:()=>saveCount++,hcxHero:()=>'',scrollY:0,scrollTo(){},
 safe:v=>String(v??'').replace(/[&<>"']/g,s=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[s])),
 render:()=>{html=ctx.audienceManagementPage(project);}};
ctx.window=ctx;vm.createContext(ctx);
vm.runInContext(read('src/core/personas-audiencias.js'),ctx);
vm.runInContext(read('src/modules/diseno/audiencias.js'),ctx);
vm.runInContext(read('src/modules/diseno/audiencias-home.js'),ctx);
const evalIn=code=>vm.runInContext(code,ctx);
const rows=ctx.audEcoModel(project,'__general__');
const by=id=>rows.find(r=>r.id===id);
assert.equal(by('a').population,12);
assert.equal(by('a').assigned,1);
assert.equal(by('a').total,1,'No extrapolar a 12 personas declaradas');
assert.equal(by('a').counts.performs,1,'Usar únicamente el estado más reciente');
assert.equal(by('a').counts.tries,0);
assert.equal(by('b').assigned,2,'Aceptar pertenencia múltiple sin duplicar una persona en un grupo');
assert.equal(by('b').population,2);
assert.equal(by('b').counts.unknown,1);
assert.equal(by('b').counts.performs,1);
assert.equal(by('c').population,15);
assert.equal(by('c').assigned,0);
assert.equal(by('c').total,0,'Sin registros no hay distribución inventada');
assert.equal(by('d').population,1);
const specific=ctx.audEcoModel(project,'specific');
assert.equal(specific[0].counts.sustains,1);
assert.equal(specific[1].applies,false,'No adjudicar adopción de otro grupo por una pertenencia múltiple');
assert.equal(specific[1].total,0);
assert.equal(specific[0].behaviors.length,2);
assert.equal(specific[1].behaviors.length,1);
// Las siluetas representan población real registrada o declarada sin inferir estados.
for(const n of [0,1,2,5,8,9,10,11,20,24,25,36]){
 const data=Array.from({length:n},(_,i)=>({population:i*170,id:String(i),assigned:0,total:0,counts:{}}));
 const layout=ctx.audEcoLayout(data);
 assert.equal(layout.nodes.length,n);
 for(const node of layout.nodes){
  assert.ok(node.width>=138&&node.width<=194);
  assert.ok(node.figures.length<=78);
  assert.equal(node.figures.reduce((sum,f)=>sum+f.count,0),node.population);
  assert.ok(node.figures.every(f=>f.key==='unregistered'&&f.count<=layout.unit));
  assert.ok(node.cols>=1&&node.cols<=10);
  assert.equal(Object.hasOwn(node,'coast'),false,'Sin contornos de isla');
 }
 if(n>1)assert.ok(layout.nodes[0].width<layout.nodes.at(-1).width,'Tamaño según población');
 if(n>2){
  const filtered=ctx.audEcoLayout([data[1]],data);
  assert.equal(filtered.unit,layout.unit,'Mantener la escala al buscar');
  assert.equal(filtered.nodes[0].width,layout.nodes[1].width);
 }
}
const incidence=ctx.audEcoModel(project,'__authority__');
assert.equal(incidence[0].counts.direct,1,'Usa la incidencia real de la persona');
assert.equal(incidence[0].counts.decisor,0,'No transfiere el rol del grupo a la persona');
assert.equal(incidence[1].counts.direct,1);
assert.equal(incidence[1].counts.unknownAuthority,1);
assert.equal(incidence[2].total,0);
assert.equal(ctx.audEcoLayout(incidence).nodes[1].figures[0].key,'direct');
assert.equal(ctx.audEcoLayout(incidence).nodes[1].figures[1].key,'unknownAuthority');
assert.equal(ctx.audEcoLayout(incidence).nodes[0].figures.filter(f=>f.key==='unregistered').length,11);
const detailed=ctx.audEcoLayout(rows);
assert.equal(detailed.unit,1);
assert.equal(detailed.nodes[0].figures.filter(f=>f.key==='performs').length,1);
assert.equal(detailed.nodes[0].figures[0].key,'performs','Nivel más desarrollado hacia el frente');
assert.equal(detailed.nodes[1].figures[0].key,'performs');
assert.equal(detailed.nodes[1].figures[1].key,'unknown');
assert.equal(detailed.nodes[0].figures.filter(f=>f.key==='unregistered').length,11);
assert.equal(detailed.nodes[1].figures.filter(f=>f.key==='unknown').length,1);
assert.ok(detailed.nodes[2].figures.every(f=>f.key==='unregistered'));
assert.ok(ctx.audEcoLayout(specific).nodes[1].figures.every(f=>f.key==='notApplicable'));
const big={population:12345,assigned:123,counts:{unknown:1,understands:10,tries:20,performs:42,sustains:50},total:123};
const grouped=ctx.audEcoLayout([big]);assert.ok(grouped.unit>1);
assert.ok(grouped.nodes[0].figures.length<=78);
for(const [key,count] of [...Object.entries(big.counts),['unregistered',12222]]){
 assert.equal(grouped.nodes[0].figures.filter(f=>f.key===key).reduce((sum,f)=>sum+f.count,0),count);
}
ctx.render();
assert.equal(evalIn('audienceTab'),'ecosistema');
assert.match(html,/Red de audiencias/);assert.match(html,/Ver en la red/);assert.doesNotMatch(html,/Formación de audiencias|Ver en la formación/);
assert.equal((html.match(/class="ae-node(?: |")/g)||[]).length,4);
assert.match(html,/Mapa estratégico/);assert.match(html,/Importar Excel/);
assert.match(html,/ae-formation/);assert.match(html,/ae-squad-ranks/);assert.match(html,/ae-initiative-front/);
assert.match(html,/Conectados &lt;para&gt; crecer/);assert.ok(html.indexOf('ae-initiative-front')<html.indexOf('ae-squad-ranks'));
assert.match(html,/Decisor/);assert.doesNotMatch(html,/class="ae-squad-meta"[^>]*>[^<]*<strong>[^<]*<\/strong>[^<]*Decisor/);assert.match(html,/--ae-field-width:\d+px/);
assert.doesNotMatch(html,/ae-island|ae-archipelago|ae-front-guide/);assert.match(html,/ae-person-unregistered/);
assert.match(html,/ae-person-performs/);assert.match(html,/ae-person-unknown/);
assert.doesNotMatch(html,/ae-orbit|ae-spoke|ae-node-segment/);
assert.match(html,/Cada figura representa una persona/);assert.match(html,/Mayor adopción al frente de cada grupo/);
const styles=read('assets/css/audiencias-home.css');
assert.match(styles,/\.ae-people-field\{display:block;width:var\(--ae-field-width,14px\)/,'El tamaño de cada icono no se estira con el SVG global');
assert.match(styles,/\.ae-legend svg\{width:10px;height:17px/);
assert.match(styles,/\.ae-squads\{margin-top:20px;display:flex;flex-wrap:wrap;align-items:flex-start/);
assert.doesNotMatch(styles,/\.ae-front-guide|\.ae-squad-heading\{[^}]*border-bottom/,"La formación no tiene líneas de conexión o separación");
assert.match(html,/Sin registro individual/);
assert.doesNotMatch(html,/class="ah-audience-card"/,'Eliminar las tarjetas del inicio');
assert.doesNotMatch(html,/id="ah-aud-setup"/,'No desplegar el formulario en el mapa');
 // Radar: ningún círculo ficticio, grupos reales incluidos los vacíos,
 // conteo único con grupos superpuestos y adopción intacta en la descripción.
 assert.doesNotMatch(html,/class="ae-cell-chip(?: |")/,'Sin grupos, no hay círculos');
 const fixture={
  id:'radar-grupos',name:'Radar',audiences:[{id:'a',name:'Impactados'},{id:'b',name:'Sin agrupación'},{id:'c',name:'Población declarada',population:10}],
  behaviors:[],
  audiencePeople:Array.from({length:157},(_,i)=>({id:'p'+i,audienceId:'a',adoptionHistory:i<29?[{scope:'general',stage:'understands',observedOn:'2026-04-03'}]:[]}))
   .concat([{id:'b1',audienceId:'b'},{id:'orphan1'},{id:'orphan2'}]),
  audienceGroupsV1:[{id:'g1',name:'Principal',audienceId:'a',personIds:Array.from({length:80},(_,i)=>'p'+i)},
   ...Array.from({length:7},(_,i)=>({id:'g'+(i+2),name:'Grupo '+(i+2),audienceId:'a',personIds:i===6?[]:['p0','p1','p'+(i+2)]})),
   {id:'cross',name:'Transversal',personIds:['p0','p1','orphan1']}]
 };
 const currentBefore=ctx.current,renderBefore=ctx.render;
 ctx.current=()=>fixture;ctx.render=()=>{html=ctx.audienceManagementPage(fixture);};ctx.render();
 assert.match(html,/Sin audiencia · 2 personas · 1 sin grupo/);
 assert.doesNotMatch(html,/data-cell="(?:ungrouped|unregistered)"/);
 const model=ctx.audEcoCellModel(fixture),layout=ctx.audEcoLayout(ctx.audEcoModel(fixture));
 const section=id=>model.sections.find(s=>s.id===id);
 const nodeFor=id=>layout.nodes.find(n=>n.id===id);
 const orbitA=ctx.audEcoOrbitLayout(nodeFor('a'),section('a').cells);
 assert.equal(orbitA.cells.length,9);assert.equal(orbitA.positions.length,9);
 assert.equal(ctx.audEcoOrbitLayout(nodeFor('b'),section('b').cells).cells.length,0);
 assert.equal(ctx.audEcoOrbitLayout(nodeFor('c'),section('c').cells).cells.length,0);
 assert.match(html,/Grupo 8/,'Los grupos reales vacíos siguen visibles');
 const fields={},tip={hidden:true,style:{},querySelector:k=>fields[k]??={},getBoundingClientRect:()=>({width:230,height:160})};
 const node={dataset:{audienceId:'a'},closest:()=>({querySelector:()=>tip,getBoundingClientRect:()=>({left:0,top:0,width:600,height:400})}),getBoundingClientRect:()=>({left:100,top:80,right:190,bottom:150,width:90,height:70})};
 ctx.audEcoPreview(node);
 assert.equal(fields['[data-ae-adoption]'].textContent,'29 de 157 personas con evidencia de adopción');
 assert.match(fields['[data-ae-stages]'].textContent,/Reconoce y comprende: 29/);
 assert.match(fields['[data-ae-stages]'].textContent,/Sin evidencia suficiente: 128/);
 assert.equal(fields['[data-ae-groups]'].textContent,'Distribución en grupos\n9 grupos asociados\n80 personas con grupo · 77 sin grupo');
 assert.equal(fields['[data-ae-groups]'].hidden,false);
 ctx.audEcoPreview({...node,dataset:{audienceId:'b'}});
 assert.equal(fields['[data-ae-groups]'].textContent,'Distribución en grupos\nSin grupos asociados');
 ctx.audEcoPreview({...node,dataset:{audienceId:'c'}});
 assert.match(fields['[data-ae-stages]'].textContent,/Sin registro individual: 10/);
 assert.equal(fields['[data-ae-groups]'].textContent,'Distribución en grupos\nSin grupos asociados');
 ctx.audEcoCellPreview({...node,dataset:{section:'a',cell:'group:g1'}});
 assert.equal(fields['[data-ae-groups]'].hidden,true,'La ficha de un grupo no muestra la distribución de toda la audiencia');
 assert.equal(fields['[data-ae-name]'].textContent,'Principal');
 ctx.audEcoSelect('a');assert.match(html,/80 personas con grupo · 77 sin grupo/);
 ctx.audEcoCell({dataset:{section:'a',cell:'ungrouped'}});assert.doesNotMatch(html,/ae-cell-detail/);
 ctx.current=currentBefore;ctx.render=renderBefore;ctx.render();
 console.log('Radar: 157 personas, 9 grupos reales, 80 con grupo, 77 sin grupo y adopción preservada.');
ctx.audEcoScope('__authority__');ctx.audEcoSelect('a');
assert.match(html,/Incidencia de personas/);assert.match(html,/ae-person-direct/);assert.match(html,/ae-person-unknownAuthority/);
assert.match(html,/Distribución de incidencia/);assert.match(html,/Mayor incidencia al frente/);
assert.doesNotMatch(html,/ae-person-performs|ae-person-notApplicable/);
ctx.audEcoPeople('a');assert.equal(evalIn('audPeopleView'),'authority');
assert.equal(evalIn('audPersonFilters.audienceId'),'a');
ctx.audHomeTab('ecosistema');ctx.audEcoIncidence('a');assert.equal(evalIn('audDistributionView'),'strategic');
ctx.audHomeTab('ecosistema');ctx.audEcoScope('__general__');ctx.audEcoSelect('a');
assert.match(html,/id="ae-detail"/);
assert.match(html,/Aplicar módulo/);assert.match(html,/Editar audiencia/);
ctx.audEcoScope('specific');
assert.match(html,/No aplica/);
assert.match(html,/Sostiene/);
ctx.audEcoPeople('a');
assert.equal(evalIn('audienceTab'),'registro');
assert.equal(evalIn('audPersonFilters.audienceId'),'a');
assert.equal(evalIn('audBehaviorId'),'specific');
assert.match(html,/id="ah-aud-setup"/);
assert.match(html,/Personas asignadas a audiencias/);
ctx.audHomeEdit('a');assert.match(html,/id="aud-audience-editor"[^>]* open/);
evalIn('audQuickCreateOpen=false');ctx.audPersonFilter('search','Persona 1');
assert.doesNotMatch(html,/id="aud-audience-editor"[^>]* open/,'Editar audiencia no fuerza a reabrir tras filtrar');
ctx.audCancelAudienceEdit();assert.doesNotMatch(html,/id="aud-audience-editor"[^>]* open/);
// Matriz organizativa y selección persistente al cambiar búsqueda/filtros.
project.audiencePeople[0].vicepresidency='VP Operaciones';project.audiencePeople[0].direction='Servicio';project.audiencePeople[0].job='Analista';
project.audiencePeople[1].vicepresidency='VP Comercial';project.audiencePeople[1].direction='Ventas';project.audiencePeople[1].job='Líder';
ctx.audClearPeopleFilters();ctx.audPersonFilter('search','Persona 1');ctx.audPersonToggle('p1',true);ctx.audPersonFilter('search','Persona 2');
assert.equal(evalIn('audPersonSelection.has("p1")'),true);assert.match(html,/1 fuera del filtro/);
ctx.audPersonToggle('p2',true);ctx.audClearPeopleFilters();assert.equal(evalIn('audPersonSelection.size'),2);assert.equal((html.match(/aria-label="Seleccionar Persona [12]" checked/g)||[]).length,2);
assert.match(html,/<th class="aud-vp-cell">Vicepresidencia<\/th><th class="aud-dir-cell">Dirección<\/th><th class="aud-job-cell">Cargo<\/th>/);
assert.match(html,/VP Operaciones<\/td><td>Servicio<\/td><td>Analista/);assert.match(html,/class="secondary aud-ficha-button"/);
ctx.audPersonFilter('person:vicepresidency',JSON.stringify(['value','VP Comercial']));ctx.audPersonFilter('person:direction',JSON.stringify(['value','Ventas']));ctx.audPersonFilter('person:job',JSON.stringify(['value','Líder']));
assert.deepEqual(Array.from(ctx.audPersonRows(project),p=>p.id),['p2']);assert.equal(evalIn('audPersonSelection.size'),2);
assert.equal(ctx.audSelectionStats(project).hidden,1);assert.match(html,/1 fuera del filtro/);
ctx.audClearPeopleFilters();
ctx.audPersonFilter('audienceId',['a','b','b']);
assert.deepEqual(Array.from(ctx.audPersonRows(project),p=>p.id),['p1','p2'],'Coincidir en cualquiera de varias audiencias, sin duplicar personas');
ctx.audPersonFilter('person:job',[JSON.stringify(['value','Analista']),JSON.stringify(['value','Líder'])]);
ctx.audPersonFilter('person:direction',[JSON.stringify(['value','Servicio']),JSON.stringify(['value','Ventas'])]);
assert.deepEqual(Array.from(ctx.audPersonRows(project),p=>p.id),['p1','p2']);
ctx.audPersonFilter('person:vicepresidency',[JSON.stringify(['value','VP Comercial'])]);assert.deepEqual(Array.from(ctx.audPersonRows(project),p=>p.id),['p2'],'Criterios de distintos campos se intersectan');
assert.equal(evalIn('audPersonSelection.size'),2);
ctx.audClearPeopleFilters();project.audienceGroupsV1=[{id:'g1',name:'Grupo A',audienceId:'a',personIds:['p1']},{id:'g2',name:'Grupo B',audienceId:'b',personIds:['p2','p1']}];
ctx.audPersonFilter('groupId',['g1','g2']);assert.deepEqual(Array.from(ctx.audPersonRows(project),p=>p.id),['p1','p2']);
ctx.audPersonFilter('groupId',['g1']);assert.deepEqual(Array.from(ctx.audPersonRows(project),p=>p.id),['p1']);
ctx.audClearPeopleFilters();delete project.audienceGroupsV1;evalIn('audPersonSelection.clear()');ctx.audPersonFilter('audienceId','a');
console.log('Filtros múltiples: unión por campo, intersección entre campos, grupos, audiencias y selección de personas OK.');
assert.match(styles,/\.aud-people-table \.aud-action-cell\{[^}]*position:sticky;right:0/);assert.match(styles,/\.aud-ficha-button\{[^}]*min-width:82px/);

ctx.audHomeTab('ecosistema');
ctx.audEcoAdoption('a');
assert.equal(evalIn('audienceTab'),'mapa');
assert.equal(evalIn('audDistributionView'),'adoption');
assert.match(html,/Adopción por comportamiento/);
ctx.audEcoStrategic();
assert.equal(evalIn('audDistributionView'),'strategic');
assert.match(html,/Distribución de personas/);
ctx.audHomeTab('ecosistema');
ctx.audEcoSearch('sin registro');ctx.render();
assert.equal((html.match(/class="ae-node(?: |")/g)||[]).length,1);
ctx.audEcoClearSearch();
assert.equal((html.match(/class="ae-node(?: |")/g)||[]).length,4);
project.id='eco-2';project.audiences=[];project.audiencePeople=[];project.behaviors=[];
assert.ok(['person:vicepresidency','person:job','person:direction'].every(key=>ctx.audSimpleFilterFields(project).some(f=>f.key===key)), 'Campos organizativos siempre filtrables');
ctx.render();
assert.equal(evalIn('audienceTab'),'ecosistema');
assert.match(html,/Agrega tu primera audiencia/);
assert.doesNotMatch(html,/Líderes/,'No conservar datos de otra iniciativa');
assert.equal(saveCount,0,'La visualización no modifica datos ni valoraciones');
console.log('Formación OK: grupos, siluetas proporcionales, estados reales, ficha y navegación.');

// Eliminar de manera individual o masiva: selección exacta, incluidas las
// personas fuera del filtro, y limpieza de membresías sin borrar audiencias.
project.id='delete-test';project.audiences=[{id:'a',name:'Gestores'},{id:'b',name:'Líderes'}];
project.audiencePeople=Array.from({length:66},(_,i)=>({id:'gestor-'+i,audienceId:'a',adoptionHistory:[{scope:'general',stage:'tries'}]})).concat([{id:'other',audienceId:'b'}]);
project.audiencePeople[0].additionalAudienceIds=['b'];
project.audienceGroupsV1=[{id:'group',name:'Transversal',personIds:['gestor-0','gestor-65','other']}];
project.actions=[{id:'action',activationSequence:[{id:'draft',status:'draft',contactIds:['gestor-0','other']},{id:'sent',status:'sent',contactIds:['gestor-0']},{id:'scheduled',status:'scheduled',contactIds:['gestor-65']}]}];
ctx.audInitPeopleUI(project);
ctx.audPersonFilter('audienceId','a');ctx.audPersonToggle('gestor-0',true);
assert.match(ctx.audSelectionTools(project,ctx.audPersonRows(project)),/Eliminar seleccionada/);
let notice='';ctx.confirm=message=>{notice=message;return false;};
ctx.audDeleteSelected();
assert.equal(project.audiencePeople.length,67,'Cancelar no elimina ni guarda');
assert.match(notice,/1 persona/);assert.match(notice,/varias audiencias/);
ctx.confirm=message=>{notice=message;return true;};ctx.audDeleteSelected();
assert.equal(project.audiencePeople.length,66);
assert.deepEqual(project.audienceGroupsV1[0].personIds,['gestor-65','other']);
assert.deepEqual(project.actions[0].activationSequence[0].contactIds,['other']);
assert.deepEqual(project.actions[0].activationSequence[1].contactIds,['gestor-0'],'Preserva el envío histórico');
ctx.audSelectFiltered();
assert.equal(evalIn('audPersonSelection.size'),65,'Selecciona todas las páginas del filtro');
assert.match(ctx.audSelectionTools(project,ctx.audPersonRows(project)),/Eliminar seleccionadas/);
ctx.audPersonFilter('search','no coincide');ctx.audDeleteSelected();
assert.match(notice,/65 personas/);assert.match(notice,/65 de las seleccionadas no están visibles/);
assert.equal(project.audiencePeople.length,1);assert.equal(project.audiencePeople[0].id,'other');
assert.equal(project.audiences.length,2);assert.equal(project.audienceGroupsV1.length,1);
assert.deepEqual(project.audienceGroupsV1[0].personIds,['other']);
assert.deepEqual(project.actions[0].activationSequence[2].contactIds,['gestor-65'],'No cancela ni altera envíos programados');
assert.equal(evalIn('audPersonSelection.size'),0);assert.equal(saveCount,2);
console.log('Eliminar personas: selección individual/masiva, filtro paginado, cancelación, grupos y borradores OK.');

// Crear grupos directamente desde la barra principal, también con cero grupos.
project.audienceGroupsV1=[];ctx.audHomeTab('ecosistema');ctx.render();assert.match(html,/onclick="audHomeGroups\(\)">＋ Grupo/);
ctx.audHomeGroups();assert.equal(evalIn('audienceTab'),'registro');
assert.match(html,/id="aud-groups-panel"><details class="aud-group-details" open/);
assert.match(html,/Grupos de audiencia · 0/);assert.match(html,/Interaudiencias · varias audiencias/);
assert.ok(html.indexOf('id="aud-groups-panel"')<html.indexOf('class="panel aud-people-panel"'),'Grupos visible sin expandir la tabla de personas');
console.log('Acceso a crear grupos visible desde la red, incluso con cero grupos.');

// Columnas adicionales: la vista persiste y el dato vive en la misma ficha.
ctx.audClearPeopleFilters();
project.audiencePersonFields=[{id:'custom-hours',label:'Horas de práctica',scope:'general',type:'number'},{id:'custom-site',label:'Sede',scope:'general',type:'choice',options:['Norte','Sur']}];
project.audiencePeople[0].customFields={'custom-hours':'12.5','custom-site':'Norte'};
project.audiencePersonVisibleColumnsV1=['custom:custom-hours','custom:custom-site','person:job','missing'];
assert.deepEqual(Array.from(ctx.audVisibleColumnKeys(project)),['custom:custom-hours','custom:custom-site']);
assert.match(ctx.audColumnPanel(project),/Campos y columnas · 2 adicionales/);
assert.match(ctx.audPeopleResultsHTML(project),/Horas de práctica/);
assert.match(ctx.audPeopleResultsHTML(project),/Sede/);
assert.match(ctx.audPeopleResultsHTML(project),/12\.5/);
ctx.audColumnToggle('custom:custom-site',false);
assert.deepEqual(Array.from(ctx.audVisibleColumnKeys(project)),['custom:custom-hours']);
assert.equal(project.audiencePeople[0].customFields['custom-site'],'Norte','Ocultar conserva valores');
assert.equal(ctx.audCustomValue(project.audiencePersonFields[0],'2,5'),'2.5');
assert.throws(()=>ctx.audCustomValue(project.audiencePersonFields[0],'no número'),/número válido/);
assert.equal(ctx.audCustomValue({label:'Fecha',type:'date'},'17/12/2026'),'2026-12-17');
assert.throws(()=>ctx.audCustomValue({label:'Fecha',type:'date'},'2026-02-30'),/fecha válida/);
assert.throws(()=>ctx.audCustomValue(project.audiencePersonFields[1],'Este'),/opciones definidas/);
assert.equal(ctx.audCustomValue(project.audiencePersonFields[1],'norte'),'Norte');
const file={headers:['c','a','h'],rows:[{c:'n',a:'Líderes',h:'2,5'},{c:'m',a:'Líderes',h:'inválido'}]};
const mapping=['codigo','audiencia',{key:'custom:2',label:'Horas de práctica',scope:'general'}];
const typedImport=ctx.audBuildPeopleImport(file,mapping,{},project);
assert.equal(typedImport[0].customFields[0].value,'2.5');
assert.match(typedImport[1].errors.join(' '),/número válido/);
console.log('Columnas personalizadas: visibilidad persistente, tipos y validación de reimportaciones OK.');

// Importación de diferencias: nuevo, modificado y existente sin cambios.
const df={id:'import-delta',audiences:[{id:'a',name:'Equipo A'}],behaviors:[],audiencePersonFields:[{id:'f1',label:'Estado',scope:'general',behaviorId:''}],audiencePeople:[
 {id:'existing',code:'001',name:'Ana',job:'Analista',direction:'Ventas',audienceId:'a',customFields:{f1:'Activo'},updatedAt:'old'},
 {id:'existing-2',code:'002',name:'Bea',job:'Líder',audienceId:'a',customFields:{f1:'Activo'}}]};
const delta=ctx.audBuildPeopleImport({headers:['c','n','j','a','d','estado'],rows:[
 {c:'001',n:'Ana',j:'Analista',a:'',d:'',estado:'Activo'},{c:'002',n:'Bea',j:'Especialista',a:'',d:'',estado:''},{c:'003',n:'Carlos',j:'Analista',a:'Equipo A',d:'Servicio',estado:'Activo'}
]},['codigo','nombre','cargo','audiencia','direccion',{key:'custom:5',label:'Estado',scope:'general'}],{},df);
assert.ok(delta.every(row=>!row.errors.length));assert.equal(delta[0].inferredAudience,true);
const plan=ctx.audImportPlan(df,delta,true,'delta');assert.equal(plan.map(v=>v.kind).join(','),'skip,update,add');
assert.equal(Object.keys(plan[1].patch.standard).join(','),'job');assert.equal(plan[1].patch.custom.length,0);
assert.equal(plan[2].patch.standard.audienceId,'a');
assert.equal(ctx.audImportPlan(df,delta,true,'skip').map(v=>v.kind).join(','),'skip,skip,add');
assert.equal(ctx.audImportPlan(df,delta,true,'update').map(v=>v.kind).join(','),'update,update,add');
assert.equal(df.audiencePeople[0].updatedAt,'old');
console.log('Importación solo cambios: separar nuevos, modificados e idénticos sin borrar celdas vacías OK.');
