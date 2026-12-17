/* Identidad azul petróleo y reducción de redundancias sin perder rutas ni datos. */
const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm');
const read=p=>fs.readFileSync(p,'utf8');
const index=read('index.html'),css=read('assets/css/identidad-hacerlo.css'),base=read('assets/css/app.css');
assert.ok(index.lastIndexOf('assets/css/identidad-hacerlo.css')>index.lastIndexOf('assets/css/disenos-activacion.css'),'La paleta se carga después de los estilos de módulos');
for(const [key,hex] of [['canvas','#071C26'],['surface','#102D39'],['accent','#42D6C5'],['text','#EAF4F6'],['muted','#A9C0CB']])assert.match(css,new RegExp('--hp-'+key+': '+hex));
assert.match(base,/var\(--hp-surface,#092136\)/,'Los estilos compartidos conservan un respaldo sin cargar la nueva paleta');
if(fs.existsSync('responder.html'))assert.doesNotMatch(read('responder.html'),/identidad-hacerlo/,'La encuesta pública conserva su diseño');
const ctx={safe:s=>String(s??'').replaceAll('<','&lt;')};
vm.createContext(ctx);vm.runInContext(read('src/core/experiencia-ui.js'),ctx);
const h=ctx.hcxHero('Diseño de comportamientos',{name:'Piloto <A>',scope:'outside'},'Texto promocional','RDAIM · DISEÑO','◎');
for(const label of ['Diseño de comportamientos','Piloto &lt;A>','Outside','RDAIM · DISEÑO'])assert.ok(h.includes(label));
assert.doesNotMatch(h,/Texto promocional|hcx-hero-orbit/);
assert.match(read('src/core/centro-inteligencia.js'),/ciRunningTodayPanel\(\)/);
assert.doesNotMatch(read('src/core/centro-inteligencia.js'),/class="ci-next"/,'Los accesos duplicados de RDAIM ya no ocupan una sección');
assert.match(css,/\.pf-layout\.pf-compact\{grid-template-columns:minmax\(0,1fr\)\}/);
assert.match(css,/\.pf-create:not\(\.is-open\)\{display:none\}/);
assert.match(read('src/core/iniciativas-home.js'),/onclick="pfToggleCreate\(true\)"/);
assert.match(read('src/modules/diseno/audiencias-home.js'),/ae-archipelago/);
assert.match(read('src/modules/implementacion/operaciones.js'),/behavior-radar/);
assert.match(read('src/modules/analisis/grafos.js'),/graphWorkspaceOpen\('connect'\)/);
assert.match(read('src/modules/implementacion/centro-activacion.js'),/cacRefreshDeliveryHistory\(\)/);
console.log('Identidad visual OK: paleta, respaldo en otros sitios, cabeceras compactas y herramientas conservadas.');

/* La personalidad vuelve como señal de reconocimiento en lugar de más banners. */
const modules=[
 ['Resultado global','results'],['Comportamiento objetivo','results'],['Diagnóstico','results'],['Indicadores','results'],['Encuestas y experiencias','results'],
 ['Gestión de audiencias','design'],['Diseño de comportamientos','design'],['Diseño comunicacional','design'],['Diseño del aprendizaje','design'],
 ['Grafo de adopción','analysis'],['Pensamiento sistémico','analysis'],['Simulación de agentes','analysis'],['Inteligencia integrada','analysis'],
 ['Intervenciones','implementation'],['Gestionar intervenciones','implementation'],['Plan de cambio','implementation'],['Centro de Activación Conductual','implementation'],['Laboratorio','implementation'],
 ['Medición y aprendizaje','measurement'],['Inicio','brand'],['Centro de iniciativas','brand']
];
for(const [name,tone] of modules){
 const mark=ctx.hcxModuleMark(name);
 assert.match(mark,new RegExp('hcx-tone-'+tone));
 assert.match(mark,/aria-hidden="true".*<svg aria-hidden="true" focusable="false"/);
 assert.doesNotMatch(mark,/button|onclick|orbit/);
}
assert.notEqual(ctx.hcxModuleIcon('Gestión de audiencias'),ctx.hcxModuleIcon('Grafo de adopción'),'Iconos de personas y red son diferentes');
assert.notEqual(ctx.hcxModuleIcon('Diseño de comportamientos'),ctx.hcxModuleIcon('Diseño del aprendizaje'));
assert.match(ctx.hcxModuleIcon('módulo futuro','<img>'),/^&lt;img>/);
assert.match(h,/class="hcx-hero hcx-module-heading"><span class="hcx-module-mark hcx-tone-design"/);
assert.match(css,/\.hcx-module-mark\{[\s\S]*?width:44px;height:44px/);
for(const path of ['src/core/iniciativas-home.js','src/core/centro-inteligencia.js','src/modules/analisis/pensamiento-hub.js','src/modules/analisis/sistemico-lienzo.js','src/modules/analisis/agentes-experiencia.js','src/modules/implementacion/laboratorio.js','src/modules/encuestas/encuestas.js']){
 assert.match(read(path),/hcxModuleMark/);
 assert.match(index,new RegExp(path.replaceAll('.','\\.')+'\\?[^"]+visual=2'));
}
assert.match(read('src/core/app.js'),/hcxModuleIcon\(n,icon\)/);
assert.match(css,/\.nav-symbol svg\{width:17px;height:17px/);
assert.match(css,/max-width:1160px/);
console.log('Iconografía mínima OK: formas, tonos RDAIM, navegación, cabeceras especiales y versiones de caché.');
