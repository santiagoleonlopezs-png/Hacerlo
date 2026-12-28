const GRAPH_RELATIONS=['Consulta a','Informa a','Colabora con','Apoya a','Comparte conocimiento con','Utiliza','Depende de','Influye en','Supervisa a','Reporta a','Pertenece a','Otra'];
function normalizeRelation(v){return String(v||'Otra').trim()}
function edgeRelation(e){return e.relation||e.label||'Otra'}
function relationMeasureConfig(r){
 r=normalizeRelation(r);
 if(['Consulta a','Informa a','Colabora con','Apoya a','Comparte conocimiento con','Utiliza'].includes(r))return {type:'frequency',label:r==='Utiliza'?'Frecuencia de uso':'Frecuencia',kind:'frequency'};
 if(r==='Depende de')return {type:'dependency',label:'Grado de dependencia',kind:'scale'};
 if(r==='Influye en')return {type:'influence',label:'Fuerza de influencia',kind:'scale'};
 return null;
}
function updateRelationMeasure(sel){
 const f=sel.form,r=sel.value,custom=f.querySelector('.custom-relation'),box=f.querySelector('.relation-measure'),cfg=relationMeasureConfig(r);
 custom.hidden=r!=='Otra';custom.querySelector('input').disabled=r!=='Otra';
 if(!cfg){box.hidden=true;box.querySelectorAll('input,select').forEach(v=>v.disabled=true);return}
 box.hidden=false;box.querySelectorAll('input,select').forEach(v=>v.disabled=false);
 box.querySelector('.measure-label').textContent=cfg.label;
 box.querySelector('[name=measureType]').value=cfg.type;
 const freq=box.querySelector('.frequency-unit'),scale=box.querySelector('.scale-help');
 freq.hidden=cfg.kind!=='frequency';freq.disabled=cfg.kind!=='frequency';
 scale.hidden=cfg.kind!=='scale';
 box.querySelector('[name=measureValue]').min=cfg.kind==='scale'?'1':'0';
 box.querySelector('[name=measureValue]').max=cfg.kind==='scale'?'5':'';
 box.querySelector('[name=measureValue]').step=cfg.kind==='scale'?'1':'any';
 box.querySelector('[name=measureValue]').placeholder=cfg.kind==='scale'?'1–5':'Cantidad';
}
function migrateLegacyGraphEdges(x){
 if(x.graphEdgeModelVersion===2)return;
 const catalog=GRAPH_RELATIONS.filter(v=>v!=='Otra'),out=[];
 for(const e of (x.edges||[])){
  if(e.relation){out.push(e);continue}
  const raw=(e.label||'Otra').trim(),relation=catalog.includes(raw)?raw:raw||'Otra';
  const base={s:Number(e.s),t:Number(e.t),relation,relationKey:normalizeRelation(relation),evidence:e.evidence||'Declarada',legacy:{strength:e.strength,frequency:e.frequency,confidence:e.confidence,sign:e.sign}};
  out.push(base);
  if(e.direction==='bidirectional')out.push({s:Number(e.t),t:Number(e.s),relation,relationKey:normalizeRelation(relation),evidence:e.reverseEvidence||e.evidence||'Declarada',legacy:{strength:e.reverseStrength??e.strength,frequency:e.reverseFrequency??e.frequency,confidence:e.reverseConfidence??e.confidence,sign:e.reverseSign??e.sign}});
 }
 x.edges=out;x.graphEdgeModelVersion=2;
}
function setGraphRelationFilter(v){if(!graphWorkspaceReady())return;let x=current();x.networkRelationFilter=v;render()}
function deleteGraphEdge(index){if(!graphWorkspaceReady())return;let x=current(),e=x.edges?.[index];if(!e)return;let ns=x.nodes||[],label=`${ns[e.s]?.name||'Origen'} → ${ns[e.t]?.name||'Destino'} · ${edgeRelation(e)}`;if(!confirm('¿Eliminar esta conexión?\n\n'+label))return;x.edges.splice(index,1);x.graphSelectedEdge=null;x.networkAnalysis=null;save();render()}
function deleteGraphNode(index){if(!graphWorkspaceReady())return;let x=current(),n=x.nodes?.[index];if(!n)return;let count=(x.edges||[]).filter(e=>Number(e.s)===index||Number(e.t)===index).length;let msg=`¿Eliminar el nodo “${n.name||'Sin nombre'}”?`+(count?`\n\nTambién se eliminarán ${count} conexión${count===1?'':'es'} asociada${count===1?'':'s'}.`:'');if(!confirm(msg))return;x.edges=(x.edges||[]).filter(e=>Number(e.s)!==index&&Number(e.t)!==index).map(e=>({...e,s:Number(e.s)>index?Number(e.s)-1:Number(e.s),t:Number(e.t)>index?Number(e.t)-1:Number(e.t)}));x.nodes.splice(index,1);x.graphSelectedNode=null;x.graphSelectedEdge=null;x.networkAnalysis=null;save();render()}
function measureText(e){
 if(!e.measureType||e.measureValue==null)return '';
 if(e.measureType==='frequency')return `${e.measureValue} vez${Number(e.measureValue)===1?'':'es'} por ${e.measureUnit||'período'}`;
 if(e.measureType==='dependency')return `Dependencia ${e.measureValue}/5`;
 if(e.measureType==='influence')return `Influencia ${e.measureValue}/5`;
 return `${e.measureValue}`;
}
function evidenceDash(e){return ['Declarada','Hipótesis','Hipotética'].includes(e.evidence)?'3 5':'none'}
// V2.5.3: catálogo compartido Persona/Equipo ↔ Audiencias, sin duplicar identidades.
function graphAudienceKey(name){return String(name||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().replace(/\s+/g,' ').toLocaleLowerCase('es')}
function graphSyncAudiences(x){
 x.nodes=x.nodes||[];x.audiences=x.audiences||[];
 let changed=false;
 const audienceByName=new Map();
 for(const a of x.audiences){const k=graphAudienceKey(a.name);if(k&&!audienceByName.has(k))audienceByName.set(k,a)}
 for(const n of x.nodes){
  if(n.type!=='Persona'&&n.type!=='Equipo')continue;
  if(n.sourceKind&&n.sourceKind!=='audiencia')continue;
  let a=n.sourceKind==='audiencia'?x.audiences.find(v=>String(v.id)===String(n.sourceId)):null;
  if(!a)a=audienceByName.get(graphAudienceKey(n.name));
  if(!a){a={id:'aud-'+(typeof crypto!=='undefined'&&crypto.randomUUID?crypto.randomUUID():Date.now()+'-'+Math.random().toString(36).slice(2)),name:String(n.name||'').trim(),kind:n.type==='Equipo'?'Grupo':'Persona'};x.audiences.push(a);audienceByName.set(graphAudienceKey(a.name),a);changed=true}
  if(n.sourceKind!=='audiencia'||String(n.sourceId)!==String(a.id)){n.sourceKind='audiencia';n.sourceId=String(a.id);changed=true}
 }
 // Una audiencia ya registrada se vincula a su nodo homónimo; no se crea otro.
 // Las audiencias sin nodo permanecen disponibles en «Vincular elemento existente».
 return changed;
}
// V2.4: referencias compartidas; el nodo no copia el registro de origen.
function graphFindingIsProcessed(f){
 if(!String(f?.text||'').trim())return false;
 const imported=!!f.surveyId||String(f.sourceKey||'').startsWith('ee:');
 // Survey ingestion creates findings automatically. Only deliberate interpretation qualifies.
 return !imported||!!f.processedAt||['Barrera','Facilitador'].includes(f.role)||
  (f.categories||[]).some(v=>String(v||'').trim())||(f.factors||[]).some(v=>String(v||'').trim());
}
function graphCatalog(x,includeUnprocessed=false){
 const out=[];
 (x.audiences||[]).forEach(a=>out.push({kind:'audiencia',id:String(a.id),type:a.kind==='Grupo'?'Equipo':'Persona',name:a.name||'Sin nombre'}));
 (x.behaviors||[]).forEach((b,i)=>out.push({kind:'comportamiento',id:String(b.id||'legacy-'+i),type:'Comportamiento',name:b.name||'Sin nombre'}));
 Object.entries(x.behaviorDiagnosis||{}).forEach(([id,f])=>{if(f)out.push({kind:'factor',id,type:f.role==='Barrera'?'Barrera':f.role==='Facilitador'?'Facilitador':'Factor conductual',name:f.factor||id})});
 (x.diagnosisFindings||[]).forEach((f,i)=>{if(!includeUnprocessed&&!graphFindingIsProcessed(f))return;out.push({kind:'hallazgo',id:String(f.id||'legacy-'+i),type:'Hallazgo',name:(f.text||'Hallazgo').slice(0,90),classification:[f.role&&f.role!=='Sin determinar'?f.role:'',...(f.categories||[])].filter(Boolean).join(' · ')});});
 return out.filter(o=>o.name);
}
function graphResolvedNode(x,n){if(!n?.sourceKind)return n;let found=graphCatalog(x,true).find(o=>o.kind===n.sourceKind&&o.id===String(n.sourceId));return found?{...n,name:found.name,type:found.type}:{...n,name:(n.name||'Elemento')+' (origen no disponible)',missingSource:true}}
function graphImportExisting(e){
 e.preventDefault();const x=current(),fd=new FormData(e.target),key=String(fd.get('linked')||'');
 const item=graphCatalog(x).find(o=>o.kind+'|'+o.id===key);
 if(!item)return alert('Selecciona un elemento disponible');
 const mode=item.kind==='factor'?String(fd.get('mode')||'node'):'node';
 if(mode!=='node'){
  const targetRaw=fd.get('target');
  if(targetRaw==null||String(targetRaw)==='')return alert('Selecciona dónde representar el factor');
  const target=Number(targetRaw),list=mode==='alert'?(x.edges||[]):(x.nodes||[]),obj=list[target];
  if(!obj)return alert('Selecciona un elemento válido');
  obj.graphFactors=obj.graphFactors||[];
  if(obj.graphFactors.some(v=>v.sourceKind===item.kind&&String(v.sourceId)===item.id))return alert('Este factor ya está asociado aquí');
  obj.graphFactors.push({sourceKind:item.kind,sourceId:item.id,name:item.name,role:item.type,description:String(fd.get('detail')||'').trim()});
  x.graphSelectedNode=mode==='attribute'?target:null;x.graphSelectedEdge=mode==='alert'?target:null;
  x.networkAnalysis=null;save();render();return;
 }
 x.nodes=x.nodes||[];
 if(x.nodes.some(n=>n.sourceKind===item.kind&&String(n.sourceId)===item.id))return alert('Este elemento ya está vinculado como nodo');
 x.nodes.push({name:item.name,type:item.type,sourceKind:item.kind,sourceId:item.id});
 x.graphSelectedNode=x.nodes.length-1;x.graphSelectedEdge=null;x.networkAnalysis=null;save();render();
}
function graphLinkedChoiceChanged(sel){
 const f=sel.form,kind=String(sel.value||'').split('|')[0],box=f.querySelector('.graph-factor-options');
 if(!box)return;box.hidden=kind!=='factor';
 if(kind!=='factor'){const mode=box.querySelector('[name=mode]');if(mode)mode.value='node';}
}
function graphSetRightTab(tab){const x=current();x.graphRightTab=tab==='analysis'?'analysis':'map';save();render()}
function graphToggleAlerts(el){const x=current();x.graphShowAlerts=!!el.checked;render()}
function graphNodeTypeChanged(sel){const f=sel.form,box=f.querySelector('.graph-link-hint');if(box)box.textContent=sel.value==='Persona'||sel.value==='Equipo'?'Puedes vincular audiencias existentes con el formulario superior.':sel.value==='Comportamiento'?'Puedes vincular comportamientos existentes con el formulario superior.':'Este tipo de nodo se puede crear manualmente.'}

// V2.5: contexto del grafo, independiente de los datos originales vinculados.
function graphOpenNodeEditor(i){if(!graphWorkspaceReady())return;graphWorkspaceUI.panel='editor';let x=current();x.graphSelectedNode=Number(i);x.graphSelectedEdge=null;render()}
function graphOpenEdgeEditor(i){if(!graphWorkspaceReady())return;graphWorkspaceUI.panel='editor';let x=current();x.graphSelectedEdge=Number(i);x.graphSelectedNode=null;render()}
function graphCloseEditor(){if(!graphWorkspaceReady())return;graphWorkspaceUI.panel='';let x=current();x.graphSelectedNode=null;x.graphSelectedEdge=null;render()}
function graphSaveNode(e){e.preventDefault();let x=current(),i=Number(new FormData(e.target).get('index')),n=x.nodes?.[i];if(!n)return;let f=new FormData(e.target);n.description=String(f.get('description')||'').trim();n.context=String(f.get('context')||'').trim();n.notes=String(f.get('notes')||'').trim();if(!n.sourceKind){n.name=String(f.get('name')||n.name).trim();n.type=String(f.get('type')||n.type)}graphSyncAudiences(x);x.networkAnalysis=null;save();render()}
function graphSaveEdge(e){e.preventDefault();let x=current(),f=new FormData(e.target),i=Number(f.get('index')),r=x.edges?.[i];if(!r)return;let rel=String(f.get('relation')||'').trim();if(!rel)return alert('Escribe una relación');r.relation=rel;r.relationKey=normalizeRelation(rel);r.evidence=String(f.get('evidence')||r.evidence);r.description=String(f.get('description')||'').trim();x.networkAnalysis=null;save();render()}
function graphAttachFactor(e){e.preventDefault();let x=current(),f=new FormData(e.target),key=String(f.get('factor')||''),o=graphCatalog(x).find(q=>q.kind+'|'+q.id===key);if(!o)return alert('Selecciona un factor del diagnóstico');let mode=String(f.get('mode')||'node'),target=Number(f.get('target'));if(mode==='node'){if(x.nodes.some(n=>n.sourceKind===o.kind&&String(n.sourceId)===o.id))return alert('Este factor ya existe como nodo');x.nodes.push({name:o.name,type:o.type,sourceKind:o.kind,sourceId:o.id});}else if(mode==='attribute'){let n=x.nodes?.[target];if(!n)return alert('Selecciona un nodo');n.graphFactors=n.graphFactors||[];if(!n.graphFactors.some(v=>v.sourceId===o.id&&v.sourceKind===o.kind))n.graphFactors.push({sourceKind:o.kind,sourceId:o.id,name:o.name,role:o.type,description:String(f.get('detail')||'')});}else{let r=x.edges?.[target];if(!r)return alert('Selecciona una relación');r.graphFactors=r.graphFactors||[];if(!r.graphFactors.some(v=>v.sourceId===o.id&&v.sourceKind===o.kind))r.graphFactors.push({sourceKind:o.kind,sourceId:o.id,name:o.name,role:o.type,description:String(f.get('detail')||'')});}x.networkAnalysis=null;save();render()}
function graphDetachFactor(kind,index,factorIndex){if(!graphWorkspaceReady())return;let x=current(),obj=kind==='edge'?x.edges?.[index]:x.nodes?.[index];if(!obj?.graphFactors)return;obj.graphFactors.splice(factorIndex,1);save();render()}
function graphFactorModeChanged(sel){let form=sel.form,mode=sel.value;form.querySelector('.factor-node-target').hidden=mode!=='attribute';form.querySelector('.factor-edge-target').hidden=mode!=='alert';form.querySelector('.factor-node-target select').disabled=mode!=='attribute';form.querySelector('.factor-edge-target select').disabled=mode!=='alert'}
function graphTypeOptions(value){let types=['Equipo','Persona','Barrera','Facilitador','Intervención','Tecnología','Plataforma','Base de datos','Repositorio','Documento','Herramienta','Conocimiento','Proceso','Indicador','Comportamiento','Hallazgo','Factor conductual'];if(value&&!types.includes(value))types.push(value);return types.map(t=>`<option ${t===value?'selected':''}>${safe(t)}</option>`).join('')}
// Un factor vinculado a una relación como "Alerta" debe representarse con una
// advertencia reconocible incluso si su tipo original es "Factor conductual".
function graphEdgeFactorIcon(factor){
 if(factor?.role==='Facilitador'){
  return '<circle cx="0" cy="0" r="14" fill="#0b3c42" stroke="#50ddbb" stroke-width="2.1"/>'+
   '<path d="M -6 0 L -1 5 L 7 -5" fill="none" stroke="#a3ffe0" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>';
 }
 return '<path d="M 0 -16 L 15 11 Q 16 14 12 14 L -12 14 Q -16 14 -15 11 Z" fill="#f4b740" stroke="#ffdc86" stroke-width="1.4" stroke-linejoin="round"/>'+
  '<path d="M 0 -5 L 0 4" stroke="#152e3b" stroke-width="3.2" stroke-linecap="round"/>'+
  '<circle cx="0" cy="9" r="1.8" fill="#152e3b"/>';
}
function graphFactorBadges(items,kind,index){return (items||[]).map((v,i)=>`<span style="display:inline-flex;gap:5px;align-items:center;border:1px solid #396077;border-radius:9px;padding:3px 7px;margin:3px;font-size:12px">${v.role==='Facilitador'?'✓':kind==='edge'||v.role==='Barrera'?'⚠️':'◇'} ${safe(v.name)} <button type="button" class="secondary" style="padding:1px 5px;width:auto" onclick="graphDetachFactor('${kind}',${index},${i})" title="Quitar asociación">×</button></span>`).join('')}
function graphEditorPanel(x,ns){let ni=x.graphSelectedNode,ei=x.graphSelectedEdge,ev=['Registrada','Observada','Declarada','Estimada','Hipotética'];if(ni!=null&&ns[ni]){let n=ns[ni],original=x.nodes[ni];return `<section class="panel" style="margin-top:14px"><button type="button" class="secondary" style="width:auto" onclick="graphCloseEditor()">← Cerrar ficha</button><h3>Editar nodo · ${safe(n.name)}</h3><form onsubmit="graphSaveNode(event)"><input type="hidden" name="index" value="${ni}"><label>Nombre<input name="name" value="${safe(n.name)}" ${original.sourceKind?'readonly':''} required></label><label>Tipo<select name="type" ${original.sourceKind?'disabled':''}>${graphTypeOptions(n.type)}</select></label>${original.sourceKind?`<p class="muted">Vinculado a ${safe(original.sourceKind)}. Nombre y categoría se actualizan desde el registro de origen.</p>`:''}<label>Descripción contextual<textarea name="description">${safe(original.description||'')}</textarea></label><label>¿Dónde se presenta o aplica?<input name="context" value="${safe(original.context||'')}" placeholder="Ej. equipo, proceso, lugar o situación"></label><label>Notas y evidencia contextual<textarea name="notes">${safe(original.notes||'')}</textarea></label><button class="primary">Guardar cambios</button></form><h4>Factores asociados</h4>${graphFactorBadges(original.graphFactors,'node',ni)||'<p class="muted">Sin factores asociados.</p>'}<h4>Conexiones</h4>${(x.edges||[]).map((r,j)=>r.s===ni||r.t===ni?`<p><button type="button" class="secondary" style="width:auto" onclick="graphOpenEdgeEditor(${j})">${safe(ns[r.s]?.name||'')} → ${safe(ns[r.t]?.name||'')} · ${safe(edgeRelation(r))}</button></p>`:'').join('')||'<p class="muted">Sin conexiones.</p>'}</section>`}
if(ei!=null&&x.edges?.[ei]){let r=x.edges[ei];return `<section class="panel" style="margin-top:14px"><button type="button" class="secondary" style="width:auto" onclick="graphCloseEditor()">← Cerrar ficha</button><h3>Editar relación</h3><p>${safe(ns[r.s]?.name||'Origen')} → ${safe(ns[r.t]?.name||'Destino')}</p><form onsubmit="graphSaveEdge(event)"><input type="hidden" name="index" value="${ei}"><label>Relación (libre, sin restricciones)<input name="relation" value="${safe(edgeRelation(r))}" required></label><label>Evidencia<select name="evidence">${ev.map(v=>`<option ${v===r.evidence?'selected':''}>${v}</option>`).join('')}</select></label><label>Descripción y contexto<textarea name="description">${safe(r.description||'')}</textarea></label><button class="primary">Guardar relación</button></form><h4>Alertas y facilitadores de esta conexión</h4>${graphFactorBadges(r.graphFactors,'edge',ei)||'<p class="muted">Sin alertas.</p>'}</section>`}return ''}

// Positions are presentation metadata on each node, saved with the initiative.
function graphStoredPosition(n){const p=n?.graphPosition;return p&&Number.isFinite(p.x)&&Number.isFinite(p.y)?{x:p.x,y:p.y}:null;}
function graphAutoPosition(i,count){return {x:300+218*Math.cos(i*2*Math.PI/Math.max(count,1)),y:205+142*Math.sin(i*2*Math.PI/Math.max(count,1))};}
function graphLayoutPositions(nodes){
 const stored=nodes.map(graphStoredPosition);
 if(!stored.some(Boolean))return nodes.map((_,i)=>graphAutoPosition(i,nodes.length));
 // New nodes use available space; existing manually placed nodes do not move.
 const used=stored.filter(Boolean);
 return stored.map((p,i)=>{
  if(p)return p;
  const candidates=[graphAutoPosition(i,nodes.length),...Array.from({length:24},(_,j)=>graphAutoPosition(j,24))];
  const distance=q=>Math.min(...used.map(r=>Math.hypot(q.x-r.x,q.y-r.y)));
  const next=candidates.reduce((best,q)=>distance(q)>distance(best)?q:best);used.push(next);return next;
 });
}
function graphEdgeGeometry(p,q){
 const dx=q.x-p.x,dy=q.y-p.y,len=Math.hypot(dx,dy)||1,r=Math.min(16,len/2);
 return {x1:p.x+dx/len*r,y1:p.y+dy/len*r,x2:q.x-dx/len*r,y2:q.y-dy/len*r};
}
// Keep labels readable without changing the canvas architecture or node positions.
function graphLabelLines(name,max=25){
 const words=String(name||'').trim().split(/\s+/),lines=[];let line='';
 for(const word of words){if(!word)continue;if(line&&line.length+word.length+1>max){lines.push(line);line=word;}else line+=(line?' ':'')+word;}
 if(line)lines.push(line);
 return lines.slice(0,2).map((l,i)=>l.length>max?l.slice(0,max-1)+'…':i===1&&lines.length>2?l.slice(0,max-1)+'…':l);
}
function graphLabelText(n,x){
 const name=String(n.name||''),lines=graphLabelLines(name);
 return '<title>'+safe(name)+'</title>'+lines.map((line,i)=>'<tspan x="'+x+'" dy="'+(i?13:0)+'">'+safe(line)+'</tspan>').join('');
}
function graphUpdateCanvasPositions(svg,positions){
 for(const el of svg.querySelectorAll('[data-graph-node],[data-graph-label]')){
  const p=positions[Number(el.dataset.graphNode??el.dataset.graphLabel)];if(!p)continue;
  if(el.hasAttribute('data-graph-node')){el.setAttribute('cx',p.x);el.setAttribute('cy',p.y);}
  else{el.setAttribute('x',p.x);el.setAttribute('y',p.y+27);el.querySelectorAll('tspan').forEach(t=>t.setAttribute('x',p.x));}
 }
 for(const el of svg.querySelectorAll('[data-graph-from][data-graph-to]')){
  const p=positions[Number(el.dataset.graphFrom)],q=positions[Number(el.dataset.graphTo)];if(!p||!q)continue;
  const g=graphEdgeGeometry(p,q);
  if(el.tagName.toLowerCase()==='line')for(const [key,value] of Object.entries(g))el.setAttribute(key,value);
  else el.setAttribute('transform','translate('+((g.x1+g.x2)/2)+' '+((g.y1+g.y2)/2+Number(el.dataset.graphOffset||0))+')');
 }
}
function graphClampPosition(p){return {x:Number.isFinite(p.x)?p.x:300,y:Number.isFinite(p.y)?p.y:205};}
function graphFitView(nodes){
 const positions=graphLayoutPositions(nodes||[]);
 let left=0,top=0,right=600,bottom=420;
 for(const p of positions){left=Math.min(left,p.x-80);right=Math.max(right,p.x+80);top=Math.min(top,p.y-48);bottom=Math.max(bottom,p.y+55);}
 const w=Math.max(right-left,(bottom-top)/.7),h=w*.7;
 return [(left+right-w)/2,(top+bottom-h)/2,w,h];
}
function graphCommitPositions(x,positions){
 if(current()!==x||positions.length!==(x.nodes||[]).length)return false;
 positions.forEach((p,i)=>{x.nodes[i].graphPosition={x:Math.round(p.x*10)/10,y:Math.round(p.y*10)/10};});
 save();return true;
}
function graphAutoArrange(){
 const x=current(),nodes=x?.nodes||[],svg=document.getElementById('hcg-canvas');
 if(!nodes.some(graphStoredPosition)||!svg)return;
 if(!confirm('¿Volver a la distribución automática? Solo cambiará la ubicación de los nodos.'))return;
 nodes.forEach(n=>delete n.graphPosition);
 graphUpdateCanvasPositions(svg,graphLayoutPositions(nodes));
 graphWorkspaceFit();save();
}
function graphCanvasNodeKey(event,index){
 if(event.key==='Enter'||event.key===' '){event.preventDefault();graphCanvasNodeClick(index);return;}
 const delta={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[event.key];
 if(!delta||graphWorkspaceUI.panel==='connect')return;
 const x=current(),svg=document.getElementById('hcg-canvas'),positions=graphLayoutPositions(x.nodes||[]),p=positions[index];if(!svg||!p)return;
 event.preventDefault();const step=event.shiftKey?25:5;positions[index]=graphClampPosition({x:p.x+delta[0]*step,y:p.y+delta[1]*step});
 graphUpdateCanvasPositions(svg,positions);graphCommitPositions(x,positions);
}
function graphCanvasPoint(svg,event){
 const matrix=svg.getScreenCTM?.();
 if(matrix&&svg.createSVGPoint){const point=svg.createSVGPoint();point.x=event.clientX;point.y=event.clientY;return point.matrixTransform(matrix.inverse());}
 const rect=svg.getBoundingClientRect(),v=(svg.getAttribute('viewBox')||'0 0 600 420').split(/\s+/).map(Number),scale=Math.min(rect.width/v[2],rect.height/v[3]);
 if(!scale||!Number.isFinite(scale))return null;
 return {x:v[0]+(event.clientX-rect.left-(rect.width-v[2]*scale)/2)/scale,y:v[1]+(event.clientY-rect.top-(rect.height-v[3]*scale)/2)/scale};
}
function graphEnableNodeDrag(svg,x){
 let drag=null,suppressClick=false;
 svg.addEventListener('pointerdown',event=>{
  if(drag||event.button!==0||event.isPrimary===false)return;
  suppressClick=false;
  const el=event.target.closest?.('[data-graph-node],[data-graph-label]');if(!el||graphWorkspaceUI.panel==='connect')return;
  const index=Number(el.dataset.graphNode??el.dataset.graphLabel),positions=graphLayoutPositions(x.nodes||[]),start=graphCanvasPoint(svg,event);
  if(!positions[index]||!start)return;
  drag={id:event.pointerId,index,el,start,clientX:event.clientX,clientY:event.clientY,positions,initial:positions[index],moved:false};
  el.setPointerCapture?.(event.pointerId);
 });
 svg.addEventListener('pointermove',event=>{
  if(!drag||event.pointerId!==drag.id)return;
  if(!drag.moved&&Math.hypot(event.clientX-drag.clientX,event.clientY-drag.clientY)<5)return;
  const p=graphCanvasPoint(svg,event);if(!p)return;
  drag.moved=true;svg.classList.add('hcg-node-dragging');
  drag.positions[drag.index]=graphClampPosition({x:drag.initial.x+p.x-drag.start.x,y:drag.initial.y+p.y-drag.start.y});
  graphUpdateCanvasPositions(svg,drag.positions);
 });
 const finish=(event,cancel)=>{
  if(!drag||event.pointerId!==drag.id)return;
  const active=drag;drag=null;svg.classList.remove('hcg-node-dragging');
  if(active.moved){
   suppressClick=true;
   if(cancel||!graphCommitPositions(x,active.positions))graphUpdateCanvasPositions(svg,graphLayoutPositions(x.nodes||[]));
  }
  if(active.el.hasPointerCapture?.(event.pointerId))active.el.releasePointerCapture(event.pointerId);
 };
 svg.addEventListener('pointerup',event=>finish(event,false));
 svg.addEventListener('pointercancel',event=>finish(event,true));
 svg.addEventListener('lostpointercapture',event=>finish(event,true));
 svg.addEventListener('click',event=>{if(suppressClick){suppressClick=false;event.preventDefault();event.stopImmediatePropagation();}},true);
}
function renderAdoptionGraphPage(a,head,x){
 if(graphSyncAudiences(x))save();
 migrateLegacyGraphEdges(x);
 const ns=(x.nodes||[]).map(n=>graphResolvedNode(x,n)),all=x.edges||[],types=[...new Set(all.map(edgeRelation).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'es'));
 const filter=x.networkRelationFilter||'Todas';
 const edges=all.filter(e=>filter==='Todas'||normalizeRelation(edgeRelation(e))===filter);
 const coords=graphLayoutPositions(x.nodes||[]);
 const key=(e)=>`${e.s}|${e.t}|${normalizeRelation(edgeRelation(e))}`;
 const done=new Set(),draw=[];
 for(const e of edges){const k=key(e);if(done.has(k))continue;const rk=`${e.t}|${e.s}|${normalizeRelation(edgeRelation(e))}`,rev=edges.find(q=>key(q)===rk);draw.push({e,rev:rev&&e.s!==e.t?rev:null});done.add(k);if(rev)done.add(rk)}
 const line=(e,rev)=>{let p=coords[e.s],q=coords[e.t];if(!p||!q)return '';let dashed=evidenceDash(e),both=!!rev,{x1,y1,x2,y2}=graphEdgeGeometry(p,q);return `<line data-graph-from="${e.s}" data-graph-to="${e.t}" tabindex="0" role="button" aria-label="Abrir relación ${safe(ns[e.s]?.name||'Origen')} → ${safe(ns[e.t]?.name||'Destino')} · ${safe(edgeRelation(e))}" onclick="graphOpenEdgeEditor(${all.indexOf(e)})" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();graphOpenEdgeEditor(${all.indexOf(e)})}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${both?'#53cdb5':'#8fc7d8'}" stroke-width="2.2" stroke-linecap="round" stroke-dasharray="${dashed}" ${both?'marker-start="url(#edgeArrowStart)"':''} marker-end="url(#edgeArrow)"><title>${safe(ns[e.s]?.name||'Origen')} ${both?'↔':'→'} ${safe(ns[e.t]?.name||'Destino')} · ${safe(edgeRelation(e))}</title></line>${x.graphShowAlerts===false?'':[e,rev].filter(Boolean).flatMap((edge)=> (edge.graphFactors||[]).map((factor,j)=>{const mx=(x1+x2)/2,my=(y1+y2)/2+j*34,isFacilitator=factor.role==='Facilitador',label=isFacilitator?'Facilitador':'Alerta';return `<g data-graph-from="${e.s}" data-graph-to="${e.t}" data-graph-offset="${j*34}" transform="translate(${mx} ${my})" role="button" tabindex="0" aria-label="${label}: ${safe(factor.name)}. Abrir relación" style="cursor:pointer" onclick="graphOpenEdgeEditor(${all.indexOf(edge)})" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();graphOpenEdgeEditor(${all.indexOf(edge)})}"><circle cx="0" cy="0" r="15" fill="transparent" pointer-events="all"/><g transform="scale(0.64)">${graphEdgeFactorIcon(factor)}</g><title>${label}: ${safe(factor.name)} · Clic para ver relación</title></g>`})).join('')}`};
 const relationOptions=GRAPH_RELATIONS.map(r=>`<option value="${safe(r)}">${safe(r)}</option>`).join('');
 const filterOptions=['Todas',...types].map(r=>`<option value="${safe(r)}" ${r===filter?'selected':''}>${safe(r)}</option>`).join('');
 a.innerHTML=head+`<style>
 .hacerlo-graph-layout{display:grid;grid-template-columns:minmax(0,40fr) minmax(0,60fr);gap:16px;width:100%;min-width:0;align-items:start}
.hacerlo-graph-shell{width:100%;max-width:none;min-width:0}
.hacerlo-graph-config{margin:0;padding:14px!important;min-width:0}
.hacerlo-graph-config>summary{cursor:pointer;font-weight:700;font-size:16px;list-style-position:inside}
.hacerlo-graph-config-content{display:flex;flex-direction:column;gap:10px;margin-top:14px;align-items:stretch}
.hacerlo-graph-config-content>details.panel{margin:0!important;padding:12px 14px!important;min-width:0}
.hacerlo-graph-config-content>details.panel>summary{font-size:15px;line-height:1.35}
.hacerlo-graph-config-content>p.muted{grid-column:1/-1;margin:2px 0}
.hacerlo-graph-config-content>details[open]{align-self:start}
.hacerlo-graph-config-content>details>div[style*="max-height"]{max-height:none!important;overflow:visible!important}
.hacerlo-graph-analysis-bottom{width:100%;min-width:0;overflow:visible!important;max-height:none!important;margin-top:18px!important;clear:both}
.hacerlo-graph-layout .graph-map{min-width:0;overflow:visible;max-height:none;grid-column:2;grid-row:1;align-self:start;position:sticky;top:12px}
.hacerlo-graph-analysis-bottom .grid{grid-template-columns:repeat(auto-fit,minmax(220px,1fr))}
.hacerlo-graph-analysis-bottom .triple{grid-template-columns:repeat(3,minmax(0,1fr))}
.hacerlo-graph-analysis-bottom .kpi{min-width:0;padding:9px}
.hacerlo-graph-analysis-bottom .num{font-size:clamp(17px,2vw,27px)}
.hacerlo-graph-analysis-bottom table{font-size:12px}
.graph-node-focus{filter:drop-shadow(0 0 9px #f6bd52);stroke:#fff;stroke-width:3}
.graph-analysis button.graph-metric-link{display:inline;border:0;background:none;color:#8ad8f3;cursor:pointer;text-align:left;padding:0;font:inherit;text-decoration:underline;text-decoration-style:dotted}
.graph-legend{display:flex;flex-wrap:wrap;gap:8px 14px;font-size:12px;margin:8px 0;color:#bad5e3}
.graph-legend span{white-space:nowrap}
.graph-legend i{display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:5px}

.hacerlo-graph-layout>section,.hacerlo-graph-analysis-bottom{min-width:0;overflow:visible!important;max-height:none!important}
.hacerlo-graph-layout .hacerlo-graph-config{grid-column:1;grid-row:1}
.hacerlo-graph-layout .graph-map label{margin-bottom:10px}
.hacerlo-graph-layout details.panel{margin:10px 0;border-radius:12px}
.hacerlo-graph-layout details>summary{cursor:pointer;padding:5px 0}
.hacerlo-graph-layout svg{display:block;width:100%;height:auto;max-height:none;min-height:0;border:1px solid #28465a;border-radius:14px;background:radial-gradient(ellipse at center,#153a50 0%,#0a2638 100%)}
@media(max-width:900px){.hacerlo-graph-layout{grid-template-columns:minmax(0,1fr)}.hacerlo-graph-layout .graph-map{grid-column:1;grid-row:2;position:static}.hacerlo-graph-analysis-bottom{grid-column:auto;grid-row:auto}}
</style><div class="hacerlo-graph-shell"><div class="hacerlo-graph-layout"><details class="panel hacerlo-graph-config" open><summary>⚙ Configuración del grafo · ${ns.length} nodos · ${all.length} relaciones · ${all.reduce((s,e)=>s+(e.graphFactors||[]).length,0)} alertas/facilitadores</summary><div class="hacerlo-graph-config-content">
 <details class="panel"><summary><b>+ Vincular elemento existente</b></summary><p class="muted">Selecciona un registro de HACERLO. Los hallazgos de encuestas aparecen después de interpretarlos o clasificarlos en Diagnóstico. Los factores del diagnóstico pueden aparecer como nodo, característica o alerta.</p><form onsubmit="graphImportExisting(event)"><label>Elemento existente<select name="linked" required onchange="graphLinkedChoiceChanged(this)"><option value="">Seleccionar elemento…</option>${graphCatalog(x).map(o=>`<option value="${safe(o.kind+'|'+o.id)}">${safe(o.type)}${o.classification?' · '+safe(o.classification):''} · ${safe(o.name)}</option>`).join('')}</select></label><div class="graph-factor-options" hidden><label>Representar factor como<select name="mode" onchange="graphFactorModeChanged(this)"><option value="node">Nodo</option><option value="attribute">Característica de un nodo</option><option value="alert">Alerta sobre una relación</option></select></label><label class="factor-node-target" hidden>Nodo asociado<select name="target" disabled><option value="">Seleccionar nodo…</option>${ns.map((n,i)=>`<option value="${i}">${safe(n.name)}</option>`).join('')}</select></label><label class="factor-edge-target" hidden>Relación asociada<select name="target" disabled><option value="">Seleccionar relación…</option>${all.map((r,i)=>`<option value="${i}">${safe(ns[r.s]?.name||'')} → ${safe(ns[r.t]?.name||'')} · ${safe(edgeRelation(r))}</option>`).join('')}</select></label><label>Contexto (opcional)<input name="detail" placeholder="Dónde se presenta y en qué condiciones"></label></div><button class="secondary">Guardar vinculación</button></form></details>
 <details class="panel" id="hcg-create-node"><summary><b>+ Crear nodo</b></summary><form onsubmit="addNode(event)"><label>Nombre<input name="name" placeholder="Persona, equipo, tecnología, proceso…" required></label><label>Tipo<select name="type" onchange="graphNodeTypeChanged(this)">${graphTypeOptions('Equipo')}</select></label><p class="muted graph-link-hint">Puedes vincular audiencias existentes con el formulario superior.</p><button class="primary">Agregar nodo</button></form></details>
 ${graphEditorPanel(x,ns)}
 <details class="panel"><summary><b>+ Crear relación</b></summary>
 <form id="hcg-connect-form" onsubmit="graphSubmitConnection(event)">
  <label>Origen<select name="source" required><option value="">Selecciona el nodo de origen</option>${ns.map((n,i)=>`<option value="${i}">${safe(n.name)}</option>`).join('')}</select></label>
  <label>Relación<select name="relation" required onchange="updateRelationMeasure(this)"><option value="" selected disabled>Selecciona una relación</option>${relationOptions}</select></label>
  <label>Destino<select name="target" required><option value="">Selecciona el nodo de destino</option>${ns.map((n,i)=>`<option value="${i}">${safe(n.name)}</option>`).join('')}</select></label>
  <label class="custom-relation" hidden>Nombre de la relación<input name="customRelation" disabled placeholder="Ej. transfiere conocimiento a"></label>
  <div class="relation-measure" hidden style="border:1px solid #2c566e;border-radius:10px;padding:10px">
   <input type="hidden" name="measureType" disabled>
   <label><span class="measure-label">Medida</span><input name="measureValue" type="number" disabled></label>
   <label>Período<select class="frequency-unit" name="measureUnit" disabled><option value="día">día</option><option value="semana" selected>semana</option><option value="mes">mes</option><option value="trimestre">trimestre</option><option value="año">año</option></select></label>
   <p class="muted scale-help" hidden>1 = baja · 3 = media · 5 = muy alta.</p>
  </div>
  <label>Evidencia<select name="evidence"><option>Registrada</option><option>Observada</option><option selected>Declarada</option><option>Estimada</option><option>Hipotética</option></select></label>
  <button class="primary" ${ns.length<2?'disabled':''}>Guardar relación</button>
 </form></details>
 <details class="panel"><summary><b>Nodos registrados (${ns.length})</b></summary><div>${ns.map((n,i)=>`<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;border-top:1px solid #20435a;padding:8px 0"><span><b>${safe(n.name)}</b> <span class="muted">· ${safe(n.type||'Nodo')}</span>${n.sourceKind?'<small class="muted"> · Vinculado</small>':''}</span><div style="display:flex;gap:5px"><button type="button" class="secondary" style="width:auto;padding:6px" onclick="graphOpenNodeEditor(${i})">Editar</button><button type="button" class="secondary" style="width:auto;padding:6px" onclick="deleteGraphNode(${i})">Eliminar</button></div></div>`).join('')||'<p class="muted">Aún no hay nodos.</p>'}</div></details>
 <details class="panel" style="margin-top:12px"><summary><b>Relaciones registradas (${all.length})</b></summary><div>${all.map((e)=>`<div style="border-top:1px solid #20435a;padding:9px 0"><b>${safe(ns[e.s]?.name||'Origen')} → ${safe(ns[e.t]?.name||'Destino')}</b> · ${safe(edgeRelation(e))}<br><span class="muted">${safe(ns[e.s]?.name||'Origen')} → ${safe(ns[e.t]?.name||'Destino')}${measureText(e)?' · '+safe(measureText(e)):''} · ${safe(e.evidence||'Sin clasificar')}</span> <button type="button" class="secondary" style="width:auto;padding:4px 8px;margin-left:6px" onclick="graphOpenEdgeEditor(${all.indexOf(e)})">Editar</button> ${graphFactorBadges(e.graphFactors,'edge',all.indexOf(e))} <button type="button" class="secondary" style="width:auto;padding:4px 8px;margin-left:6px" onclick="deleteGraphEdge(${all.indexOf(e)})">Eliminar conexión</button></div>`).join('')||'<div class="empty">Aún no hay relaciones registradas.</div>'}</div>

 </details>
 <p class="muted">La dirección se define por Origen → Destino. La reciprocidad se detecta automáticamente cuando existe la misma relación en ambos sentidos.</p>
 </div></details>
 <section class="panel graph-map"><h2>🌐 Mapa de relaciones</h2>
 <label>Ver capa de relación<select onchange="setGraphRelationFilter(this.value)">${filterOptions}</select></label>
 <svg viewBox="0 0 600 420" role="img" aria-label="Grafo de nodos y conexiones"><defs>
  <marker id="edgeArrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto" markerUnits="strokeWidth"><path d="M 0 0 L 10 5 L 0 10 z" fill="context-stroke"/></marker>
  <marker id="edgeArrowStart" viewBox="0 0 10 10" refX="1" refY="5" markerWidth="7" markerHeight="7" orient="auto" markerUnits="strokeWidth"><path d="M 10 0 L 0 5 L 10 10 z" fill="context-stroke"/></marker>
 </defs>${draw.map(d=>line(d.e,d.rev)).join('')}${ns.map((n,i)=>`<circle data-graph-node="${i}" onclick="graphCanvasNodeClick(${i})" onkeydown="graphCanvasNodeKey(event,${i})" tabindex="0" role="button" aria-label="Editar nodo ${safe(n.name)}" cx="${coords[i].x}" cy="${coords[i].y}" r="13" fill="${['#17b3d2','#8855ce','#e9a52e','#20b789','#d76e9c','#4bc4e5','#4bc4e5','#4bc4e5','#4bc4e5','#4bc4e5','#4bc4e5','#4bc4e5','#e4b864','#e4b864'][['Equipo','Persona','Barrera','Facilitador','Intervención','Tecnología','Plataforma','Base de datos','Repositorio','Documento','Herramienta','Conocimiento','Proceso','Indicador'].indexOf(n.type)]||'#58b6bb'}"/><text data-graph-label="${i}" x="${coords[i].x}" y="${coords[i].y+27}" fill="white" font-size="11" text-anchor="middle" onclick="graphCanvasNodeClick(${i})">${graphLabelText(n,coords[i].x)}</text>`).join('')}</svg>
 <div class="graph-legend"><span><i style="background:#17b3d2"></i>Equipos</span><span><i style="background:#8855ce"></i>Personas</span><span><i style="background:#e9a52e"></i>Barreras</span><span><i style="background:#20b789"></i>Facilitadores</span><span>⚠ Alerta en relación</span></div>
 <label style="display:flex;align-items:center;gap:9px;font-size:13px"><input type="checkbox" style="width:auto" ${x.graphShowAlerts===false?'':'checked'} onchange="graphToggleAlerts(this)"> Mostrar alertas y facilitadores en las conexiones</label><p class="muted">${ns.length} nodos · ${edges.length} aristas en ${filter==='Todas'?'la vista global':'la capa '+safe(filter)}</p>
 <p class="muted" style="font-size:11px;line-height:1.25;margin-top:4px;opacity:.72">→ dirigida · ↔ recíproca · ━ observada/registrada/estimada · ┄ declarada/hipotética</p>
 <p class="notice">Selecciona un nodo para editarlo. Filtra una capa para interpretar mejor las centralidades.</p>
 </section></div>
 <section class="panel graph-analysis hacerlo-graph-analysis-bottom"><h2>📊 Análisis de red</h2><p class="muted">NetworkX · ${filter==='Todas'?'Red completa':'Capa: '+safe(filter)}</p><button class="primary" onclick="analyzeAdoptionNetwork()">Analizar red</button><div id="network-analysis-status" class="notice" style="margin-top:10px"></div><div id="network-analysis-results" style="margin-top:12px"></div><p class="muted" style="font-size:12px">Las métricas describen la estructura; no demuestran causalidad.</p></section></div>`;
 if(typeof a.querySelector==='function')graphWorkspaceMount(a,x);
 const previous=x.networkAnalysis;
 if(previous){const b=document.getElementById('network-analysis-results');if(b){if(previous.relationFilter===filter){renderNetworkAnalysis(previous,x,b);const status=document.getElementById('network-analysis-status');if(status)status.textContent='Último análisis guardado · actualiza para recalcular';}else b.innerHTML='<p class="muted">Cambió la capa de relación. Ejecuta el análisis para actualizar los resultados.</p>';}}

}
async function analyzeAdoptionNetwork(){
 const x=current(),s=document.getElementById('network-analysis-status'),b=document.getElementById('network-analysis-results');
 if(!x||!s||!b)return;
 migrateLegacyGraphEdges(x);
 if(!(x.nodes||[]).length){s.textContent='Agrega al menos un nodo antes de analizar la red.';b.innerHTML='';return}
 const filter=x.networkRelationFilter||'Todas';
 const selected=(x.edges||[]).filter(e=>filter==='Todas'||normalizeRelation(edgeRelation(e))===filter);
 const nodes=x.nodes.map((n,i)=>{const v=graphResolvedNode(x,n);return {id:String(i),label:v.name||('Nodo '+(i+1)),type:v.type||'Otro',description:n.description||'',context:n.context||'',graph_factors:n.graphFactors||[]}});
 const edges=selected.filter(e=>e.s!=null&&e.t!=null).map(e=>({
   source:String(e.s),target:String(e.t),relation:edgeRelation(e)||'Otra',
   evidence:e.evidence||null,measure_type:e.measureType||null,
   measure_value:e.measureValue==null?null:Number(e.measureValue),measure_unit:e.measureUnit||null,description:e.description||null,graph_factors:e.graphFactors||[]
 }));
 s.textContent=filter==='Todas'?'Analizando la red multirrelacional…':'Analizando la capa «'+filter+'»…';b.innerHTML='';
 try{
   const resp=await fetch(HACERLO_ENGINE_URL+'/api/network/analyze',{
     method:'POST',headers:{'Content-Type':'application/json'},
     body:JSON.stringify({nodes,edges,mode:filter==='Todas'?'multiplex':'layer',relation_filter:filter==='Todas'?null:filter})
   });
   if(!resp.ok){let detail='';try{detail=await resp.text()}catch(_e){}throw Error('HTTP '+resp.status+(detail?' · '+detail.slice(0,180):''))}
   const r=await resp.json();x.networkAnalysis={...r,relationFilter:filter,runAt:new Date().toISOString()};save();renderNetworkAnalysis(r,x,b);
   s.textContent='Análisis completado ✓ · '+(filter==='Todas'?'multirrelacional':filter)
 }catch(e){console.error(e);s.textContent='No fue posible ejecutar NetworkX: '+e.message}
}
function pct(v){return Math.round(Number(v||0)*1000)/10+'%'}
function renderNetworkAnalysis(r,x,b){
 const safeArr=v=>Array.isArray(v)?v:[];
 const metricRows=safeArr(r.metrics);
 const summary=r.summary||{};
 const signals=safeArr(r.signals);
 const hypotheses=safeArr(r.intervention_hypotheses);
 const communities=safeArr(r.communities);
 const roles=safeArr(r.structural_roles);
 const composition=safeArr(r.relation_composition);
 const matrix=safeArr(r.layer_matrix);
 const mode=r.mode||'layer';
 const metricTable=metricRows.length?`<details style="margin-top:12px"><summary>Ver métricas por nodo</summary><div style="overflow-x:auto"><table><tr><th>Nodo</th><th>Tipo</th><th>Entrada</th><th>Salida</th><th>Intermediación</th><th>PageRank</th><th>Capas</th></tr>${metricRows.map(v=>`<tr><td>${graphMetricButton(v.label||v.id)}</td><td>${safe(v.type||'')}</td><td>${v.in_degree_centrality??0}</td><td>${v.out_degree_centrality??0}</td><td>${v.betweenness_centrality??0}</td><td>${v.pagerank??0}</td><td>${v.layer_count??0}</td></tr>`).join('')}</table></div></details>`:'';
 if(mode==='multiplex'){
   b.innerHTML=`<div class="triple"><div class="kpi"><span class="muted">Nodos</span><div class="num">${summary.nodes??r.nodes??0}</div></div><div class="kpi"><span class="muted">Relaciones</span><div class="num">${summary.edges??r.edges??0}</div></div><div class="kpi"><span class="muted">Capas</span><div class="num">${summary.layers??0}</div></div></div>
   <div class="grid" style="margin-top:12px"><section class="panel"><h3>Composición de la red</h3>${composition.map(v=>`<p><b>${safe(v.relation)}</b> · ${v.edges} conexiones · ${pct(v.share)}</p>`).join('')||'<p class="muted">Sin relaciones registradas.</p>'}</section><section class="panel"><h3>Actores / nodos transversales</h3>${roles.slice(0,6).map(v=>`<p><b>${graphMetricButton(v.label)}</b> · ${v.layer_count} capas<br><small class="muted">${safe((v.roles||[]).join(' · ')||'Participación estructural')}</small></p>`).join('')||'<p class="muted">Se requieren más relaciones para identificar transversalidad.</p>'}</section></div>
   <div class="grid" style="margin-top:12px"><section class="panel"><h3>Comunidades estructurales</h3>${communities.map((c,i)=>`<p><b>Comunidad ${i+1}</b> · ${c.size} nodos<br><small class="muted">${safe((c.labels||[]).join(', '))}</small></p>`).join('')||'<p class="muted">No se identificaron comunidades diferenciadas.</p>'}</section><section class="panel"><h3>Señales estructurales</h3>${signals.map(v=>`<p>• ${safe(v)}</p>`).join('')||'<p class="muted">Sin señales destacadas con los datos actuales.</p>'}</section></div>
   ${matrix.length?`<details style="margin-top:12px"><summary>Matriz nodo × capa</summary><div style="overflow-x:auto"><table><tr><th>Nodo</th>${safeArr(r.layers).map(l=>`<th>${safe(l)}</th>`).join('')}</tr>${matrix.map(row=>`<tr><td><b>${safe(row.label)}</b><br><small class="muted">${safe(row.type||'')}</small></td>${safeArr(r.layers).map(l=>`<td>${row.layers&&row.layers[l]?row.layers[l]:'—'}</td>`).join('')}</tr>`).join('')}</table></div></details>`:''}
   ${hypotheses.length?`<section class="panel" style="margin-top:12px"><h3>Qué queremos comprobar</h3>${hypotheses.map(h=>`<p><b>${safe(h.title)}</b><br><span class="muted">${safe(h.rationale)}</span><br><small><strong>Acción que queremos probar:</strong> ${safe(h.action)}</small></p>`).join('')}<div class="notice">Son posibilidades para comprobar mediante acciones y medición en RDAIM. El análisis no demuestra causalidad.</div></section>`:''}
   ${metricTable}<p class="notice">La vista «Todas» conserva las capas por separado. PageRank, comunidades y roles describen estructura; no equivalen por sí solos a influencia, causalidad o desempeño.</p>`;
 }else{
   const topIn=safeArr(r.top_in),topOut=safeArr(r.top_out),topBetween=safeArr(r.top_betweenness),topPR=safeArr(r.top_pagerank);
   b.innerHTML=`<div class="triple"><div class="kpi"><span class="muted">Nodos</span><div class="num">${summary.nodes??r.nodes??0}</div></div><div class="kpi"><span class="muted">Relaciones</span><div class="num">${summary.edges??r.edges??0}</div></div><div class="kpi"><span class="muted">Densidad</span><div class="num">${summary.density??r.density??0}</div></div></div>
   <div class="triple" style="margin-top:12px"><div class="kpi"><span class="muted">Reciprocidad</span><div class="num">${pct(summary.reciprocity)}</div></div><div class="kpi"><span class="muted">Componentes</span><div class="num">${summary.weak_components??0}</div></div><div class="kpi"><span class="muted">Aislados</span><div class="num">${summary.isolates??0}</div></div></div>
   <div class="grid" style="margin-top:12px"><section class="panel"><h3>Más receptores</h3>${topIn.map(v=>`<p><b>${graphMetricButton(v.label)}</b> · ${v.value}</p>`).join('')||'<p class="muted">Sin datos.</p>'}<h3>Más emisores</h3>${topOut.map(v=>`<p><b>${graphMetricButton(v.label)}</b> · ${v.value}</p>`).join('')||'<p class="muted">Sin datos.</p>'}</section><section class="panel"><h3>Puentes estructurales</h3>${topBetween.map(v=>`<p><b>${graphMetricButton(v.label)}</b> · ${v.value}</p>`).join('')||'<p class="muted">Sin datos.</p>'}<h3>Prominencia · PageRank</h3>${topPR.map(v=>`<p><b>${graphMetricButton(v.label)}</b> · ${v.value}</p>`).join('')||'<p class="muted">Sin datos.</p>'}</section></div>
   <div class="grid" style="margin-top:12px"><section class="panel"><h3>Comunidades</h3>${communities.map((c,i)=>`<p><b>Comunidad ${i+1}</b> · ${c.size} nodos<br><small class="muted">${safe((c.labels||[]).join(', '))}</small></p>`).join('')||'<p class="muted">No se identificaron comunidades diferenciadas.</p>'}</section><section class="panel"><h3>Señales estructurales</h3>${signals.map(v=>`<p>• ${safe(v)}</p>`).join('')||'<p class="muted">Sin señales destacadas con los datos actuales.</p>'}</section></div>
   ${hypotheses.length?`<section class="panel" style="margin-top:12px"><h3>Qué queremos comprobar</h3>${hypotheses.map(h=>`<p><b>${safe(h.title)}</b><br><span class="muted">${safe(h.rationale)}</span><br><small><strong>Acción que queremos probar:</strong> ${safe(h.action)}</small></p>`).join('')}<div class="notice">Deben contrastarse mediante intervención y medición; no prueban causalidad.</div></section>`:''}
   ${metricTable}<p class="notice">El significado de entrada/salida depende de la relación seleccionada. PageRank se presenta como prominencia estructural, no como «influencia» automática.</p>`;
 }
}


function graphHighlightMetricNode(label){
 const x=current(),ns=(x.nodes||[]).map(n=>graphResolvedNode(x,n));
 const i=ns.findIndex(n=>String(n.name||'').toLocaleLowerCase('es')===String(label||'').toLocaleLowerCase('es'));
 if(i<0)return;
 document.querySelectorAll('[data-graph-node]').forEach(el=>el.classList.toggle('graph-node-focus',Number(el.getAttribute('data-graph-node'))===i));
 // El mapa se resalta sin desplazar automáticamente toda la página.
}
function graphMetricButton(label){return `<button type="button" class="graph-metric-link" onclick="graphHighlightMetricNode(decodeURIComponent('${encodeURIComponent(String(label||''))}'))">${safe(label||'Nodo')}</button>`}


// Workspace presentation only: original graph records, forms and analysis remain shared.
let graphWorkspaceUI={initiative:null,panel:'',view:null,connectionOrigin:null};
function graphWorkspaceReady(){return typeof hcxPrepareNavigation!=='function'||hcxPrepareNavigation();}
function graphWorkspaceOpen(panel){
 if(!graphWorkspaceReady())return;
 const x=current();graphWorkspaceUI.connectionOrigin=null;graphWorkspaceUI.panel=graphWorkspaceUI.panel===panel?'':panel;x.graphSelectedNode=null;x.graphSelectedEdge=null;render();
 const first=document.querySelector('.hcg-drawer:not([hidden]) input:not([type="hidden"]),.hcg-drawer:not([hidden]) select');first?.focus({preventScroll:true});
}
// Continue creating nodes without reopening the previous node's editor.
function graphWorkspaceCreateAnother(){
 if(!graphWorkspaceReady())return;
 const x=current();graphWorkspaceUI.connectionOrigin=null;graphWorkspaceUI.panel='add';
 x.graphSelectedNode=null;x.graphSelectedEdge=null;render();
 const details=document.getElementById('hcg-create-node');
 if(details){details.open=true;details.querySelector('input[name="name"]')?.focus({preventScroll:true});}
}
// Select endpoints on the canvas or in the existing relationship form.
function graphWorkspaceStartConnection(index){
 if(!graphWorkspaceReady())return;
 const x=current();if((x.nodes||[]).length<2||!x.nodes[index])return;
 graphWorkspaceUI.connectionOrigin=index;graphWorkspaceUI.panel='connect';
 x.graphSelectedNode=null;x.graphSelectedEdge=null;render();
}
function graphConnectionRefresh(form){
 if(!form)return;
 const source=form.elements.source.value,target=form.elements.target.value;
 const valid=source!==''&&target!==''&&source!==target;
 const hint=document.querySelector('.hcg-workspace .hcg-hint');
 if(hint)hint.textContent=valid?'Define la relación entre los dos nodos y pulsa Guardar relación.':source===''?'Selecciona el nodo de origen en el mapa.':source===target?'Selecciona un destino diferente del origen.':'Selecciona el nodo de destino en el mapa.';
 form.elements.target.setCustomValidity(source!==''&&source===target?'Selecciona dos nodos diferentes.':'');
 const submit=form.querySelector('button[type="submit"],button:not([type])');if(submit)submit.disabled=!valid;
 document.querySelectorAll('#hcg-canvas [data-graph-node]').forEach(node=>{
  const id=node.dataset.graphNode,selected=id===source||id===target;
  node.style.stroke=id===source?'#8ff5e1':id===target?'#f4ca77':'';
  node.style.strokeWidth=selected?'5':'';
  node.setAttribute('aria-pressed',String(selected));
  node.setAttribute('aria-label',(id===source?'Origen seleccionado: ':id===target?'Destino seleccionado: ':'Seleccionar nodo: ')+(node.dataset.graphName||id));
 });
}
function graphCanvasNodeClick(index){
 const form=document.getElementById('hcg-connect-form');
 if(graphWorkspaceUI.panel!=='connect'||!form){graphOpenNodeEditor(index);return;}
 const x=current();if(!x.nodes?.[index])return;
 const id=String(index),source=form.elements.source,target=form.elements.target;
 if(id===source.value||id===target.value)return;
 if(source.value==='')source.value=id;else target.value=id;
 graphConnectionRefresh(form);
 if(source.value!==''&&target.value!==''&&source.value!==target.value&&!form.elements.relation.value)form.elements.relation.focus();
}
function graphSubmitConnection(event){
 event.preventDefault();const form=event.target,x=current(),source=form.elements.source.value,target=form.elements.target.value;
 if(source===''||target===''||source===target||!x.nodes?.[Number(source)]||!x.nodes?.[Number(target)]){graphConnectionRefresh(form);return;}
 graphWorkspaceUI.connectionOrigin=null;graphWorkspaceUI.panel='';x.networkAnalysis=null;
 addEdge(event);
}
function graphWorkspaceZoom(factor){
 const svg=document.getElementById('hcg-canvas');if(!svg)return;
 const v=graphWorkspaceUI.view||[0,0,600,420],w=Math.max(180,Math.min(Math.max(2400,graphFitView(current()?.nodes)[2]*4,v[2]),v[2]*factor)),h=w*.7;
 graphWorkspaceUI.view=[v[0]+(v[2]-w)/2,v[1]+(v[3]-h)/2,w,h];svg.setAttribute('viewBox',graphWorkspaceUI.view.join(' '));
}
function graphWorkspaceFit(){graphWorkspaceUI.view=graphFitView(current()?.nodes);document.getElementById('hcg-canvas')?.setAttribute('viewBox',graphWorkspaceUI.view.join(' '));}
function graphWorkspaceMount(root,x){
 const shell=root.querySelector('.hacerlo-graph-shell'),layout=shell?.querySelector('.hacerlo-graph-layout'),config=layout?.querySelector('.hacerlo-graph-config'),map=layout?.querySelector('.graph-map');if(!config||!map)return;
 if(graphWorkspaceUI.initiative!==String(x.id)){graphWorkspaceUI={initiative:String(x.id),panel:'',view:null,connectionOrigin:null};}
 if(x.graphSelectedNode!=null||x.graphSelectedEdge!=null)graphWorkspaceUI.panel='editor';else if(graphWorkspaceUI.panel==='editor')graphWorkspaceUI.panel='';
 shell.classList.add('hcg-workspace');
 const toolbar=document.createElement('div');toolbar.className='hcg-toolbar';
 toolbar.innerHTML=`<div class="hcg-tools"><button type="button" class="primary" onclick="graphWorkspaceOpen('add')" aria-expanded="${graphWorkspaceUI.panel==='add'}">＋ Añadir elemento</button><button type="button" class="secondary" onclick="graphWorkspaceOpen('connect')" ${(x.nodes||[]).length<2?'disabled':''} aria-pressed="${graphWorkspaceUI.panel==='connect'}" aria-expanded="${graphWorkspaceUI.panel==='connect'}" ${graphWorkspaceUI.panel==='connect'?'style="border-color:#8ff5e1;color:#8ff5e1"':''}>↗ Conectar</button><button type="button" class="secondary" onclick="graphWorkspaceOpen('layers')" aria-expanded="${graphWorkspaceUI.panel==='layers'}">◉ Capas</button></div><div class="hcg-tools"><button type="button" class="secondary" onclick="graphWorkspaceOpen('records')" aria-expanded="${graphWorkspaceUI.panel==='records'}">☷ Registros</button>${typeof boardAIPanel==='function'?'<button type="button" class="secondary board-ai-trigger" onclick="graphWorkspaceOpen(\'ai\')" title="Asistente de IA" aria-label="Asistente de IA">✦</button>':''}<button type="button" class="secondary" onclick="document.querySelector('.hacerlo-graph-analysis-bottom').scrollIntoView({behavior:'smooth',block:'start'})">Ver análisis ↓</button></div>`;
 shell.insertBefore(toolbar,layout);
 const hint=document.createElement('p');hint.className='hcg-hint';hint.textContent=`${(x.nodes||[]).length} nodos · ${(x.edges||[]).length} relaciones · Arrastra el fondo para recorrer la red, o un nodo para moverlo.`;shell.insertBefore(hint,layout);
 const panels=[...config.querySelector('.hacerlo-graph-config-content').children],details=panels.filter(el=>el.tagName==='DETAILS');
 const drawer=document.createElement('section');drawer.className='hcg-drawer';drawer.setAttribute('aria-label','Herramientas del grafo');
 const close=document.createElement('button');close.className='secondary hcg-close';close.type='button';close.textContent='×';close.setAttribute('aria-label','Cerrar herramientas');close.onclick=()=>graphWorkspaceOpen('');drawer.append(close);
 const heading=document.createElement('h2');heading.textContent=({add:'Añadir a la red',connect:'Conectar elementos',layers:'Capas y señales',records:'Registros de la red',editor:'Ficha del elemento',actions:'Explorar acciones',ai:'Asistente de IA'})[graphWorkspaceUI.panel]||'Herramientas';drawer.append(heading);
 if(graphWorkspaceUI.panel==='ai'&&typeof boardAIPanel==='function'){const body=document.createElement('div');body.innerHTML=boardAIPanel('graph',x);drawer.append(body);}
 if(graphWorkspaceUI.panel==='actions'&&typeof hxaPanel==='function'){const body=document.createElement('div');body.innerHTML=hxaPanel('graph');drawer.append(body);}
 const chosen=graphWorkspaceUI.panel==='add'?details.slice(0,2):graphWorkspaceUI.panel==='connect'?details.slice(2,3):graphWorkspaceUI.panel==='records'?details.slice(3):[];
 for(const el of chosen){drawer.append(el);if(graphWorkspaceUI.panel==='connect')el.open=true;}
 const editor=panels.find(el=>el.tagName==='SECTION');if(graphWorkspaceUI.panel==='editor'&&editor){
  if(x.graphSelectedNode!=null){const another=document.createElement('button');another.type='button';another.className='primary';another.textContent='＋ Crear otro nodo';another.style.marginBottom='14px';another.onclick=graphWorkspaceCreateAnother;drawer.append(another);}
  drawer.append(editor);
 }
 const labels=[...map.children].filter(el=>el.tagName==='LABEL');if(graphWorkspaceUI.panel==='layers')labels.forEach(el=>drawer.append(el));else labels.forEach(el=>el.remove());
 if(graphWorkspaceUI.panel==='editor'&&editor){const kind=x.graphSelectedNode!=null?'node':'edge',index=kind==='node'?x.graphSelectedNode:x.graphSelectedEdge,button=document.createElement('button');button.type='button';button.className='secondary';button.textContent=kind==='node'?'Eliminar nodo…':'Eliminar conexión…';button.onclick=()=>kind==='node'?deleteGraphNode(index):deleteGraphEdge(index);if(kind==='node'&&(x.nodes||[]).length>1){const link=document.createElement('button');link.type='button';link.className='primary';link.textContent='↗ Conectar con otro nodo';link.onclick=()=>graphWorkspaceStartConnection(index);drawer.append(link);}drawer.append(button);}
 drawer.hidden=!graphWorkspaceUI.panel;config.replaceWith(drawer);layout.append(drawer);layout.classList.toggle('has-drawer',!drawer.hidden);
 const svg=map.querySelector('svg');svg.id='hcg-canvas';svg.setAttribute('viewBox',(graphWorkspaceUI.view||=graphFitView(x.nodes)).join(' '));
 svg.querySelectorAll('[data-graph-node]').forEach(node=>{node.dataset.graphName=graphResolvedNode(x,x.nodes[Number(node.dataset.graphNode)]).name||'Nodo';});
 graphEnableNodeDrag(svg,x);
 const connectForm=drawer.querySelector('#hcg-connect-form');
 if(connectForm){
  const instructions=document.createElement('p');instructions.className='muted';instructions.textContent='Elige dos nodos en el mapa: primero el origen y después el destino. También puedes usar los selectores.';drawer.insertBefore(instructions,drawer.querySelector('details'));
  if(graphWorkspaceUI.connectionOrigin!=null)connectForm.elements.source.value=String(graphWorkspaceUI.connectionOrigin);
  graphWorkspaceUI.connectionOrigin=null;
  connectForm.elements.source.addEventListener('change',()=>graphConnectionRefresh(connectForm));connectForm.elements.target.addEventListener('change',()=>graphConnectionRefresh(connectForm));
  graphConnectionRefresh(connectForm);
 }
 const title=map.querySelector('h2');title?.remove();map.querySelectorAll(':scope > p').forEach(el=>el.remove());
 const zoom=document.createElement('div');zoom.className='hcg-zoom';zoom.innerHTML='<button type="button" class="secondary" aria-label="Acercar mapa" onclick="graphWorkspaceZoom(.8)">＋</button><button type="button" class="secondary" aria-label="Alejar mapa" onclick="graphWorkspaceZoom(1.25)">−</button><button type="button" class="secondary" onclick="graphWorkspaceFit()">Ajustar</button><button type="button" class="secondary" onclick="graphAutoArrange()" title="Recuperar distribución circular">Organizar</button>';map.append(zoom);
 if(!(x.nodes||[]).length){const empty=document.createElement('div');empty.className='hcg-empty';empty.innerHTML='<h3>Empieza por quienes hacen parte del cambio</h3><p>Usa «Añadir elemento» para crear tu primer nodo.</p>';map.append(empty);}
 if(typeof hxaOpen==='function'){const footer=document.createElement('div');footer.className='hxa-footer';footer.innerHTML='<button type="button" class="hxa-link" onclick="hxaOpen(&quot;graph&quot;)">＋ Explorar acciones</button>';map.append(footer);}
 // Pan and zoom affect only the viewport, never the underlying graph.
 let pan=null;
 svg.addEventListener('pointerdown',event=>{if(event.button!==0||event.target!==svg)return;pan={id:event.pointerId,x:event.clientX,y:event.clientY,v:[...(graphWorkspaceUI.view||[0,0,600,420])]};svg.setPointerCapture?.(event.pointerId);});
 svg.addEventListener('pointermove',event=>{if(!pan||event.pointerId!==pan.id)return;const rect=svg.getBoundingClientRect();const scale=Math.min(rect.width/pan.v[2],rect.height/pan.v[3]);if(!scale)return;const dx=(event.clientX-pan.x)/scale,dy=(event.clientY-pan.y)/scale;graphWorkspaceUI.view=[pan.v[0]-dx,pan.v[1]-dy,pan.v[2],pan.v[3]];svg.setAttribute('viewBox',graphWorkspaceUI.view.join(' '));});
 const end=()=>{pan=null;};svg.addEventListener('pointerup',end);svg.addEventListener('pointercancel',end);svg.addEventListener('lostpointercapture',end);
 shell.addEventListener('keydown',event=>{if(event.key==='Escape'&&graphWorkspaceUI.panel){event.preventDefault();graphWorkspaceOpen('');}});
}


