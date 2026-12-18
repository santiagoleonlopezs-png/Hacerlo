/* Filtros compartidos de Intervenciones. No alteran datos ni el portafolio de Inicio. */
let interventionView=null;
const ivKinds=['audience','behavior','dimension'];
const ivId=v=>String(v??'');
const ivGroupLabels={dimension:'Dimensión',audience:'Audiencia',groupFilter:'Grupo de audiencia',behavior:'Comportamiento'};
function ivGroupOptions(x){
 return (typeof audGroups==='function'?audGroups(x):[]).filter(g=>g?.id!=null&&ivId(g.id)!=='').map(g=>({id:ivId(g.id),name:typeof audGroupLabel==='function'?audGroupLabel(x,g):g.name||'Sin nombre'}));
}
function ivGroupKinds(x){return ['dimension','audience','behavior',...(ivGroupOptions(x).length?['groupFilter']:[])];}
function ivKey(x){return JSON.stringify([typeof cloudUserId==='undefined'?'':cloudUserId,typeof cloudOrgId==='undefined'?'':cloudOrgId,x?._cloudId||x?.id]);}
function ivState(x){const key=ivKey(x);if(interventionView?.key!==key)interventionView={key,audience:'',behavior:'',dimension:'',groupFilter:'',group:'dimension',filtersOpen:false,timeOpen:false,planOpen:false};if(interventionView.groupFilter&&!ivGroupOptions(x).some(g=>g.id===interventionView.groupFilter))interventionView.groupFilter='';if(interventionView.group==='groupFilter'&&!ivGroupOptions(x).length)interventionView.group='dimension';return interventionView;}
function ivIds(action,kind){
 const plural=kind==='audience'?'audienceIds':'behaviorIds',single=kind==='audience'?'audienceId':'behaviorId',raw=Array.isArray(action?.[plural])?action[plural]:action?.[single]!=null?[action[single]]:[];
 return [...new Set(raw.filter(v=>v!=null&&ivId(v)!=='').map(ivId))];
}
const ivNormalize=v=>String(v||'').trim().normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('es');
function ivOptions(x,kind){
 if(kind==='groupFilter')return ivGroupOptions(x);
 if(kind==='dimension'){const values=[...(typeof dims!=='undefined'?dims:[]),...(x.actions||[]).map(a=>a.dimension).filter(v=>String(v||'').trim())],map=new Map();values.forEach(v=>{const k=ivNormalize(v);if(k&&!map.has(k))map.set(k,String(v).trim());});return [...map].map(([id,name])=>({id,name}));}
 const records=kind==='audience'?[{id:'__transversal__',name:'Audiencias transversales'},...(x.audiences||[])]:[{id:'__transversal__',name:'Transversal'},...(x.behaviors||[])];
 return records.filter(r=>r?.id!=null&&ivId(r.id)!=='').map(r=>({id:ivId(r.id),name:r.name||'Sin nombre'}));
}
function ivActionGroups(x,action,kind){
 if(kind==='groupFilter'){
  const ids=new Set((Array.isArray(action?.audienceGroupIds)?action.audienceGroupIds:[]).map(ivId)),found=ivGroupOptions(x).filter(g=>ids.has(g.id));
  return found.length?found:[{id:'__unassigned__',name:'Sin grupo vinculado'}];
 }
 if(kind==='dimension'){const id=ivNormalize(action.dimension),match=ivOptions(x,kind).find(r=>r.id===id);return [match||{id:'__unassigned__',name:'Sin dimensión'}];}
 const assigned=new Set(kind==='audience'&&action?.audienceGroupIds?.length?audGroupScope(x,action.audienceGroupIds.map(String)):ivIds(action,kind)),found=ivOptions(x,kind).filter(r=>assigned.has(r.id));return found.length?found:[{id:'__unassigned__',name:kind==='audience'?'Sin audiencia vinculada':'Sin comportamiento vinculado'}];
}
function ivMatches(x,action,state=ivState(x)){
 return (!state.groupFilter||action?.audienceGroupIds?.map(String).includes(state.groupFilter))&&ivKinds.every(kind=>!state[kind]||(kind!=='dimension'&&state[kind]!=='__unassigned__'&&ivIds(action,kind).includes('__transversal__'))||ivActionGroups(x,action,kind).some(g=>g.id===state[kind]));
}
function ivRows(x,filtered=true){const state=ivState(x);return (x.actions||[]).map((action,index)=>({action,index})).filter(r=>!filtered||ivMatches(x,r.action,state));}
function ivActionMeta(x,a){
 const aud=ivActionGroups(x,a,'audience').filter(r=>r.id!=='__unassigned__').map(r=>r.name);
 const beh=ivActionGroups(x,a,'behavior').filter(r=>r.id!=='__unassigned__').map(r=>r.name);
 const groupNames=a?.audienceGroupIds?.length?audGroupNames(x,a.audienceGroupIds.map(String)):[];
 const parts=[groupNames.length?'Grupo: '+groupNames.join(', '):aud.length?'Audiencia: '+aud.join(', '):'',beh.length?'Comportamiento: '+beh.join(', '):'',a.learningDesign?.topic?'Tema: '+a.learningDesign.topic:''].filter(Boolean);
 return parts.map(v=>'<small class="task-meta iv-action-meta" title="'+safe(v)+'">'+safe(v)+'</small>').join('');
}
function ivFilterSelect(x,kind,label){const state=ivState(x),options=ivOptions(x,kind);if(state[kind]&&state[kind]!=='__unassigned__'&&!options.some(r=>r.id===state[kind]))state[kind]='';
 return '<label>'+label+'<select data-iv-filter="'+kind+'" onchange="ivSetFilter(this.dataset.ivFilter,this.value)"><option value="">'+(kind==='audience'?'Todas las audiencias':kind==='behavior'?'Todos los comportamientos':'Todas las dimensiones')+'</option>'+
 options.map(r=>'<option value="'+safe(r.id)+'"'+(state[kind]===r.id?' selected':'')+'>'+safe(r.name)+'</option>').join('')+
 '<option value="__unassigned__"'+(state[kind]==='__unassigned__'?' selected':'')+'>Sin vincular</option></select></label>';}
