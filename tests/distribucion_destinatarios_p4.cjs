const assert=require('node:assert/strict'),fs=require('node:fs'),{JSDOM}=require('jsdom');
const d=new JSDOM('<!doctype html><html><body></body></html>',{runScripts:'dangerously',url:'https://fixture.invalid/'}),w=d.window;
const links=[],copies=[],requests=[];
const people=Array.from({length:65},(_,i)=>({id:'p'+i,name:'Persona '+i,audienceId:'a',phone:'+57300'+String(i).padStart(7,'0'),email:'p'+i+'@fixture.invalid'}));
people.push({id:'duplicate',name:'Otro',audienceId:'a',phone:people[0].phone,email:people[0].email},{id:'extra',name:'Adicional',audienceId:'b',additionalAudienceIds:['a'],customFields:{legacy:'310 123 4567'},email:'extra@fixture.invalid'},{id:'outside',name:'Externo',audienceId:'b',phone:'+12025550100',email:'outside@fixture.invalid'});
const x={_cloudId:'fixture',audiences:[{id:'a',name:'A'},{id:'b',name:'B'}],audiencePeople:people,audienceGroupsV1:[{id:'g',audienceId:'a',name:'Grupo',personIds:['p0','p1','extra','outside']}],audiencePersonFields:[{id:'legacy',label:'Teléfono Excel',scope:'general'}]};
let current=x;
w.current=()=>current;
w.HTMLDialogElement.prototype.showModal=function(){this.open=true;};
w.HTMLDialogElement.prototype.close=function(){this.open=false;this.dispatchEvent(new w.Event('close'));};
w.HTMLAnchorElement.prototype.click=function(){links.push(this.href);};
Object.defineProperty(w.navigator,'clipboard',{value:{writeText:async s=>{copies.push(s);}}});
w.fetch=()=>{throw Error('No se permiten peticiones de red en estas pruebas');};
w.confirm=()=>true;
for(const path of ['src/core/personas-audiencias.js','src/modules/implementacion/compartir-activacion.js']){
 const script=w.document.createElement('script');script.textContent=fs.readFileSync(path,'utf8');w.document.body.append(script);
}
w.acWhatsAppTestRequest=async(...args)=>{requests.push(args);return {accepted:true};};
const arr=x=>JSON.parse(JSON.stringify(x)),q=s=>w.document.querySelector(s),click=s=>q(s).click();
const input=(s,value)=>{q(s).value=value;q(s).dispatchEvent(new w.Event('input',{bubbles:true}));};
(async()=>{
 assert.equal(w.audContactPhone('300 123 4567'),'573001234567');
 assert.equal(w.audContactPhone('+1 202 555 0100'),'12025550100');
 assert.equal(w.audContactPhone('555'),null);
 assert.deepEqual(arr(w.acShareParse('3001234567; +57 3001234567,bad','phone')),{values:['573001234567'],invalid:['bad'],duplicates:1});
 assert.deepEqual(arr(w.acShareParse('A@fixture.invalid a@fixture.invalid;bad','email')),{values:['a@fixture.invalid'],invalid:['bad'],duplicates:1});
 assert.equal(w.acShareEmail('a@b..invalid'),null);
 assert.equal(w.acShareEmail('"a"@fixture.invalid'),null);
 assert.deepEqual(arr(w.acShareDirectoryPeople(x,{audienceIds:['a'],audienceGroupIds:['g']}).map(p=>p.id)),['p0','p1','extra']);
 const contacts=w.acShareDirectoryContacts(x,{audienceIds:['a']});
 assert.equal(contacts.people,67);assert.equal(contacts.phones.length,65);assert.equal(contacts.emails.length,66);assert.equal(contacts.missingPhone,1);
 assert.deepEqual(arr(w.acShareDirectoryContacts(x,{audienceGroupIds:['g']},'legacy').phones),['573101234567']);
 assert.equal(w.acShareDirectoryPeople(x,{all:true}).length,68);
 const batchInput=Array.from({length:1000},(_,i)=>'person'+i+'@fixture.invalid');
 for(const channel of ['gmail','outlook']){
  const batches=w.acShareEmailBatches(channel,'Prueba','á'.repeat(8000),batchInput);
  assert.ok(batches.length>1);assert.deepEqual(arr(batches.flat()),batchInput);
  for(const batch of batches){const result=w.acShareTarget(channel,'Prueba','á'.repeat(8000),'',batch);assert.ok(result.copy);assert.ok(result.url.length<=7800);assert.deepEqual(new URL(result.url).searchParams.get('bcc').split(','),arr(batch));}
 }
 w.acShareOpen({title:'Prueba',body:'Contenido',recipientScope:{audienceIds:['a']}});
 assert.equal(q('[data-share-panel="2"]').hidden,true);assert.equal(links.length,0);
 click('[data-share-next]');click('[data-add-scope]');
 assert.match(q('[data-recipient-count]').textContent,/65 celular\(es\) · 66 correo/);
 click('[data-add-scope]');assert.equal(w.acShareParse(q('[data-phone]').value,'phone').values.length,65);
 // Recuperar celular de Excel sin modificar la ficha ni agregar contactos ajenos.
 q('[data-phone-field]').value='legacy';q('[data-directory-source]').value=[...q('[data-directory-source]').options].find(o=>o.textContent==='Grupo · Grupo').value;click('[data-add-directory]');
 assert.equal(w.acShareParse(q('[data-phone]').value,'phone').values.length,66);assert.equal(x.audiencePeople.find(p=>p.id==='extra').phone,undefined);
 input('[data-phone]',q('[data-phone]').value+'\ninvalido');
 click('[data-share-next]');click('[data-channel="whatsapp"]');assert.equal(links.length,0);
 q('[data-consent]').checked=true;click('[data-channel="whatsapp"]');assert.equal(links.length,0);assert.match(q('[data-status]').textContent,/inválidos/);
 click('[data-share-prev]');input('[data-phone]',q('[data-phone]').value.replace('\ninvalido',''));
 click('[data-share-next]');q('[data-consent]').checked=true;
 click('[data-channel="whatsapp"]');assert.equal(new URL(links[0]).pathname,'/'+people[0].phone.slice(1));
 click('[data-channel="whatsapp"]');assert.equal(new URL(links[1]).pathname,'/'+people[1].phone.slice(1));
 click('[data-channel="gmail"]');const mail=new URL(links[2]);assert.equal(mail.searchParams.get('to'),null);assert.equal(mail.searchParams.get('bcc').split(',').length,66);
 await q('[data-wa-test]').onclick();assert.equal(requests.length,0);assert.match(q('[data-status]').textContent,/exactamente un celular/);
 await q('[data-copy-emails]').onclick();assert.equal(copies[0].split('; ').length,66);
 current={};click('[data-channel="gmail"]');assert.equal(links.length,3);assert.match(q('[data-status]').textContent,/cambió/);
 current=x;click('[data-close]');assert.equal(q('#ac-share-dialog'),null);
 w.acShareOpen({title:'Tutor',body:'Enlace individual',recipientMode:'individual',recipientScope:{contactIds:['p0']}});
 click('[data-share-next]');assert.equal(q('[data-directory-source]'),null);click('[data-add-scope]');assert.equal(q('[data-phone]').value,people[0].phone);
 input('[data-phone]',people[0].phone+'\n'+people[1].phone);click('[data-share-next]');q('[data-consent]').checked=true;click('[data-channel="whatsapp"]');
 assert.equal(links.length,3);assert.match(q('[data-status]').textContent,/individual/);
 click('[data-share-prev]');input('[data-phone]',people[0].phone);click('[data-share-next]');q('[data-consent]').checked=true;
 await q('[data-wa-test]').onclick();assert.equal(requests.length,1);assert.equal(requests[0][1],people[0].phone.slice(1));assert.match(q('[data-status]').textContent,/Meta aceptó/);
 console.log('P4: 65+ destinatarios, grupos, campos Excel, CCO en lotes, consentimiento, tutor individual y prueba Meta simulada OK');
 // P5A: compartir manual permanece; la revisión directa no envía nada.
 click('[data-close]');const directCalls=[];
 w.acShareEmailDirectRequest=async payload=>{
  directCalls.push(arr(payload));
  if(payload.mode==='preview')return {ok:true,configured:true,recipient_count:payload.recipient_emails.length,manual_count:0,confirmation_digest:'a'.repeat(64)};
  if(payload.scheduled_for&&!payload.offset)return {ok:true,status:'processing',recipient_count:2,next_offset:1,accepted_count:1};
  return {ok:true,status:payload.scheduled_for?'scheduled':'sent',accepted_count:payload.recipient_emails.length};
 };
 w.acShareOpen({title:'Recurso',body:'Enlace de prueba'});
 click('[data-share-next]');input('[data-email]',people[0].email+'\n'+people[1].email);
 click('[data-share-next]');assert.equal(q('[data-direct-send]').disabled,true);
 await q('[data-direct-preview]').onclick();assert.equal(directCalls.length,0);
 q('[data-consent]').checked=true;await q('[data-direct-preview]').onclick();
 assert.equal(directCalls.length,1);assert.equal(directCalls[0].mode,'preview');assert.equal(q('[data-direct-send]').disabled,false);
 click('[data-share-prev]');input('[data-email]',people[0].email+'\n'+people[2].email);click('[data-share-next]');
 assert.equal(q('[data-direct-send]').disabled,true);q('[data-consent]').checked=true;await q('[data-direct-preview]').onclick();
 w.confirm=()=>false;await q('[data-direct-send]').onclick();assert.equal(directCalls.length,2);
 w.confirm=()=>true;await q('[data-direct-send]').onclick();assert.equal(directCalls.length,3);
 assert.equal(directCalls[2].mode,'send');assert.equal(directCalls[2].consent_attested,true);assert.match(q('[data-direct-status]').textContent,/Aceptado por Resend/);
 await q('[data-direct-send]').onclick();assert.equal(directCalls.length,3);assert.equal(q('[data-direct-send]').disabled,true);
 click('[data-close]');w.acShareOpen({title:'Programar',body:'Contenido'});
 click('[data-share-next]');input('[data-email]',people[0].email+'\n'+people[1].email);click('[data-share-next]');q('[data-consent]').checked=true;
 q('[data-direct-mode]').value='scheduled';q('[data-direct-mode]').onchange();
 const date=new Date(Date.now()+3600000),local=new Date(date.getTime()-date.getTimezoneOffset()*60000).toISOString().slice(0,16);
 q('[data-direct-when]').value=local;q('[data-direct-when]').oninput();await q('[data-direct-preview]').onclick();assert.ok(directCalls.at(-1).scheduled_for);
 await q('[data-direct-send]').onclick();assert.equal(directCalls.at(-1).offset,1);assert.equal(directCalls.at(-1).request_key,directCalls.at(-2).request_key);assert.match(q('[data-direct-status]').textContent,/Programado por Resend/);
 console.log('P5A DOM: consentimiento, revisión invalidada al cambiar contactos, cancelación, envío único, programación y continuación simuladas.');
 // P5B: the production controls are separate from Meta's existing test route.
 click('[data-close]');const waCalls=[];let configured=false,active=0;
 w.acShareWhatsAppDirectRequest=async payload=>{
  waCalls.push(arr(payload));
  if(payload.action==='status')return {ok:true,configured,note:configured?'Conexión verificada':'Falta número de producción'};
  if(payload.action==='consent'){active=payload.phones.length;return {ok:true,recorded:active};}
  if(payload.action==='revoke'){active=0;return {ok:true,revoked:payload.phones.length};}
  if(payload.action==='preview')return {ok:true,configured,count:payload.phones.length,consented:active,missing:payload.phones.length-active,dailyLimit:100,digest:'b'.repeat(64),template:'Recurso {{1}} · {{2}}',note:'Falta número de producción'};
  if(payload.action==='history')return {ok:true,batches:[{title:'Recurso',due_at:new Date().toISOString(),recipient_count:2,states:{queued:2}}]};
  return {ok:true,status:payload.scheduledFor?'scheduled':'queued',count:payload.phones.length};
 };
 w.acShareOpen({title:'Recurso',body:'Accede en https://app.hacerlofc.com/recurso.html#fixture'});
 click('[data-share-next]');input('[data-phone]',people[0].phone+'\n'+people[1].phone);click('[data-share-next]');
 assert.equal(q('[data-wa-url]').value,'https://app.hacerlofc.com/recurso.html#fixture');assert.equal(q('[data-wa-send]').disabled,true);
 await q('[data-wa-status]').onclick();assert.match(q('[data-wa-status-text]').textContent,/Falta número/);
 q('[data-consent]').checked=true;await q('[data-wa-review]').onclick();assert.equal(q('[data-wa-send]').disabled,true);
 configured=true;await q('[data-wa-review]').onclick();assert.match(q('[data-wa-review-text]').textContent,/autorizados/);assert.equal(q('[data-wa-send]').disabled,true);
 q('[data-wa-evidence]').value='Registro de consentimiento ficticio';await q('[data-wa-consent]').onclick();assert.equal(active,0);
 q('[data-wa-optin]').checked=true;await q('[data-wa-consent]').onclick();assert.equal(active,2);assert.equal(q('[data-wa-send]').disabled,true);
 await q('[data-wa-review]').onclick();assert.equal(q('[data-wa-send]').disabled,false);
 q('[data-wa-mode]').value='scheduled';q('[data-wa-mode]').onchange();assert.equal(q('[data-wa-send]').disabled,true);
 q('[data-wa-when]').value=local;q('[data-wa-when]').oninput();await q('[data-wa-review]').onclick();assert.equal(q('[data-wa-send]').disabled,false);
 w.confirm=()=>false;await q('[data-wa-send]').onclick();assert.equal(waCalls.filter(x=>x.action==='enqueue').length,0);
 w.confirm=()=>true;await q('[data-wa-send]').onclick();assert.equal(waCalls.filter(x=>x.action==='enqueue').length,1);assert.match(q('[data-wa-review-text]').textContent,/Programación registrada/);
 await q('[data-wa-send]').onclick();assert.equal(waCalls.filter(x=>x.action==='enqueue').length,1);
 await q('[data-wa-history]').onclick();assert.match(q('[data-wa-history-list]').textContent,/2 en cola/);
 console.log('P5B DOM: producción bloqueada, opt-in explícito, estado, programación, cancelación, cola y seguimiento simulado.');


})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>w.close());
