const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const read=p=>fs.readFileSync(p,'utf8'),base='src/modules/implementacion/';
let x={id:'one',audiences:[{id:5,name:'Equipo <x>'}],actions:[]},renders=0;
const studio={routesOpen:true};
const ctx=vm.createContext({csKey:v=>v.id,csGet:()=>studio,csRefresh:()=>renders++,current:()=>x,csCanChange:()=>true,csCloseSimulation(){},csStopMedia(){},csRows:()=>[],labAdaptiveTopics:()=>['Creación de Nexo','<unsafe>'],confirm:()=>true,console});
vm.runInContext(read(base+'rutas-aprendizaje.js'),ctx);
ctx.lrEdit(-1);assert.equal(ctx.lrGet(x).draft.steps.length,0);ctx.lrAdd();ctx.lrChange('title','Ruta <script>');ctx.lrChange('topic','Creación de Nexo');ctx.lrAdd();ctx.lrStepChange(1,'kind','quiz');ctx.lrStepChange(1,'title','Pregunta');ctx.lrStepChange(1,'body','¿Qué haces?');ctx.lrOption(1,1,'Correcta');ctx.lrStepChange(1,'feedback','Repasa el proceso');
let html=ctx.lrRender(x);assert.match(html,/Creación de Nexo/);assert.match(html,/Ruta &lt;script&gt;/);assert.doesNotMatch(html,/Ruta <script>/);assert.match(html,/Con cuenta de HACERLO/);assert.match(html,/WhatsApp · prueba desde Compartir/);assert.match(html,/Respuesta correcta/);assert.match(html,/Equipo &lt;x&gt;/);
assert.equal(ctx.lrGet(x).draft.steps.length,2);ctx.lrMove(1,-1);assert.equal(ctx.lrGet(x).draft.steps[0].kind,'quiz');
x={id:'two',audiences:[]};assert.equal(ctx.lrGet(x).draft,null);assert.doesNotMatch(ctx.lrRender(x),/Ruta &lt;script&gt;/);
const sql=read('supabase/schema/learning_routes.sql'),edge=read('supabase/functions/hacerlo-learning-routes/index.ts'),pub=read(base+'ruta-publica.js');
assert.match(sql,/enable row level security/g);assert.match(sql,/revoke all on public.hlr_routes,public.hlr_enrollments from public,anon,authenticated/);assert.match(sql,/s-'correctIndex'-'feedback'/);assert.match(sql,/p_step<>e.next_step/);assert.match(sql,/e.last_request=p_request/);assert.match(sql,/new_points\*100>=max_points/);assert.match(edge,/can_edit_org/);assert.match(edge,/is_anonymous===true/);assert.match(edge,/status=eq.draft/);assert.match(pub,/routePending/);assert.match(pub,/answers|points/);assert.match(pub,/window.print/);assert.match(read('index.html'),/rutas-aprendizaje.js/);assert.match(read('ruta.html'),/ruta-publica.js/);
console.log('Rutas: diseño, temas, escape, aislamiento de iniciativa, identidad, progreso y constancia.');

