/* HACERLO · Ecosistema de audiencias.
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
 // Una órbita para pocas audiencias; añadir órbitas según crezca la iniciativa.
 // Los radios se escalan por raíz cuadrada con un mínimo de legibilidad.
 function ecosystemLayout(rows){
  if(!rows.length)return {size:440,nodes:[],orbits:[]};
  const max=Math.max(1,...rows.map(r=>r.population)),nodes=[],orbits=[];
  const capacities=[];
  for(let room=0,ring=0;room<rows.length;ring++){const capacity=10+ring*4;capacities.push(capacity);room+=capacity;}
  let i=0,ring=0,previous=0;
  while(i<rows.length){
   // Repartir las audiencias entre órbitas para evitar una última órbita casi vacía.
   const remaining=rows.length-i,room=capacities.slice(ring).reduce((sum,n)=>sum+n,0);
   const count=ring===capacities.length-1?remaining:Math.max(1,Math.min(capacities[ring],Math.round(remaining*capacities[ring]/room)));
   const needed=count>1?150/(2*Math.sin(Math.PI/count)):0;
   const orbit=Math.max(133,previous?previous+150:0,needed);
   const phase=-Math.PI/2+(ring%2?Math.PI/count:0);
   orbits.push(orbit);
   for(let j=0;j<count;j++,i++){
    const row=rows[i],angle=phase+2*Math.PI*j/count,radius=29+23*Math.sqrt(row.population/max);
    nodes.push({...row,x:orbit*Math.cos(angle),y:orbit*Math.sin(angle),radius,orbit});
   }
   previous=orbit;ring++;
  }
  const size=Math.max(450,2*(previous+92)),center=size/2;
  return {size,orbits,nodes:nodes.map(n=>({...n,x:n.x+center,y:n.y+center}))};
 }
 function labelLines(v){
  const words=String(v||'Sin nombre').trim().split(/\s+/).filter(Boolean);
  const lines=[];let line='';
  for(const w of words){
   if(!line){line=w;continue;}
   if((line+' '+w).length<=20){line+=' '+w;continue;}
   lines.push(line);line=w;
   if(lines.length===2)break;
  }
  if(lines.length<2&&line)lines.push(line);
  const truncated=lines.join(' ')!==words.join(' ');
  return lines.map((s,i)=>s.length>20?s.slice(0,19)+'…':truncated&&i===lines.length-1?s.slice(0,19)+'…':s);
 }
 function compact(n){return n>=10000?new Intl.NumberFormat('es-CO',{notation:'compact',maximumFractionDigits:1}).format(n):number(n);}
 function circleRing(n){
  if(!n.applies||!n.total)return `<circle class="ae-node-ring-empty${n.applies?'':' is-not-applicable'}" cx="${n.x}" cy="${n.y}" r="${n.radius}"/>`;
  const circumference=2*Math.PI*n.radius,nonzero=stages().filter(([key])=>n.counts[key]>0).length;
  let offset=0;
  return stages().map(([key,meta])=>{
   const length=circumference*(n.counts[key]||0)/n.total,start=offset;offset+=length;
   if(!length)return '';
   const gap=nonzero>1?Math.min(2.4,length*.18):0;
   return `<circle class="ae-node-segment" cx="${n.x}" cy="${n.y}" r="${n.radius}" stroke="${meta.color}" stroke-dasharray="${(length-gap).toFixed(3)} ${(circumference-length+gap).toFixed(3)}" stroke-dashoffset="${(-start).toFixed(3)}" transform="rotate(-90 ${n.x} ${n.y})"/>`;
  }).join('');
 }
 function audienceNode(n){
  const lines=labelLines(n.a.name),selected=ecosystemSelected===n.id;
  const status=!n.applies?'No aplica':!n.total?'Sin personas registradas para esta valoración':number(n.evidenced)+' de '+number(n.total)+' con evidencia';
  const readable=`${n.a.name||'Sin nombre'}, ${number(n.population)} personas representadas, ${number(n.assigned)} asignadas. ${status}.`;
  const count=compact(n.population),font=Math.min(n.radius*.53,(n.radius*3.2)/Math.max(count.length,1));
  return `<g class="ae-node${selected?' is-selected':''}${n.applies?'':' is-not-applicable'}" role="button" tabindex="0" aria-pressed="${selected}" aria-label="${esc(readable)}" data-audience-id="${esc(n.id)}" onpointerenter="if(event.pointerType!=='touch')audEcoPreview(this)" onpointerleave="audEcoHidePreview()" onfocus="audEcoPreview(this)" onblur="audEcoHidePreview()" onkeydown="audEcoKey(event,this)" onclick="audEcoSelect(this.dataset.audienceId)">
    <circle class="ae-node-halo" cx="${n.x}" cy="${n.y}" r="${n.radius+8}"/>
    <circle class="ae-node-body" cx="${n.x}" cy="${n.y}" r="${n.radius}"/>
    ${circleRing(n)}
    <text class="ae-node-count" x="${n.x}" y="${n.y+3}" style="font-size:${font.toFixed(1)}px">${esc(count)}</text>
    <text class="ae-node-unit" x="${n.x}" y="${n.y+16}">personas</text>
    ${lines.map((line,i)=>`<text class="ae-node-label" x="${n.x}" y="${n.y+n.radius+17+i*13}">${esc(line)}</text>`).join('')}
    <rect class="ae-node-hit" x="${n.x-Math.max(n.radius+6,63)}" y="${n.y-n.radius-7}" width="${2*Math.max(n.radius+6,63)}" height="${2*n.radius+39}"/>
   </g>`;
 }
 function matchingRows(rows){
  const q=ecosystemSearch.trim().toLocaleLowerCase('es');
  return q?rows.filter(r=>String(r.a.name||'').toLocaleLowerCase('es').includes(q)):rows;
 }
 function mapHTML(rows){
  const visible=matchingRows(rows);
  if(!visible.length)return `<div class="ae-empty"><span aria-hidden="true">◎</span><h3>${rows.length?'No encontramos esa audiencia':'Tu ecosistema comienza aquí'}</h3><p>${rows.length?'Prueba con otro nombre.':'Crea una audiencia o importa tus registros para construir el mapa.'}</p>${rows.length?'<button class="secondary" type="button" onclick="audEcoClearSearch()">Limpiar búsqueda</button>':'<button class="primary" type="button" onclick="audQuickNew()">Crear audiencia</button>'}</div>`;
  const {size,nodes,orbits}=ecosystemLayout(visible),center=size/2;
  const dense=nodes.length>8?Math.round(size*.82):0;
  return `<div class="ae-map-scroll"><div class="ae-map-canvas" style="--ae-map-min:${dense}px;--ae-map-max:${Math.max(700,dense)}px">
    <svg class="ae-orbit-map" viewBox="0 0 ${size} ${size}" role="group" aria-label="Ecosistema de audiencias de la iniciativa">
      ${orbits.map(r=>`<circle class="ae-orbit" cx="${center}" cy="${center}" r="${r}"/>`).join('')}
      ${nodes.map(n=>`<line class="ae-spoke" x1="${center}" y1="${center}" x2="${n.x}" y2="${n.y}"/>`).join('')}
      <circle class="ae-center-halo" cx="${center}" cy="${center}" r="52"/>
      <circle class="ae-center" cx="${center}" cy="${center}" r="45"/>
      <text class="ae-center-title" x="${center}" y="${center-2}">Tu iniciativa</text>
      <text class="ae-center-subtitle" x="${center}" y="${center+14}">${number(nodes.length)} ${nodes.length===1?'audiencia':'audiencias'}</text>
      ${nodes.map(audienceNode).join('')}
    </svg>
    <div class="ae-tooltip" id="ae-tooltip" role="tooltip" hidden><strong data-ae-name></strong><span data-ae-population></span><span data-ae-adoption></span></div>
   </div></div>`;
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
    <div class="ae-heading"><div><h2>Ecosistema de audiencias</h2><p>${number(rows.length)} audiencias · ${number(people.length)} personas registradas · ${number(associated)} comportamientos asociados</p></div><button type="button" class="ae-text-button" onclick="audEcoStrategic()">Mapa estratégico ↗</button></div>
    <div class="ae-compact-stats"><span>${number(classified)} de ${number(people.length)} personas clasificadas</span><button class="ae-text-button" type="button" onclick="audEcoAllPeople()">Gestionar personas ↗</button></div>
    ${rows.length?`<div class="ae-controls"><label>Ver adopción<select id="ae-scope" onchange="audEcoScope(this.value)"><option value="${AUD_GENERAL_ADOPTION}" ${ecosystemScope===AUD_GENERAL_ADOPTION?'selected':''}>Estado transversal</option>${options?'<optgroup label="Por comportamiento">'+options+'</optgroup>':''}</select></label><label>Buscar audiencia<input id="ae-search" type="search" value="${esc(ecosystemSearch)}" placeholder="Nombre de audiencia" oninput="audEcoSearch(this.value)"></label></div>`:''}
    <div class="ae-workspace${active?' has-detail':''}"><div class="ae-map-pane"><div id="ae-map-content">${mapHTML(rows)}</div>
       ${rows.length?`<div class="ae-legend">${stages().map(([key,m])=>`<span><i style="background:${m.color}"></i>${esc(m.label)}</span>`).join('')}<span><i class="ae-legend-empty"></i>Sin registros / no aplica</span></div><p class="ae-map-note">Tamaño: población declarada o asignada, la mayor de ambas. Anillos: última valoración de personas registradas. Una persona puede pertenecer a varias audiencias.</p><p class="ae-map-hint">Selecciona un círculo para explorar su ficha.</p>`:''}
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
 window.audEcoKey=function(event,node){
  if(event.key==='Enter'||event.key===' '){event.preventDefault();window.audEcoSelect(node.dataset.audienceId);}
  if(event.key==='Escape'){window.audEcoHidePreview();event.stopPropagation();}
 };
 window.audEcoPreview=function(node){
  const row=ecosystemModel(current(),ecosystemScope).find(r=>r.id===node.dataset.audienceId),
    canvas=node.closest('.ae-map-canvas'),tip=canvas?.querySelector('#ae-tooltip');
  if(!row||!tip)return;
  tip.querySelector('[data-ae-name]').textContent=row.a.name||'Sin nombre';
  tip.querySelector('[data-ae-population]').textContent=number(row.assigned)+' persona(s) asignadas'+(row.declared!==null?' · '+number(row.declared)+' declaradas':'');
  tip.querySelector('[data-ae-adoption]').textContent=!row.applies?'No aplica a esta audiencia':row.total?number(row.evidenced)+' de '+number(row.total)+' personas con evidencia de adopción':'Sin personas registradas para esta valoración';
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
 window.audEcoLayout=ecosystemLayout;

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
  const tabs=[['ecosistema','Ecosistema'],['registro','Personas y gestión'],['mapa','Distribución y estrategias']];
  const navigation=`<div class="ah-nav ae-navigation" id="ah-workmode" role="group" aria-label="Vista de gestión"><div class="ah-nav-tabs">${tabs.map(([key,label])=>`<button type="button" aria-pressed="${audienceTab===key}" class="${audienceTab===key?'is-active':''}" onclick="audHomeTab('${key}')">${label}</button>`).join('')}</div><div class="ah-nav-actions"><button type="button" class="ah-action-secondary" onclick="audHomeImport()">↑ Importar Excel</button><button type="button" class="ah-action-secondary" onclick="audOpenPersonForm()">＋ Persona</button><button type="button" class="ah-action-primary" onclick="audQuickNew()">＋ Audiencia</button></div></div>`;
  const content=audienceTab==='registro'?audienceRegistration(x):audienceTab==='mapa'?'<div class="ah-map-content">'+audienceMap(x,qcounts)+audDrawerHTML(x)+'</div>':ecosystemHTML(x);
  return hcxHero('Gestión de audiencias',x,'Personas y grupos que hacen posible el cambio.','RDAIM · DISEÑO','◎')+'<div class="ah-home">'+navigation+content+'</div>';
 };
})();
