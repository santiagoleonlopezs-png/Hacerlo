const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('src/core/app.js','utf8');
const html=fs.readFileSync('index.html','utf8');
function element(){return {textContent:'',value:'',style:{},disabled:false,attributes:{},classList:{add(){},remove(){},toggle(){}},setAttribute(k,v){this.attributes[k]=v},getAttribute(k){return this.attributes[k]},focus(){this.focused=true},addEventListener(k,fn){this[k]=fn}}}
const elements=Object.fromEntries(['login-form','login-msg','login-email','login-password','recovery-form','recovery-msg','new-password','confirm-password','auth-gate','nav','nav-toggle'].map(id=>[id,element()]));
for(const id of ['login-form','recovery-form']){
 const markup=html.match(new RegExp('<form id="'+id+'"[\\s\\S]*?</form>'))[0];
 const buttons=[...markup.matchAll(/<button([^>]*)>/g)].map(match=>Object.assign(element(),{submit:/type="submit"/.test(match[1])}));
 const heading=element(),paragraph=element();
 elements[id].querySelector=selector=>selector==='h2'?heading:selector==='p'?paragraph:buttons.find(button=>button.submit)||null;
 elements[id].querySelectorAll=()=>buttons;
 elements[id].buttons=buttons;
}
let ready,loginCalls=0,settleLogin;
const context={console,URL,URLSearchParams,location:{href:'https://example.test/',hash:'',search:''},
 document:{addEventListener(name,fn){if(name==='DOMContentLoaded')ready=fn}},
 $:id=>elements[id],HACERLO_INITIAL_AUTH_FLOW:'',setCloudStatus(){},loadCloud:async()=>{},
 sb:{auth:{getSession:async()=>({data:{session:null}}),onAuthStateChange(){},
 signInWithPassword(){loginCalls++;return new Promise(resolve=>settleLogin=resolve)}}}};
vm.createContext(context);
vm.runInContext(source.slice(source.indexOf('let recoveryMode='),source.indexOf('async function logoutHacerlo')),context);
context.showRecoveryForm('recovery');
assert.equal(elements['recovery-form'].buttons[0].textContent,'Guardar nueva contraseña');
context.showRecoveryForm('invite');
assert.equal(elements['recovery-form'].buttons[0].textContent,'Crear contraseña y activar acceso');
ready();
const navStart=source.indexOf('const HACERLO_NAV_GROUPS='),navEnd=source.indexOf('function choose(id)',navStart);
Object.assign(context,{phase:0,page:'Inicio',phases:[['R','Resultados'],['D','Diseño'],['A','Análisis'],['I','Implementación'],['M','Medición']],render(){},safe:String});
const storage=new Map();
Object.assign(context,{cloudReady:false,cloudUserId:'user-a',cloudOrgId:'org-a',db:{initiatives:[{id:1,_cloudId:'row-a'},{id:2,_cloudId:'row-b'}],selected:2},
 sessionStorage:{setItem(k,v){storage.set(k,v)},getItem(k){return storage.get(k)??null}},current(){return context.db.initiatives.find(i=>i.id===context.db.selected)}});
vm.runInContext(source.slice(source.indexOf('function workspacePositionKey()'),source.indexOf('async function loadCloud(userId)')),context);
vm.runInContext(source.slice(navStart,navEnd),context);
context.toggleNavStep(0);
assert.equal(vm.runInContext('expandedNavStep',context),0);
context.toggleNavStep(0);
assert.equal(vm.runInContext('expandedNavStep',context),null);
context.toggleNavStep(0);context.toggleNavStep(1);
assert.equal(vm.runInContext('expandedNavStep',context),1);
const sidebar={classList:{toggle(name,open){this.open=open}}};
elements.nav.closest=()=>sidebar;
context.toggleMobileNav();assert.equal(elements['nav-toggle'].getAttribute('aria-expanded'),'true');
context.go('Inicio');assert.equal(elements['nav-toggle'].getAttribute('aria-expanded'),'false');
assert.equal(sidebar.classList.open,false);assert.equal(elements['nav-toggle'].focused,true);
context.sb.rpc=async()=>({error:null});
context.cloudReady=true;context.go('Grafo de adopción');
context.db.selected=1;context.page='Inicio';context.restoreWorkspacePosition();
assert.equal(context.db.selected,2,'Restaurar la segunda iniciativa');

