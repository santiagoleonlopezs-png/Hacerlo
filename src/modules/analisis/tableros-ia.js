/* HACERLO — copiloto opcional de los dos lienzos. No modifica datos hasta aprobar. */
const boardAIStates=new WeakMap();
const boardAITypes=['Barrera','Facilitador','Intervención','Tecnología','Plataforma','Base de datos','Repositorio','Documento','Herramienta','Conocimiento','Proceso','Indicador','Comportamiento','Hallazgo','Factor conductual'];
const boardAIText=(v,n=600)=>String(v??'').trim().slice(0,n);
const boardAIName=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().replace(/\s+/g,' ').toLowerCase();
// Evidence for a network is different from a causal model: only a concrete
// registered actor or operational element can be a new node. A diagnosis
// factor can be linked to the relationship using the native alert metadata.
const boardAINetworkTypes=['Tecnología','Plataforma','Base de datos','Repositorio','Documento','Herramienta','Conocimiento','Proceso'];
const boardAIActors=['Persona','Equipo'];
const boardAIHasName=(text,name)=>{const words=v=>boardAIName(v).replace(/[^a-z0-9]+/g,' ').trim();return !!words(name)&&(' '+words(text)+' ').includes(' '+words(name)+' ');};
function boardAINetworkEvidence(x,factors){
 const rows=[],seen=new Set(),list=v=>Array.isArray(v)?v:[],pick=(obj,keys)=>keys.map(k=>obj?.[k]).filter(v=>typeof v==='string'&&v.trim()).join(' · ');
 const audienceIds=a=>[...list(a.audienceIds),...list(a.audiences),a.audienceId].filter(v=>typeof v==='string'||typeof v==='number');
 const actorNames=ids=>list(x.audiences).filter(a=>ids.some(id=>String(id)===String(a.id))).map(a=>a.name).filter(Boolean);
 const behaviorFor=ids=>list(x.behaviors).filter((b,i)=>ids.some(id=>String(id)===String(b.id??i)||String(id)==='index:'+i));
 const linkedFactors=(obj,text)=>factors.filter(f=>[...list(obj?.factors),obj?.factorKey,obj?.factorId].some(v=>String(v)===String(f.sourceId)||String(v)===f.name)||boardAIHasName(text,f.name)).map(f=>f.ref);
 const add=(label,kind,statement,extra='',obj=null)=>{
  statement=boardAIText(statement,430);const text=boardAIText([statement,extra].filter(Boolean).join(' · '),560);
  if(!statement||seen.has(text))return;seen.add(text);
  rows.push({label,kind,statement,text,factors:linkedFactors(obj,text)});
 };
 // Prefer explicit relationships from detailed records over broad titles.
 for(const f of list(x.diagnosisFindings))if(typeof graphFindingIsProcessed!=='function'||graphFindingIsProcessed(f)){
  const related=behaviorFor(list(f.behaviors)),ids=related.flatMap(audienceIds);
  add('Diagnóstico · Hallazgo','finding',pick(f,['text','description','evidence']),ids.length?'Audiencias vinculadas: '+actorNames(ids).join(', '):'',f);
 }
 for(const a of list(x.audiences)){const profile=pick(a,['changeRole','team','specificImpact','barriers','changeHistory','classificationEvidence','description']);if(profile)add('Diseño · Audiencia','audience',[a.name,profile].filter(Boolean).join(' · '),'',a);}
 for(const b of list(x.behaviors)){const names=actorNames(audienceIds(b));add('Diseño · Comportamiento objetivo','behavior',pick(b,['name','behavior','description','adoptionCriteria']),names.length?'Audiencias vinculadas al comportamiento: '+names.join(', '):'',b);}
 for(const a of list(x.actions)){const names=actorNames(audienceIds(a));add('Implementación · Acción','action',pick(a,['name','title','description','hypothesis','measurement']),names.length?'Audiencias vinculadas a la acción: '+names.join(', '):'',a);}
 for(const c of list(x.diagnosisPossibleCauses))add('Diagnóstico · Posible causa','cause',pick(c,['statement','validationNote']),'',c);
 for(const h of list(x.diagnosisHypotheses))add('Diagnóstico · Hipótesis','hypothesis',pick(h,['text','statement']),'',h);
 for(const f of factors){
  const original=x.behaviorDiagnosis?.[f.sourceId];
  add('Diagnóstico · Factor','factor',[f.name,pick(original,['description','evidence','context','notes'])].filter(Boolean).join(' · '),'',{factorKey:f.sourceId});
 }
 for(const k of ['description','objective','expected','scope','population'])if(typeof x[k]==='string')add('Iniciativa · '+({description:'Descripción',objective:'Objetivo',expected:'Resultado esperado',scope:'Alcance',population:'Población'}[k]),'initiative',x[k]);
 // A record can repeat an audience name for a structured assignment, but a
 // common target does not by itself prove an inter-person relationship.
 const ranked=rows.filter(r=>r.text).sort((a,b)=>{
  const score=r=>['finding','behavior','action','cause'].includes(r.kind)?0:r.kind==='audience'?1:2;
  return score(a)-score(b);
 });
 return {total:ranked.length,records:ranked.slice(0,48).map((r,i)=>({...r,ref:'r'+i}))};
}
function boardAIKey(kind){return kind==='graph'?'graph':'system:'+sdxUI.key;}
function boardAIState(x,kind){
 let states=boardAIStates.get(x);if(!states){states=new Map();boardAIStates.set(x,states);}
 const key=boardAIKey(kind);if(!states.has(key))states.set(key,{mode:'',busy:false,error:'',draft:null,stamp:'',packet:null});
 return states.get(key);
}
function boardAIPacket(x,kind,mode){
 const system=kind==='system',model=system?sdxModel(x):null;
 const savedNodes=system?model.variables:(x.nodes||[]);
 const existing=savedNodes.map((v,i)=>{
  const n=system?v:graphResolvedNode(x,v);
  return {ref:'e'+i,name:boardAIText(n.name,160),type:system?'Variable':boardAIText(n.type,60),
   description:boardAIText(n.description),context:boardAIText(n.context),source:system?boardAIText(v.sourceRef,180):boardAIText([v.sourceKind,v.sourceId].filter(Boolean).join('|'),180)};
 });
 const byId=new Map(savedNodes.map((v,i)=>[system?v.id:i,'e'+i]));
 const links=(system?model.links:(x.edges||[])).map(e=>({
  from:byId.get(system?e.from:Number(e.s)),to:byId.get(system?e.to:Number(e.t)),
  relation:system?'':boardAIText(edgeRelation(e),80),sign:system?e.sign:'',
  status:boardAIText(system?e.status:e.evidence,100),reason:boardAIText(system?e.explanation:e.description),delay:boardAIText(e.delay,100),...(system?{}:{factors:(e.graphFactors||[]).map(f=>({sourceKind:f.sourceKind,sourceId:String(f.sourceId),role:f.role}))})
 })).filter(e=>e.from&&e.to);
 const raw=system?sdxSources(x).map(c=>({source:c.ref,name:c.name,type:c.kind,context:!!c.context,evidence:c.evidence,node:c.node})):graphCatalog(x).map(c=>({source:c.kind+'|'+c.id,name:c.name,type:c.type,sourceKind:c.kind,sourceId:c.id,evidence:c.classification}));
 // Keep the source mapping local; opaque refs in the prompt cannot invent identities.
 const factorSources=system?[]:raw.filter(c=>c.sourceKind==='factor').slice(0,100).map((c,i)=>({...c,ref:'f'+i}));
 const available=raw.filter(c=>(system||boardAIActors.includes(c.type))&&!existing.some(e=>e.source===c.source||(!system&&boardAIName(e.name)===boardAIName(c.name))));
 const sources=available.slice(0,100).map((c,i)=>({...c,ref:'c'+i}));
 const catalog=sources.map(c=>({ref:c.ref,name:boardAIText(c.name,160),type:boardAIText(c.type,80),context:!!c.context,evidence:boardAIText(c.evidence,300)}));
 const behavior=system&&sdxUI.key.startsWith('behavior:')?(x.behaviors||[]).find((b,i)=>String(b.id??i)===sdxUI.key.slice(9)):null;
 const network=system?null:boardAINetworkEvidence(x,factorSources);
 const board={kind,mode,scope:behavior?boardAIText(behavior.name||behavior.behavior,180):'Toda la iniciativa',boundary:system?model.boundary:null,existing,links,catalog,catalogTotal:available.length,...(system?{}:{networkVersion:2,factors:factorSources.map(f=>({ref:f.ref,name:boardAIText(f.name,160),type:f.type})),evidence:network.records,evidenceTotal:network.total})};
 // Acortar solo la copia enviada. Conservar nodos, vínculos, signos y referencias.
 const size=()=>aiContextSize(board);
 if(size()>32000){
  board.summarized=true;
  for(const n of existing){n.context=n.context.slice(0,90);n.description=n.description.slice(0,100);}
  for(const link of links)link.reason=link.reason.slice(0,100);
  for(const c of catalog)c.evidence=c.evidence.slice(0,80);
  if(!system){for(const r of board.evidence){r.text=r.text.slice(0,430);r.statement=r.statement.slice(0,320);}while(board.evidence.length>8&&size()>32000)board.evidence.pop();}
  while(catalog.length&&size()>32000)catalog.splice(Math.floor(catalog.length*.8));
  sources.length=catalog.length;
 }
 if(existing.length>500||links.length>500||size()>32000)throw Error('El tablero supera el límite incluso con las descripciones resumidas. Prueba un análisis por comportamiento.');
 return {board,sources,savedNodes,factorSources};
}
function boardAIStamp(x,kind,packet){
 return JSON.stringify([boardAIKey(kind),aiSourceFingerprint(x),x.audienceGroupsV1||[],packet.board]);
}
function boardAIValidate(result,packet){
 const {board}=packet,proposal=result?.board_proposal;
 if(!proposal||typeof proposal.analysis!=='string'||!proposal.analysis.trim()||!Array.isArray(proposal.nodes)||!Array.isArray(proposal.edges)||proposal.nodes.length>15||proposal.edges.length>25)
  throw Error('El motor no devolvió una propuesta de tablero válida. Intenta nuevamente.');
 if(board.mode==='analyze')return {analysis:boardAIText(proposal.analysis,2200),nodes:[],edges:[],alerts:[]};
 if(board.kind==='graph')return boardAIValidateNetwork(proposal,packet);
 const known=new Map(board.existing.map(n=>[n.ref,n.name])),sources=new Map(packet.sources.map(n=>[n.ref,n])),originUsed=new Set();
 const nodes=[];
 const aliases=new Map();
 for(const n of proposal.nodes){
  if(!n||typeof n.id!=='string'||!/^p[\w-]{1,38}$/.test(n.id)||known.has(n.id)||aliases.has(n.id)||typeof n.name!=='string'||typeof n.reason!=='string'||!n.reason.trim()||typeof n.source!=='string')throw Error('La propuesta contiene un elemento inválido.');
  const source=n.source?sources.get(n.source):null;
  if(n.source&&!source)throw Error('La propuesta hace referencia a un origen que no está disponible.');
  const name=boardAIText(board.kind==='graph'&&source?source.name:n.name,120),type=board.kind==='graph'?(source?source.type:n.type):'Variable';
  if(!name||(board.kind==='graph'&&!source&&!boardAITypes.includes(type)))throw Error('La propuesta incluye un tipo no permitido.');
  const normalized=boardAIName(name),duplicate=[...known].find(([,v])=>boardAIName(v)===normalized);
  if(duplicate){aliases.set(n.id,duplicate[0]);continue;}
  if(source&&originUsed.has(source.ref))throw Error('Un origen aparece duplicado en la propuesta.');
  if(source)originUsed.add(source.ref);
  known.set(n.id,name);
  nodes.push({id:n.id,source:n.source,name,type,reason:boardAIText(n.reason),selected:true});
 }
 const edges=[],seen=new Set(board.links.map(e=>[e.from,e.to,board.kind==='graph'?boardAIName(e.relation):''].join('|')));
 for(const e of proposal.edges){
  if(!e||typeof e.from!=='string'||typeof e.to!=='string'||typeof e.reason!=='string'||!e.reason.trim())throw Error('La propuesta incluye una conexión inválida.');
  const from=aliases.get(e.from)||e.from,to=aliases.get(e.to)||e.to;
  if(!known.has(from)||!known.has(to))throw Error('La propuesta incluye una conexión sin extremos válidos.');
  if(from===to)continue;
  const relation=board.kind==='graph'?boardAIText(e.relation,80):'',sign=board.kind==='system'?e.sign:'';
  if(board.kind==='graph'&&!relation||board.kind==='system'&&!['+','-','?'].includes(sign))throw Error('La propuesta incluye una relación no válida.');
  const key=[from,to,boardAIName(relation)].join('|');if(seen.has(key))continue;seen.add(key);
  edges.push({from,to,relation,sign,delay:boardAIText(e.delay,100),reason:boardAIText(e.reason),selected:true});
 }
 return {analysis:boardAIText(proposal.analysis,2200),nodes,edges};
}
function boardAIValidateNetwork(proposal,packet){
 const board=packet.board,known=new Map(board.existing.map(n=>[n.ref,{name:n.name,type:n.type}])),sources=new Map(packet.sources.map(n=>[n.ref,n])),records=new Map(board.evidence.map(r=>[r.ref,r])),factors=new Map(packet.factorSources.map(f=>[f.ref,f]));
 if(!Array.isArray(proposal.alerts)||proposal.alerts.length>25)throw Error('El motor no devolvió una propuesta de red con sus alertas. Actualiza HACERLO.');
 const nodes=[],edges=[],alerts=[],usedSources=new Set(),names=new Set(board.existing.map(n=>boardAIName(n.name)));
 for(const n of proposal.nodes){
  if(!n||typeof n.id!=='string'||!/^p[\w-]{1,38}$/.test(n.id)||known.has(n.id)||typeof n.source!=='string'||typeof n.reason!=='string'||!n.reason.trim()||typeof n.name!=='string')throw Error('La propuesta contiene un elemento inválido.');
  const source=sources.get(n.source),record=records.get(n.basis);
  const name=boardAIText(source?source.name:n.name,160),type=source?source.type:n.type;
  if(!name||names.has(boardAIName(name))||n.source&&(!source||!boardAIActors.includes(type)||usedSources.has(n.source))||!n.source&&(!boardAINetworkTypes.includes(type)||!record||!boardAIHasName(record.text,name)))throw Error('La IA propuso un elemento sin sustento válido.');
  names.add(boardAIName(name));if(source)usedSources.add(n.source);
  known.set(n.id,{name,type});nodes.push({id:n.id,source:n.source,name,type,basis:n.basis,reason:boardAIText(n.reason,800),selected:true});
 }
 const validTypes=[...boardAIActors,...boardAINetworkTypes],supports=(record,a,b)=>record&&a!==b&&known.has(a)&&known.has(b)&&validTypes.includes(known.get(a).type)&&validTypes.includes(known.get(b).type)&&boardAIHasName(record.text,known.get(a).name)&&boardAIHasName(record.text,known.get(b).name);
 const keys=new Set(board.links.map(e=>[e.from,e.to,boardAIName(e.relation)].join('|')));
 for(const e of proposal.edges){
  const record=records.get(e?.basis),relation=boardAIText(e?.relation,80);
  if(!e||!relation||!supports(record,e.from,e.to)||typeof e.reason!=='string'||!e.reason.trim())throw Error('Una conexión no tiene un sustento válido para sus dos extremos.');
  const key=[e.from,e.to,boardAIName(relation)].join('|');if(keys.has(key))continue;keys.add(key);
  edges.push({from:e.from,to:e.to,relation,sign:'',delay:'',basis:e.basis,reason:boardAIText(e.reason,800),selected:true});
 }
 const alertKeys=new Set();
 for(const a of proposal.alerts){
  const factor=factors.get(a?.factor),record=records.get(a?.basis),relation=boardAIText(a?.relation,80),key=[a?.from,a?.to,boardAIName(relation)].join('|');
  if(!factor||!keys.has(key)||!supports(record,a.from,a.to)||!(record.factors?.includes(a.factor)||boardAIHasName(record.text,factor.name))||typeof a.reason!=='string'||!a.reason.trim())throw Error('Una alerta no tiene un factor y una relación válidos.');
  if(alertKeys.has(key+'|'+a.factor))continue;alertKeys.add(key+'|'+a.factor);
  alerts.push({from:a.from,to:a.to,relation,factor:a.factor,basis:a.basis,reason:boardAIText(a.reason,800),selected:true});
 }
 return {analysis:boardAIText(proposal.analysis,2200),nodes,edges,alerts};
}
function boardAIRefresh(x,kind){
 if(current()===x&&document.querySelector?.('[data-board-ai="'+kind+'"]'))render();
}
async function boardAIRun(kind,mode){
 const x=current();if(!x||!['generate','complement','analyze'].includes(mode)||kind==='system'&&sdxUI.snapshot)return;
 const s=boardAIState(x,kind);if(s.busy)return;
 s.busy=true;s.mode=mode;s.error='';s.draft=null;s.packet=null;
 const scope=boardAIKey(kind);boardAIRefresh(x,kind);
 let timer;
 try{
  const packet=boardAIPacket(x,kind,mode),stamp=boardAIStamp(x,kind,packet);
  const payload=initiativeAIPayload(x);
  // Reuse the existing anonymized summaries; include survey aggregates and cells when available.
  if(!payload.initiative.surveys&&typeof aiSurveyContext==='function')payload.initiative.surveys=aiSurveyContext(x);
  payload.initiative.design.cells=aiDataset(x.audienceGroupsV1||[],g=>({id:g.id,name:aiText(g.name,120),audienceId:g.audienceId,members:(g.personIds||[]).length}),[],20);
  aiFinalizeContext(payload);payload.board=packet.board;
  if(JSON.stringify(payload).length>68000)throw Error('El contexto del tablero supera el límite de la IA.');
  const {data:{session}}=await sb.auth.getSession();if(!session?.access_token)throw Error('Debes iniciar sesión nuevamente.');
  const controller=new AbortController();timer=setTimeout(()=>controller.abort(),143000);
  const res=await fetch(SUPABASE_URL+'/functions/v1/hacerlo-ai-gateway',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+session.access_token,'apikey':SUPABASE_PUBLISHABLE_KEY},body:JSON.stringify({action:'interpret',payload}),signal:controller.signal});
  const data=await res.json().catch(()=>null);
  if(!res.ok){
   const message={401:'Inicia sesión nuevamente para consultar el tablero.',413:'El contexto es demasiado amplio. Prueba con un comportamiento específico.',429:'La IA alcanzó el límite de solicitudes. Espera antes de reintentar.',502:'No se recibió una propuesta válida. El tablero se conserva.',503:'El motor de IA no está disponible en este momento.',504:'La IA no respondió a tiempo.'};
   throw Error((typeof data?.detail==='string'?data.detail:message[res.status]||'La IA no está disponible en este momento.')+' (HTTP '+res.status+')');
  }
  s.draft=boardAIValidate(data,packet);s.packet=packet;s.stamp=stamp;
 }catch(e){s.error=e.name==='AbortError'?'La IA tardó demasiado. Intenta nuevamente.':e.message||'No fue posible preparar la propuesta.';}
 finally{if(timer)clearTimeout(timer);s.busy=false;if(current()===x&&boardAIKey(kind)===scope)boardAIRefresh(x,kind);}
}
function boardAIRefName(s,ref){return s.draft?.nodes.find(n=>n.id===ref)?.name||s.packet?.board.existing.find(n=>n.ref===ref)?.name||'Elemento';}
function boardAIEndpointsSelected(s,e){return [e.from,e.to].every(ref=>ref.startsWith('e')||s.draft.nodes.some(n=>n.id===ref&&n.selected));}
function boardAIAlertAllowed(s,a){
 if(!boardAIEndpointsSelected(s,a))return false;
 const match=e=>e.from===a.from&&e.to===a.to&&boardAIName(e.relation)===boardAIName(a.relation);
 return s.packet.board.links.some(match)||s.draft.edges.some(e=>e.selected&&match(e));
}
function boardAISelect(kind,group,i,checked){
 const x=current(),s=boardAIState(x,kind),row=s.draft?.[group]?.[i];if(!row||s.busy)return;
 row.selected=!!checked;
 if(group==='nodes')s.draft.edges.forEach(e=>{if(!boardAIEndpointsSelected(s,e))e.selected=false;});
 if(kind==='graph')(s.draft.alerts||[]).forEach(a=>{if(!boardAIAlertAllowed(s,a))a.selected=false;});
 boardAIRefresh(x,kind);
}
function boardAIEdit(kind,group,i,key,value){
 const s=boardAIState(current(),kind),row=s.draft?.[group]?.[i];if(!row)return;
 if(group==='nodes'&&key==='name'&&(kind==='system'||!row.source))row.name=boardAIText(value,120);
 if(group==='edges'&&key==='relation'&&kind==='graph'){const old=row.relation;row.relation=boardAIText(value,80);for(const a of s.draft.alerts||[])if(a.from===row.from&&a.to===row.to&&a.relation===old)a.relation=row.relation;}
 if(group==='edges'&&key==='sign'&&kind==='system'&&['+','-','?'].includes(value))row.sign=value;
}
function boardAIDiscard(kind){
 const x=current(),s=boardAIState(x,kind);if(s.busy)return;s.draft=null;s.error='';s.packet=null;boardAIRefresh(x,kind);
}
function boardAIPanel(kind,x){
 const s=boardAIState(x,kind),draft=s.draft,system=kind==='system';
 const modeButtons=[['generate','Generar con IA'],['complement','Complementar'],['analyze','Analizar']].map(([mode,label])=>`<button type="button" class="secondary" onclick="boardAIRun('${kind}','${mode}')" ${s.busy?'disabled':''}>${safe(label)}</button>`).join('');
 const options=['+','-','?'].map(v=>`<option value="${v}">${v}</option>`);
 return `<div data-board-ai="${kind}" class="board-ai-content"><p class="muted">${system?'Usa resúmenes de esta iniciativa. Las propuestas son hipótesis y no cambian tu tablero hasta que las aceptes.':'Propone actores y relaciones con sustento en la iniciativa. Los factores del diagnóstico se asocian como alertas. Nada cambia hasta que aceptes.'}</p><div class="board-ai-modes">${modeButtons}</div>
 ${s.busy?'<p role="status" class="muted">Preparando propuesta… Puede tardar hasta dos minutos.</p>':''}${s.error?`<p class="notice" role="alert">${safe(s.error)} ${['generate','complement','analyze'].includes(s.mode)?`<button type="button" class="secondary" onclick="boardAIRun('${kind}','${s.mode}')">Reintentar</button>`:''}</p>`:''}
 ${draft?`<div class="board-ai-result"><h3>Lectura de IA</h3><p>${safe(draft.analysis)}</p>${s.packet.board.summarized?'<small>Se resumieron las descripciones para incluir el tablero completo.</small>':''}${s.packet.board.catalogTotal>s.packet.board.catalog.length?'<small class="muted">Se usó una selección del catálogo disponible.</small>':''}
 ${draft.nodes.length?`<h3>${system?'Variables':'Elementos'} propuestos</h3>${draft.nodes.map((n,i)=>`<div class="board-ai-item"><label><input type="checkbox" ${n.selected?'checked':''} onchange="boardAISelect('${kind}','nodes',${i},this.checked)"> ${safe(n.type)}</label><label>Nombre<input maxlength="120" value="${safe(n.name)}" ${!system&&n.source?'readonly':''} onchange="boardAIEdit('${kind}','nodes',${i},'name',this.value)"></label><small>${safe(n.reason)}</small></div>`).join('')}`:''}
 ${draft.edges.length?`<h3>Relaciones por contrastar</h3>${draft.edges.map((e,i)=>`<div class="board-ai-item"><label><input type="checkbox" ${e.selected?'checked':''} ${!boardAIEndpointsSelected(s,e)?'disabled':''} onchange="boardAISelect('${kind}','edges',${i},this.checked)"> ${safe(boardAIRefName(s,e.from))} → ${safe(boardAIRefName(s,e.to))}</label><label>${system?`Sentido<select onchange="boardAIEdit('${kind}','edges',${i},'sign',this.value)">${options.map((o,j)=>o.replace('value="'+['+','-','?'][j]+'"','value="'+['+','-','?'][j]+'"'+(e.sign===['+','-','?'][j]?' selected':''))).join('')}</select>`:`Relación<input maxlength="80" value="${safe(e.relation)}" onchange="boardAIEdit('${kind}','edges',${i},'relation',this.value)">`}</label>${e.delay?`<small>Demora: ${safe(e.delay)}</small><br>`:''}<small>${safe(e.reason)}</small></div>`).join('')}`:''}
 ${draft.alerts?.length?`<h3>Alertas y facilitadores</h3>${draft.alerts.map((a,i)=>{const f=s.packet.factorSources.find(f=>f.ref===a.factor);return `<div class="board-ai-item"><label><input type="checkbox" ${a.selected?'checked':''} ${!boardAIAlertAllowed(s,a)?'disabled':''} onchange="boardAISelect('${kind}','alerts',${i},this.checked)"> ${f?.type==='Facilitador'?'✓':'⚠'} ${safe(f?.name||'Factor')}</label><small>${safe(boardAIRefName(s,a.from))} → ${safe(boardAIRefName(s,a.to))} · ${safe(a.relation)}</small><small>${safe(a.reason)}</small></div>`;}).join('')}`:''}
 ${!draft.nodes.length&&!draft.edges.length&&!draft.alerts?.length?'<p class="muted">No hay elementos nuevos para añadir.</p>':''}
 <div class="board-ai-modes">${draft.nodes.length||draft.edges.length||draft.alerts?.length?`<button type="button" class="primary" onclick="boardAIApply('${kind}')">Añadir seleccionados</button>`:''}<button type="button" class="secondary" onclick="boardAIDiscard('${kind}')">Descartar</button></div></div>`:''}</div>`;
}
function boardAIApply(kind){
 const x=current();if(!x||kind==='system'&&sdxUI.snapshot)return false;
 const s=boardAIState(x,kind);if(s.busy||!s.draft||!s.packet)return false;
 try{
  const packet=boardAIPacket(x,kind,s.mode);
  if(boardAIStamp(x,kind,packet)!==s.stamp)throw Error('La iniciativa cambió desde que se preparó la propuesta. Genera una nueva antes de añadir elementos.');
  const d=s.draft,selected=d.nodes.filter(n=>n.selected),edges=d.edges.filter(e=>e.selected&&boardAIEndpointsSelected(s,e)),alerts=(d.alerts||[]).filter(a=>a.selected&&boardAIAlertAllowed(s,a));
  if(!selected.length&&!edges.length&&!alerts.length)throw Error('Selecciona al menos un elemento o una relación.');
  const names=new Set(packet.board.existing.map(n=>boardAIName(n.name)));
  for(const n of selected){if(!n.name.trim()||names.has(boardAIName(n.name)))throw Error('Revisa los nombres vacíos o repetidos.');names.add(boardAIName(n.name));}
  if(kind==='graph'&&edges.some(e=>!e.relation.trim()))throw Error('Escribe el nombre de cada relación seleccionada.');
  if(kind==='graph'){
   if(!graphWorkspaceReady())return false;
   const nodes=[...(x.nodes||[])],relations=[...(x.edges||[])],refs=new Map(nodes.map((n,i)=>['e'+i,i]));
   // Preserve positions of all original nodes if the layout was automatic.
   const oldPositions=graphLayoutPositions(nodes);
   if(selected.length)for(let i=0;i<nodes.length;i++)if(!graphStoredPosition(nodes[i]))nodes[i]={...nodes[i],graphPosition:oldPositions[i]};
   for(const n of selected){
    const source=packet.sources.find(c=>c.ref===n.source);
    refs.set(n.id,nodes.length);nodes.push({name:n.name,type:n.type,description:n.reason,notes:'Propuesta IA · hipótesis por contrastar',...(source?{sourceKind:source.sourceKind,sourceId:source.sourceId}:{})});
   }
   const seen=new Set(relations.map(e=>[Number(e.s),Number(e.t),boardAIName(edgeRelation(e))].join('|')));
   for(const e of edges){const from=refs.get(e.from),to=refs.get(e.to),key=[from,to,boardAIName(e.relation)].join('|');if(from==null||to==null||from===to||seen.has(key))continue;seen.add(key);relations.push({s:from,t:to,relation:e.relation,relationKey:normalizeRelation(e.relation),evidence:'Hipotética',description:'Propuesta IA · '+e.reason});}
   let addedAlerts=0;
   for(const a of alerts){
    const from=refs.get(a.from),to=refs.get(a.to),factor=packet.factorSources.find(f=>f.ref===a.factor);
    const i=relations.findIndex(e=>Number(e.s)===from&&Number(e.t)===to&&boardAIName(edgeRelation(e))===boardAIName(a.relation));
    if(i<0||!factor)continue;
    const existing=relations[i],annotations=existing.graphFactors||[];
    if(annotations.some(f=>f.sourceKind===factor.sourceKind&&String(f.sourceId)===String(factor.sourceId)))continue;
    // Append using the existing alert model. Preserve manual data and its
    // evidence/strength/coordinates. Do not create a new barrier node.
    relations[i]={...existing,graphFactors:[...annotations,{sourceKind:factor.sourceKind,sourceId:factor.sourceId,name:factor.name,role:factor.type,description:'Propuesta IA · '+a.reason}]};
    addedAlerts++;
   }
   if(!selected.length&&relations.length===(x.edges||[]).length&&!addedAlerts)throw Error('Las relaciones y alertas seleccionadas ya están en el grafo.');
   x.nodes=nodes;x.edges=relations;x.networkAnalysis=null;x.graphSelectedNode=null;x.graphSelectedEdge=null;graphWorkspaceUI.panel='';graphWorkspaceUI.view=null;
   s.draft=null;s.packet=null;s.error='';save();render();
  }else{
   if(!sdxReady())return false;
   const done=sdxMutate('Propuesta de IA añadida como hipótesis',model=>{
    const refs=new Map(model.variables.map((v,i)=>['e'+i,v.id]));
    for(const n of selected){const id=sdxId(),source=packet.sources.find(c=>c.ref===n.source),position=sdxPlacement(model.variables);refs.set(n.id,id);model.variables.push({id,name:n.name,description:'Propuesta IA · '+n.reason,sourceRef:source?.source||'',sourceName:source?.name||'',indicator:null,...position});}
    const oldLinkCount=model.links.length,seen=new Set(model.links.map(e=>e.from+'|'+e.to));
    for(const e of edges){const from=refs.get(e.from),to=refs.get(e.to),k=from+'|'+to;if(!from||!to||from===to||seen.has(k))continue;seen.add(k);model.links.push({id:sdxId(),from,to,sign:e.sign,delay:e.delay,explanation:'Propuesta IA · '+e.reason,evidence:'Por contrastar',status:'Hipótesis'});}
    if(!selected.length&&model.links.length===oldLinkCount)throw Error('Las relaciones seleccionadas ya están en el lienzo.');
    sdxUI.panel='';sdxUI.view=null;sdxUI.selected='';sdxUI.selectedLink='';sdxUI.cycle='';sdxCancelConnection();
   });
   if(!done)return false;s.draft=null;s.packet=null;s.error='';
  }
  return true;
 }catch(e){s.error=e.message;boardAIRefresh(x,kind);return false;}
}

