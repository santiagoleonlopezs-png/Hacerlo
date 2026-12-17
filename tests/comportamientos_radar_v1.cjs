/* HACERLO · Mapa radial dinámico de desarrollo conductual. */
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const code=fs.readFileSync('src/modules/implementacion/operaciones.js','utf8');
const initiative={id:'test',behaviors:[],audiences:[],indicators:[]};
const ctx={console,Date,current:()=>initiative,save(){},render(){},
 document:{getElementById:()=>null,querySelectorAll:()=>[]},
 safe:v=>String(v??'').replace(/[&<>"']/g,s=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[s]))};
vm.createContext(ctx);vm.runInContext(code,ctx);
for(const v of [undefined,null,'',false,[],0,-1,11,3.5,'invalid'])assert.equal(ctx.behaviorDevelopmentValue(v),null);
for(let n=1;n<=10;n++){assert.equal(ctx.behaviorDevelopmentValue(n),n);assert.equal(ctx.behaviorDevelopmentValue(String(n)),n);}
const make=n=>Array.from({length:n},(_,i)=>({b:{id:'b'+i,name:'Conducta '+i,developmentLevel:i%10+1},i,ref:'b'+i}));
for(const n of [1,2,3,8,9,15,30]){
 const visible=make(n),rows=ctx.behaviorRadarLayout(visible);
 assert.equal(rows.length,n);
 assert.ok(rows.every(r=>Number.isFinite(r.x)&&Number.isFinite(r.y)));
 assert.ok(rows.every(r=>Math.abs(Math.hypot(r.x-210,r.y-210)-17.6*r.level)<1e-6));
 const html=ctx.behaviorRadarHTML(visible,visible[0]);
 assert.equal((html.match(/class="behavior-radar-point/g)||[]).length,n);
 assert.equal((html.match(/class="behavior-radar-axis/g)||[]).length,n);
 assert.equal(html.includes('behavior-radar-shape'),n>=3);
 assert.equal(html.includes('behavior-radar-segment'),n===2);
}
// Etiquetas de dos palabras con conectores y posicionamiento sin solapamiento.
assert.equal(ctx.behaviorRadarShortLabel('Dominio del módulo de gestión'),'Dominio del módulo');
assert.equal(ctx.behaviorRadarShortLabel('Vinculación y gestión de solicitudes'),'Vinculación y gestión');
assert.equal(ctx.behaviorRadarShortLabel('Aplicar prácticas en el equipo'),'Aplicar prácticas');
assert.equal(ctx.behaviorRadarShortLabel('Uso de la plataforma'),'Uso de plataforma');
assert.equal(ctx.behaviorRadarShortLabel('  Aprender   nuevas prácticas '),'Aprender nuevas');
const labelsNames=['Dominio del módulo','Vinculación y gestión','Registro de solicitudes','Aplicación de herramientas','Compartir buenas prácticas','Participación en espacios','Acompañamiento a equipos','Gestión de indicadores','Seguimiento y aprendizaje'];
for(const n of [1,8,9,15,30]){
 const dense=make(n);
 dense.forEach((r,i)=>{r.b.name=labelsNames[i%labelsNames.length];r.b.developmentLevel=n===1?null:1;});
 const denseRows=ctx.behaviorRadarLayout(dense),labels=ctx.behaviorRadarLabelLayout(denseRows);
 assert.equal(labels.length,n,'También se identifican todos los puntos próximos al centro');
 for(const {row,box,text} of labels){
  assert.ok(text.length>0);
  assert.ok(box.x>=4&&box.y>=4&&box.x+box.width<=416&&box.y+box.height<=416);
  assert.ok(denseRows.every(r=>!(r.x>=box.x-7&&r.x<=box.x+box.width+7&&r.y>=box.y-7&&r.y<=box.y+box.height+7)),'El texto no tapa puntos');
 }
 for(let i=0;i<labels.length;i++)for(let j=i+1;j<labels.length;j++){
  const a=labels[i].box,b=labels[j].box;
  assert.ok(a.x+a.width<=b.x||b.x+b.width<=a.x||a.y+a.height<=b.y||b.y+b.height<=a.y,'Etiquetas sin superposición');
 }
 const rendered=ctx.behaviorRadarHTML(dense,null);
 assert.equal((rendered.match(/class="behavior-radar-label"/g)||[]).length,n);
 assert.match(rendered,/Dominio del módulo/);
 assert.match(rendered,/behaviorRadarLabelEvent/);
}
const mixed=make(5);delete mixed[1].b.developmentLevel;delete mixed[3].b.developmentLevel;
const rows=ctx.behaviorRadarLayout(mixed),shape=ctx.behaviorRadarShape(rows),html=ctx.behaviorRadarHTML(mixed,mixed[0]);
assert.equal(rows[1].level,null);
assert.ok(Math.abs(Math.hypot(rows[1].x-210,rows[1].y-210)-192)<1e-6);
assert.doesNotMatch(shape,/<polygon/);assert.equal((shape.match(/polyline/g)||[]).length,1);
assert.match(html,/Sin valorar \(fuera de escala\)/);assert.match(html,/3 de 5 valorados/);
assert.match(ctx.behaviorRadarHTML([],null),/No hay comportamientos/);
mixed[0].b.name='<script>alert(1)</script>';mixed[0].b.description='Detalle completo & contexto';
const escaped=ctx.behaviorRadarHTML(mixed,null);
assert.doesNotMatch(escaped,/<script>/);assert.match(escaped,/&lt;script&gt;/);assert.match(escaped,/Detalle completo &amp; contexto/);
assert.match(escaped,/onpointerenter=/);assert.match(escaped,/onfocus=/);assert.match(escaped,/behaviorRadarActivate/);
assert.match(ctx.behaviorDevelopmentField({developmentLevel:7}),/value="7" selected/);
assert.match(ctx.behaviorDevelopmentField({}),/value="" selected/);
assert.match(code,/b\.developmentLevel=behaviorDevelopmentValue\(fd\.get\('developmentLevel'\)\)/);
assert.match(code,/z\.developmentLevel=behaviorDevelopmentValue\(fd\.get\('developmentLevel'\)\)/);
assert.match(fs.readFileSync('index.html','utf8'),/operaciones\.js\?v=2\.28\.1/);
// Simular la interacción real de vista previa, cierre y actualización del nivel.
const previewed=make(1)[0].b;
previewed.description='Descripción íntegra';
previewed.scope='all';
initiative.behaviors=[previewed];initiative.indicators=[{name:'Indicador',behaviorIds:[previewed.id]}];
const fields={'[data-radar-level]':{},'[data-radar-name]':{},'[data-radar-description]':{}};
const tooltip={hidden:true,style:{setProperty(){}},querySelector:k=>fields[k],getBoundingClientRect:()=>({width:170,height:80})};
const classes=new Set(),classList={add:v=>classes.add(v),remove:v=>classes.delete(v)};
const stage={querySelector:()=>tooltip,querySelectorAll:()=>[dot],getBoundingClientRect:()=>({left:0,top:0,width:420,height:420})};
const dot={dataset:{ref:previewed.id,pointer:'touch'},classList,style:{getPropertyValue:()=>''},closest:()=>stage,getBoundingClientRect:()=>({left:190,top:160,width:30,height:30})};
ctx.document.getElementById=id=>id==='behavior-radar-tooltip'?tooltip:null;
ctx.document.querySelectorAll=selector=>selector.includes('is-preview')?[dot]:[];
ctx.behaviorRadarPreview(dot);
assert.equal(tooltip.hidden,false);assert.equal(fields['[data-radar-name]'].textContent,previewed.name);
assert.equal(fields['[data-radar-description]'].textContent,'Descripción íntegra');
assert.equal(fields['[data-radar-level]'].textContent,'Nivel 1/10');assert.ok(classes.has('is-preview'));
ctx.behaviorRadarHide();assert.equal(tooltip.hidden,true);assert.ok(!classes.has('is-preview'));
let selected=null;ctx.behaviorExploreSelect=ref=>{selected=ref;};
ctx.behaviorRadarActivate({detail:1},dot);
assert.equal(tooltip.hidden,false);assert.equal(selected,null);
ctx.behaviorRadarActivate({detail:1},dot);
assert.equal(tooltip.hidden,true);assert.equal(selected,previewed.id);
ctx.FormData=class {
 get(k){return {name:'Conducta revisada',description:'Contexto',developmentLevel:'8',scope:'all'}[k]??null;}
 getAll(k){return k==='existingIndicators'?['0']:[];}
};
let saves=0;ctx.save=()=>saves++;
ctx.saveBehaviorEdit({preventDefault(){},target:{}},0);
assert.equal(previewed.developmentLevel,8);assert.equal(previewed.name,'Conducta revisada');
assert.equal(initiative.indicators[0].behaviorIds.join(','),previewed.id);
assert.equal(saves,1);
console.log('Radar OK: cantidades variables, niveles, valores ausentes, conexiones, accesibilidad y campos.');
