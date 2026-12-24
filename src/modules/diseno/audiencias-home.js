/* HACERLO · Red de audiencias, formación humana.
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
 const AUTHORITY_SCOPE='__authority__';
 // Incidencia es una clasificación registrada, no una inferencia de adopción.
 const AUTHORITY_RANKS=[
  ['decisor',{label:'Decisor',color:'#b7a2f4',field:'Decisor'}],
  ['direct',{label:'Influenciador directo',color:'#69b7ff',field:'Influenciador Directo'}],
  ['indirect',{label:'Influenciador indirecto',color:'#5bd5d1',field:'Influenciador Indirecto'}],
  ['observer',{label:'Espectador',color:'#edbd69',field:'Espectador'}],
  ['unknownAuthority',{label:'Sin clasificar',color:'#9db0c3'}]
 ];
 const authorityActive=()=>ecosystemScope===AUTHORITY_SCOPE;
 const ranks=scope=>scope===AUTHORITY_SCOPE?AUTHORITY_RANKS:stages().slice().reverse();
 function authoritySummary(people){
  const counts=Object.fromEntries(AUTHORITY_RANKS.map(([key])=>[key,0]));
  for(const p of people){
   const rank=AUTHORITY_RANKS.find(([,m])=>m.field&&p.authority===m.field);
   counts[rank?rank[0]:'unknownAuthority']++;
  }
  return {counts,total:people.length};
 }

 let ecosystemInitiative=null,ecosystemSelected=null,ecosystemScope=AUD_GENERAL_ADOPTION,ecosystemSearch='',ecosystemView='audiences';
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
  const isAuthority=scope===AUTHORITY_SCOPE,b=isAuthority?null:scopeBehavior(x,scope),target=b?b.id:AUD_GENERAL_ADOPTION;
  const members=new Map((x.audiences||[]).map(a=>[String(a.id),[]]));
  for(const p of x.audiencePeople||[]){
   for(const id of audPersonAudienceIds(p)){
    if(members.has(id))members.get(id).push(p);
   }
  }
  return (x.audiences||[]).map(a=>{
   const people=members.get(String(a.id))||[],declared=declaredPopulation(a);
   const applies=behaviorAppliesToAudience(b,a);
   const summary=isAuthority?authoritySummary(people):applies?audAdoptionSummary(x,target,people):{counts:zeroStages(),total:0,notApplicable:people.length};
   const counts=summary.counts||zeroStages();
   return {id:String(a.id),a,assigned:people.length,declared,population:Math.max(declared??0,people.length),
    applies,scope:isAuthority?AUTHORITY_SCOPE:target,total:summary.total,counts,evidenced:summary.total-(counts[isAuthority?'unknownAuthority':'unknown']||0),
    behaviors:(x.behaviors||[]).filter(item=>behaviorAppliesToAudience(item,a))};
  });
 }
 // Escala común para la iniciativa (no cambia al buscar o cambiar valoración).
 // Cada figura agrupa hasta esa cantidad de personas de un mismo estado.
 function formationUnit(rows){
  const max=rows.reduce((n,r)=>Math.max(n,r.population),1),needed=Math.max(1,Math.ceil(max/72));
  const magnitude=10**Math.floor(Math.log10(needed));
  return ([1,2,5,10].find(n=>n*magnitude>=needed)||10)*magnitude;
 }
 function formationFigures(row,unit){
  // Hacia el frente se ubican los estados de adopción más desarrollados;
  // no se infieren rangos de autoridad ni valoraciones faltantes.
  const groups=ranks(row.scope).map(([key,meta])=>({key,count:row.counts[key]||0,color:meta.color}));
  groups.push({key:'notApplicable',count:Math.max(0,row.assigned-row.total),color:'#839daf'},
   {key:'unregistered',count:Math.max(0,row.population-row.assigned),color:'#aec4cc'});
  return groups.flatMap(group=>Array.from({length:Math.ceil(group.count/unit)},(_,i)=>({
   key:group.key,color:group.color,count:Math.min(unit,group.count-i*unit)
  })));
 }
 // Dimensiones proporcionales a la cantidad de figuras, no a un rango inferido.
 function formationLayout(rows,allRows=rows){
  const unit=formationUnit(allRows);
  return {unit,nodes:rows.map(row=>{
   const figures=formationFigures(row,unit);
   const cols=Math.min(10,Math.max(1,Math.ceil(Math.sqrt(figures.length*1.35))));
   return {...row,figures,cols,width:Math.round(Math.max(138,124+cols*7))};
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
  if(!n.figures.length)return '<span class="ae-squad-no-pop">Sin población registrada</span>';
  // Filas rectas, sin desfase, con el mismo tamaño de icono en toda la formación.
  const pitch=18,rowPitch=28,rows=Math.ceil(n.figures.length/n.cols),width=n.cols*pitch,height=rows*rowPitch;
  const glyphs=n.figures.map((f,i)=>{
   const row=Math.floor(i/n.cols),x=(i%n.cols)*pitch+2;
   return '<g transform="translate('+x+' '+(row*rowPitch+2)+')">'+personGlyph(f.key,f.color,f.count)+'</g>';
  }).join('');
  return '<svg class="ae-people-field" style="--ae-field-width:'+Math.round(width*.70)+'px" viewBox="0 0 '+width+' '+height+'" width="'+Math.round(width*.70)+'" height="'+Math.round(height*.70)+'" aria-hidden="true">'+glyphs+'</svg>';
 }
 function squadNode(n){
  const selected=ecosystemSelected===n.id;
  const status=!n.applies?'No aplica':!n.total?'Sin personas registradas para esta valoración':number(n.evidenced)+' de '+number(n.total)+(n.scope===AUTHORITY_SCOPE?' clasificadas':' con evidencia');
  const authority=Object.prototype.hasOwnProperty.call(AUD_AUTH,n.a.authority)?n.a.authority:'';
  const readable=(n.a.name||'Sin nombre')+', '+number(n.population)+' personas representadas, '+number(n.assigned)+' asignadas. '+status+'.'+(authority?' Incidencia de la audiencia: '+authority+'.':'');
  return `<button type="button" class="ae-node ae-squad${selected?' is-selected':''}${n.applies?'':' is-not-applicable'}" style="--ae-squad-width:${n.width}px" aria-pressed="${selected}" aria-label="${esc(readable)}" data-audience-id="${esc(n.id)}" onpointerenter="if(event.pointerType!=='touch')audEcoPreview(this)" onpointerleave="audEcoHidePreview()" onfocus="audEcoPreview(this)" onblur="audEcoHidePreview()" onclick="audEcoSelect(this.dataset.audienceId)">
    <span class="ae-squad-heading">
      <span class="ae-squad-name">${esc(n.a.name||'Sin nombre')}</span>
      <span class="ae-squad-meta"><strong>${number(n.population)}</strong> ${n.population===1?'persona':'personas'}</span>
    </span>
    <span class="ae-squad-ranks">${personField(n)}</span>
    ${!n.applies?'<span class="ae-squad-scope">No aplica</span>':''}
   </button>`;
 }
 function initiativeFront(x){
  return `<div class="ae-initiative-front"><span class="ae-initiative-flag" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"><path d="M5 21V4m0 1c4-4 9 4 15 0v11c-6 4-11-4-15 0"/></svg></span><div><small>Iniciativa</small><strong>${esc(x.name||'Iniciativa activa')}</strong></div></div>`;
 }
 function legendGlyph(key,color){return '<svg viewBox="0 0 14 24" width="10" height="17" aria-hidden="true">'+personGlyph(key,color)+'</svg>';}
 function matchingRows(rows){
  const q=ecosystemSearch.trim().toLocaleLowerCase('es');
  return q?rows.filter(r=>String(r.a.name||'').toLocaleLowerCase('es').includes(q)):rows;
 }
 function cellModel(x,scope=AUD_GENERAL_ADOPTION){
  const unique=people=>[...new Map(people.filter(p=>p.id!=null&&String(p.id)!=='').map(p=>[String(p.id),p])).values()];
  const all=unique(x.audiencePeople||[]),groups=audGroups(x),audiences=x.audiences||[],rows=ecosystemModel(x,scope);
  const cross=groups.filter(g=>!g.audienceId);
  const crossIds=new Set(unique(cross.flatMap(g=>audGroupMembers(x,g))).map(p=>String(p.id)));
  const cell=(name,people,extra=0,applies=true)=>{
   people=unique(people);
   const summary=scope===AUTHORITY_SCOPE?authoritySummary(people):applies?audAdoptionSummary(x,scope,people):{total:0,counts:zeroStages()};
   return {name,people,ids:people.map(p=>String(p.id)),assigned:people.length,population:people.length+extra,total:summary.total,counts:summary.counts,scope};
  };
  const sections=rows.map(row=>{
   const people=all.filter(p=>audPersonAudienceIds(p).includes(row.id));
   const local=groups.filter(g=>String(g.audienceId||'')===row.id);
   const cells=local.map(g=>cell(g.name||'Grupo sin nombre',audGroupMembers(x,g),0,row.applies));
   const localIds=new Set(cells.flatMap(c=>c.ids));
   const ungrouped=people.filter(p=>!localIds.has(String(p.id))&&!crossIds.has(String(p.id)));
   const crossOnly=people.filter(p=>!localIds.has(String(p.id))&&crossIds.has(String(p.id)));
   if(ungrouped.length)cells.push(cell('Sin grupo',ungrouped,0,row.applies));
   if(crossOnly.length)cells.push(cell('Solo grupos interaudiencias',crossOnly,0,row.applies));
   const unregistered=Math.max(0,(row.declared??0)-people.length);
   if(unregistered)cells.push(cell('Sin registro individual',[],unregistered));
   return {id:row.id,name:row.a.name||'Sin nombre',total:people.length,cells};
  });
  if(cross.length)sections.push({id:'__cross__',name:'Grupos interaudiencias',total:crossIds.size,cells:cross.map(g=>cell(g.name||'Grupo sin nombre',audGroupMembers(x,g)))});
  const known=new Set(audiences.map(a=>String(a.id))),unassigned=all.filter(p=>!audPersonAudienceIds(p).some(id=>known.has(id)));
  if(unassigned.length)sections.push({id:'__unassigned__',name:'Sin audiencia',total:unassigned.length,cells:[cell('Sin audiencia ni grupo',unassigned.filter(p=>!crossIds.has(String(p.id)))),cell('En grupos interaudiencias',unassigned.filter(p=>crossIds.has(String(p.id))))].filter(c=>c.assigned)});
  return {sections,total:all.length};
 }
 function cellsHTML(x,rows){
  const model=cellModel(x,ecosystemScope),q=ecosystemSearch.trim().toLocaleLowerCase('es');
  const unit=formationUnit([...rows,...model.sections.flatMap(s=>s.cells)]);
  const visible=model.sections.map(s=>({...s,cells:!q||s.name.toLocaleLowerCase('es').includes(q)?s.cells:s.cells.filter(c=>c.name.toLocaleLowerCase('es').includes(q))})).filter(s=>!q||s.name.toLocaleLowerCase('es').includes(q)||s.cells.length);
  const card=c=>{
   const figures=formationFigures(c,unit),cols=Math.min(10,Math.max(1,Math.ceil(Math.sqrt(figures.length*1.35))));
   const label=esc(c.name)+' · '+number(c.population)+' '+(c.population===1?'persona':'personas');
   const inside='<strong>'+esc(c.name)+'</strong><small>'+number(c.population)+' '+(c.population===1?'persona':'personas')+'</small>'+personField({...c,figures,cols});
   return c.ids.length?'<button type="button" class="ae-cell" aria-label="'+label+' · Gestionar personas" data-ids="'+esc(JSON.stringify(c.ids))+'" onclick="audEcoCell(this)">'+inside+'</button>':'<div class="ae-cell ae-cell-static">'+inside+'</div>';
  };
  return '<div class="ae-map-canvas"><div class="ae-formation ae-cell-formation">'+initiativeFront(x)+'<div class="ae-cell-sections">'+visible.map(s=>'<section class="ae-cell-section"><header><strong>'+esc(s.name)+'</strong><small>'+number(s.total)+' personas registradas únicas</small></header><div class="ae-cell-grid">'+(s.cells.length?s.cells.map(card).join(''):'<small>Sin grupos ni personas registradas</small>')+'</div></section>').join('')+(!visible.length?'<p>No encontramos audiencias ni grupos.</p>':'')+'</div></div><p class="ae-map-note">'+number(model.total)+' personas únicas en la iniciativa. '+(unit===1?'Cada figura representa una persona.':'Cada figura representa hasta '+number(unit)+' personas del mismo estado.')+' Las pertenencias múltiples pueden aparecer en varias células; los totales de personas únicas no se suman entre grupos.</p></div>';
 }
 function mapHTML(x,rows){
  if(ecosystemView==='cells')return cellsHTML(x,rows);
  const visible=matchingRows(rows);
  if(!visible.length)return `<div class="ae-empty"><svg viewBox="0 0 42 26" width="44" height="28" aria-hidden="true">${personGlyph('unknown','#7bded5')}${'<g transform="translate(14 0)">'+personGlyph('unknown','#7bded5')+'</g><g transform="translate(28 0)">'+personGlyph('unknown','#7bded5')+'</g>'}</svg><h3>${rows.length?'No encontramos esa audiencia':'Agrega tu primera audiencia'}</h3><p>${rows.length?'Prueba con otro nombre.':'Crea una audiencia o importa tus registros para construir el mapa.'}</p>${rows.length?'<button class="secondary" type="button" onclick="audEcoClearSearch()">Limpiar búsqueda</button>':'<button class="primary" type="button" onclick="audQuickNew()">Crear audiencia</button>'}</div>`;
  const {nodes}=formationLayout(visible,rows);
  // Limitar el frente a bloques equilibrados (p. ej. seis audiencias en 3 + 3).
  // Las filas se adaptan al ancho disponible sin reducir el tamaño de las figuras.
  const count=nodes.length,columns=count<=4?count:count<=6||count%4===1?3:4;
  const squadSize=Math.max(...nodes.map(n=>n.width));
  const formationWidth=columns*squadSize+(columns-1)*12;
  return `<div class="ae-map-canvas">
    <div class="ae-formation">
      ${initiativeFront(x)}
      <div class="ae-squads" style="--ae-squad-size:${squadSize}px;--ae-formation-width:${formationWidth}px" role="group" aria-label="Red de audiencias, ${authorityActive()?'mayor incidencia registrada al frente':'niveles de adopción más desarrollados al frente'}">
        ${nodes.map(squadNode).join('')}
      </div>
    </div>
    <div class="ae-tooltip" id="ae-tooltip" role="tooltip" hidden><strong data-ae-name></strong><span data-ae-population></span><span data-ae-adoption></span><span data-ae-stages></span></div>
   </div>`;
 }
 function percentage(count,total){return total?(100*count/total).toLocaleString('es-CO',{maximumFractionDigits:1})+'%':'—';}
 function detailHTML(x,row){
  if(!row)return '';
  const {a,assigned,declared,applies,total,counts,behaviors}=row,byAuthority=row.scope===AUTHORITY_SCOPE,levels=ranks(row.scope);
  const detail=applies&&total?`<div class="ae-detail-bar" aria-label="Distribución de ${byAuthority?'incidencia':'adopción'}">${levels.filter(([k])=>counts[k]).map(([k,m])=>`<i style="flex:${counts[k]};background:${m.color}"></i>`).join('')}</div><div class="ae-detail-stages">${levels.map(([key,m])=>`<div><i style="background:${m.color}"></i><span>${esc(m.label)}</span><b>${number(counts[key])}</b><small>${percentage(counts[key],total)}</small></div>`).join('')}</div>`:
    `<p class="ae-detail-empty">${applies?'Todavía no hay personas asignadas para esta valoración.':'Este comportamiento no aplica a esta audiencia.'}</p>`;
  const scope=scopeBehavior(x,ecosystemScope);
  return `<section class="ae-detail" id="ae-detail" aria-labelledby="ae-detail-name">
    <header><div><small>${esc(a.kind||'Audiencia')}</small><h3 id="ae-detail-name">${esc(a.name||'Sin nombre')}</h3></div><button type="button" class="ae-detail-close" aria-label="Cerrar ficha de audiencia" onclick="audEcoSelect(null)">×</button></header>
    <p class="ae-detail-meta"><b>${number(assigned)}</b> persona(s) asignadas ${declared!==null?' · '+number(declared)+' declaradas':''}</p>
    ${row.population>assigned?`<p class="ae-detail-meta">${number(row.population-assigned)} sin registro individual</p>`:''}
    ${a.team||a.direction?`<p class="ae-detail-meta">${esc([a.direction,a.team].filter(Boolean).join(' · '))}</p>`:''}
    <h4>${byAuthority?'Incidencia':'Adopción'}</h4><p class="ae-scope-note">${byAuthority?'Clasificación registrada':scope?esc(audBehaviorName(scope)):'Estado transversal'} · ${number(total)} personas ${byAuthority?'asignadas':'aplicables'}</p>${detail}
    <div class="ae-detail-primary"><button type="button" class="primary" onclick="audEcoPeople(${audArgs(row.id)})">Ver personas</button><button type="button" class="secondary" onclick="audEcoAddPerson(${audArgs(row.id)})">＋ Agregar</button></div>
    <details class="ae-detail-fold"><summary>Comportamientos asociados <span>${number(behaviors.length)}</span></summary><ul>${behaviors.map(b=>`<li>${esc(audBehaviorName(b))}</li>`).join('')||'<li>Sin comportamientos asociados.</li>'}</ul></details>
    <details class="ae-detail-fold"><summary>Caracterización <span aria-hidden="true">⌄</span></summary><dl><dt>Incidencia</dt><dd>${esc(a.authority||'Sin clasificar')}</dd><dt>Posicionamiento</dt><dd>${esc(a.position||'Sin clasificar')}</dd><dt>Impacto</dt><dd>${esc(a.impact||'Sin evaluar')}</dd><dt>Cuadrante</dt><dd>${esc(audQuadrant(a)||'Sin clasificar')}</dd></dl>${a.classificationEvidence?`<p>${esc(a.classificationEvidence)}</p>`:''}</details>
    <div class="ae-detail-actions"><button type="button" class="secondary" onclick="audHomeEdit(${audArgs(row.id)})">Editar audiencia</button>${byAuthority?`<button type="button" class="secondary" onclick="audEcoIncidence(${audArgs(row.id)})">Mapa estratégico ↗</button>`:applies?`<button type="button" class="secondary" onclick="audEcoAdoption(${audArgs(row.id)})">Ver adopción ↗</button>`:''}</div>
   </section>`;
 }
 function ecosystemHTML(x){
  const rows=ecosystemModel(x,ecosystemScope),visible=matchingRows(rows),active=visible.find(r=>r.id===ecosystemSelected);
  const people=[...new Map((x.audiencePeople||[]).filter(p=>p.id!=null&&String(p.id)!=='').map(p=>[String(p.id),p])).values()],classified=people.filter(p=>!!audQuadrant(p)).length;
  const associated=(x.behaviors||[]).filter(b=>rows.some(r=>behaviorAppliesToAudience(b,r.a))).length;
  const options=(x.behaviors||[]).filter(b=>b.id).map(b=>`<option value="${esc(b.id)}" ${String(b.id)===ecosystemScope?'selected':''}>${esc(audBehaviorName(b))}</option>`).join('');
  return `<section class="ae-ecosystem panel">
    <div class="ae-heading"><div><h2>Red de audiencias</h2><p>${number(rows.length)} audiencias · ${number(people.length)} personas registradas · ${number(associated)} comportamientos asociados</p></div><button type="button" class="ae-text-button" onclick="audEcoStrategic()">Mapa estratégico ↗</button></div>
    <div class="ae-compact-stats"><span>${number(classified)} de ${number(people.length)} personas clasificadas</span><button class="ae-text-button" type="button" onclick="audEcoAllPeople()">Gestionar personas ↗</button></div>
    ${(rows.length||ecosystemView==='cells')?`<div class="ae-controls"><label>Ver en la red<select id="ae-scope" onchange="audEcoScope(this.value)"><option value="${AUD_GENERAL_ADOPTION}" ${ecosystemScope===AUD_GENERAL_ADOPTION?'selected':''}>Adopción transversal</option><option value="${AUTHORITY_SCOPE}" ${authorityActive()?'selected':''}>Incidencia de personas</option>${options?'<optgroup label="Por comportamiento">'+options+'</optgroup>':''}</select></label><label>${ecosystemView==='cells'?'Buscar audiencia o grupo':'Buscar audiencia'}<input id="ae-search" type="search" value="${esc(ecosystemSearch)}" placeholder="${ecosystemView==='cells'?'Nombre de audiencia o grupo':'Nombre de audiencia'}" oninput="audEcoSearch(this.value)"></label></div>`:''}
    <div class="ae-view-switch" role="group" aria-label="Vista de la red"><button type="button" class="${ecosystemView==='audiences'?'primary':'secondary'}" aria-pressed="${ecosystemView==='audiences'}" onclick="audEcoView('audiences')">Por audiencias</button><button type="button" class="${ecosystemView==='cells'?'primary':'secondary'}" aria-pressed="${ecosystemView==='cells'}" onclick="audEcoView('cells')">Por células</button></div><div class="ae-workspace${active?' has-detail':''}"><div class="ae-map-pane"><div id="ae-map-content">${mapHTML(x,rows)}</div>
       ${(rows.length||ecosystemView==='cells')?`<div class="ae-legend">${ranks(ecosystemScope).map(([key,m])=>`<span>${legendGlyph(key,m.color)}${esc(m.label)}</span>`).join('')}${ecosystemScope!==AUD_GENERAL_ADOPTION&&!authorityActive()?`<span>${legendGlyph('notApplicable','#839daf')}No aplica</span>`:''}<span>${legendGlyph('unregistered','#aec4cc')}Sin registro individual</span></div><p class="ae-map-note" ${ecosystemView==='cells'?'hidden':''}>${formationUnit(rows)===1?'Cada figura representa una persona.':'Cada figura representa hasta '+number(formationUnit(rows))+' personas del mismo estado.'} ${authorityActive()?'Mayor incidencia':'Mayor adopción'} al frente de cada grupo. Se muestra la población declarada o asignada (la mayor); una persona puede pertenecer a varias audiencias.</p>`:''}
    </div>${detailHTML(x,active)}</div>
   </section>`;
 }
 function groupFilter(id){
  audPersonFilters={audienceId:String(id),team:'',direction:'',search:''};
  audFilterRows=[];audPeoplePage=0;audPeopleView=authorityActive()?'authority':'adoption';audBehaviorId=authorityActive()?AUD_GENERAL_ADOPTION:ecosystemScope;
 }
 window.audEcoView=function(view){ecosystemView=view==='cells'?'cells':'audiences';ecosystemSelected=null;ecosystemSearch='';audUIRender();};
 window.audEcoCell=function(el){const ids=JSON.parse(el.dataset.ids||'[]');if(Array.isArray(ids)&&ids.length)GI.openCell(ids,ecosystemScope);};
 window.audEcoScope=function(scope){
  ecosystemScope=scope===AUTHORITY_SCOPE||scope===AUD_GENERAL_ADOPTION||scopeBehavior(current(),scope)?String(scope):AUD_GENERAL_ADOPTION;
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
   const target=document.getElementById('ae-map-content');if(target)target.innerHTML=mapHTML(x,rows);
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
   if(typeof window.matchMedia==='function'&&window.matchMedia('(max-width: 1100px)').matches)jump('#ae-detail');
  }else if(previous){
   [...document.querySelectorAll('.ae-node')].find(node=>node.dataset.audienceId===previous)?.focus({preventScroll:true});
  }
 };
 window.audEcoPreview=function(node){
  const row=ecosystemModel(current(),ecosystemScope).find(r=>r.id===node.dataset.audienceId),
    canvas=node.closest('.ae-map-canvas'),tip=canvas?.querySelector('#ae-tooltip');
  if(!row||!tip)return;
  tip.querySelector('[data-ae-population]').textContent=number(row.assigned)+' persona(s) asignadas'+(row.declared!==null?' · '+number(row.declared)+' declaradas':'');
  const role=Object.prototype.hasOwnProperty.call(AUD_AUTH,row.a.authority)?' · '+row.a.authority:'';
  tip.querySelector('[data-ae-name]').textContent=(row.a.name||'Sin nombre')+role;
  tip.querySelector('[data-ae-adoption]').textContent=!row.applies?'No aplica a esta audiencia':row.total?number(row.evidenced)+' de '+number(row.total)+(row.scope===AUTHORITY_SCOPE?' personas clasificadas':' personas con evidencia de adopción'):'Sin personas registradas para esta valoración';
  tip.querySelector('[data-ae-stages]').textContent=[
   ...ranks(row.scope).filter(([key])=>row.counts[key]>0).map(([key,meta])=>meta.label+': '+number(row.counts[key])),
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
  audPersonFilters={audienceId:'',direction:'',team:'',search:''};audFilterRows=[];audPeoplePage=0;
  audPeopleView=authorityActive()?'authority':'adoption';audBehaviorId=authorityActive()?AUD_GENERAL_ADOPTION:ecosystemScope;window.audHomePeople();
 };
 window.audEcoStrategic=function(){
  audPersonFilters={audienceId:'',direction:'',team:'',search:''};audFilterRows=[];audienceQuadrantFilter='';audienceFilter='';audDistributionView='strategic';window.audHomeTab('mapa');
 };
 window.audEcoPeople=function(id){if(!audienceById(current(),id))return;groupFilter(id);window.audHomePeople();};
 window.audEcoAddPerson=function(id){if(!audienceById(current(),id))return;groupFilter(id);audOpenPersonForm();};
 window.audEcoIncidence=function(id){
  if(!audienceById(current(),id))return;groupFilter(id);audienceQuadrantFilter='';audienceFilter='';audDistributionView='strategic';window.audHomeTab('mapa');
 };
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
 window.audHomeEdit=function(id){audEditAudience(id);};
 window.audHomePeople=function(){
  audienceTab='registro';audPeopleExpanded=true;render();
  const people=document.querySelector('#ah-aud-setup .aud-people-panel details');
  if(people){people.open=true;jump('#ah-aud-setup .aud-people-panel');}
 };
 window.audHomeGroups=function(){
  audienceTab='registro';audGroupsOpen=true;audPeopleExpanded=true;render();
  const group=document.querySelector('#aud-groups-panel details');
  if(group){group.open=true;jump('#aud-groups-panel');}
 };
 window.audHomeTab=function(tab){
  audienceTab=['ecosistema','registro','individual','mapa'].includes(tab)?tab:'ecosistema';
  render();jump('#ah-workmode');
 };
 window.audienceRegistration=function(x){return '<div class="ah-workspace" id="ah-aud-setup">'+originalRegistration(x)+'</div>';};
 window.audEcoModel=ecosystemModel;
 window.audEcoCellModel=cellModel;
 window.audEcoLayout=formationLayout;

 window.audienceManagementPage=function(x){
  if(ecosystemInitiative!==String(x.id)){
   if(ecosystemInitiative!==null)audienceTab='ecosistema';
   ecosystemInitiative=String(x.id);ecosystemSelected=null;ecosystemScope=AUD_GENERAL_ADOPTION;ecosystemSearch='';ecosystemView='audiences';
  }
  audInitPeopleUI(x);
  if(typeof graphSyncAudiences==='function'&&graphSyncAudiences(x))save();
  if(ecosystemScope!==AUTHORITY_SCOPE&&ecosystemScope!==AUD_GENERAL_ADOPTION&&!scopeBehavior(x,ecosystemScope))ecosystemScope=AUD_GENERAL_ADOPTION;
  if(ecosystemSelected&&!audienceById(x,ecosystemSelected))ecosystemSelected=null;
  const audiences=x.audiences||[],people=x.audiencePeople||[];
  const qcounts=Object.fromEntries(QUADRANTS.map(q=>[q,0]));
  (people.length?people:audiences).forEach(a=>{const q=audQuadrant(a);if(q)qcounts[q]++;});
  const tabs=[['ecosistema','Red de audiencias'],['registro','Personas y gestión'],['individual','Gestión individual'],['mapa','Distribución y estrategias']];
  const navigation=`<div class="ah-nav ae-navigation" id="ah-workmode" role="group" aria-label="Vista de gestión"><div class="ah-nav-tabs">${tabs.map(([key,label])=>`<button type="button" aria-pressed="${audienceTab===key}" class="${audienceTab===key?'is-active':''}" onclick="audHomeTab('${key}')">${label}</button>`).join('')}</div><div class="ah-nav-actions"><button type="button" class="ah-action-secondary" onclick="audHomeImport()">↑ Importar Excel</button><button type="button" class="ah-action-secondary" onclick="audOpenPersonForm()">＋ Persona</button><button type="button" class="ah-action-secondary" onclick="audHomeGroups()">＋ Grupo</button><button type="button" class="ah-action-primary" onclick="audQuickNew()">＋ Audiencia</button></div></div>`;
  const content=audienceTab==='individual'?GI.view(x):audienceTab==='registro'?audienceRegistration(x):audienceTab==='mapa'?'<div class="ah-map-content">'+audienceMap(x,qcounts)+audDrawerHTML(x)+'</div>':ecosystemHTML(x);
  return hcxHero('Gestión de audiencias',x,'Personas y grupos que hacen posible el cambio.','RDAIM · DISEÑO','◎')+'<div class="ah-home">'+navigation+content+'</div>';
 };
})();
