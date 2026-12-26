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
project._cloudId='demo';project.audiencePeople[0].code='001';
ctx.queueMicrotask=queueMicrotask;
ctx.sb={rpc:async()=>({data:{records:[{kind:'session',data:{attendance:true,learning:true,date:'2025-01-01',marks:{p1:'yes'}}}],routes:[]}})};
for(const file of ['implementacion/estudio-contenidos','diseno/gestion-individual'])vm.runInContext(read('src/modules/'+file+'.js'),ctx);
const gi=ctx.GI,p=project.audiencePeople[0];
assert.equal(gi.scope(project,{audienceIds:['a','b']}).length,2);
assert.equal(gi.scope(project,{}).length,0);
assert.equal(gi.imported([{Código:'001',Estado:'Asistió'}],[p]).get(p.id),'yes');
assert.throws(()=>gi.imported([{Código:'001'},{Código:'001'}],[p]));
const records=['yes','no','pending','excused','qr','out','partial'].map(mark=>({kind:'session',data:{date:'2025-01-01',attendance:true,awareness:true,marks:{p1:mark}}}));
records.push({kind:'note',data:{pid:'p1',date:'2025-01-03',due:'2025-01-05'}});
const m=gi.metrics(project,p,{records,routes:[{pid:'p1',done:true,date:'2025-01-01'},{pid:'p2',done:false,date:'2025-01-01'}]});
assert.equal(m.stats[0].total,3);assert.equal(m.stats[0].n,1);assert.equal(m.stats[1].total,3);assert.equal(m.stats[2].rate,1);assert.ok(m.overdue);
ctx.audHomeTab('individual');
setImmediate(()=>{ctx.render();assert.match(html,/1\/1 · 100%/);assert.match(html,/Realiza/);assert.deepEqual(Array.from(html.matchAll(/onclick="audHomeTab\('[^']+'\)">([^<]+)<\/button>/g),m=>m[1]).slice(0,4),['Red de audiencias','Caracterización de audiencias','Gestión individual','Distribución y estrategia']);ctx.audHomeTab('ecosistema');assert.match(html,/Red de audiencias/);console.log('Gestión individual OK');});
const people=[{email:'a@empresa.co'},{email:'b@empresa.co'},{email:'c@empresa.co'},{email:'c@empresa.co'}];
const result=gi.matchEmails('A@empresa.co; a@empresa.co, Ana <b@empresa.co>\nc@empresa.co\nmal\totro@empresa.co',people);
assert.equal(result.indices.join(','),'0,1');assert.equal(result.repeats,1);assert.equal(result.issues.length,3);
// La selección masiva puede incluir a una persona fuera de la convocatoria y preserva los demás estados.
const savedMarks={p1:'no',p2:'yes',p3:'pending',p4:'out',p5:'qr'};
let bulk=gi.mergeBulkMarks(savedMarks,['p1','p2','p4','p6','p6'],'attendance');
assert.equal(bulk.changed,3);assert.equal(bulk.already,1);assert.equal(bulk.conflicts,1);
assert.equal(JSON.stringify(bulk.marks),JSON.stringify({p1:'yes',p2:'yes',p3:'pending',p4:'yes',p5:'qr',p6:'yes'}));
assert.equal(savedMarks.p1,'no');
assert.equal(gi.mergeBulkMarks(bulk.marks,['p1','p2','p4','p6'],'attendance').changed,0);
bulk=gi.mergeBulkMarks(savedMarks,['p1','p2','p4','p6'],'assign');
assert.equal(bulk.changed,2);assert.equal(bulk.already,2);
assert.equal(JSON.stringify(bulk.marks),JSON.stringify({p1:'no',p2:'yes',p3:'pending',p4:'pending',p5:'qr',p6:'pending'}));
assert.equal(gi.mergeBulkMarks({},['p6'],'assign').marks.p6,'pending');
assert.equal(gi.mergeBulkMarks({},['p6'],'attendance').marks.p6,'yes');
assert.equal(Object.keys(gi.mergeBulkMarks(savedMarks,[],'attendance').marks).length,5);
assert.match(gi.view(project),/Registrar asistencia/);
// Una lista definitiva deja el complemento de la población como ausente sin modificar a otras personas.
bulk=gi.mergeBulkMarks({p1:'pending',p2:'yes',p3:'qr',p4:'out',outside:'yes'},['p1'],'attendance',['p1','p2','p3','p4','p4']);
assert.equal(bulk.absent,3);assert.equal(bulk.changed,4);assert.equal(bulk.conflicts,2);
assert.equal(JSON.stringify(bulk.marks),JSON.stringify({p1:'yes',p2:'no',p3:'no',p4:'no',outside:'yes'}));
assert.equal(gi.mergeBulkMarks(bulk.marks,['p1'],'attendance',['p1','p2','p3','p4']).changed,0);
assert.equal(gi.mergeBulkMarks({},[], 'attendance',['p1','p2']).marks.p2,'no');
assert.equal(gi.mergeBulkMarks({p1:'yes'},['p1'],'absent').conflicts,1);
assert.equal(gi.mergeBulkMarks({},['p1'],'absent').marks.p1,'no');
// La asistencia histórica se clasifica por la dimensión de la acción vinculada, no por el nombre.
project.actions=[{id:'s1',name:'Taller',dimension:'Entendimiento'},{id:'s2',name:'Práctica',dimension:'Aprendizaje'}];
const recs=[{id:'r1',kind:'session',data:{key:'["id","s1"]',date:'2025-01-01',attendance:true,awareness:false,learning:false,marks:{p1:'yes',p2:'no'}}},{id:'r2',kind:'session',data:{key:'["id","s2"]',date:'2025-01-02',attendance:true,awareness:false,learning:false,marks:{p1:'yes',p2:'no'}}}];
let historic=gi.metrics(project,p,{records:recs,routes:[]});
assert.equal(historic.stats[0].n,2);assert.equal(historic.stats[1].n,1);assert.equal(historic.stats[2].n,1);
historic=gi.metrics(project,project.audiencePeople[1],{records:recs,routes:[]});
assert.equal(historic.stats[0].rate,0);assert.equal(historic.stats[1].rate,0);assert.equal(historic.stats[2].rate,0);
assert.equal(gi.actionFlags({dimension:'Sensibilización'}).awareness,true);
const actionRows=gi.actionRecords(project,{records:recs,actionFilter:'["id","s1"]'});
assert.equal(actionRows.length,1);assert.equal(gi.actionMarks(actionRows,'p1','r1').join(','),'yes');assert.equal(gi.actionMarks(actionRows,'p2','r1').join(','),'no');assert.equal(gi.actionMarks(actionRows,'p2','r2').length,0);assert.equal(gi.actionMarks(actionRows,'uninvited').length,0);
// La selección filtrada es independiente de la valoración: solamente los asistentes elegidos reciben el nuevo registro.
ctx.crypto={randomUUID:()=> 'test-adoption'};
const before=project.audiencePeople[1].adoptionHistory.length;
const filteredIds=new Set(project.audiencePeople.filter(v=>gi.actionMarks(actionRows,v.id,'r1').includes('yes')).map(v=>v.id));
assert.equal(filteredIds.size,1);
const valuation=ctx.audRecordAdoption(project,filteredIds,{scope:'general',stage:'understands',observedOn:'2025-01-02',source:'Taller',evidence:'Explicó el propósito y la práctica esperada.',context:'observed',bulkEvidence:'on'},true);
assert.equal(valuation.updated,1);assert.equal(project.audiencePeople[1].adoptionHistory.length,before);
assert.equal(p.adoptionHistory.at(-1).stage,'understands');assert.equal(p.adoptionHistory.at(-1).mode,'bulk');
// Una consulta de invitados no altera registros y se limita a correos únicos de la iniciativa actual.
project.audiencePeople[0].email='ana@empresa.co';project.audiencePeople[1].email='ben@empresa.co';
const context={...project,audiencePeople:[...project.audiencePeople,{id:'outside',name:'Fuera del resultado',email:'outside@empresa.co',audienceId:'a',adoptionHistory:[]}]};
const snapshot=JSON.stringify(context);
const query=gi.lookupEmails(context,'ANA@empresa.co Ben <ben@empresa.co>; ana@empresa.co; desconocido@empresa.co');
assert.equal(query.ids.join(','),'p1,p2');assert.equal(query.issues.length,1);assert.equal(query.repeats,1);
const groupRecords=recs.map(r=>({...r,data:{...r.data,marks:{...r.data.marks,outside:'yes'}}}));
const groupRoutes=[{id:'route1',pid:'p1',date:'2025-01-01',title:'Ruta de cambio',done:false,next:2,total:3,sources:['s2'],videos:[{title:'Introducción',seconds:20,duration:40,question:true,answered:true}]},{id:'route1',pid:'outside',date:'2025-01-01',title:'Ruta de cambio',done:true,sources:['s2'],videos:[{title:'Introducción',seconds:40,duration:40}]}];
const overview=gi.groupOverview(context,{records:groupRecords,routes:groupRoutes},query.ids);
assert.equal(overview.people.length,2);assert.equal(overview.coverage[0].ids.join(','),'p1');assert.equal(overview.coverage[1].ids.join(','),'p1');
assert.equal(overview.sessions.length,2);assert.equal(overview.cohorts.get('session:r1:yes').ids.join(','),'p1');assert.equal(overview.cohorts.get('session:r1:no').ids.join(','),'p2');
assert.equal(overview.routes.length,1);assert.equal(overview.routes[0].started.ids.join(','),'p1');assert.equal(overview.routes[0].done.ids.length,0);assert.equal(overview.routes[0].videos[0].seen.ids.join(','),'p1');assert.equal(overview.routes[0].videos[0].full.ids.length,0);assert.equal(overview.routes[0].videos[0].answered.ids.join(','),'p1');
assert.equal(overview.cohorts.get('gap:awareness').ids.join(','),'p2');assert.equal(overview.cohorts.get('gap:attendance').ids.join(','),'p2');assert.equal(overview.cohorts.get('gap:learning').ids.join(','),'p1,p2');
assert.equal(overview.cohorts.get('gap:awareness').preset.type,'communication');assert.equal(JSON.stringify(context),snapshot);
const reportHtml=gi.groupReportHTML(overview,query,null,2);
assert.match(reportHtml,/Grupo consultado · 2 personas/);assert.match(reportHtml,/Ruta de cambio/);assert.match(reportHtml,/Vieron · 1/);assert.match(reportHtml,/Preparar acción/);assert.doesNotMatch(reportHtml,/outside@empresa.co/);
assert.equal(gi.groupOverview(context,{records:groupRecords,routes:groupRoutes},[]).people.length,0);
// Población invitada: se usa la pertenencia real, no la población estimada; la unión no duplica personas.
const populationProject={...context,audienceGroupsV1:[{id:'g1',name:'Grupo interaudiencias',personIds:['p1','p2','removed']},{id:'g2',name:'Grupo líderes',audienceId:'a',personIds:['p1','p2','outside']}]};
const catalog=gi.invitationCatalog(populationProject);
assert.equal(catalog.audiences.find(a=>a.id==='a').ids.join(','),'p1,outside');
assert.equal(catalog.audiences.find(a=>a.id==='b').ids.join(','),'p1,p2');
assert.equal(catalog.audiences.find(a=>a.id==='c').ids.length,0);
assert.equal(catalog.groups.find(g=>g.id==='g2').ids.join(','),'p1,outside');
assert.equal(gi.invitationSelection(catalog,['b'],['g1']).sort().join(','),'p1,p2');
assert.equal(gi.invitationSelection(catalog,['a','b'],['g1','g2']).sort().join(','),'outside,p1,p2');
assert.equal(gi.invitationSelection(catalog,[],['g2']).sort().join(','),'outside,p1');
assert.equal(gi.invitationSelection(catalog,['absentAudience'],['absentGroup']).length,0);
const custom=gi.invitationSelection(catalog,['b'],['g1']);
const closedGroup=gi.mergeBulkMarks({outside:'yes'},['p1'],'attendance',custom);
assert.equal(closedGroup.absent,1);assert.equal(closedGroup.marks.p1,'yes');assert.equal(closedGroup.marks.p2,'no');assert.equal(closedGroup.marks.outside,'yes');
// Células reales: grupos superpuestos, transversales, registros sin grupo y población declarada.
const cellsFixture=JSON.parse(JSON.stringify(populationProject));
cellsFixture.audiencePeople.push({id:'p3',name:'Sin grupo',audienceId:'b',adoptionHistory:[]},{id:'p4',name:'Sin audiencia',adoptionHistory:[]});
cellsFixture.audienceGroupsV1.push({id:'g3',name:'Segundo grupo',audienceId:'a',personIds:['p1','p1']});
const cellModel=()=>ctx.audEcoCellModel(cellsFixture,'__general__');
let cellMap=cellModel(),a=cellMap.sections.find(s=>s.id==='a'),b=cellMap.sections.find(s=>s.id==='b'),cross=cellMap.sections.find(s=>s.id==='__cross__');
assert.equal(cellMap.total,5);assert.equal(a.total,2);assert.equal(b.total,3);assert.equal(cross.total,2);
assert.equal(a.cells.find(c=>c.name==='Segundo grupo').ids.join(','),'p1');
assert.equal(a.cells.find(c=>c.name==='Grupo líderes').ids.join(','),'p1,outside');
assert.equal(b.cells.find(c=>c.name==='Sin grupo').ids.join(','),'p3');
assert.equal(b.cells.find(c=>c.name==='Grupo interaudiencias').ids.join(','),'p1,p2');
assert.equal(cellMap.sections.find(s=>s.id==='__unassigned__').total,1);
assert.equal(a.cells.find(c=>c.name==='Sin registro individual').population,10);
const behaviorCells=ctx.audEcoCellModel(cellsFixture,'specific');
assert.equal(behaviorCells.sections.find(s=>s.id==='b').cells.find(c=>c.name==='Grupo interaudiencias').total,0);
const personOne=cellsFixture.audiencePeople.find(p=>p.id==='p1'),personThree=cellsFixture.audiencePeople.find(p=>p.id==='p3');
const historyBefore=JSON.stringify(personOne.adoptionHistory);
const observation={scope:'general',stage:'understands',observedOn:'2026-04-03',source:'Ejercicio de prueba',evidence:'Identificó el cambio y sus objetivos.',context:'observed'};
assert.equal(ctx.audRecordAdoption(cellsFixture,new Set(['p1']),observation,false).updated,1);
assert.equal(personOne.adoptionHistory.at(-1).mode,'individual');
assert.equal(JSON.stringify(personOne.adoptionHistory.slice(0,-1)),historyBefore);
assert.equal(cellModel().sections.find(s=>s.id==='__cross__').cells[0].counts.understands,1);
assert.equal(ctx.audRecordAdoption(cellsFixture,new Set(['p1','p3','p3']),{...observation,stage:'tries',bulkEvidence:'on'},true).updated,2);
assert.equal(personThree.adoptionHistory.at(-1).mode,'bulk');
assert.equal(cellModel().sections.find(s=>s.id==='b').cells.find(c=>c.name==='Sin grupo').counts.tries,1);
setImmediate(()=>{
 project.audienceGroupsV1=[{id:'real-group',name:'Equipo de implementación',audienceId:'a',personIds:['p1']},{id:'cross-group',name:'Célula transversal',personIds:['p1','p2']}];
 ctx.audHomeTab('ecosistema');assert.match(html,/ae-squad-unit/);assert.match(html,/Sin registro individual/);assert.match(html,/Equipo de implementación/);assert.match(html,/Célula transversal/);assert.match(html,/ae-cell-cross/);assert.match(html,/conic-gradient/);assert.doesNotMatch(html,/Por células|Por audiencias|ae-cell-sections|ae-view-switch/);
 assert.equal((html.match(/class="ae-map-canvas"/g)||[]).length,1);
 assert.equal((html.match(/data-person-count="1"/g)||[]).length,30);
 const searchTarget={innerHTML:''};doc.getElementById=id=>id==='ae-map-content'?searchTarget:null;
 ctx.audEcoSearch('celula transversal');assert.match(searchTarget.innerHTML,/Célula transversal/);assert.doesNotMatch(searchTarget.innerHTML,/Audiencia sin registro/);
 ctx.audEcoClearSearch();doc.getElementById=()=>null;
 ctx.audHomeTab('individual');assert.match(html,/Actualizar/);assert.match(html,/Gestión individual/);
 ctx.audHomeTab('ecosistema');
 const fields={},tip={hidden:true,style:{},querySelector:k=>fields[k]??={},getBoundingClientRect:()=>({width:200,height:100})};
 const chip={dataset:{section:'a',cell:'group:real-group'},closest:()=>({querySelector:()=>tip,getBoundingClientRect:()=>({left:0,top:0,width:600,height:350})}),getBoundingClientRect:()=>({left:50,top:80,right:110,bottom:130,width:60,height:50})};
 ctx.audEcoCellPreview(chip);assert.equal(tip.hidden,false);assert.equal(fields['[data-ae-name]'].textContent,'Equipo de implementación');assert.match(fields['[data-ae-stages]'].textContent,/Realiza/);
 ctx.audEcoCell(chip);assert.match(html,/ae-cell-detail/);assert.match(html,/Gestionar integrantes/);assert.match(html,/Persona 1/);
 ctx.audEcoCloseCell();assert.doesNotMatch(html,/ae-cell-detail/);
 ctx.audEcoCell({dataset:{section:'a',cell:'group:cross-group'}});assert.match(html,/Ver grupo interaudiencias completo/);
 ctx.audEcoManageCell();assert.match(html,/Grupo consultado · 1 personas/);assert.doesNotMatch(html,/GI\.bulkAdoption\(|>Gestionar<\/button>/);
 gi.selectAll(true);ctx.render();assert.match(html,/Gestionar selección \(1\)/);
 console.log('Células y adopción individual/masiva OK');
});
// Diez células alrededor de la formación de 157 personas de la captura.
const cluster=ctx.audEcoOrbitLayout({cols:7,width:173,figures:Array(32)},Array.from({length:10},(_,i)=>({kind:'local',name:'Equipo '+i})));
assert.equal(cluster.positions.length,10);
for(const [i,pos] of cluster.positions.entries()){
 const dx=Math.abs(pos.x-50)*cluster.width/100,dy=Math.abs(pos.y-50)*cluster.height/100;
 assert.ok(dx>=76||dy>=74);
 for(const next of cluster.positions.slice(i+1)){
  assert.ok(Math.abs(next.x-pos.x)*cluster.width/100>=64||Math.abs(next.y-pos.y)*cluster.height/100>=50);
 }
}
// Probar los dos formularios contra el mismo registro que alimenta la matriz.
setImmediate(async()=>{
 let modal,values;
 const element=()=>({dataset:{},isConnected:true,children:{},querySelector(k){return this.children[k]??=element()},querySelectorAll(){return []},addEventListener(){},close(){this.isConnected=false},showModal(){}});
 doc.createElement=()=>modal=element();doc.body={append(){}};
 ctx.FormData=class{get(k){return values[k]??null}};ctx.confirmCloudSave=async()=>({ok:true});
 const submit=async data=>{values=data;await modal.querySelector('[data-classification]').onsubmit({preventDefault(){}})};
 const [one,two]=project.audiencePeople,history=JSON.stringify(one.adoptionHistory);
 const checkPanel=()=>{
  assert.doesNotMatch(modal.innerHTML,/<details[^>]*\bopen\b/);
  assert.match(modal.innerHTML,/Historial de gestión[\s\S]*Acciones y grupos[\s\S]*Registrar gestión[\s\S]*Sugerir intervención con IA/);
  assert.equal(modal.innerHTML.lastIndexOf('<summary>'),modal.innerHTML.indexOf('<summary>Acciones y grupos'));
 };
 gi.manageSelection();checkPanel();assert.match(modal.innerHTML,/Evolución de la adopción/);assert.match(modal.innerHTML,/Clasificación · Poder e interés/);assert.match(modal.innerHTML,/Decisor/);
 await submit({authority:'Decisor',position:'Promotor'});
 assert.equal(ctx.audQuadrant(one),'Q1');assert.equal(two.authority,undefined);
 gi.clearEmailSearch();ctx.render();gi.selectAll(true);ctx.render();assert.match(html,/Gestionar selección \(2\)/);
 assert.doesNotMatch(html,/GI\.bulkAdoption\(|GI\.bulkClassification\(|GI\.group\(|>Gestionar<\/button>/);
 gi.manageSelection();checkPanel();assert.match(modal.innerHTML,/Registrar gestión/);assert.match(modal.innerHTML,/Clasificar/);assert.match(modal.innerHTML,/Actualizar adopción/);assert.match(modal.innerHTML,/Crear grupo/);assert.match(modal.innerHTML,/Asignar acción/);
 const prevForm=ctx.FormData;ctx.dims=['Aprendizaje'];ctx.FormData=class extends Map{constructor(){super(Object.entries({date:'2025-01-01',text:'Prueba',type:'Sensibilización',behavior:''}))}};
 let writes=[];ctx.sb.from=()=>({insert:rows=>({select:async()=>{writes=rows;return {data:rows.map((r,i)=>({...r,id:String(i)}))}}})});
 const host=modal.querySelector('#gi-form');host.scrollIntoView=()=>{};modal.querySelector('#gi-add').onclick();
 await host.querySelector('form').onsubmit({preventDefault(){}});
 assert.equal(writes.map(v=>v.data.pid).join(','),'p1,p2');
 assert.ok(writes.every(v=>v.kind==='note'&&v.initiative_id===project._cloudId));
 const originalPeople=project.audiencePeople;
 project.audiencePeople=Array.from({length:35},(_,i)=>({id:'item'+i,name:'Persona '+i,audienceId:'a',adoptionHistory:[]}));
 gi.selectAll(false);ctx.render();for(let i=0;i<29;i++)gi.toggle(i,true);
 ctx.render();assert.match(html,/Gestionar selección \(29\)/);gi.manageSelection();
 const batch=modal.querySelector('#gi-form');batch.scrollIntoView=()=>{};modal.querySelector('#gi-add').onclick();
 await batch.querySelector('form').onsubmit({preventDefault(){}});
 assert.equal(writes.length,29);assert.equal(new Set(writes.map(v=>v.data.pid)).size,29);assert.ok(writes.every(v=>Number(v.data.pid.slice(4))<29));
 project.audiencePeople=originalPeople;gi.selectAll(false);ctx.render();gi.selectAll(true);ctx.render();
 console.log('Gestión masiva: 29 seleccionados de 35 OK');
 ctx.FormData=prevForm;
 gi.bulkClassification();assert.match(modal.innerHTML,/No modificar/);
 await submit({authority:'',position:'Probable Resistente'});
 assert.equal(one.authority,'Decisor');assert.equal(two.authority,undefined);
 assert.equal(ctx.audQuadrant(one),'Q2');assert.equal(two.position,'Probable Resistente');
 assert.equal(JSON.stringify(one.adoptionHistory),history);
 console.log('Clasificación individual y masiva OK');
});
setImmediate(()=>{
 const copy=JSON.parse(JSON.stringify(project)),old=ctx.current,oldRender=ctx.render;
 copy.id='distribution-test';copy.audiencePeople=Array.from({length:157},(_,i)=>({id:'d'+i,audienceId:'a',adoptionHistory:[]}));
 copy.behaviors=['a1','a2','a3','a4'].map((id,i)=>({id,name:id,scope:'specific',audienceIds:[i===3?'b':'a']}));
 ctx.current=()=>copy;ctx.render=()=>{html=ctx.audienceManagementPage(copy)};ctx.render();
 const valuation={scope:'general',stage:'understands',observedOn:'2025-01-01',source:'Prueba',evidence:'Explicó el cambio',context:'observed',bulkEvidence:'on'};
 ctx.audRecordAdoption(copy,new Set(['d0','d1']),valuation,true);
 ctx.audRecordAdoption(copy,new Set(['d1']),{...valuation,stage:'tries',observedOn:'2025-01-02'});
 vm.runInContext("audDistributionView='adoption';audBehaviorId=''",ctx);
 ctx.audHomeTab('mapa');
 assert.match(html,/Adopción transversal/);assert.match(html,/Reconoce y comprende<\/span><strong>1<\/strong>/);assert.match(html,/Prueba<\/span><strong>1<\/strong>/);
 assert.match(html,/Sin evidencia suficiente<\/span><strong>155<\/strong>/);
 ctx.audChangeBehavior('');assert.match(html,/471 combinaciones aplicables/);
 ctx.audChangeBehavior('a1');assert.match(html,/157<\/b> personas aplicables/);
 ctx.current=old;ctx.render=oldRender;console.log('Distribución por personas y 471 combinaciones OK');
});
setImmediate(()=>{
 const old=project.audienceGroupsV1;
 project.audienceGroupsV1=Array.from({length:9},(_,i)=>({id:'choice'+i,name:'Grupo '+i,personIds:['p1']}));
 const before=ctx.audGroupPanel(project);
 assert.equal((before.match(/type="radio"/g)||[]).length,9);
 assert.equal((before.match(/data-group-action=/g)||[]).length,2);
 assert.equal((before.match(/disabled/g)||[]).length,2);
 const buttons=[{disabled:true},{disabled:true}];
 const input={value:'choice4',checked:true,closest:()=>({querySelectorAll:()=>buttons})};
 ctx.audChooseGroup(input);assert.ok(buttons.every(b=>!b.disabled));
 assert.match(ctx.audGroupPanel(project),/value="choice4" checked/);
 assert.doesNotMatch(ctx.audGroupPanel({...project}),/value="choice4" checked/);
 const view=ctx.audViewGroup,rename=ctx.audRenameGroup,actions=[];
 ctx.audViewGroup=id=>actions.push('view'+id);ctx.audRenameGroup=id=>actions.push('rename'+id);
 for(const groupAction of ['view','rename'])ctx.audRunGroupAction({dataset:{groupAction},closest:()=>({querySelector:()=>input})});
 assert.deepEqual(actions,['viewchoice4','renamechoice4']);
 ctx.audViewGroup=view;ctx.audRenameGroup=rename;project.audienceGroupsV1=old;
 console.log('Selección única y acciones compartidas OK');
});
setImmediate(()=>{
 const original=ctx.current,render=ctx.render,save=ctx.save,confirm=ctx.confirm;
 const fixture={audiences:[{id:'a',name:'Primera'},{id:'b',name:'Segunda'}],audiencePeople:[{id:'p',audienceId:'b',additionalAudienceIds:['a']}]};
 ctx.current=()=>fixture;ctx.render=()=>{};ctx.save=()=>{};
 const markup=ctx.audAudienceListHTML(fixture);
 assert.equal((markup.match(/data-audience-action=/g)||[]).length,2);
 assert.equal((markup.match(/type="radio"/g)||[]).length,2);
 let selected=null;
 const remove={dataset:{audienceAction:'delete'},closest:()=>({querySelector:()=>selected})};
 ctx.confirm=()=>{throw Error('No debe eliminar sin selección')};ctx.audRunAudienceAction(remove);
 selected={value:'b'};ctx.confirm=message=>{assert.match(message,/Segunda/);return false};
 ctx.audRunAudienceAction(remove);assert.equal(fixture.audiences.length,2);
 ctx.confirm=()=>true;ctx.audRunAudienceAction(remove);
 assert.equal(fixture.audiences.length,1);assert.equal(fixture.audiences[0].id,'a');
 assert.equal(fixture.audiencePeople[0].audienceId,'a');
 ctx.current=original;ctx.render=render;ctx.save=save;ctx.confirm=confirm;
 console.log('Selección y confirmación de audiencia OK');
});