function ivFilterPanel(x){
 const state=ivState(x),groups=ivGroupOptions(x);
 const groupField=groups.length?'<label>Grupo<select data-iv-filter="groupFilter" onchange="ivSetFilter(this.dataset.ivFilter,this.value)"><option value="">Todos los grupos</option>'+groups.map(g=>'<option value="'+safe(g.id)+'"'+(state.groupFilter===String(g.id)?' selected':'')+'>'+safe(g.name)+'</option>').join('')+'</select></label>':'';
 const fields=ivFilterSelect(x,'audience','Audiencia')+ivFilterSelect(x,'behavior','Comportamiento')+ivFilterSelect(x,'dimension','Dimensión')+groupField;
 return '<details class="panel iv-filters iv-filters-compact" '+(state.filtersOpen?'open':'')+' ontoggle="ivToggleFilters(this)"><summary><span><strong>Explorar y filtrar</strong><small id="iv-filter-active">'+(ivKinds.filter(k=>state[k]).length+(state.groupFilter?1:0))+' filtros activos</small></span><span id="iv-filter-count" class="iv-count" role="status">'+ivRows(x).length+' de '+(x.actions||[]).length+' acciones</span></summary><div class="iv-filter-body"><div class="iv-filter-fields'+(groups.length?' iv-filter-fields-with-groups':'')+'">'+fields+'</div><button class="secondary" type="button" onclick="ivResetFilters()">Limpiar filtros</button></div></details>';
}
function ivToggleFilters(el){if(el?.isConnected!==false&&current())ivState(current()).filtersOpen=!!el.open;}
function ivTogglePanel(el,field){if(el?.isConnected!==false&&current()&&['timeOpen','planOpen'].includes(field))ivState(current())[field]=!!el.open;}
function ivPanelAttrs(x,field){return (ivState(x)[field]?' open':'')+' ontoggle="ivTogglePanel(this,\''+field+'\')"';}
function ivBoard(x){return kanban(x,ivRows(x))+(typeof atPanel==='function'?atPanel('initiative',true):'')+(typeof atChangePlanPanel==='function'?atChangePlanPanel(x,true):'');}
function ivRefresh(){
 const x=current(),root=document.getElementById('iv-board');if(!x||!root)return;
 const time=root.querySelector('.at-panel:not(.at-change-plan)'),plan=root.querySelector('.at-change-plan'),state=ivState(x);
 if(time)state.timeOpen=!!time.open;if(plan)state.planOpen=!!plan.open;
 root.innerHTML=ivBoard(x);
 const count=document.getElementById('iv-filter-count');if(count)count.textContent=ivRows(x).length+' de '+(x.actions||[]).length+' acciones';const active=document.getElementById('iv-filter-active');if(active)active.textContent=(ivKinds.filter(k=>ivState(x)[k]).length+(ivState(x).groupFilter?1:0))+' filtros activos';
}
function ivSetFilter(kind,value){
 if(!ivKinds.includes(kind)&&kind!=='groupFilter')return;const x=current();if(!x)return;
 const state=ivState(x);if(kind==='groupFilter'){state.groupFilter=audGroups(x).some(g=>String(g.id)===value)?value:'';ivRefresh();return;}state[kind]=!value||value==='__unassigned__'||ivOptions(x,kind).some(r=>r.id===value)?value:'';ivRefresh();
}
function ivResetFilters(){
 const x=current();if(!x)return;const state=ivState(x);ivKinds.forEach(k=>state[k]='');state.groupFilter='';
 document.querySelectorAll('[data-iv-filter]').forEach(el=>el.value='');ivRefresh();
}
function ivEnsureVisible(x,index){const action=x?.actions?.[index];if(action&&!ivMatches(x,action)){const s=ivState(x);ivKinds.forEach(k=>s[k]='');s.groupFilter='';}}
function ivGroup(x,kind,filtered=true){
 const rows=ivRows(x,filtered),options=ivOptions(x,kind),groups=new Map(options.map(o=>[o.id,{id:o.id,dimension:o.name,rows:[]}]));
 for(const row of rows)for(const g of ivActionGroups(x,row.action,kind)){
  if(kind!=='dimension'&&filtered&&ivState(x)[kind]&&ivState(x)[kind]!=='__transversal__'&&g.id==='__transversal__'&&groups.has(ivState(x)[kind])){groups.get(ivState(x)[kind]).rows.push(row);continue;}
  if(!groups.has(g.id))groups.set(g.id,{id:g.id,dimension:g.name,rows:[]});groups.get(g.id).rows.push(row);
 }
 const selected=ivState(x)[kind];return [...groups.values()].filter(g=>!filtered||!selected||g.id===selected);
}
function ivSetGroup(kind){
 const x=current();if(!x||!ivGroupKinds(x).includes(kind))return;ivState(x).group=kind;ivState(x).planOpen=true;
 const old=document.querySelector('#iv-board .at-change-plan');if(!old)return;old.outerHTML=atChangePlanPanel(x,true);
 const next=document.querySelector('#iv-board .at-change-plan');if(next)next.open=true;
}
function ivGroupTabs(x){
 const group=ivState(x).group;return '<div class="at-tabs iv-group-tabs" role="group" aria-label="Agrupar plan por">'+ivGroupKinds(x).map(k=>'<button type="button" class="'+(group===k?'active':'')+'" aria-pressed="'+(group===k)+'" onclick="ivSetGroup(\''+k+'\')">'+safe(ivGroupLabels[k])+'</button>').join('')+'</div>';
}
