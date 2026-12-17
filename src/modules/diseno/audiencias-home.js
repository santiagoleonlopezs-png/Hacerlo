/* HACERLO · Red de audiencias, archipiélago humano.
   Vista de presentación de la iniciativa activa; reutiliza el registro, el
   seguimiento individual, la importación y el análisis estratégico existentes. */
(function(){
 'use strict';
 if(typeof audienceManagementPage!=='function'||typeof audienceRegistration!=='function')return;
 const originalRegistration=audienceRegistration;
 const QUADRANTS=['Q1','Q2','Q3','Q4'];
 const esc=v=>safe(v??'');
 const number=n=>Number(n||0).toLocaleString('es-CO');
 const stages=()=>Object.entries(AUD_ADOPTION_STAGES);
 let ecosystemInitiative=null,ecosystemSelected=null,ecosystemScope=AUD_GENERAL_ADOPTION,ecosystemSearch='';
 audienceTab='ecosistema';

 function jump(selector){document.querySelector(selector)?.scrollIntoView({behavior:'smooth',block:'start'});}
 function audienceById(x,id){return (x.audiences||[]).find(a=>String(a.id)===String(id));}
 function declaredPopulation(a){
  if(a.kind==='Persona')return 1;
  if(a.population===null||a.population===undefined||String(a.population).trim()==='')return null;
  const n=Number(a.population);
  return Number.isSafeInteger(n)&&n>=0?n:null;
 }
 function scopeBehavior(x,scope){return (x.behaviors||[]).find(b=>String(b.id)===String(scope));}
 function behaviorAppliesToAudience(b,a){
  return !b||b.scope!=='specific'||(b.audienceIds||[]).some(id=>String(id)===String(a.id));
 }
 function zeroStages(){return Object.fromEntries(stages().map(([key])=>[key,0]));}

 // Una pertenencia por grupo; una misma persona puede estar en varios grupos.
 // No extrapolar estados de adopción a personas que no estén registradas.
 function ecosystemModel(x,scope=AUD_GENERAL_ADOPTION){
  const b=scopeBehavior(x,scope),target=b?b.id:AUD_GENERAL_ADOPTION;
  const members=new Map((x.audiences||[]).map(a=>[String(a.id),[]]));
  for(const p of x.audiencePeople||[]){
   for(const id of audPersonAudienceIds(p)){
    if(members.has(id))members.get(id).push(p);
   }
  }
  return (x.audiences||[]).map(a=>{
   const people=members.get(String(a.id))||[],declared=declaredPopulation(a);
   const applies=behaviorAppliesToAudience(b,a);
   const summary=applies?audAdoptionSummary(x,target,people):{counts:zeroStages(),total:0,notApplicable:people.length};
   const counts=summary.counts||zeroStages();
   return {id:String(a.id),a,assigned:people.length,declared,population:Math.max(declared??0,people.length),
    applies,total:summary.total,counts,evidenced:summary.total-(counts.unknown||0),
    behaviors:(x.behaviors||[]).filter(item=>behaviorAppliesToAudience(item,a))};
  });
 }
 // Escala común para la iniciativa (no cambia al buscar o cambiar valoración).
 // Cada figura agrupa hasta esa cantidad de personas de un mismo estado.
 function islandUnit(rows){
  const max=rows.reduce((n,r)=>Math.max(n,r.population),1),needed=Math.max(1,Math.ceil(max/27));
  const magnitude=10**Math.floor(Math.log10(needed));
  return ([1,2,5,10].find(n=>n*magnitude>=needed)||10)*magnitude;
 }
 function islandFigures(row,unit){
  const groups=stages().map(([key,meta])=>({key,count:row.counts[key]||0,color:meta.color}));
  groups.push({key:'notApplicable',count:Math.max(0,row.assigned-row.total),color:'#839daf'},
   {key:'unregistered',count:Math.max(0,row.population-row.assigned),color:'#aec4cc'});
  return groups.flatMap(group=>Array.from({length:Math.ceil(group.count/unit)},(_,i)=>({
   key:group.key,color:group.color,count:Math.min(unit,group.count-i*unit)
  })));
 }
 const COASTS=[
  'M32 33 C53 9 87 15 119 12 C151 8 176 12 201 29 C225 46 232 75 226 103 C223 131 203 158 173 162 C147 166 123 173 95 165 C68 160 42 169 25 144 C8 120 6 87 14 60 C18 48 22 43 32 33Z',
  'M30 28 C54 15 78 9 104 15 C135 22 149 7 177 16 C206 25 228 45 228 75 C228 100 220 117 203 139 C184 162 158 169 129 165 C100 162 83 175 55 159 C26 151 13 132 13 105 C13 80 6 58 20 40Z',
  'M28 46 C44 17 77 10 103 12 C133 14 158 11 183 22 C209 35 221 56 227 83 C234 111 218 142 191 151 C165 162 144 162 117 167 C87 173 60 162 40 151 C14 139 10 112 13 87 C15 70 17 62 28 46Z',
  'M27 31 C50 14 78 11 106 15 C137 19 159 7 183 20 C210 32 223 56 225 82 C228 112 231 136 204 151 C178 164 146 170 119 165 C89 160 65 172 42 154 C18 137 7 117 13 86 C15 63 10 48 27 31Z'
 ];
 function islandLayout(rows,allRows=rows){
  const unit=islandUnit(allRows),max=allRows.reduce((n,r)=>Math.max(n,r.population),1);
  return {unit,nodes:rows.map((row,i)=>{
   const figures=islandFigures(row,unit),cols=Math.min(8,Math.max(1,Math.ceil(Math.sqrt(figures.length*1.55))));
   return {...row,figures,cols,width:Math.round(160+100*Math.sqrt(row.population/max)),
    coast:COASTS[Math.max(0,allRows.indexOf(row))%COASTS.length],position:i%4};
  })};
 }
 // Siluetas completas para personas registradas; contorno para población sin
 // registro individual; una marca diagonal distingue las que no aplican.
 function personGlyph(key,color,count){
  const outline=key==='unregistered',excluded=key==='notApplicable';
  return '<g class="ae-person ae-person-'+key+'"'+(count==null?'':' data-person-count="'+count+'"')+'>'+
   '<circle cx="7" cy="3.5" r="2.8" fill="'+(outline?'none':color)+'" stroke="'+color+'" stroke-width="1"/>'+
   '<path d="M4.5 8 Q7 6.3 9.5 8 L12 13.5 Q12.6 15 11.2 15.5 L9.8 12.8 L9.8 22 Q9.8 23.4 8.4 23.4 L7 17.2 L5.6 23.4 Q4.2 23.4 4.2 22 L4.2 12.8 L2.8 15.5 Q1.4 15 2 13.5Z" stroke="'+color+'" stroke-width="1" stroke-linejoin="round" fill="'+(outline?'none':color)+'"/>'+
   (excluded?'<path d="M1 21 L13 8" stroke="#dbe6ed" stroke-width="1.6" stroke-linecap="round"/>':'')+'</g>';
 }
 function personField(n){
  if(!n.figures.length)return '<span class="ae-island-no-pop">Sin población registrada</span>';
  const pitch=18,rowPitch=27,rows=Math.ceil(n.figures.length/n.cols),width=n.cols*pitch+4,height=rows*rowPitch;
  const glyphs=n.figures.map((f,i)=>{
   const row=Math.floor(i/n.cols),inRow=Math.min(n.cols,n.figures.length-row*n.cols);
   const x=(width-inRow*pitch)/2+(i%n.cols)*pitch+(row%2?1.5:-1.5);
   return '<g transform="translate('+x+' '+(row*rowPitch+1)+')">'+personGlyph(f.key,f.color,f.count)+'</g>';
  }).join('');
  return '<svg class="ae-people-field" viewBox="0 0 '+width+' '+height+'" width="'+width+'" height="'+height+'" aria-hidden="true">'+glyphs+'</svg>';
 }
 function islandNode(n){
  const selected=ecosystemSelected===n.id;
  const status=!n.applies?'No aplica':!n.total?'Sin personas registradas para esta valoración':number(n.evidenced)+' de '+number(n.total)+' con evidencia';
  const readable=(n.a.name||'Sin nombre')+', '+number(n.population)+' personas representadas, '+number(n.assigned)+' asignadas. '+status+'.';
  return `<button type="button" class="ae-node ae-island ae-island-pos-${n.position}${selected?' is-selected':''}${n.applies?'':' is-not-applicable'}" style="--ae-island-width:${n.width}px" aria-pressed="${selected}" aria-label="${esc(readable)}" data-audience-id="${esc(n.id)}" onpointerenter="if(event.pointerType!=='touch')audEcoPreview(this)" onpointerleave="audEcoHidePreview()" onfocus="audEcoPreview(this)" onblur="audEcoHidePreview()" onclick="audEcoSelect(this.dataset.audienceId)">
    <svg class="ae-island-coast" viewBox="0 0 240 180" preserveAspectRatio="none" aria-hidden="true">
      <path class="ae-island-shore" d="${n.coast}"/>
      <path class="ae-island-land" d="${n.coast}" transform="translate(120 90) scale(.94 .92) translate(-120 -90)"/>
    </svg>
    <span class="ae-island-content">
      <span class="ae-island-name">${esc(n.a.name||'Sin nombre')}</span>
      ${personField(n)}
      <span class="ae-island-population"><strong>${number(n.population)}</strong> ${n.population===1?'persona':'personas'}</span>
      ${!n.applies?'<span class="ae-island-scope">No aplica</span>':''}
    </span>
   </button>`;
 }
 function legendGlyph(key,color){return '<svg viewBox="0 0 14 24" width="10" height="17" aria-hidden="true">'+personGlyph(key,color)+'</svg>';}
 function matchingRows(rows){
  const q=ecosystemSearch.trim().toLocaleLowerCase('es');
  return q?rows.filter(r=>String(r.a.name||'').toLocaleLowerCase('es').includes(q)):rows;
 }
 function mapHTML(rows){
  const visible=matchingRows(rows);
  if(!visible.length)return `<div class="ae-empty"><svg viewBox="0 0 42 26" width="44" height="28" aria-hidden="true">${personGlyph('unknown','#7bded5')}${'<g transform="translate(14 0)">'+personGlyph('unknown','#7bded5')+'</g><g transform="translate(28 0)">'+personGlyph('unknown','#7bded5')+'</g>'}</svg><h3>${rows.length?'No encontramos esa audiencia':'Tu red comienza aquí'}</h3><p>${rows.length?'Prueba con otro nombre.':'Crea una audiencia o importa tus registros para construir el mapa.'}</p>${rows.length?'<button class="secondary" type="button" onclick="audEcoClearSearch()">Limpiar búsqueda</button>':'<button class="primary" type="button" onclick="audQuickNew()">Crear audiencia</button>'}</div>`;
  const {nodes}=islandLayout(visible,rows);
  return `<div class="ae-map-canvas">
    <div class="ae-archipelago" role="group" aria-label="Red de audiencias de la iniciativa, organizada en islas">
      ${nodes.map(islandNode).join('')}
    </div>
    <div class="ae-tooltip" id="ae-tooltip" role="tooltip" hidden><strong data-ae-name></strong><span data-ae-population></span><span data-ae-adoption></span><span data-ae-stages></span></div>
   </div>`;
 }
 function percentage(count,total){return total?(100*count/total).toLocaleString('es-CO',{maximumFractionDigits:1})+'%':'—';}
 function detailHTML(x,row){
  if(!row)return '';
  const {a,assigned,declared,applies,total,counts,behaviors}=row;
  const detail=applies&&total?`<div class="ae-detail-bar" aria-label="Distribución de adopción">${stages().filter(([k])=>counts[k]).map(([k,m])=>`<i style="flex:${counts[k]};background:${m.color}"></i>`).join('')}</div><div class="ae-detail-stages">${stages().map(([key,m])=>`<div><i style="background:${m.color}"></i><span>${esc(m.label)}</span><b>${number(counts[key])}</b><small>${percentage(counts[key],total)}</small></div>`).join('')}</div>`:
    `<p class="ae-detail-empty">${applies?'Todavía no hay personas asignadas para esta valoración.':'Este comportamiento no aplica a esta audiencia.'}</p>`;
  const scope=scopeBehavior(x,ecosystemScope);
  return `<section class="ae-detail" id="ae-detail" aria-labelledby="ae-detail-name">
    <header><div><small>${esc(a.kind||'Audiencia')}</small><h3 id="ae-detail-name">${esc(a.name||'Sin nombre')}</h3></div><button type="button" class="ae-detail-close" aria-label="Cerrar ficha de audiencia" onclick="audEcoSelect(null)">×</button></header>
    <p class="ae-detail-meta"><b>${number(assigned)}</b> persona(s) asignadas ${declared!==null?' · '+number(declared)+' declaradas':''}</p>
    ${row.population>assigned?`<p class="ae-detail-meta">${number(row.population-assigned)} sin registro individual</p>`:''}
    ${a.team||a.direction?`<p class="ae-detail-meta">${esc([a.direction,a.team].filter(Boolean).join(' · '))}</p>`:''}
    <h4>Adopción</h4><p class="ae-scope-note">${scope?esc(audBehaviorName(scope)):'Estado transversal'} · ${number(total)} personas aplicables</p>${detail}
    <div class="ae-detail-primary"><button type="button" class="primary" onclick="audEcoPeople(${audArgs(row.id)})">Ver personas</button><button type="button" class="secondary" onclick="audEcoAddPerson(${audArgs(row.id)})">＋ Agregar</button></div>
    <details class="ae-detail-fold"><summary>Comportamientos asociados <span>${number(behaviors.length)}</span></summary><ul>${behaviors.map(b=>`<li>${esc(audBehaviorName(b))}</li>`).join('')||'<li>Sin comportamientos asociados.</li>'}</ul></details>
    <details class="ae-detail-fold"><summary>Caracterización <span aria-hidden="true">⌄</span></summary><dl><dt>Incidencia</dt><dd>${esc(a.authority||'Sin clasificar')}</dd><dt>Posicionamiento</dt><dd>${esc(a.position||'Sin clasificar')}</dd><dt>Impacto</dt><dd>${esc(a.impact||'Sin evaluar')}</dd><dt>Cuadrante</dt><dd>${esc(audQuadrant(a)||'Sin clasificar')}</dd></dl>${a.classificationEvidence?`<p>${esc(a.classificationEvidence)}</p>`:''}</details>
    <div class="ae-detail-actions"><button type="button" class="secondary" onclick="audHomeEdit(${audArgs(row.id)})">Editar audiencia</button>${applies?`<button type="button" class="secondary" onclick="audEcoAdoption(${audArgs(row.id)})">Ver adopción ↗</button>`:''}</div>
   </section>`;
 }
 function ecosystemHTML(x){
  const rows=ecosystemModel(x,ecosystemScope),visible=matchingRows(rows),active=visible.find(r=>r.id===ecosystemSelected);
  const people=x.audiencePeople||[],classified=people.filter(p=>!!audQuadrant(p)).length;
  const associated=(x.behaviors||[]).filter(b=>rows.some(r=>behaviorAppliesToAudience(b,r.a))).length;
  const options=(x.behaviors||[]).filter(b=>b.id).map(b=>`<option value="${esc(b.id)}" ${String(b.id)===ecosystemScope?'selected':''}>${esc(audBehaviorName(b))}</option>`).join('');
  return `<section class="ae-ecosystem panel">
    <div class="ae-heading"><div><h2>Red de audiencias</h2><p>${number(rows.length)} audiencias · ${number(people.length)} personas registradas · ${number(associated)} comportamientos asociados</p></div><button type="button" class="ae-text-button" onclick="audEcoStrategic()">Mapa estratégico ↗</button></div>
    <div class="ae-compact-stats"><span>${number(classified)} de ${number(people.length)} personas clasificadas</span><button class="ae-text-button" type="button" onclick="audEcoAllPeople()">Gestionar personas ↗</button></div>
    ${rows.length?`<div class="ae-controls"><label>Ver adopción<select id="ae-scope" onchange="audEcoScope(this.value)"><option value="${AUD_GENERAL_ADOPTION}" ${ecosystemScope===AUD_GENERAL_ADOPTION?'selected':''}>Estado transversal</option>${options?'<optgroup label="Por comportamiento">'+options+'</optgroup>':''}</select></label><label>Buscar audiencia<input id="ae-search" type="search" value="${esc(ecosystemSearch)}" placeholder="Nombre de audiencia" oninput="audEcoSearch(this.value)"></label></div>`:''}
    <div class="ae-workspace${active?' has-detail':''}"><div class="ae-map-pane"><div id="ae-map-content">${mapHTML(rows)}</div>
       ${rows.length?`<div class="ae-legend">${stages().map(([key,m])=>`<span>${legendGlyph(key,m.color)}${esc(m.label)}</span>`).join('')}<span>${legendGlyph('unregistered','#aec4cc')}Sin registro individual</span>${ecosystemScope!==AUD_GENERAL_ADOPTION?`<span>${legendGlyph('notApplicable','#839daf')}No aplica</span>`:''}</div><p class="ae-map-note">${islandUnit(rows)===1?'Cada figura representa una persona.':'Cada figura representa hasta '+number(islandUnit(rows))+' personas del mismo estado.'} Tamaño de la isla según población declarada o asignada (la mayor). Una persona puede pertenecer a varias audiencias.</p><p class="ae-map-hint">Selecciona una isla para ver su ficha y las cantidades exactas.</p>`:''}
    </div>${detailHTML(x,active)}</div>
   </section>`;
 }
 function groupFilter(id){
  audPersonFilters={audienceId:String(id),team:'',direction:'',search:''};
  audFilterRows=[];audPeoplePage=0;audPersonSelection.clear();audPeopleView='adoption';audBehaviorId=ecosystemScope;
 }
 window.audEcoScope=function(scope){
  ecosystemScope=scope===AUD_GENERAL_ADOPTION||scopeBehavior(current(),scope)?String(scope):AUD_GENERAL_ADOPTION;
  audUIRender();
 };
 window.audEcoSearch=function(value){
  ecosystemSearch=String(value||'');
  const x=current(),rows=ecosystemModel(x,ecosystemScope),visible=matchingRows(rows);
  if(ecosystemSelected&&!visible.some(r=>r.id===ecosystemSelected)){
   ecosystemSelected=null;
   const focus=document.getElementById('ae-search'),pos=focus?.selectionStart;
   audUIRender();const input=document.getElementById('ae-search');input?.focus({preventScroll:true});
   if(pos!=null)input?.setSelectionRange?.(pos,pos);
  }else{
   const target=document.getElementById('ae-map-content');if(target)target.innerHTML=mapHTML(rows);
  }
 };
 window.audEcoClearSearch=function(){ecosystemSearch='';audUIRender();document.getElementById('ae-search')?.focus();};
 window.audEcoSelect=function(id){
  if(id!==null&&!audienceById(current(),id))return;
  const previous=ecosystemSelected;
  ecosystemSelected=id===null?null:String(id);
  audUIRender();
  if(id!==null){
   document.querySelector('.ae-detail-close')?.focus({preventScroll:true});
   if(typeof window.matchMedia==='function'&&window.matchMedia('(max-width: 780px)').matches)jump('#ae-detail');
  }else if(previous){
   [...document.querySelectorAll('.ae-node')].find(node=>node.dataset.audienceId===previous)?.focus({preventScroll:true});
  }
 };
 window.audEcoPreview=function(node){
  const row=ecosystemModel(current(),ecosystemScope).find(r=>r.id===node.dataset.audienceId),
    canvas=node.closest('.ae-map-canvas'),tip=canvas?.querySelector('#ae-tooltip');
  if(!row||!tip)return;
  tip.querySelector('[data-ae-name]').textContent=row.a.name||'Sin nombre';
  tip.querySelector('[data-ae-population]').textContent=number(row.assigned)+' persona(s) asignadas'+(row.declared!==null?' · '+number(row.declared)+' declaradas':'');
  tip.querySelector('[data-ae-adoption]').textContent=!row.applies?'No aplica a esta audiencia':row.total?number(row.evidenced)+' de '+number(row.total)+' personas con evidencia de adopción':'Sin personas registradas para esta valoración';
  tip.querySelector('[data-ae-stages]').textContent=[
   ...stages().filter(([key])=>row.counts[key]>0).map(([key,meta])=>meta.label+': '+number(row.counts[key])),
   ...(row.assigned>row.total?['No aplica: '+number(row.assigned-row.total)]:[]),
   ...(row.population>row.assigned?['Sin registro individual: '+number(row.population-row.assigned)]:[])
  ].join(' · ');
  tip.hidden=false;
  const b=canvas.getBoundingClientRect(),g=node.getBoundingClientRect(),t=tip.getBoundingClientRect();
  const clamp=(v,min,max)=>Math.max(min,Math.min(Math.max(min,max),v));
  let left=g.right-b.left+8,top=g.top-b.top+(g.height-t.height)/2;
  if(left+t.width>b.width-5)left=g.left-b.left-t.width-8;
  if(left<5){left=g.left-b.left+(g.width-t.width)/2;top=g.bottom-b.top+6;}
  tip.style.left=clamp(left,5,b.width-t.width-5)+'px';
  tip.style.top=clamp(top,5,b.height-t.height-5)+'px';
 };
 window.audEcoHidePreview=function(){const tip=document.getElementById('ae-tooltip');if(tip)tip.hidden=true;};
 window.audEcoAllPeople=function(){
  audPersonFilters={audienceId:'',direction:'',team:'',search:''};audFilterRows=[];audPeoplePage=0;audPersonSelection.clear();
  window.audHomePeople();
 };
 window.audEcoStrategic=function(){
  audPersonFilters={audienceId:'',direction:'',team:'',search:''};audFilterRows=[];audienceQuadrantFilter='';audienceFilter='';audDistributionView='strategic';window.audHomeTab('mapa');
 };
 window.audEcoPeople=function(id){if(!audienceById(current(),id))return;groupFilter(id);window.audHomePeople();};
 window.audEcoAddPerson=function(id){if(!audienceById(current(),id))return;groupFilter(id);audOpenPersonForm();};
 window.audEcoAdoption=function(id){
  if(!audienceById(current(),id))return;groupFilter(id);audDistributionView='adoption';window.audHomeTab('mapa');
 };
 window.audHomeImport=function(){
  audienceTab='registro';audienceEditing=null;render();
  const form=document.querySelector('#ah-aud-setup .aud-setup details:nth-of-type(2)');
  if(form){form.open=true;jump('#ah-aud-setup .aud-setup details:nth-of-type(2)');}
 };
 window.audHomeAll=function(){
  audienceTab='registro';render();
  const list=document.querySelector('#ah-aud-setup .aud-setup details:nth-of-type(3)');
  if(list){list.open=true;jump('#ah-aud-setup .aud-setup details:nth-of-type(3)');}
 };
 window.audHomeEdit=function(id){
  audienceTab='registro';audienceEditing=id;audQuickCreateOpen=true;render();
  const form=document.querySelector('#ah-aud-setup .aud-setup details:first-of-type');
  if(form){form.open=true;jump('#ah-aud-setup .aud-setup details:first-of-type');}
 };
 window.audHomePeople=function(){
  audienceTab='registro';audPeopleExpanded=true;render();
  const people=document.querySelector('#ah-aud-setup .aud-people-panel details');
  if(people){people.open=true;jump('#ah-aud-setup .aud-people-panel');}
 };
 window.audHomeTab=function(tab){
  audienceTab=['ecosistema','registro','mapa'].includes(tab)?tab:'ecosistema';
  render();jump('#ah-workmode');
 };
 window.audienceRegistration=function(x){return '<div class="ah-workspace" id="ah-aud-setup">'+originalRegistration(x)+'</div>';};
 window.audEcoModel=ecosystemModel;
 window.audEcoLayout=islandLayout;

 window.audienceManagementPage=function(x){
  if(ecosystemInitiative!==String(x.id)){
   if(ecosystemInitiative!==null)audienceTab='ecosistema';
   ecosystemInitiative=String(x.id);ecosystemSelected=null;ecosystemScope=AUD_GENERAL_ADOPTION;ecosystemSearch='';
  }
  audInitPeopleUI(x);
  if(typeof graphSyncAudiences==='function'&&graphSyncAudiences(x))save();
  if(ecosystemScope!==AUD_GENERAL_ADOPTION&&!scopeBehavior(x,ecosystemScope))ecosystemScope=AUD_GENERAL_ADOPTION;
  if(ecosystemSelected&&!audienceById(x,ecosystemSelected))ecosystemSelected=null;
  const audiences=x.audiences||[],people=x.audiencePeople||[];
  const qcounts=Object.fromEntries(QUADRANTS.map(q=>[q,0]));
  (people.length?people:audiences).forEach(a=>{const q=audQuadrant(a);if(q)qcounts[q]++;});
  const tabs=[['ecosistema','Red'],['registro','Personas y gestión'],['mapa','Distribución y estrategias']];
  const navigation=`<div class="ah-nav ae-navigation" id="ah-workmode" role="group" aria-label="Vista de gestión"><div class="ah-nav-tabs">${tabs.map(([key,label])=>`<button type="button" aria-pressed="${audienceTab===key}" class="${audienceTab===key?'is-active':''}" onclick="audHomeTab('${key}')">${label}</button>`).join('')}</div><div class="ah-nav-actions"><button type="button" class="ah-action-secondary" onclick="audHomeImport()">↑ Importar Excel</button><button type="button" class="ah-action-secondary" onclick="audOpenPersonForm()">＋ Persona</button><button type="button" class="ah-action-primary" onclick="audQuickNew()">＋ Audiencia</button></div></div>`;
  const content=audienceTab==='registro'?audienceRegistration(x):audienceTab==='mapa'?'<div class="ah-map-content">'+audienceMap(x,qcounts)+audDrawerHTML(x)+'</div>':ecosystemHTML(x);
  return hcxHero('Gestión de audiencias',x,'Personas y grupos que hacen posible el cambio.','RDAIM · DISEÑO','◎')+'<div class="ah-home">'+navigation+content+'</div>';
 };
})();
