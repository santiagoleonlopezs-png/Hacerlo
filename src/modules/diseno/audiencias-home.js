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

 let ecosystemInitiative=null,ecosystemSelected=null,ecosystemScope=AUD_GENERAL_ADOPTION,ecosystemSearch='',ecosystemCell=null;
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
 function squadNode(n,section){
  const selected=ecosystemSelected===n.id;
  const orbital=orbitLayout(n,section?.cells||[]);
  const status=!n.applies?'No aplica':!n.total?'Sin personas registradas para esta valoración':number(n.evidenced)+' de '+number(n.total)+(n.scope===AUTHORITY_SCOPE?' clasificadas':' con evidencia');
  const authority=Object.prototype.hasOwnProperty.call(AUD_AUTH,n.a.authority)?n.a.authority:'';
   const readable=(n.a.name||'Sin nombre')+', '+number(n.population)+' personas representadas, '+number(n.assigned)+' asignadas. '+status+'.'+(authority?' Incidencia de la audiencia: '+authority+'.':'')+' '+groupDistributionText(section);
  return `<div class="ae-squad-unit${orbital.cells.length?' ae-has-orbit':''}" style="--ae-squad-width:${n.width}px;--ae-unit-width:${orbital.width}px;--ae-cell-height:${orbital.height}px"><button type="button" class="ae-node ae-squad${selected?' is-selected':''}${n.applies?'':' is-not-applicable'}" style="--ae-squad-width:${n.width}px" aria-pressed="${selected}" aria-label="${esc(readable)}" data-audience-id="${esc(n.id)}" onpointerenter="if(event.pointerType!=='touch')audEcoPreview(this)" onpointerleave="audEcoHidePreview()" onfocus="audEcoPreview(this)" onblur="audEcoHidePreview()" onclick="audEcoSelect(this.dataset.audienceId)">
    <span class="ae-squad-heading">
      <span class="ae-squad-name">${esc(n.a.name||'Sin nombre')}</span>
      <span class="ae-squad-meta"><strong>${number(n.population)}</strong> ${n.population===1?'persona':'personas'}</span>
    </span>
    <span class="ae-squad-ranks">${personField(n)}</span>
    ${!n.applies?'<span class="ae-squad-scope">No aplica</span>':''}
   </button>${orbitHTML(orbital,section)}</div>`;
 }
 function initiativeFront(x){
  return `<div class="ae-initiative-front"><span class="ae-initiative-flag" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"><path d="M5 21V4m0 1c4-4 9 4 15 0v11c-6 4-11-4-15 0"/></svg></span><div><small>Iniciativa</small><strong>${esc(x.name||'Iniciativa activa')}</strong></div></div>`;
 }
 function legendGlyph(key,color){return '<svg viewBox="0 0 14 24" width="10" height="17" aria-hidden="true">'+personGlyph(key,color)+'</svg>';}
 function searchKey(v){return String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('es');}
 function matchingRows(rows,model){
  const q=searchKey(ecosystemSearch.trim());
  if(!q)return rows;
   return rows.filter(r=>searchKey(r.a.name).includes(q)||model?.sections.find(s=>s.id===r.id)?.cells.some(c=>isRealGroup(c)&&searchKey(c.name).includes(q)));
 }
 function cellModel(x,scope=AUD_GENERAL_ADOPTION){
  const unique=people=>[...new Map(people.filter(p=>p.id!=null&&String(p.id)!=='').map(p=>[String(p.id),p])).values()];
  const all=unique(x.audiencePeople||[]),groups=audGroups(x),audiences=x.audiences||[],rows=ecosystemModel(x,scope);
  const cross=groups.filter(g=>!g.audienceId).map(g=>({g,people:unique(audGroupMembers(x,g))}));
  const crossIds=new Set(cross.flatMap(({people})=>people.map(p=>String(p.id))));
  const cell=(name,people,extra=0,applies=true,kind='local',groupId='')=>{
   people=unique(people);
   const summary=scope===AUTHORITY_SCOPE?authoritySummary(people):applies?audAdoptionSummary(x,scope,people):{total:0,counts:zeroStages()};
   return {name,people,ids:people.map(p=>String(p.id)),assigned:people.length,population:people.length+extra,total:summary.total,counts:summary.counts,scope,kind,groupId:String(groupId||''),key:groupId?'group:'+String(groupId):kind};
  };
  const sections=rows.map(row=>{
   const people=all.filter(p=>audPersonAudienceIds(p).includes(row.id));
   const local=groups.filter(g=>String(g.audienceId||'')===row.id);
   const cells=local.map(g=>cell(g.name||'Grupo sin nombre',audGroupMembers(x,g),0,row.applies,'local',g.id));
   const localIds=new Set(cells.flatMap(c=>c.ids));
   const ungrouped=people.filter(p=>!localIds.has(String(p.id))&&!crossIds.has(String(p.id)));
   for(const {g,people:members} of cross){
    const subset=members.filter(p=>audPersonAudienceIds(p).includes(row.id));
    if(subset.length)cells.push(cell(g.name||'Grupo sin nombre',subset,0,row.applies,'cross',g.id));
   }
   if(ungrouped.length)cells.push(cell('Sin grupo',ungrouped,0,row.applies,'ungrouped'));
   const unregistered=Math.max(0,(row.declared??0)-people.length);
   if(unregistered)cells.push(cell('Sin registro individual',[],unregistered,true,'unregistered'));
   return {id:row.id,name:row.a.name||'Sin nombre',total:people.length,cells};
  });
  if(cross.length)sections.push({id:'__cross__',name:'Grupos interaudiencias',total:crossIds.size,cells:cross.map(({g,people})=>cell(g.name||'Grupo sin nombre',people,0,true,'cross',g.id))});
  const known=new Set(audiences.map(a=>String(a.id))),unassigned=all.filter(p=>!audPersonAudienceIds(p).some(id=>known.has(id)));
  if(unassigned.length){
   const cells=cross.map(({g,people})=>cell(g.name||'Grupo sin nombre',people.filter(p=>!audPersonAudienceIds(p).some(id=>known.has(id))),0,true,'cross',g.id)).filter(c=>c.assigned);
   const noGroup=unassigned.filter(p=>!crossIds.has(String(p.id)));
   if(noGroup.length)cells.push(cell('Sin grupo',noGroup,0,true,'ungrouped'));
   sections.push({id:'__unassigned__',name:'Sin audiencia',total:unassigned.length,cells});
  }
  return {sections,total:all.length};
 }
 // Solo los grupos reales tienen órbitas y fichas. La población sin grupo
 // sigue disponible como dato, sin convertirla en un grupo ficticio.
 function isRealGroup(c){return c.kind==='local'||c.kind==='cross';}
 function groupDistributionText(section,separator=' · '){
  const groups=(section?.cells||[]).filter(isRealGroup);
  if(!groups.length)return 'Sin grupos asociados';
  const grouped=new Set(groups.flatMap(c=>c.ids));
  const withGroup=grouped.size,withoutGroup=Math.max(0,section.total-withGroup);
  return number(groups.length)+(groups.length===1?' grupo asociado':' grupos asociados')+separator+
   number(withGroup)+(withGroup===1?' persona con grupo':' personas con grupo')+' · '+number(withoutGroup)+' sin grupo';
 }
 // Las siluetas son la única representación de la población; las órbitas resumen pertenencias.
 function cellSegments(c){
  const segments=ranks(c.scope).map(([key,m])=>({color:m.color,n:c.counts[key]||0,label:m.label})).filter(v=>v.n);
  if(c.assigned>c.total)segments.push({color:'#839daf',n:c.assigned-c.total,label:'No aplica'});
  return segments;
 }
 function cellKind(c){return c.kind==='cross'?'Grupo interaudiencias':c.kind==='ungrouped'?'Personas sin grupo':'Grupo de audiencia';}
 function orbitLayout(n,cells){
   cells=cells.filter(isRealGroup);
  if(!cells.length)return {cells,width:n.width,height:0,positions:[],overflow:[]};
  const fieldWidth=Math.round(n.cols*18*.70),fieldHeight=Math.round(Math.ceil(n.figures.length/n.cols)*28*.70);
  const main=cells.slice(0,10),k=main.length,sideOnly=k<=2;
  const width=Math.max(k>=7?332:268,fieldWidth+138),rx=width/2-34;
  const ry=sideOnly?0:Math.max(k>=7?106:72,fieldHeight/2+46);
  const height=sideOnly?Math.max(fieldHeight+8,70):2*ry+64;
  const positions=main.map((c,i)=>{
   let angle=sideOnly?(i===0?0:Math.PI):(-Math.PI/2+2*Math.PI*i/k);
   // Con tres o cuatro células se aprovechan las diagonales, no una pila bajo el grupo.
   if(k===4)angle+=Math.PI/4;
   return {c,x:50+100*rx*Math.cos(angle)/width,y:50+100*ry*Math.sin(angle)/height};
  });
  return {cells,width,height,positions,overflow:cells.slice(10)};
 }
 function cellChip(c,section,position=null){
  const segments=cellSegments(c);let from=0;
  const stops=segments.map(v=>{const to=from+100*v.n/c.assigned,out=v.color+' '+from+'% '+to+'%';from=to;return out;});
  if(stops.length===1)stops.push(segments[0].color+' 100%');
  const ring=stops.length?'conic-gradient('+stops.join(',')+')':'#597584';
  const title=c.name+' · '+number(c.assigned)+' '+(c.assigned===1?'persona':'personas')+' · '+cellKind(c)+(segments.length?' · '+segments.map(v=>v.label+': '+number(v.n)).join(', '):'');
  const selected=ecosystemCell?.sectionId===section.id&&ecosystemCell?.key===c.key;
  const short=String(c.name).split(/\s*[(\/]/)[0].trim()||c.name;
  return '<button type="button" class="ae-cell-chip'+(c.kind==='cross'?' ae-cell-cross':'')+(selected?' is-selected':'')+'" style="--ae-dot:'+ring+(position?';--ae-x:'+position.x+'%;--ae-y:'+position.y+'%':'')+'" aria-label="'+esc(title+' · Abrir ficha')+'" aria-pressed="'+selected+'" aria-describedby="ae-tooltip" data-section="'+esc(section.id)+'" data-cell="'+esc(c.key)+'" onpointerenter="if(event.pointerType!==\'touch\')audEcoCellPreview(this)" onpointerleave="audEcoHidePreview()" onfocus="audEcoCellPreview(this)" onblur="audEcoHidePreview()" onclick="audEcoCell(this)"><span class="ae-cell-orb"><b>'+number(c.assigned)+'</b></span><small class="ae-cell-label">'+esc(short)+'</small></button>';
 }
 function orbitHTML(layout,section){
  if(!layout.cells.length)return '';
   return '<div class="ae-cell-layer" aria-label="Grupos de la audiencia">'+layout.positions.map(p=>cellChip(p.c,section,p)).join('')+'</div>'+(layout.overflow.length?'<div class="ae-cell-chips" aria-label="Más grupos">'+layout.overflow.map(c=>cellChip(c,section)).join('')+'</div>':'');
 }
 function cellChips(section){
   const visible=section.cells.filter(isRealGroup);
   return visible.length?'<div class="ae-cell-chips" aria-label="Grupos">'+visible.map(c=>cellChip(c,section)).join('')+'</div>':'';
 }
 function findCell(x,selection=ecosystemCell){
  if(!selection)return null;
   const section=cellModel(x,ecosystemScope).sections.find(s=>s.id===selection.sectionId),cell=section?.cells.find(c=>isRealGroup(c)&&c.key===selection.key);
  return cell?{section,cell}:null;
 }
 function mapHTML(x,rows){
  const model=cellModel(x,ecosystemScope),visible=matchingRows(rows,model),q=searchKey(ecosystemSearch.trim());
   const extras=model.sections.filter(s=>s.id==='__unassigned__'||s.id==='__cross__').map(s=>({...s,withoutGroup:s.cells.find(c=>c.kind==='ungrouped')?.assigned||0,cells:s.cells.filter(c=>isRealGroup(c)&&(s.id!=='__cross__'||!c.assigned)&&(!q||searchKey(s.name).includes(q)||searchKey(c.name).includes(q)))})).filter(s=>s.cells.length||(s.id==='__unassigned__'&&(!q||searchKey(s.name).includes(q))));
  if(!visible.length&&!extras.length)return `<div class="ae-empty"><svg viewBox="0 0 42 26" width="44" height="28" aria-hidden="true">${personGlyph('unknown','#7bded5')}${'<g transform="translate(14 0)">'+personGlyph('unknown','#7bded5')+'</g><g transform="translate(28 0)">'+personGlyph('unknown','#7bded5')+'</g>'}</svg><h3>${q?'No encontramos esa audiencia o grupo':'Agrega tu primera audiencia'}</h3><p>${q?'Prueba con otro nombre.':'Crea una audiencia o importa tus registros para construir el mapa.'}</p>${q?'<button class="secondary" type="button" onclick="audEcoClearSearch()">Limpiar búsqueda</button>':'<button class="primary" type="button" onclick="audQuickNew()">Crear audiencia</button>'}</div>`;
  const {nodes}=formationLayout(visible,rows);
  const count=nodes.length,columns=count<=4?count:count<=6||count%4===1?3:4;
  const squadSize=Math.max(138,...nodes.map(n=>n.width));
  const widths=nodes.map(n=>orbitLayout(n,model.sections.find(s=>s.id===n.id)?.cells||[]).width).sort((a,b)=>b-a);
  const formationWidth=widths.slice(0,columns).reduce((sum,w)=>sum+w,0)+Math.max(0,columns-1)*12;
  return `<div class="ae-map-canvas">
    <div class="ae-formation">
      ${initiativeFront(x)}
      ${nodes.length?`<div class="ae-squads" style="--ae-squad-size:${squadSize}px;--ae-formation-width:${formationWidth}px" role="group" aria-label="Red de audiencias, ${authorityActive()?'mayor incidencia registrada al frente':'niveles de adopción más desarrollados al frente'}">
        ${nodes.map(n=>squadNode(n,model.sections.find(s=>s.id===n.id))).join('')}
      </div>`:''}
       ${extras.map(s=>'<div class="ae-cell-extra"><small>'+esc(s.name+(s.id==='__unassigned__'?' · '+number(s.total)+(s.total===1?' persona':' personas')+(s.withoutGroup?' · '+number(s.withoutGroup)+' sin grupo':''):''))+'</small>'+cellChips(s)+'</div>').join('')}
    </div>
     <div class="ae-tooltip" id="ae-tooltip" role="tooltip" hidden><strong data-ae-name></strong><span data-ae-population></span><span data-ae-adoption></span><span data-ae-stages></span><span data-ae-groups hidden></span></div>
   </div>`;
 }
 function percentage(count,total){return total?(100*count/total).toLocaleString('es-CO',{maximumFractionDigits:1})+'%':'—';}
 function detailHTML(x,row,section){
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
     <h4>Distribución en grupos</h4><p class="ae-scope-note">${esc(groupDistributionText(section))}</p>
    <div class="ae-detail-primary"><button type="button" class="primary" onclick="audEcoPeople(${audArgs(row.id)})">Ver personas</button><button type="button" class="secondary" onclick="audEcoAddPerson(${audArgs(row.id)})">＋ Agregar</button></div>
    <details class="ae-detail-fold"><summary>Comportamientos asociados <span>${number(behaviors.length)}</span></summary><ul>${behaviors.map(b=>`<li>${esc(audBehaviorName(b))}</li>`).join('')||'<li>Sin comportamientos asociados.</li>'}</ul></details>
    <details class="ae-detail-fold"><summary>Caracterización <span aria-hidden="true">⌄</span></summary><dl><dt>Incidencia</dt><dd>${esc(a.authority||'Sin clasificar')}</dd><dt>Posicionamiento</dt><dd>${esc(a.position||'Sin clasificar')}</dd><dt>Impacto</dt><dd>${esc(a.impact||'Sin evaluar')}</dd><dt>Cuadrante</dt><dd>${esc(audQuadrant(a)||'Sin clasificar')}</dd></dl>${a.classificationEvidence?`<p>${esc(a.classificationEvidence)}</p>`:''}</details>
    <div class="ae-detail-actions"><button type="button" class="secondary" onclick="audHomeEdit(${audArgs(row.id)})">Editar audiencia</button>${byAuthority?`<button type="button" class="secondary" onclick="audEcoIncidence(${audArgs(row.id)})">Mapa estratégico ↗</button>`:applies?`<button type="button" class="secondary" onclick="audEcoAdoption(${audArgs(row.id)})">Ver adopción ↗</button>`:''}</div>
   </section>`;
 }
 function cellDetailHTML(x,entry){
  if(!entry)return '';
  const {section,cell:c}=entry,segments=cellSegments(c),scope=scopeBehavior(x,ecosystemScope);
  const allGroup=c.kind==='cross'&&c.groupId?audGroups(x).find(g=>String(g.id)===c.groupId):null;
  const names=c.people.map(p=>'<li>'+esc(p.name||p.nombre||'Sin nombre')+'</li>').join('');
  return `<section class="ae-detail ae-cell-detail" id="ae-detail" aria-labelledby="ae-detail-name">
   <header><div><small>${esc(cellKind(c))} · ${esc(section.name)}</small><h3 id="ae-detail-name">${esc(c.name)}</h3></div><button type="button" class="ae-detail-close" aria-label="Cerrar ficha de grupo" onclick="audEcoCloseCell()">×</button></header>
   <p class="ae-detail-meta"><b>${number(c.assigned)}</b> ${c.assigned===1?'persona registrada':'personas registradas'}</p>
   <h4>${authorityActive()?'Incidencia':'Adopción'}</h4><p class="ae-scope-note">${authorityActive()?'Clasificación registrada':scope?esc(audBehaviorName(scope)):'Estado transversal'}</p>
   ${segments.length?`<div class="ae-detail-bar">${segments.map(v=>'<i style="flex:'+v.n+';background:'+v.color+'"></i>').join('')}</div><div class="ae-detail-stages">${segments.map(v=>'<div><i style="background:'+v.color+'"></i><span>'+esc(v.label)+'</span><b>'+number(v.n)+'</b><small>'+percentage(v.n,c.assigned)+'</small></div>').join('')}</div>`:'<p class="ae-detail-empty">Sin integrantes registrados.</p>'}
   ${c.ids.length?'<div class="ae-detail-primary"><button type="button" class="primary" onclick="audEcoManageCell()">Gestionar integrantes</button>'+ (allGroup&&audGroupMembers(x,allGroup).length>c.assigned?'<button type="button" class="secondary" onclick="audEcoManageCell(true)">Ver grupo interaudiencias completo</button>':'')+'</div>':''}
   ${names?'<details class="ae-detail-fold"><summary>Integrantes <span>'+number(c.assigned)+'</span></summary><ul class="ae-cell-members">'+names+'</ul></details>':''}
  </section>`;
 }
 function ecosystemHTML(x){
  const rows=ecosystemModel(x,ecosystemScope),model=cellModel(x,ecosystemScope),visible=matchingRows(rows,model),active=visible.find(r=>r.id===ecosystemSelected),cellActive=findCell(x);
  const people=[...new Map((x.audiencePeople||[]).filter(p=>p.id!=null&&String(p.id)!=='').map(p=>[String(p.id),p])).values()],classified=people.filter(p=>!!audQuadrant(p)).length;
  const associated=(x.behaviors||[]).filter(b=>rows.some(r=>behaviorAppliesToAudience(b,r.a))).length;
  const options=(x.behaviors||[]).filter(b=>b.id).map(b=>`<option value="${esc(b.id)}" ${String(b.id)===ecosystemScope?'selected':''}>${esc(audBehaviorName(b))}</option>`).join('');
  return `<section class="ae-ecosystem panel">
    <div class="ae-heading"><div><h2>Red de audiencias</h2><p>${number(rows.length)} audiencias · ${number(people.length)} personas registradas · ${number(associated)} comportamientos asociados</p></div><button type="button" class="ae-text-button" onclick="audEcoStrategic()">Mapa estratégico ↗</button></div>
    <div class="ae-compact-stats"><span>${number(classified)} de ${number(people.length)} personas clasificadas</span><button class="ae-text-button" type="button" onclick="audEcoAllPeople()">Gestionar personas ↗</button></div>
    ${(rows.length||people.length||audGroups(x).length)?`<div class="ae-controls"><label>Ver en la red<select id="ae-scope" onchange="audEcoScope(this.value)"><option value="${AUD_GENERAL_ADOPTION}" ${ecosystemScope===AUD_GENERAL_ADOPTION?'selected':''}>Adopción transversal</option><option value="${AUTHORITY_SCOPE}" ${authorityActive()?'selected':''}>Incidencia de personas</option>${options?'<optgroup label="Por comportamiento">'+options+'</optgroup>':''}</select></label><label>Buscar audiencia o grupo<input id="ae-search" type="search" value="${esc(ecosystemSearch)}" placeholder="Nombre de audiencia o grupo" oninput="audEcoSearch(this.value)"></label></div>`:''}
    <div class="ae-workspace${active||cellActive?' has-detail':''}"><div class="ae-map-pane"><div id="ae-map-content">${mapHTML(x,rows)}</div>
       ${(rows.length||people.length||audGroups(x).length)?`<div class="ae-legend">${ranks(ecosystemScope).map(([key,m])=>`<span>${legendGlyph(key,m.color)}${esc(m.label)}</span>`).join('')}${ecosystemScope!==AUD_GENERAL_ADOPTION&&!authorityActive()?`<span>${legendGlyph('notApplicable','#839daf')}No aplica</span>`:''}<span>${legendGlyph('unregistered','#aec4cc')}Sin registro individual</span></div><p class="ae-map-note">${formationUnit(rows)===1?'Cada figura representa una persona.':'Cada figura representa hasta '+number(formationUnit(rows))+' personas del mismo estado.'} ${authorityActive()?'Mayor incidencia':'Mayor adopción'} al frente de cada grupo. Se muestra la población declarada o asignada (la mayor); una persona puede pertenecer a varias audiencias. Los círculos representan únicamente grupos reales, sin sumar población.</p>`:''}
    </div>${cellActive?cellDetailHTML(x,cellActive):detailHTML(x,active,model.sections.find(s=>s.id===active?.id))}</div>
   </section>`;
 }
 function groupFilter(id){
  audPersonFilters={audienceId:String(id),team:'',direction:'',search:''};
  audFilterRows=[];audPeoplePage=0;audPeopleView=authorityActive()?'authority':'adoption';audBehaviorId=authorityActive()?AUD_GENERAL_ADOPTION:ecosystemScope;
 }
 window.audEcoCell=function(el){
  const selection={sectionId:el.dataset.section,key:el.dataset.cell};if(!findCell(current(),selection))return;
  ecosystemSelected=null;ecosystemCell=selection;audUIRender();
  document.querySelector('.ae-detail-close')?.focus({preventScroll:true});
  if(typeof window.matchMedia==='function'&&window.matchMedia('(max-width: 1100px)').matches)jump('#ae-detail');
 };
 window.audEcoCloseCell=function(){
  const previous=ecosystemCell;ecosystemCell=null;audUIRender();
  [...document.querySelectorAll('.ae-cell-chip')].find(el=>el.dataset.section===previous?.sectionId&&el.dataset.cell===previous?.key)?.focus({preventScroll:true});
 };
 window.audEcoManageCell=function(full=false){
  const x=current(),entry=findCell(x);if(!entry)return;
  const {cell:c}=entry,group=full&&c.kind==='cross'?audGroups(x).find(g=>String(g.id)===c.groupId):null;
  const ids=group?audGroupMembers(x,group).map(p=>String(p.id)):c.ids;
  if(ids.length)GI.openCell([...new Set(ids)],ecosystemScope);
 };
 window.audEcoScope=function(scope){
  ecosystemScope=scope===AUTHORITY_SCOPE||scope===AUD_GENERAL_ADOPTION||scopeBehavior(current(),scope)?String(scope):AUD_GENERAL_ADOPTION;
  audUIRender();
 };
 window.audEcoSearch=function(value){
  ecosystemSearch=String(value||'');
  const x=current(),rows=ecosystemModel(x,ecosystemScope),visible=matchingRows(rows,cellModel(x,ecosystemScope));
  if(ecosystemCell||(ecosystemSelected&&!visible.some(r=>r.id===ecosystemSelected))){
   ecosystemCell=null;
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
  const previous=ecosystemSelected;ecosystemCell=null;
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
   const section=cellModel(current(),ecosystemScope).sections.find(s=>s.id===row.id),groupTip=tip.querySelector('[data-ae-groups]');
   groupTip.textContent='Distribución en grupos\n'+groupDistributionText(section,'\n');
   groupTip.hidden=false;
  positionTooltip(node,canvas,tip);
 };
 window.audEcoCellPreview=function(node){
  const entry=findCell(current(),{sectionId:node.dataset.section,key:node.dataset.cell}),canvas=node.closest('.ae-map-canvas'),tip=canvas?.querySelector('#ae-tooltip');
  if(!entry||!tip)return;const {section,cell:c}=entry;
  tip.querySelector('[data-ae-name]').textContent=c.name;
  tip.querySelector('[data-ae-population]').textContent=number(c.assigned)+(c.assigned===1?' persona · ':' personas · ')+cellKind(c);
  tip.querySelector('[data-ae-adoption]').textContent=section.name;
  tip.querySelector('[data-ae-stages]').textContent=cellSegments(c).map(v=>v.label+': '+number(v.n)).join(' · ')||'Sin integrantes registrados';
   tip.querySelector('[data-ae-groups]').hidden=true;
  positionTooltip(node,canvas,tip);
 };
 function positionTooltip(node,canvas,tip){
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
  // Al entrar desde el resumen individual, usar el mismo estado por persona.
  if(tab==='mapa'&&!audBehaviorId){
   audBehaviorId=AUD_GENERAL_ADOPTION;
   audPersonFilters.adoptionState='';
  }
  audienceTab=['ecosistema','registro','individual','mapa'].includes(tab)?tab:'ecosistema';
  render();jump('#ah-workmode');
 };
 window.audienceRegistration=function(x){return '<div class="ah-workspace" id="ah-aud-setup">'+originalRegistration(x)+'</div>';};
 window.audEcoModel=ecosystemModel;
 window.audEcoCellModel=cellModel;
 window.audEcoOrbitLayout=orbitLayout;
 window.audEcoLayout=formationLayout;

 window.audienceManagementPage=function(x){
  if(ecosystemInitiative!==String(x.id)){
   if(ecosystemInitiative!==null)audienceTab='ecosistema';
   ecosystemInitiative=String(x.id);ecosystemSelected=null;ecosystemScope=AUD_GENERAL_ADOPTION;ecosystemSearch='';ecosystemCell=null;
  }
  audInitPeopleUI(x);
  if(typeof graphSyncAudiences==='function'&&graphSyncAudiences(x))save();
  if(ecosystemScope!==AUTHORITY_SCOPE&&ecosystemScope!==AUD_GENERAL_ADOPTION&&!scopeBehavior(x,ecosystemScope))ecosystemScope=AUD_GENERAL_ADOPTION;
  if(ecosystemSelected&&!audienceById(x,ecosystemSelected))ecosystemSelected=null;
  const audiences=x.audiences||[],people=x.audiencePeople||[];
  const qcounts=Object.fromEntries(QUADRANTS.map(q=>[q,0]));
  (people.length?people:audiences).forEach(a=>{const q=audQuadrant(a);if(q)qcounts[q]++;});
  const tabs=[['ecosistema','Red de audiencias'],['registro','Caracterización de audiencias'],['individual','Gestión individual'],['mapa','Distribución y estrategia']];
  // Tras cada render, mantener visible la pestaña activa sin mover la página.
  if(typeof window.requestAnimationFrame==='function')window.requestAnimationFrame(()=>{
   const bar=document.querySelector('#ah-workmode .ah-nav-tabs'),active=bar?.querySelector('.is-active');
   if(!active||bar.scrollWidth<=bar.clientWidth)return;
   const rect=bar.getBoundingClientRect(),tab=active.getBoundingClientRect();
   if(tab.left<rect.left||tab.right>rect.right)bar.scrollLeft+=(tab.left+tab.right-rect.left-rect.right)/2;
  });
  const navigation=`<div class="ah-nav ae-navigation" id="ah-workmode" role="group" aria-label="Vista de gestión"><div class="ah-nav-tabs">${tabs.map(([key,label])=>`<button type="button" aria-pressed="${audienceTab===key}" class="${audienceTab===key?'is-active':''}" onclick="audHomeTab('${key}')">${label}</button>`).join('')}</div><div class="ah-nav-actions"><button type="button" class="ah-action-secondary" onclick="audHomeImport()">↑ Importar Excel</button><button type="button" class="ah-action-secondary" onclick="audOpenPersonForm()">＋ Persona</button><button type="button" class="ah-action-secondary" onclick="audHomeGroups()">＋ Grupo</button><button type="button" class="ah-action-primary" onclick="audQuickNew()">＋ Audiencia</button></div></div>`;
  const content=audienceTab==='individual'?GI.view(x):audienceTab==='registro'?audienceRegistration(x):audienceTab==='mapa'?'<div class="ah-map-content">'+audienceMap(x,qcounts)+audDrawerHTML(x)+'</div>':ecosystemHTML(x);
  return hcxHero('Gestión de audiencias',x,'Personas y grupos que hacen posible el cambio.','RDAIM · DISEÑO','◎')+'<div class="ah-home">'+navigation+content+'</div>';
 };
})();