assert.equal(context.page,'Grafo de adopción');assert.equal(context.phase,2);
let presentationOpen=false;
context.planExecSetPanelOpen=(item,open)=>{assert.equal(item._cloudId,'row-b');presentationOpen=open;};
context.planExecPanelIsOpen=()=>presentationOpen;
context.go('Intervenciones');
assert.equal(context.page,'Intervenciones');
let implementationNav=elements.nav.innerHTML.match(/<section data-stage="3"[\s\S]*?<\/section>/)[0];
assert.match(implementationNav,/nav nav-child active" onclick="go\('Intervenciones'\)"[^>]*>[\s\S]*?<span>Plan de cambio<\/span>/);
assert.doesNotMatch(implementationNav,/onclick="go\('Plan de cambio'\)"|<span>Intervenciones<\/span>/);
assert.equal((implementationNav.match(/class="nav nav-child/g)||[]).length,3);
context.go('Plan de cambio'); // Acceso anterior a la presentación.
assert.equal(context.page,'Intervenciones');assert.equal(presentationOpen,true);
presentationOpen=false;context.restoreWorkspacePosition();
assert.equal(context.page,'Intervenciones');assert.equal(presentationOpen,true,'Restaura la nueva pestaña abierta');
const older=JSON.parse(context.sessionStorage.getItem(context.workspacePositionKey()));
older.page='Plan de cambio';delete older.planPresentationOpen;
context.sessionStorage.setItem(context.workspacePositionKey(),JSON.stringify(older));
presentationOpen=false;context.restoreWorkspacePosition();
assert.equal(context.page,'Intervenciones');assert.equal(presentationOpen,true,'Migración de la ubicación anterior');
context.go('Grafo de adopción');

context.db.initiatives.reverse();context.db.initiatives[0].id=22;context.restoreWorkspacePosition();
assert.equal(context.db.selected,22,'Conservar identidad de la fila en la nube');
context.cloudUserId='user-b';context.restoreWorkspacePosition();assert.equal(context.page,'Inicio','Separar usuarios');
context.cloudUserId='user-a';context.cloudOrgId='org-b';context.restoreWorkspacePosition();assert.equal(context.page,'Inicio','Separar organizaciones');
context.cloudOrgId='org-a';context.db.initiatives=context.db.initiatives.filter(i=>i._cloudId!=='row-b');
context.restoreWorkspacePosition();assert.equal(context.page,'Iniciativas');assert.equal(context.db.selected,null,'No abrir otro proyecto si desaparece el guardado');
(async()=>{
 const event={preventDefault(){},target:elements['login-form']};
 const pending=elements['login-form'].submit(event);
 await elements['login-form'].submit(event);
 assert.equal(loginCalls,1,'Ignora un segundo envío mientras el primero está pendiente');
 assert.ok(elements['login-form'].buttons.every(b=>b.disabled));
 settleLogin({error:{message:'Credenciales no válidas'}});await pending;
 assert.equal(elements['login-msg'].textContent,'Credenciales no válidas');
 assert.ok(elements['login-form'].buttons.every(b=>!b.disabled));
 context.sb.auth.signInWithPassword=async()=>{throw Error('network')};
 await elements['login-form'].submit(event);
 assert.match(elements['login-msg'].textContent,/Revisa tu conexión/);
 assert.equal(elements['login-form'].attributes['aria-busy'],'false');
 assert.ok(elements['login-form'].buttons.every(b=>!b.disabled));
 context.sb.auth.signInWithPassword=async()=>({error:null});
 await elements['login-form'].submit(event);
 assert.equal(elements['auth-gate'].style.display,'none');
 console.log('Acceso y navegación OK: recuperación, invitación, envíos simultáneos, errores y menú.');
})().catch(error=>{console.error(error);process.exitCode=1});
