/* Líneas de aprendizaje. Perspective agnostic: source designs and plan actions stay canonical. */
const LC_COLORS=['#42d6c5','#8ab8ff','#d6a4f4','#f2c078','#ed93ae','#a8d88b','#76d3ef','#c9c3fa'];
const LC_MAX_MOMENT=999;
let lcUI=null;
function lcState(x){
 const key=ddKey(x,'curriculum');
 if(lcUI?.key!==key)lcUI={key,view:'audience',orientation:'horizontal',camera:null,node:null,moment:null,route:null};
 return lcUI;
}
function lcNumber(n,fallback=1){const i=Number(n);return Number.isInteger(i)&&i>0&&i<=LC_MAX_MOMENT?i:fallback;}
function lcRef(r,t){return JSON.stringify([ddId(r.id),String(t)]);}
function lcTopicKey(t){return String(t).normalize('NFC').trim().replace(/\s+/g,' ').toLocaleLowerCase('es');}
function lcData(x){const v=x.learningCurriculumV1;return v&&typeof v==='object'?v:{};}
function lcWrite(x){
 if(!x.learningCurriculumV1||typeof x.learningCurriculumV1!=='object')x.learningCurriculumV1={};
 const v=x.learningCurriculumV1;
 if(!Array.isArray(v.placements))v.placements=[];
 if(!Array.isArray(v.moments))v.moments=[];
 return v;
}
function lcPlace(x,ref){return ddRows(lcData(x).placements).find(p=>p.ref===ref)||{};}
function lcUpdatePlacement(x,ref,changes){
 const d=lcWrite(x),i=d.placements.findIndex(p=>p.ref===ref);
 if(i<0)d.placements.push({ref,...changes});else Object.assign(d.placements[i],changes);
}
function lcMomentName(x,n){return ddRows(lcData(x).moments).find(m=>Number(m.number)===n)?.name||'';}
function lcScope(x,r,view){
 const isAud=view==='audience',catalog=ddRows(isAud?x.audiences:x.behaviors).filter(v=>v.id!=null);
 const ids=isAud?ddAudienceIds(r):ddBehaviorIds(r);
 if(ids.includes('__transversal__'))return catalog.length?catalog.map(v=>ddId(v.id)):['__transversal__'];
 return ids.length?ids:['__missing__'];
}
function lcModel(x,view='audience'){
 const catalog=ddRows(view==='audience'?x.audiences:x.behaviors).filter(v=>v.id!=null),groups=new Map(),occurrences=[];
 for(const [index,r] of ddRecords(x,'learning').entries()){
  const scope=[...new Set(lcScope(x,r,view))];
  ddRows(r.topics).forEach((topic,i)=>{
   if(!String(topic).trim())return;
   const ref=lcRef(r,topic),placement=lcPlace(x,ref),moment=lcNumber(placement.moment,i+1);
   const key=JSON.stringify([moment,lcTopicKey(topic),placement.separate?ref:'']);
   const o={ref,index,topic:String(topic),moment,scope,placement,record:r};occurrences.push(o);
   if(!groups.has(key))groups.set(key,{key,title:String(topic),moment,refs:[],routes:new Set()});
   const n=groups.get(key);n.refs.push(o);scope.forEach(id=>n.routes.add(id));
  });
 }
 const active=new Set(occurrences.flatMap(o=>o.scope));
 const ordered=[...new Set([...catalog.map(v=>ddId(v.id)).filter(id=>active.has(id)),...active])];
 const routes=ordered.map((id,i)=>({id,label:catalog.find(c=>ddId(c.id)===id)?.name||(id==='__transversal__'?'Transversal':view==='audience'?'Audiencia no disponible':'Comportamiento no disponible'),color:LC_COLORS[i%LC_COLORS.length],index:i}));
 const nodes=[...groups.values()].map(n=>({...n,routes:[...n.routes]}));
 const count=Math.max(lcNumber(lcData(x).count,0),...nodes.map(n=>n.moment),...ddRows(lcData(x).moments).map(m=>lcNumber(m.number,0)),0);
 return {routes,nodes,count,occurrences};
}
function lcLayout(model,orientation='horizontal'){
 const vertical=orientation==='vertical',step=vertical?118:200,lane=vertical?190:108,start=vertical?114:190,cross=vertical?120:100;
 const map=new Map(model.routes.map(r=>[r.id,r.index])),stages=[],nodes=[];
 let cursor=start;
 for(let m=1;m<=model.count;m++){
  const list=model.nodes.filter(n=>n.moment===m).map(n=>{
   const indexes=n.routes.map(id=>map.get(id)).sort((a,b)=>a-b);
   return {...n,min:indexes[0],max:indexes[indexes.length-1],center:(indexes[0]+indexes[indexes.length-1])/2};
  }).sort((a,b)=>a.center-b.center||a.title.localeCompare(b.title,'es'));
  const slots=[];
  for(const n of list){
   let slot=slots.findIndex(occupied=>occupied.every(v=>n.max<v.min||n.min>v.max));
   if(slot<0){slot=slots.length;slots.push([]);}slots[slot].push(n);
   const p=cursor+slot*step+step/2, q=cross+n.center*lane;
   nodes.push({...n,slot,x:vertical?q:p,y:vertical?p:q,w:vertical?168:172,h:64});
  }
  const size=Math.max(slots.length,1)*step;stages.push({number:m,start:cursor,size});cursor+=size;
 }
 const routes=model.routes.map(r=>({...r,x:vertical?cross+r.index*lane:16,y:vertical?14:cross+r.index*lane,points:nodes.filter(n=>n.routes.includes(r.id)).sort((a,b)=>a.moment-b.moment||a.slot-b.slot)}));
 return {vertical,nodes,routes,stages,width:vertical?Math.max(380,cross+Math.max(0,routes.length-1)*lane+106):Math.max(420,cursor+30),height:vertical?Math.max(300,cursor+30):Math.max(290,cross+Math.max(0,routes.length-1)*lane+80)};
}
function lcPos(x,y,w,h){return 'left:'+x+'px;top:'+y+'px;width:'+w+'px;height:'+h+'px';}
function lcShort(v,n=100){const t=String(v||'');return t.length>n?t.slice(0,n-1)+'…':t;}
function lcPath(layout){
 const paths=[];
 for(const r of layout.routes){
  let a=layout.vertical?{x:r.x,y:72}:{x:166,y:r.y};
  const offset=(r.index%5-2)*2.6;
  for(const b of r.points){
   const q=layout.vertical?{x:b.x+offset,y:b.y}:{x:b.x,y:b.y+offset};
   const d=layout.vertical?'M '+a.x+' '+a.y+' C '+a.x+' '+((a.y+q.y)/2)+' '+q.x+' '+((a.y+q.y)/2)+' '+q.x+' '+q.y:
     'M '+a.x+' '+a.y+' C '+((a.x+q.x)/2)+' '+a.y+' '+((a.x+q.x)/2)+' '+q.y+' '+q.x+' '+q.y;
   paths.push({d,route:r.id,color:r.color});a=q;
  }
 }
 return paths;
}
function lcDiagram(x,model,layout,s){
 const path=lcPath(layout).map(p=>'<path d="'+p.d+'" stroke="'+p.color+'" opacity="'+(s.route&&s.route!==p.route?'.13':'.83')+'" stroke-width="3" fill="none" stroke-linecap="round"/>').join('');
 const stages=layout.stages.map(m=>{
  const name=lcMomentName(x,m.number),top=layout.vertical?lcPos(10,m.start,94,m.size):lcPos(m.start,7,m.size,48);
  return '<div class="lc-stage-rule" style="'+(layout.vertical?'top:'+m.start+'px;left:0;width:100%;height:1px':'left:'+m.start+'px;top:0;width:1px;height:100%')+'"></div><button class="lc-moment'+(s.moment===m.number?' lc-selected':'')+'" style="'+top+'" type="button" data-lc-moment="'+m.number+'" title="'+safe(name||'Nombrar momento '+m.number)+'" onclick="lcChooseMoment('+m.number+')"><span>Momento '+m.number+'</span>'+(name?'<small>'+safe(name)+'</small>':'<small class="lc-moment-empty">＋ Nombre</small>')+'</button>';
 }).join('');
 const routes=layout.routes.map((r,i)=>'<button class="lc-route'+(s.route&&s.route!==r.id?' lc-dimmed':'')+'" style="'+(layout.vertical?lcPos(r.x-83,14,166,58):lcPos(12,r.y-29,150,58))+';--lc-route:'+r.color+'" type="button" title="'+safe(r.label)+'" aria-pressed="'+(s.route===r.id)+'" onclick="lcChooseRoute('+i+')"><i></i><span>'+safe(r.label)+'</span></button>').join('');
 const nodes=layout.nodes.map((n,i)=>{
  const selected=s.node&&n.refs.some(o=>o.ref===s.node),shared=n.routes.length>1||n.refs.length>1,color=shared?'#42d6c5':model.routes.find(r=>r.id===n.routes[0])?.color||LC_COLORS[0],dimmed=s.route&&!n.routes.includes(s.route);
  return '<button type="button" class="lc-node'+(shared?' lc-shared':'')+(selected?' lc-selected':'')+(dimmed?' lc-dimmed':'')+'" style="'+lcPos(n.x-n.w/2,n.y-n.h/2,n.w,n.h)+';--lc-route:'+color+'" onclick="lcChooseNode('+i+')" data-lc-node="'+i+'" title="'+safe(n.title+' · Arrastra para cambiar de momento')+'" aria-pressed="'+!!selected+'"><i></i><span>'+safe(lcShort(n.title,102))+'</span>'+(shared?'<small title="Tema compartido">↗ '+Math.max(n.routes.length,n.refs.length)+'</small>':'')+'</button>';
 }).join('');
 return '<div class="lc-world" data-lc-world style="width:'+layout.width+'px;height:'+layout.height+'px"><svg class="lc-paths" width="'+layout.width+'" height="'+layout.height+'" aria-hidden="true">'+path+'</svg>'+stages+routes+nodes+'</div>';
}
function lcDetail(x,model,s){
 if(s.moment!==null){
  const n=s.moment,name=lcMomentName(x,n);
  return '<section class="panel lc-detail"><div class="lc-detail-head"><div><small>Momento '+n+'</small><h3>'+safe(name||'Configurar momento')+'</h3></div><button class="secondary" type="button" onclick="lcCloseDetail()">Cerrar</button></div><form onsubmit="lcSaveMoment(event,'+n+')"><label>Nombre (opcional)<input name="name" maxlength="80" value="'+safe(name)+'" placeholder="Sin nombre"></label><button class="primary" type="submit">Guardar momento</button></form>'+(n===model.count&&!model.nodes.some(node=>node.moment===n)?'<button class="secondary" type="button" onclick="lcRemoveMoment('+n+')">Quitar momento vacío</button>':'')+'</section>';
 }
 const n=model.nodes.find(n=>n.refs.some(o=>o.ref===s.node));
 if(!n)return '';
 const name=lcMomentName(x,n.moment),routeLabels=model.routes.filter(r=>n.routes.includes(r.id)).map(r=>r.label);
 return '<section class="panel lc-detail"><div class="lc-detail-head"><div><small>Momento '+n.moment+(name?' · '+safe(name):'')+(n.routes.length>1?' · Tema compartido':'')+'</small><h3>'+safe(n.title)+'</h3></div><button class="secondary" type="button" onclick="lcCloseDetail()">Cerrar</button></div><div class="lc-tags">'+routeLabels.map(l=>'<span>'+safe(l)+'</span>').join('')+'</div>'+
 '<form class="lc-move-form" onsubmit="lcMoveStation(event)"><label>Mover al momento<input name="moment" type="number" min="1" max="'+LC_MAX_MOMENT+'" required value="'+n.moment+'"></label><button class="secondary" type="submit">Mover tema'+(n.refs.length>1?' en todos sus diseños':'')+'</button></form>'+
 n.refs.map((o,i)=>{
 const r=o.record,p=o.placement,aud=ddAudience(x,ddAudienceIds(r)),beh=ddBehavior(x,ddBehaviorIds(r));
 return '<details class="lc-source" '+(n.refs.length===1||s.instructionRef===o.ref||s.openSourceRef===o.ref?'open':'')+'><summary><span>'+safe(aud?.name||'Audiencia no disponible')+' <small>· '+safe(beh?.name||'Comportamiento no disponible')+'</small></span></summary><div class="lc-source-body">'+(r.gap?'<p class="dd-note">'+safe(r.gap)+'</p>':'')+
 '<details class="lc-config lc-instruction" '+(s.instructionRef===o.ref?'open':'')+'><summary><span>Diseño instruccional</span>'+(ddInstructionSummary(p.instructionalDesignV1)?'<small>'+safe(ddInstructionSummary(p.instructionalDesignV1))+'</small>':'')+'</summary><form onsubmit="lcSaveSource(event,'+i+')"><label>Metodología o formato (opcional)<input name="method" maxlength="150" value="'+safe(p.method||'')+'" placeholder="Tu propia metodología"></label>'+ddInstructionFields(p.instructionalDesignV1)+'<label>Evidencia de aprendizaje (opcional)<input name="evidence" maxlength="250" value="'+safe(p.evidence||'')+'" placeholder="¿Cómo sabrás que se aprendió?"></label><label class="lc-checkbox"><input type="checkbox" name="separate" '+(p.separate?'checked':'')+'> Mostrar como tema independiente aunque coincida el nombre y momento</label><p class="dd-note">Las nuevas sesiones de este tema reciben una copia de esta guía; puedes personalizarla por sesión.</p><button class="primary" type="submit">Guardar diseño instruccional</button></form></details>'+
 '<div class="lc-source-buttons"><button class="secondary" type="button" onclick="ddEdit(\'learning\','+o.index+')">Editar diseño</button><button class="secondary" type="button" onclick="lcOpenSimulation('+i+')">Practicar con IA ↗</button></div>'+ddActionUI(x,'learning',r,o.index,o.topic,p)+'</div></details>';
 }).join('')+'</section>';
}
function lcRender(x){
 const s=lcState(x),model=lcModel(x,s.view),layout=lcLayout(model,s.orientation);
 if(s.route&&!model.routes.some(r=>r.id===s.route))s.route=null;
 const group=' class="lc-choice"';
 const button=(value,label,field)=>'<button type="button" aria-pressed="'+(s[field]===value)+'" onclick="lcSetView(\''+field+'\',\''+value+'\')">'+label+'</button>';
 const mini='<svg viewBox="0 0 '+layout.width+' '+layout.height+'" preserveAspectRatio="xMidYMid meet" data-lc-mini aria-hidden="true">'+lcPath(layout).map(p=>'<path d="'+p.d+'" fill="none" stroke="'+p.color+'" stroke-width="5"/>').join('')+layout.nodes.map(n=>'<rect x="'+(n.x-n.w/2)+'" y="'+(n.y-n.h/2)+'" width="'+n.w+'" height="'+n.h+'" rx="8" fill="#7095a1"/>').join('')+'<rect data-lc-mini-view fill="#42d6c51a" stroke="#42d6c5" stroke-width="3" vector-effect="non-scaling-stroke"/></svg>';
 return '<section class="panel lc-panel"><div class="lc-heading"><div><h2>Líneas de aprendizaje</h2><p class="dd-note">'+model.nodes.length+' temas · '+model.routes.length+' líneas · '+model.count+' momentos</p></div><div'+group+' role="group" aria-label="Vista">'+button('audience','Por audiencia','view')+button('behavior','Por comportamiento','view')+'</div></div>'+
 '<div class="lc-toolbar"><div'+group+' role="group" aria-label="Orientación">'+button('horizontal','↔ Horizontal','orientation')+button('vertical','↕ Vertical','orientation')+'</div><div class="lc-tools">'+(s.route?'<button class="secondary" onclick="lcClearRoute()" type="button">Todas las líneas</button>':'')+'<button class="secondary" onclick="lcAddMoment()" type="button" '+(model.count>=LC_MAX_MOMENT?'disabled':'')+'>＋ Momento</button><button class="secondary" type="button" onclick="lcFit()" title="Ver toda la malla">Ver malla</button></div></div>'+
 (model.count?'<div class="lc-viewport" data-lc-viewport tabindex="0" aria-label="Malla curricular desplazable. Arrastra para recorrerla; usa las teclas de dirección para desplazarte.">'+lcDiagram(x,model,layout,s)+'<div class="lc-nav"><button type="button" class="secondary" onclick="lcZoom(.8)" aria-label="Alejar">−</button><span data-lc-zoom>100%</span><button type="button" class="secondary" onclick="lcZoom(1.25)" aria-label="Acercar">+</button></div><div class="lc-minimap" data-lc-minimap title="Navegar por la malla">'+mini+'</div></div><div class="lc-footer"><span>Arrastra el fondo para recorrer · Arrastra un tema para moverlo</span><span><i></i> Tema compartido</span></div>':'<div class="lc-empty"><h3>Construye tu malla curricular</h3><p>Guarda los temas de un diseño para crear las líneas de aprendizaje.</p></div>')+
 '</section>'+lcDetail(x,model,s);
}
function lcOK(){return typeof hcxPrepareNavigation!=='function'||hcxPrepareNavigation();}
function lcSetView(field,value){const s=lcState(current());if(s[field]===value||!lcOK())return;s[field]=value;s.camera=null;s.route=null;render();}
function lcChooseNode(i){const x=current(),s=lcState(x),n=lcLayout(lcModel(x,s.view),s.orientation).nodes[i];if(!n||!lcOK())return;s.node=n.refs[0].ref;s.moment=null;render();document.querySelector('.lc-detail')?.scrollIntoView({behavior:'smooth',block:'nearest'});}
function lcChooseMoment(n){if(!lcOK())return;const s=lcState(current());s.moment=n;s.node=null;render();document.querySelector('.lc-detail')?.scrollIntoView({behavior:'smooth',block:'nearest'});}
function lcChooseRoute(i){const x=current(),s=lcState(x),r=lcModel(x,s.view).routes[i];if(!r||!lcOK())return;s.route=s.route===r.id?null:r.id;render();}
function lcClearRoute(){if(!lcOK())return;lcState(current()).route=null;render();}
function lcCloseDetail(){if(!lcOK())return;const s=lcState(current());s.node=null;s.moment=null;render();}
function lcAddMoment(){const x=current(),s=lcState(x),count=lcModel(x,s.view).count;if(count>=LC_MAX_MOMENT||!lcOK())return;lcWrite(x).count=count+1;s.moment=count+1;s.node=null;save();render();document.querySelector('.lc-detail')?.scrollIntoView({block:'nearest',behavior:'smooth'});}
function lcRemoveMoment(n){const x=current(),s=lcState(x),m=lcModel(x,s.view);if(n!==m.count||m.nodes.some(node=>node.moment===n)||!lcOK())return;const v=lcWrite(x);v.moments=v.moments.filter(m=>Number(m.number)!==n);v.count=n-1;s.moment=null;save();render();}
function lcSaveMoment(e,n){e.preventDefault();if(!ddOtherFormsOK(e.target))return;const x=current(),v=lcWrite(x),name=ddClean(e.target.elements.name.value,80);v.moments=v.moments.filter(m=>Number(m.number)!==n);if(name)v.moments.push({number:n,name});v.count=Math.max(lcNumber(v.count,0),n);save();render();}
function lcSelected(x){const s=lcState(x);return lcModel(x,s.view).nodes.find(n=>n.refs.some(o=>o.ref===s.node));}
function lcRelocate(x,n,moment){
 if(!n||!moment||n.moment===moment)return false;
 n.refs.forEach(o=>lcUpdatePlacement(x,o.ref,{moment}));lcWrite(x).count=Math.max(lcNumber(lcData(x).count,0),moment);
 const s=lcState(x);s.node=n.refs[0].ref;s.moment=null;save();render();return true;
}
function lcMoveStation(e){
 e.preventDefault();const x=current(),n=lcSelected(x),moment=lcNumber(e.target.elements.moment.value,0);if(!n||!moment||!ddOtherFormsOK(e.target))return;
 lcRelocate(x,n,moment);
}
function lcSaveSource(e,i){
 e.preventDefault();const x=current(),o=lcSelected(x)?.refs[i];if(!o||!ddOtherFormsOK(e.target))return;
 try{const f=e.target.elements,plan=ddInstructionRead(e.target);lcUpdatePlacement(x,o.ref,{moment:o.moment,method:ddClean(f.method.value,150),evidence:ddClean(f.evidence.value,250),separate:f.separate.checked,instructionalDesignV1:plan});const s=lcState(x);s.node=o.ref;s.instructionRef=o.ref;ddState(x,'learning').actionNotice='Diseño instruccional del tema guardado.';save();render();}catch(err){alert(err.message); }
}
function lcOpenSimulation(i){
 const x=current(),o=lcSelected(x)?.refs[i];if(!o||!lcOK())return;
 if(typeof labAdaptiveGet==='function'){
  const v=labAdaptiveGet(x);
  if(!v.scenario&&!v.busy){Object.assign(v,{mode:'design',behavior:ddBehaviorIds(o.record)[0]||'',behaviorIds:ddBehaviorIds(o.record),audienceIds:ddAudienceIds(o.record),training:'learning',topic:o.topic});}else{alert('Ya tienes una simulación en curso. Se conservará; puedes iniciar una nueva desde Simulación con IA.');}
 }
 go('Simulación con IA');
}
function lcMount(root,x){
 const viewport=root.querySelector('[data-lc-viewport]');if(!viewport)return;
 const s=lcState(x),layout=lcLayout(lcModel(x,s.view),s.orientation),world=viewport.querySelector('[data-lc-world]'),mini=viewport.querySelector('[data-lc-mini]'),miniView=viewport.querySelector('[data-lc-mini-view]'),zoom=viewport.querySelector('[data-lc-zoom]');
 function fit(){const scale=Math.min(1,(viewport.clientWidth-24)/layout.width,(viewport.clientHeight-24)/layout.height);s.camera={scale:Math.max(.001,scale),x:(viewport.clientWidth-layout.width*scale)/2,y:(viewport.clientHeight-layout.height*scale)/2};apply();}
 function apply(){const c=s.camera;if(!c)return;world.style.transform='translate('+c.x+'px,'+c.y+'px) scale('+c.scale+')';zoom.textContent=Math.round(c.scale*100)+'%';if(miniView){miniView.setAttribute('x',-c.x/c.scale);miniView.setAttribute('y',-c.y/c.scale);miniView.setAttribute('width',viewport.clientWidth/c.scale);miniView.setAttribute('height',viewport.clientHeight/c.scale);}}
 function at(f,x,y){const c=s.camera,scale=Math.max(.001,Math.min(3,c.scale*f)),ratio=scale/c.scale;c.x=x-(x-c.x)*ratio;c.y=y-(y-c.y)*ratio;c.scale=scale;apply();}
 viewport.lcFit=fit;viewport.lcZoom=f=>at(f,viewport.clientWidth/2,viewport.clientHeight/2);
 if(!s.camera){const scale=Math.min(1,(viewport.clientWidth-24)/Math.min(layout.width,1000),(viewport.clientHeight-24)/Math.min(layout.height,520));s.camera={scale:Math.max(.15,scale),x:12,y:12};}apply();
 let stationDrag=null,blockStationClick=false;
 function momentAt(e){
  const vr=viewport.getBoundingClientRect();if(e.clientX<vr.left||e.clientX>vr.right||e.clientY<vr.top||e.clientY>vr.bottom)return null;
  const wr=world.getBoundingClientRect(),coordinate=(layout.vertical?e.clientY-wr.top:e.clientX-wr.left)/s.camera.scale;
  return layout.stages.find(m=>coordinate>=m.start&&coordinate<m.start+m.size)?.number||null;
 }
 viewport.addEventListener('pointerdown',e=>{
  blockStationClick=false;
  const node=e.target.closest('[data-lc-node]');if(!node||e.button!==0||stationDrag)return;
  stationDrag={el:node,id:e.pointerId,x:e.clientX,y:e.clientY,index:Number(node.dataset.lcNode),moved:false,target:null};
  node.setPointerCapture?.(e.pointerId);
 });
 viewport.addEventListener('pointermove',e=>{
  const d=stationDrag;if(!d||e.pointerId!==d.id)return;
  const dx=e.clientX-d.x,dy=e.clientY-d.y;
  if(!d.moved&&Math.hypot(dx,dy)<7)return;
  d.moved=true;d.target=momentAt(e);d.el.classList.add('lc-moving');d.el.style.transform='translate('+dx/s.camera.scale+'px,'+dy/s.camera.scale+'px)';
  world.querySelectorAll('[data-lc-moment]').forEach(el=>el.classList.toggle('lc-drop-target',Number(el.dataset.lcMoment)===d.target));
 });
 function finishStation(e,cancel){
  const d=stationDrag;if(!d||e.pointerId!==d.id)return;stationDrag=null;
  d.el.classList.remove('lc-moving');d.el.style.transform='';
  world.querySelectorAll('.lc-drop-target').forEach(el=>el.classList.remove('lc-drop-target'));
  if(d.moved){blockStationClick=true;const target=cancel?null:momentAt(e),n=layout.nodes[d.index];if(target&&target!==n.moment&&lcOK())lcRelocate(x,n,target);}
 }
 viewport.addEventListener('pointerup',e=>finishStation(e,false));
 viewport.addEventListener('pointercancel',e=>finishStation(e,true));
 viewport.addEventListener('lostpointercapture',e=>finishStation(e,true));
 viewport.addEventListener('click',e=>{if(blockStationClick&&e.target.closest('[data-lc-node]')){blockStationClick=false;e.preventDefault();e.stopImmediatePropagation();}},true);
 let drag=null;
 viewport.addEventListener('pointerdown',e=>{if(e.button!==0||e.target.closest('button,[data-lc-minimap]'))return;drag={id:e.pointerId,x:e.clientX,y:e.clientY,cx:s.camera.x,cy:s.camera.y};viewport.setPointerCapture(e.pointerId);viewport.classList.add('lc-dragging');});
 viewport.addEventListener('pointermove',e=>{if(!drag||e.pointerId!==drag.id)return;s.camera.x=drag.cx+e.clientX-drag.x;s.camera.y=drag.cy+e.clientY-drag.y;apply();});
 function stop(e){if(drag&&drag.id===e.pointerId){drag=null;viewport.classList.remove('lc-dragging');}}
 ['pointerup','pointercancel','lostpointercapture'].forEach(t=>viewport.addEventListener(t,stop));
 viewport.addEventListener('wheel',e=>{if(e.target.closest('[data-lc-minimap]'))return;if(e.ctrlKey||e.metaKey){e.preventDefault();const r=viewport.getBoundingClientRect();at(Math.exp(-e.deltaY*.004),e.clientX-r.left,e.clientY-r.top);}else if(e.shiftKey||Math.abs(e.deltaX)>0){e.preventDefault();s.camera.x-=e.deltaX||e.deltaY;s.camera.y-=e.deltaX?e.deltaY:0;apply();}},{passive:false});
 viewport.addEventListener('keydown',e=>{if(e.target!==viewport)return;const v={ArrowLeft:[70,0],ArrowRight:[-70,0],ArrowUp:[0,70],ArrowDown:[0,-70]}[e.key];if(v){e.preventDefault();s.camera.x+=v[0];s.camera.y+=v[1];apply();}});
 mini?.addEventListener('click',e=>{const r=mini.getBoundingClientRect(),k=Math.min(r.width/layout.width,r.height/layout.height),mx=(e.clientX-r.left-(r.width-layout.width*k)/2)/k,my=(e.clientY-r.top-(r.height-layout.height*k)/2)/k;s.camera.x=viewport.clientWidth/2-mx*s.camera.scale;s.camera.y=viewport.clientHeight/2-my*s.camera.scale;apply();});
}
function lcFit(){document.querySelector('[data-lc-viewport]')?.lcFit?.();}
function lcZoom(f){document.querySelector('[data-lc-viewport]')?.lcZoom?.(f);}
