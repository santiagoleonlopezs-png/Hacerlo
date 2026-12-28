const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const core=fs.readFileSync('src/modules/implementacion/laboratorio-adaptativo.js','utf8'),links=fs.readFileSync('src/modules/implementacion/practica-enlaces.js','utf8');
const box={safe:s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),cloudUserId:'user'};
vm.createContext(box);vm.runInContext(core+'\n'+links,box);
const x={id:'initiative-1'},s=box.labAdaptiveGet(x);s.scenario={title:'Práctica',role:'Colega',situation:'Ayuda',opening:'Hola',criteria:['Uno','Dos'],techniques:[]};
const state=box.hlaLinksGet(x);
state.links=[{id:'l1',title:'<script>test</script>',mode:'voice',active:true,attempts:1,maxAttempts:25,expiresAt:'2099-01-01',url:'https://app.hacerlofc.com/practicar.html#abc'}];
state.attempts=[{link_id:'l1',status:'completed',participant:'<img src=x>',finished_at:'2026-12-21',responses:2,answers:[{prompt:'Duda de prueba',answer:'Mi respuesta individual'}],evaluation:{score:50,assessments:[{criterion:'Uno',score:2,feedback:'Bien'}]}},{link_id:'otro',status:'completed',participant:'NO-FUGA',evaluation:{score:100}}];
const html=box.hlaLinksRender(x,s);assert.match(html,/Generar enlace de práctica/);assert.match(html,/código obligatorio/);assert.match(html,/1 finalizadas/);assert.match(html,/50\/100/);assert.match(html,/Mi respuesta individual/);assert.doesNotMatch(html,/<script>|<img src=x>|NO-FUGA/);
assert.equal(box.hlaLinksGet({id:'initiative-2'}).links.length,0);
const page=fs.readFileSync('practicar.html','utf8');assert.match(page,/no-referrer/);assert.doesNotMatch(page,/src\/core\/app.js|service_role/);
const sql=fs.readFileSync('supabase/schema/practice_links.sql','utf8');
assert.match(sql,/revoke all on public.hla_links, public.hla_attempts from public,anon,authenticated/);assert.match(sql,/for update/);assert.match(sql,/not ticket_used/);assert.match(sql,/requests>=15/);assert.match(sql,/history='\[\]'/);
const edge=fs.readFileSync('supabase/functions/hacerlo-practice/index.ts','utf8');assert.match(edge,/can_edit_org/);assert.match(edge,/hla_claim/);assert.match(edge,/hla_finish/);
console.log('Enlaces preparados: gestión aislada, resultados escapados, vista independiente y contratos de acceso/cuotas.');

s.loginRequired=true;assert.match(box.renderAdaptiveLabPanel(x),/Requiere iniciar sesión/);assert.match(box.hlaLinksRender(x,s),/Inicio de sesión requerido/);assert.match(sql,/participant_user_id is distinct from p_user_id/);assert.match(sql,/answers=a.answers/);assert.match(edge,/participantUser/);assert.match(edge,/userId!==rows\[0\].participant_user_id/);

const migration=fs.readFileSync('supabase/migrations/20261228040500_practice_roles_starter.sql','utf8');
assert.match(migration,/create or replace function public.hla_start/);
assert.match(migration,/l.scenario->>'starter'='participant' then '\[\]'::jsonb/);
assert.match(migration,/a.responses=0 and jsonb_array_length\(a.history\)=0/);
assert.match(migration,/participantRole/);
assert.match(edge,/adaptiveEmotion/);
assert.match(edge,/weights/);
const publicUI=fs.readFileSync('src/modules/implementacion/practica-publica.js','utf8');
assert.match(publicUI,/labAdaptiveInitialHistory\(r.scenario\)/);
console.log('Enlaces públicos: contrato de roles, pesos y quién inicia OK.');
