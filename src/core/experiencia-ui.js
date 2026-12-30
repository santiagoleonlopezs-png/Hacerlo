/* HACERLO V2 — Lenguaje visual unificado.
   Renderiza solamente HTML; no modifica datos, estado ni navegación. */
/* Iconografía de trabajo: una silueta por herramienta y un tono por etapa.
   Los iconos son decorativos; las etiquetas y acciones siguen siendo texto. */
const HCX_MODULE_ICONS={
 home:'<path d="M3 10 12 3l9 7v11h-6v-7H9v7H3z"/>',
 portfolio:'<rect x="3" y="5" width="18" height="15" rx="2"/><path d="M8 5V3h8v2M3 11h18M10 11v3h4v-3"/>',
 target:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
 behavior:'<path d="M3 17 8 12l4 3 8-10M15 5h5v5"/><circle cx="3" cy="17" r="1.7"/><circle cx="8" cy="12" r="1.7"/><circle cx="12" cy="15" r="1.7"/>',
 radar:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><path d="M12 3v18M3 12h18M12 5l6 7-6 5-7-5z"/>',
 search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5M7 11h2l2-3 2 4h2"/>',
 chart:'<path d="M3 3v18h18M8 17v-5M13 17V8M18 17v-9"/>',
 users:'<circle cx="9" cy="7" r="3"/><path d="M2 20v-2a7 7 0 0 1 14 0v2M16 4a3 3 0 0 1 0 6m3 3a5 5 0 0 1 3 5v2"/>',
 message:'<path d="M4 4h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H9l-5 4v-4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM7 9h10M7 13h6"/>',
 learning:'<path d="M12 6c-3-2-6-3-10-2v14c4-1 7 0 10 2 3-2 6-3 10-2V4c-4-1-7 0-10 2zm0 0v14M5 8l4 1m6 0 4-1"/>',
 graph:'<path d="m6 5 12 4M6 5l3 14m9-10-9 10"/><circle cx="6" cy="5" r="3"/><circle cx="18" cy="9" r="3"/><circle cx="9" cy="19" r="3"/>',
 loop:'<path d="M20 10a8 8 0 0 0-13-5L4 8m0-5v5h5M4 14a8 8 0 0 0 13 5l3-3m0 5v-5h-5"/>',
 agents:'<circle cx="5" cy="6" r="2"/><circle cx="19" cy="6" r="2"/><circle cx="12" cy="17" r="2"/><path d="M7 6h10M6 8l5 7m7-7-5 7M3 13v-2m18 2v-2M9 21h6"/>',
 layers:'<path d="m12 2 10 5-10 5L2 7zM2 12l10 5 10-5M2 17l10 5 10-5"/>',
 checklist:'<rect x="4" y="3" width="16" height="18" rx="2"/><path d="m7 8 1 1 2-2m3 1h4m-10 5 1 1 2-2m3 1h4m-10 5 1 1 2-2m3 1h4"/>',
 route:'<circle cx="5" cy="18" r="2"/><circle cx="19" cy="6" r="2"/><path d="M7 18h9a3 3 0 0 0 0-6H8a3 3 0 0 1 0-6h9"/>',
 activation:'<path d="m13 2-9 12h7l-1 8 10-12h-7z"/>',
 practice:'<ellipse cx="12" cy="12" rx="10" ry="7.2"/><ellipse cx="12" cy="12" rx="6.5" ry="4.1"/><path d="M12 4.8v3.1M12 16.1v3.1M2 12h3.5M18.5 12H22M4.9 6.9l2.5 2.2m9.2 5.8 2.5 2.2M19.1 6.9l-2.5 2.2m-9.2 5.8-2.5 2.2M10.4 12h3.2M12 10.4v3.2"/>',
 flask:'<path d="M9 3h6m-5 0v7L4 19a1 1 0 0 0 1 2h14a1 1 0 0 0 1-2l-6-9V3M7 15h10"/><circle cx="11" cy="17.5" r=".6"/>',
 activity:'<path d="M2 12h5l3-8 4 16 3-8h5"/>'
};
const HCX_MODULE_TYPES={
 'Diseño':['radar','design'],'Análisis':['graph','analysis'],'Implementación':['activation','implementation'],'Medición':['chart','measurement'],
 'Inicio':['home','brand'],'Panorama del comportamiento':['activity','brand'],'Iniciativas':['portfolio','brand'],'Centro de iniciativas':['portfolio','brand'],
 'Resultados':['target','results'],'Resultado global':['target','results'],'Comportamiento objetivo':['behavior','results'],'Diagnóstico':['search','results'],'Indicadores':['chart','results'],'Encuestas y experiencias':['checklist','results'],
 'Gestión de audiencias':['users','design'],'Diseño de comportamientos':['radar','design'],'Diseño comunicacional':['message','design'],'Diseño del aprendizaje':['learning','design'],
 'Grafo de adopción':['graph','analysis'],'Pensamiento sistémico':['loop','analysis'],'Pensamiento Sistémico':['loop','analysis'],'Bucles del sistema':['loop','analysis'],'Capacidad Adaptativa':['activity','analysis'],'Simulación de agentes':['agents','analysis'],'Inteligencia integrada':['layers','analysis'],
 'Intervenciones':['checklist','implementation'],'Gestionar intervenciones':['checklist','implementation'],'Plan de cambio':['route','implementation'],'Centro de activación':['activation','implementation'],'Centro de Activación Conductual':['activation','implementation'],'Movilización y refuerzo':['activation','implementation'],'Simulación con IA':['message','implementation'],'Laboratorio':['practice','implementation'],'Laboratorio de Aprendizaje y Decisión':['practice','implementation'],'Arena de práctica':['practice','implementation'],'Laboratorio de exploración':['flask','analysis'],
 'Analítica':['chart','measurement'],'Medición y aprendizaje':['chart','measurement']
};
function hcxModuleIcon(title,fallback='✣'){
 const type=Object.prototype.hasOwnProperty.call(HCX_MODULE_TYPES,title)?HCX_MODULE_TYPES[title]:null;
 if(!type)return safe(fallback);
 return '<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">'+HCX_MODULE_ICONS[type[0]]+'</svg>';
}
function hcxModuleMark(title,fallback='✣'){
 const tone=Object.prototype.hasOwnProperty.call(HCX_MODULE_TYPES,title)?HCX_MODULE_TYPES[title][1]:'brand';
 return '<span class="hcx-module-mark hcx-tone-'+tone+'" aria-hidden="true">'+hcxModuleIcon(title,fallback)+'</span>';
}
function hcxHero(title,x,description='',eyebrow='HACERLO · FÁBRICA DEL COMPORTAMIENTO',symbol='✣'){
 const scope=x?.scope==='outside'?'Outside':'Inside';
 return '<header class="hcx-hero hcx-module-heading">'+hcxModuleMark(title,symbol)+
  '<div class="hcx-hero-copy"><span class="hcx-eyebrow">'+safe(eyebrow)+'</span>'+
  '<h1>'+safe(title)+'</h1>'+
  (x?'<div class="hcx-hero-meta"><span class="hcx-initiative">'+safe(x.name||'Iniciativa')+
       '</span><span class="hcx-scope">'+scope+'</span></div>':'')+
  '</div></header>';
}
function hcxFold(title,description,html,opts={}){
 const open=opts.open?' open':'';
 const count=opts.count!==undefined?' <span class="hcx-fold-count">'+opts.count+'</span>':'';
 return '<details class="hcx-fold"'+open+'><summary><span class="hcx-fold-glyph" aria-hidden="true">'+
  (opts.symbol||'◇')+'</span><span class="hcx-fold-titles"><strong>'+safe(title)+count+
  '</strong>'+(description?'<small>'+safe(description)+'</small>':'')+'</span>'+
  '<span class="hcx-fold-chevron" aria-hidden="true">⌄</span></summary>'+
  '<div class="hcx-fold-content">'+html+'</div></details>';
}
