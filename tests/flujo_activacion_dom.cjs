/* Recorridos de extremo a extremo en la aplicación real, sin conexión ni envíos. */
const assert=require('node:assert/strict'), fs=require('node:fs'),{JSDOM}=require('jsdom');
const dom=new JSDOM(fs.readFileSync('index.html','utf8'),{url:'https://fixture.invalid',runScripts:'dangerously',pretendToBeVisual:true});
const w=dom.window,d=w.document,errors=[],alerts=[];
w.addEventListener('error',e=>errors.push(e.error));
w.HTMLElement.prototype.scrollIntoView=()=>{};
Object.assign(w,{supabase:{createClient:()=>({auth:{onAuthStateChange(){},getSession:async()=>({data:{session:null}})}})},scrollTo:()=>{},alert:m=>alerts.push(m),confirm:()=>true,
 matchMedia:()=>({matches:false,addEventListener(){}}),fetch:()=>{throw Error('No se permiten envíos');}});
for(const tag of [...d.querySelectorAll('script[src^="src/"]')]){
 const file=tag.getAttribute('src').split('?')[0];if(file.endsWith('bootstrap.js'))continue;
 const script=d.createElement('script');script.textContent=fs.readFileSync(file,'utf8');d.body.append(script);
}
const x=w.fixture={id:1,name:'Prueba',actions:[],audiences:[{id:'a1',name:'Líderes'},{id:'a2',name:'Equipo'}],behaviors:[{id:'b',name:'Escuchar',scope:'all'}],
 audiencePeople:[{id:'p',name:'Ana',email:'ana@example.invalid',audienceId:'a1'},{id:'q',name:'José',audienceId:'a2'}],
 audienceGroupsV1:[{id:'g',name:'Turno',audienceId:'a1',personIds:['p']}],indicators:[]};
w.eval("db={initiatives:[window.fixture],selected:1};cloudOrgId='empresa-a';cloudUserId='persona-a';go('Intervenciones')");
const q=selector=>d.querySelector('#app '+selector),all=selector=>[...d.querySelectorAll('#app '+selector)];
function click(selector){assert.ok(q(selector),selector+' en '+w.eval('page')+' '+alerts.join(' '));q(selector).click();assert.deepEqual(errors,[]);}
function fill(selector,value){const el=q(selector);assert.ok(el,selector);el.value=value;el.dispatchEvent(new w.Event('change',{bubbles:true}));}
function activate(){click('button[value=activation]');assert.equal(w.eval('page'),'Centro de activación');assert.ok(q('.fa-recent'));assert.equal(q('#cac-form,.cs-editor'),null);}
function open(name){click('.fa-open summary');fill('.fa-open input',name);click('.fa-open button');}
async function run(){try{
 assert.deepEqual(errors,[]);
 click('#fa-plan [onclick*="reconocimiento"]');
 assert.equal(q('[name=communicationType]').value,'reconocimiento');
 fill('.dd-comm-form [name=name]','Gracias por escuchar');
 click('[name=recognizedPersonIds][value=q]');click('[name=audienceIds][value=a1]');click('[name=audienceGroupIds][value=g]');
 fill('[name=topic]','Escucha del equipo');fill('[name=message]','Insumo');activate();
 assert.equal(x.actions.length,1);assert.equal(all('.ca-job').length,1);
 w.cacSwitchTab('comunicacion');assert.equal(all('.ca-job').length,0);
 w.cacSwitchTab('reconocimiento');click('.ca-job');
 assert.equal(q('[name=message]').value,'Insumo');
 assert.ok(q('[name=recognizedPersonIds][value=q]').checked);
 assert.ok(q('[name=ca-group][value=g]').checked);
 click('#cac-tab-3');assert.equal(q('#cac-form').dataset.panel,'3');
 assert.equal(q('[data-cac-targets]').textContent,'Turno');
 assert.match(q('#cac-recipient-check').textContent,/1 correo único/);
 click('#cac-tab-2');click('[name=ca-group][value=g]');click('#cac-tab-3');
 assert.equal(q('#cac-form').dataset.panel,'2');assert.match(q('#cac-panel-error').textContent,/Aplica/);
 click('[name=ca-group][value=g]');click('#cac-tab-3');assert.equal(q('#cac-form').dataset.panel,'3');
 click('#cac-tab-1');
 fill('[name=message]','Contenido terminado');
 click('.fa-links button[onclick*="faDesign"]');
 click('[name=audienceGroupIds][value=g]');click('[name=audienceIds][value=a1]');click('[name=audienceIds][value=a2]');activate();
 const rec=x.actions[0],version=rec.activationSequence[0];
 assert.equal(rec.activationSequence.length,1);assert.equal(version.audienceIds.join(),'a2');assert.equal(version.body,'Contenido terminado');
 version.status='sent';version.logId='log';const before=JSON.stringify(version);
 w.faDesign('reconocimiento',0);click('[name=audienceIds][value=a1]');activate();assert.equal(JSON.stringify(version),before);
 w.cacSwitchTab('comunicacion');open('Correo abierto');
 fill('[name=message]','Texto sin plan');click('[name=audience_ids][value=a2]');click('[name=behaviorIds][value=b]');
 w.cacBackToCenter();assert.equal(x.actions.length,1);assert.equal(x.openProductionsV1.length,1);click('.ca-job');
 assert.equal(q('[name=message]').value,'Texto sin plan');assert.equal(q('[name=audience_ids][value=a2]').checked,true);
 click('#cac-tab-2');click('[name=ca-group][value=g]');click('button[onclick="cacSetGroups(this.form)"]');
 assert.equal(q('#cac-form').dataset.panel,'2');click('#cac-tab-3');
 assert.equal(q('[data-cac-targets]').textContent,'Turno');
 click('#cac-tab-2');click('[name=ca-group][value=g]');click('button[onclick="cacSetGroups(this.form)"]');
 assert.equal(q('#cac-form').dataset.panel,'2');
 click('[name=audience_ids][value=a2]');click('[name=audience_ids][value=a1]');click('[name=contact_ids][value=p]');
 fill('[name=manualEmail]','ana@example.invalid');click('[data-cac-next]');
 assert.match(q('#cac-recipient-check').textContent,/1 correo único/);
 click('#cac-tab-2');click('[name=audience_ids][value=a1]');click('[name=contact_ids][value=p]');fill('[name=manualEmail]','');
 click('#cac-tab-1');assert.equal(q('[name=message]').value,'Texto sin plan');
 const versionId=x.openProductionsV1[0].activationSequence[0].id;
 click('.fa-links [onclick*="faLink"]');assert.equal(q('[name=audienceIds][value=a2]').checked,true);activate();
 assert.equal(x.actions.length,2);assert.equal(x.openProductionsV1.length,0);assert.equal(x.actions[1].activationSequence[0].id,versionId);
 assert.equal(all('.ca-job').length,1);click('.ca-job');assert.equal(q('[name=message]').value,'Texto sin plan');
 w.cacBackToCenter();open('Otro mensaje');fill('[name=message]','Segundo borrador');click('.fa-links [onclick*="faLink"]');
 q('.fa-link-panel select').selectedIndex=1;click('.fa-link-panel button');
 assert.equal(x.actions.length,2);assert.equal(x.actions[1].activationSequence.length,2);assert.equal(x.openProductionsV1.length,0);
 w.go('Diseño del aprendizaje');
 assert.ok(q('.lc-panel'));assert.ok(q('.fa-routes'));assert.equal(q('.fa-routes').open,false);
 for(const [format,expected] of [['Podcast','podcast'],['Video','video'],['Microlearning','capsuleQuiz'],['Sesión de capacitación','instruction'],['Entrenamiento con IA','simulation']]){
  w.faDesign('learning');fill('[name=name]','Aprender '+format);fill('[name=format]',format);fill('[name=topic]','Práctica');fill('[name=purpose]','Aplicar lo aprendido');
  assert.equal(q('[name=instructionObjective]'),null);activate();click('.fa-recent');
  if(expected==='instruction')assert.ok(q('.fa-instruction').open);
  else if(expected==='simulation'){assert.ok(q('.cs-simulation'));w.csCloseSimulation();}
  else assert.equal(w.csGet(x).kind,expected);
  if(expected==='podcast'){
   fill('[name=instructionObjective]','Dar retroalimentación');click('[data-dd-add-step]');fill('[name=instructionTitle]','Practicar');click('#cs-instruction-form button[type=submit]');
   assert.equal(x.actions[2].learningDesign.instructionalDesignV1.steps[0].title,'Practicar');
   click('.fa-links button[onclick*="faDesign"]');fill('[name=topic]','Retroalimentación');activate();assert.equal(x.actions[2].learningDesign.instructionalDesignV1.steps.length,1);
  }
 }
 assert.equal(x.actions.length,7);w.csBackToInbox();open('Audio sin plan');click('[data-open-scope] [value=a1]');click('[name=personIds][value=p]');
 assert.equal(x.openProductionsV1[0].audienceIds.join(),'a1');assert.equal(x.openProductionsV1[0].behaviorIds.length,0);
 w.csNew('podcast');const s=w.csGet(x);
 fill('[name=instructionObjective]','Reconocer una buena práctica');
 s.draft.sections[0]={heading:'Inicio',body:'Primer audio'};s.dirty=true;w.csSave();
 assert.equal(q('[name=instructionObjective]').value,'Reconocer una buena práctica');
 const resource=x.openProductionsV1[0].contentStudioV1[0];
 assert.ok(!w.lrResources(x,{}).some(r=>r.resource.id===resource.id));
 assert.equal(q('#cs-reuse-action'),null);
 assert.equal(x.actions.length,7);click('.fa-links [onclick*="faLink"]');
 assert.equal(q('[name=format]').value,'Audio o podcast');activate();
 assert.equal(x.actions.length,8);assert.equal(x.actions[7].contentStudioV1[0].id,resource.id);assert.equal(x.openProductionsV1.length,0);
 assert.equal(x.actions[7].learningDesign.instructionalDesignV1.objective,'Reconocer una buena práctica');
 click('.fa-recent');assert.equal(w.csGet(x).draft.sections[0].body,'Primer audio');
 w.lrEnter('design');assert.equal(w.eval('page'),'Diseño del aprendizaje');assert.ok(q('.lr-workspace'));await new Promise(resolve=>setImmediate(resolve));w.lrReturnDesign();assert.ok(q('.lc-panel'));
 w.eval("db.selected=null;go('Centro de activación')");w.cacEnterMessages();open('Libre sin iniciativa');
 assert.equal(w.eval('current().actions.length'),0);assert.equal(w.eval('current().openProductionsV1.length'),1);
 w.cacBackToCenter();
 w.eval("cloudOrgId='empresa-b'");assert.equal(w.faTemporaryItems(x,'comunicacion').length,0);
 w.eval("cloudOrgId='empresa-a';db.selected=1;go('Centro de activación')");w.cacEnterMessages();
 click('[onclick="faImport(this)"]');
 assert.equal(x.openProductionsV1.length,1);assert.equal(x.openProductionsV1[0].name,'Libre sin iniciativa');
 assert.equal(q('[onclick="faImport(this)"]'),null);
 const stats=w.eval("activationDashboard.summarize(window.fixture,{mail:[{action_index:2147483647,submitted_at:'2025-01-01',status:'sent',accepted_count:1}]})");
 assert.equal(stats.comm.find(([name])=>name.includes('producción abierta'))[1],1);
 w.eval("db.selected=null;go('Centro de activación')");w.cacEnterMessages();open('Solo para esta empresa');
 w.eval("cloudOrgId='empresa-b'");assert.equal(w.eval('current().openProductionsV1'),undefined);
 assert.equal(x.actions.length,8);assert.deepEqual(errors,[]);assert.deepEqual(alerts,[]);
 console.log('Diseño, activación, reconocimiento, formatos, vinculación, rutas y aislamiento OK.');
}finally{await new Promise(resolve=>setImmediate(resolve));dom.window.close();}}
run().catch(err=>{console.error(err);process.exitCode=1;});
