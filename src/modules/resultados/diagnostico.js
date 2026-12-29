// HACERLO V2.1 — Diagnóstico independiente, persistido en app_state de cada iniciativa.
// Nombres originales conservados; preguntas orientativas en lenguaje claro y temporalmente neutro.
// Redacción temporalmente neutra: sirve para iniciativas pasadas, presentes o futuras.
const DIAG_TONES={Capacidad:'#79c9f3',Motivación:'#b7a2f4',Entorno:'#64dec4'};
const DIAG_GLYPHS={
 brain:'M12 6a4 4 0 0 0-8 1 5 5 0 0 0-1 8 5 5 0 0 0 9 3V6a4 4 0 0 1 8 1 5 5 0 0 1 1 8 5 5 0 0 1-9 3M4 7q4 0 4 4m12-4q-4 0-4 4M6 16q1-3 6-3m4 1q3 0 3 3',
 peers:'M9 8a3 3 0 1 1-6 0 3 3 0 0 1 6 0Zm12 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM1 19a5 5 0 0 1 10 0m2 0a5 5 0 0 1 10 0M9 8h6',
 balance:'M12 3v18m-5 0h10M3 6h18M5 6l-4 9h8L5 6Zm14 0-4 9h8L19 6ZM1 15q4 5 8 0m6 0q4 5 8 0',
 focus:'M3 8V4h5m8 0h5v4M3 16v4h5m8 0h5v-4M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
 insight:'M9 17c0-3-4-4-4-8a7 7 0 0 1 14 0c0 4-4 5-4 8Zm1 4h4M12 17v-6L9 8m3 3 3-3',
 calm:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM6 10q2 2 4 0m4 0q2 2 4 0M8 15q4 4 8 0',
 memory:'M4 3h13a2 2 0 0 1 2 2v16H6a2 2 0 0 1-2-2V3Zm0 16q0-2 2-2h13M9 3v9l3-2 3 2V3',
 energy:'M14 2 4 14h7l-1 8 10-12h-7Z',
 identity:'M2 5h20v14H2ZM10 10a2 2 0 1 1-4 0 2 2 0 0 1 4 0ZM5 16q3-5 6 0m3-6h5m-5 4h4',
 belief:'M22 10c0 5-4 8-10 8H9l-5 4 1-6a8 8 0 0 1-3-6c0-5 4-8 10-8s10 3 10 8ZM8 10l3 3 5-6',
 emotion:'M12 21 3 12C-2 5 7 0 12 7c5-7 14-2 9 5Z',
 goal:'M21 12a9 9 0 1 1-9-9m5 9a5 5 0 1 1-5-5m0 5 9-9m-4 0v4h4',
 confidence:'M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1Z',
 habit:'M3 11a9 9 0 0 1 16-5l2 3m0-6v6h-6M21 13a9 9 0 0 1-16 5l-2-3m0 6v-6h6',
 compass:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM17 7l-3 7-7 3 3-7Z',
 reflex:'M2 12h5l3-9 4 18 3-9h5',
 rules:'M8 5H4v16h16V5h-4M8 3h8v4H8Zm0 9 1 1 2-2m3 1h3m-9 5 1 1 2-2m3 1h3',
 opportunity:'M3 21h18M5 21V3h13v18M5 3l9 3v15m-3-8h.1',
 calendar:'M3 5h18v16H3ZM3 10h18M8 3v4m8-4v4m-9 8 2 2 4-4',
 alert:'M4 17q2-3 2-8a6 6 0 0 1 12 0q0 5 2 8ZM10 20q2 3 4 0M12 2v1',
 example:'M12 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM2 21v-2a6 6 0 0 1 12 0v2m1-10 2 2 5-6',
 findings:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5 6 6M6 12l3-3 2 2 3-4',
 dashboard:'M3 3v18h18M8 17v-5m5 5V6m5 11V9'
};
function diagGlyph(key){
 return `<svg class="diag-glyph" aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="${DIAG_GLYPHS[key]}"/></svg>`;
}
const DIAG_FACTORS={
 'Capacidad':[
 ['brain','Habilidades cognitivas','¿Se cuenta con los conocimientos y la capacidad para aplicarlos en la práctica?'],
 ['peers','Habilidades interpersonales','¿Se cuenta con las habilidades para relacionarse, colaborar y trabajar con otras personas?'],
 ['balance','Evaluación y toma de decisión','¿Se pueden evaluar opciones y tomar decisiones acordes con lo que se busca lograr?'],
 ['focus','Capacidad de atención','¿Se logra mantener la atención en las actividades y prioridades importantes?'],
 ['insight','Conciencia','¿Se comprende el sentido, alcance e implicaciones del cambio o comportamiento?'],
 ['calm','Habilidad psicológica','¿Se pueden manejar las emociones y dificultades asociadas al comportamiento sin afectar el desempeño?'],
 ['memory','Memoria','¿Se recuerda y pone en práctica lo necesario para realizar el comportamiento?'],
 ['energy','Energía','¿Se cuenta con la energía física y mental necesaria para realizar y sostener el comportamiento?']],
 'Motivación':[
 ['identity','Identidad','¿El comportamiento esperado es coherente con la forma en que las personas se ven a sí mismas y con su rol?'],
 ['belief','Creencias','¿Se cree que realizar el comportamiento puede generar resultados positivos y útiles?'],
 ['emotion','Emociones','¿Las emociones relacionadas con el comportamiento ayudan o dificultan su realización?'],
 ['goal','Meta','¿Está claro qué se busca lograr y se considera una prioridad?'],
 ['confidence','Capacidad percibida','¿Las personas confían en su capacidad para realizar el comportamiento?'],
 ['habit','Hábito','¿El comportamiento forma parte de las prácticas habituales del día a día?'],
 ['compass','Responsabilidad','¿Está claro quién tiene la responsabilidad de realizar y sostener el comportamiento?'],
 ['reflex','Respuesta automática','¿Las reacciones que surgen de manera automática favorecen el comportamiento esperado?']],
 'Entorno':[
 ['rules','Normas sociales y culturales','¿Las normas y costumbres compartidas favorecen el comportamiento esperado?'],
 ['opportunity','Oportunidades en el entorno','¿El entorno ofrece condiciones que facilitan realizar el comportamiento?'],
 ['calendar','Recursos y tiempo','¿Se dispone del tiempo y los recursos necesarios para realizar el comportamiento?'],
 ['alert','Avisos en el entorno','¿Existen señales o recordatorios que ayudan a realizar el comportamiento?'],
 ['example','Modelos a seguir','¿Existen personas que sirven de ejemplo para realizar el comportamiento esperado?']]
};
// Compatibilidad con los factores guardados en versiones anteriores.
const DIAG_FACTOR_RENAMES={
 'Capacidad::Conocimiento':'Capacidad::Conciencia',
 'Capacidad::Habilidad procedimental':'Capacidad::Habilidad psicológica',
 'Capacidad::Evaluación y toma de decisiones':'Capacidad::Evaluación y toma de decisión',
 'Motivación::Metas':'Motivación::Meta',
 'Motivación::Regulación automática':'Motivación::Respuesta automática',
 'Entorno::Oportunidades del entorno':'Entorno::Oportunidades en el entorno',
 'Entorno::Ambiente de trabajo':'Entorno::Avisos en el entorno'
};
const DIAG_CATEGORIES=['Creencias y supuestos','Atributos culturales','Mitos','Lenguaje y símbolos de comunicación','Ceremonias y rituales','Tabúes','Héroes','Normas formales','Procesos','Comportamiento organizacional','Equipamiento e infraestructura física','Actitud de los líderes','Políticas y prácticas en la gestión de personas','Tecnología','Entorno','Proveedor'];
let diagTab='conductual',diagDim='Capacidad',diagEditId=null,diagTriad=null,diagFactorCatalogExpanded=null,diagFactorCatalogInitiative=null,diagSelectedFactorsExpanded=false;
const diagId=()=>typeof crypto!=='undefined'&&crypto.randomUUID?crypto.randomUUID():String(Date.now()+Math.random());
function diagInit(x){
 x.behaviorDiagnosis=x.behaviorDiagnosis||{};x.diagnosisFindings=x.diagnosisFindings||[];x.diagnosisHypotheses=x.diagnosisHypotheses||[];
 // Migrar selecciones y vínculos previos sin eliminar datos ni modificar roles.
 for(const [oldKey,newKey] of Object.entries(DIAG_FACTOR_RENAMES)){
  if(!x.behaviorDiagnosis[oldKey])continue;
  if(!x.behaviorDiagnosis[newKey])x.behaviorDiagnosis[newKey]={...x.behaviorDiagnosis[oldKey],factor:newKey.split('::')[1]};
  else if(x.behaviorDiagnosis[oldKey].scopeAssessmentsV1?.length){
   const target=x.behaviorDiagnosis[newKey],existing=Array.isArray(target.scopeAssessmentsV1)?target.scopeAssessmentsV1:[],known=new Set(existing.map(r=>String(r.id)));
   target.scopeAssessmentsV1=[...existing,...x.behaviorDiagnosis[oldKey].scopeAssessmentsV1.filter(r=>r?.id&&!known.has(String(r.id)))];
  }
  delete x.behaviorDiagnosis[oldKey];
  for(const finding of x.diagnosisFindings){if(Array.isArray(finding.factors))finding.factors=[...new Set(finding.factors.map(k=>k===oldKey?newKey:k))]}
 }
}
function diagSwitch(t){diagTab=t;if(page==='Encuestas y experiencias')go('Diagnóstico');else render()}
function diagSetDim(d){diagDim=d;render()}
function diagFactorKey(d,n){return d+'::'+n}
function diagToggle(d,n){let x=current();diagInit(x);let k=diagFactorKey(d,n);if(x.behaviorDiagnosis[k]){if(x.behaviorDiagnosis[k].scopeAssessmentsV1?.length&&!confirm('Este factor tiene interpretaciones segmentadas. ¿Eliminar el factor y sus interpretaciones?'))return;delete x.behaviorDiagnosis[k];}else x.behaviorDiagnosis[k]={dimension:d,factor:n,role:'Por explorar'};save();render()}
function diagRole(d,n,v){let x=current(),k=diagFactorKey(d,n);if(x.behaviorDiagnosis[k]){x.behaviorDiagnosis[k].role=v;save();render()}}
function diagRemoveFinding(id){if(!confirm('¿Eliminar este hallazgo?'))return;let x=current();x.diagnosisFindings=x.diagnosisFindings.filter(z=>z.id!==id);save();render()}
function diagRemoveHypothesis(id){if(!confirm('¿Eliminar esta hipótesis?'))return;let x=current();x.diagnosisHypotheses=x.diagnosisHypotheses.filter(z=>z.id!==id);save();render()}
function diagEditFinding(id){diagEditId=id;diagTab='hallazgos';render();document.querySelector('#diag-finding-form textarea')?.focus()}
const diagAxes = ['capacidad', 'motivacion', 'entorno'];
const diagAxisLabels = ['Capacidad', 'Motivación', 'Entorno'];
const diagSignals = [
  /\b(no (?:se como|entiendo|recuerdo|aprendi)|me cuesta (?:entender|recordar|aprender)|no se (?:usar|hacer|registrar)|falta de (?:conocimiento|habilidad|formacion)|necesit\w* (?:capacitacion|formacion)|nadie me (?:explico|enseno)|no sabemos como)\b/g,
  /\b(no (?:quiero|queremos|me interesa|le veo (?:valor|sentido))|me (?:motiva|interesa|da miedo|preocupa)|por (?:costumbre|habito)|prefiero|desconfianza|no confio|vale la pena)\b/g,
  /\b((?:no (?:tengo|tenemos|hay)|falta de|sin) (?:el |los |suficiente )?(?:tiempo|acceso|permisos?|recursos|apoyo|equipos?|internet)|no (?:me dejan|me permiten|funciona el sistema)|el sistema (?:falla|se cae)|sobrecarga de trabajo|mi (?:jefe|equipo) me apoya)\b/g
];
const diagThemes = [
  ['capacidad','Aprendizaje y habilidades',/\b(?:capacitaci\w*|formacion|entrenamiento|aprend(?:er|izaje|iendo|imos|i)|habilidades?|destrezas?|conocimientos?|no sabemos como)\b/],
  ['capacidad','Comprensión y claridad',/\b(?:comprend\w*|entend(?:er|imos|i)|entiendo|claridad (?:sobre|del|para)|(?:no|poco) (?:esta |quedo |tengo )?clar[oa]|no se (?:como|usar|hacer|registrar)|me explicaron|instrucciones (?:claras|confusas))\b/],
  ['capacidad','Memoria y atención',/\b(?:se me olvida|no recuerdo|me cuesta recordar|concentracion|me distraigo)\b/],
  ['motivacion','Interés y sentido',/\b(?:motiv\w*|desmotiv\w*|me interesa|interes (?:en|por)|entusias\w*|comprometid\w*|compromiso|me anima|no le veo (?:valor|sentido)|vale la pena|quiero participar|no quiero|ganas de)\b/],
  ['motivacion','Emociones y creencias',/\b(?:miedo|temor|incertidumbre|preocup\w*|frustr\w*|ilusion\w*|desconf\w*|no confio|expectativas?|me emociona|me siento segur\w*|creo en)\b/],
  ['motivacion','Hábitos y preferencias',/\b(?:costumbre|habitos?|prefiero|preferimos|resistencia al cambio|siempre lo hemos hecho)\b/],
  ['entorno','Tiempo y carga de trabajo',/\b(?:tiempo (?:insuficiente|disponible|limitado)|(?:sin|poco|mas|falta de|no (?:hay|tengo|tenemos)) tiempo|sobrecarga|carga (?:de trabajo|laboral)|horarios?|agenda (?:llena|apretada))\b/],
  ['entorno','Recursos, acceso y herramientas',/\b(?:recursos|herramientas?|permisos?|equipos tecnologicos|(?:sin|tengo|hay|tenemos|falta de) (?:el )?acceso|infraestructura|internet|conectividad|el sistema (?:falla|se cae)|no funciona el sistema)\b/],
  ['entorno','Comunicación y circulación de información',/\b(?:comunicacion|canales de informacion|(?:compartir|recibir|enviar|transmitir) (?:la |mas )?informacion|enterarnos|nos inform\w*|mensajes contradictorios)\b/],
  ['entorno','Apoyo, liderazgo y colaboración',/\b(?:acompanamiento|apoyo|liderazgo|trabajo en equipo|colaboracion|cooperacion|coordinacion entre|trabajar juntos|(?:el|mi|nuestro) (?:jefe|lider) (?:apoya|permite|escucha)|espacios (?:de|para))\b/]
];
function diagPlain(text) {
  return String(text || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\s+/g,' ').trim();
}
function diagThemeMatches(plain) {
  return diagThemes.filter(([, , pattern])=>pattern.test(plain));
}
function diagPatternSummary(narratives) {
  const groups = new Map(), phrases = new Map();
  const stop = new Set('a al como con de del el en es esta este la las lo los mas muy no o para pero por que se si sin su un una y'.split(' '));
  function add(map,key,finding) {
    if (!map.has(key)) map.set(key,[]);
    map.get(key).push(finding);
  }
  for (const finding of narratives) {
    const plain = diagPlain(finding.text);
    const matches = diagThemeMatches(plain);
    for (const [axis,label] of matches) add(groups,diagAxisLabels[diagAxes.indexOf(axis)]+' · '+label,finding);
    if (matches.length || diagPosition(finding)) continue;
    const tokens = plain.match(/[a-z0-9]+/g)||[];
    const seen = new Set();
    if(tokens.length && tokens.length<=4) seen.add(tokens.join(' '));
    for(let i=0;i+1<tokens.length;i++) {
      if(!stop.has(tokens[i]) && !stop.has(tokens[i+1])) seen.add(tokens.slice(i,i+2).join(' '));
    }
    for(const phrase of seen) add(phrases,phrase,finding);
  }
  function rows(map,min,limit) {
    return [...map].filter(([,items])=>items.length>=min).sort((a,b)=>b[1].length-a[1].length||a[0].localeCompare(b[0],'es')).slice(0,limit).map(([key,items])=>{
      const examples=[...new Set(items.map(f=>f.text))].slice(0,3);
      return `<details><summary>${diagEsc(key)} · ${items.length}</summary><ul>${examples.map(t=>'<li>'+diagEsc(t)+'</li>').join('')}</ul></details>`;
    }).join('');
  }
  const themes=rows(groups,1,diagThemes.length), recurring=rows(phrases,2,10);
  if (!themes && !recurring) return '';
  return `<details><summary>Patrones en las opiniones</summary>${themes?'<p>Opiniones por tema. Una opinión puede mencionar varios temas.</p>'+themes:''}${recurring?'<h4>Expresiones repetidas sin ubicación</h4>'+recurring:''}</details>`;
}

function diagIsNarrative(f) {
  return !diagIsSurveyFinding(f) ? f.evidenceType !== 'Cuantitativa' : String(f.sourceKey).startsWith('ee:'+f.surveyId+':text:');
}
function diagSuggestPosition(text) {
  const plain = diagPlain(text);
  const themes = diagThemeMatches(plain);
  const scores = diagAxes.map((axis,i)=>Math.max(themes.filter(([key])=>key===axis).length,new Set(plain.match(diagSignals[i]) || []).size));
  const total = scores.reduce((sum,n) => sum+n,0);
  if (!total) return null;
  const weights = scores.map(score => Math.floor(100*score/total));
  const order = scores.map((score,i) => ({i, remainder:100*score%total})).sort((a,b)=>b.remainder-a.remainder);
  const missing = 100-weights.reduce((sum,n)=>sum+n,0);
  order.slice(0,missing).forEach(({i})=>weights[i]++);
  return Object.fromEntries(diagAxes.map((key,i)=>[key,weights[i]]));
}
function diagPosition(f) {
  return f.triad || (diagIsNarrative(f) ? diagSuggestPosition(f.text) : null);
}
function diagPositionStatus(f) {
  if (!diagPosition(f)) return 'Por revisar · Sin ubicación';
  return f.triad && f.triadStatus !== 'pending' ? 'Revisado' : 'Por revisar';
}
let diagPositionReviewed = false;
function diagRefreshPreview() {
  const form = document.getElementById('diag-finding-form');
  const holder = form.querySelector('[data-triad-preview]');
  if (!diagPositionReviewed) diagTriad = diagPosition({...current().diagnosisFindings.find(f=>f.id===diagEditId), triad:null, text:form.elements.text.value,evidenceType:form.elements.evidenceType.value});
  holder.innerHTML = diagTriadHTML(diagTriad);
  document.getElementById('diag-position-status').textContent = diagPositionReviewed ? 'Revisado' : (diagTriad ? 'Por revisar' : 'Por revisar · Sin ubicación');
}
function diagConfirmPosition() {
  if (!diagTriad) return;
  diagPositionReviewed = true;
  diagRefreshPreview();
}
function diagMapPanel(x) {
  const ids = new Set(x.diagnosisFindings.filter(diagIsSurveyFinding).map(f=>f.surveyId));
  const surveys = (x.surveys||[]).filter(s=>ids.has(s.id));
  const filter = surveys.length ? `<label>Ver mapa de<select onchange="diagLoadFindingMap(this.closest('details'))"><option value="">Toda la iniciativa</option>${surveys.map(s=>`<option value="${diagEsc(s.id)}">${diagEsc(s.title)}</option>`).join('')}</select></label>` : '';
  return `<details class="panel diag-disclosure" name="diag-findings" ontoggle="if(this.open)diagLoadFindingMap(this)"><summary>Mapa de calor de micronarrativas</summary>${filter}<div data-finding-map></div></details>`;
}
function diagLoadFindingMap(panel) {
  const id = panel.querySelector('select')?.value;
  const findings = current().diagnosisFindings;
  panel.querySelector('[data-finding-map]').innerHTML = diagHeatMap(id ? findings.filter(f=>String(f.surveyId)===id) : findings);
}
function diagReturnToFindings() {
  diagEditId=null;
  diagTriad=null;
  render();
  const list=document.getElementById('diag-registered-findings');
  if(list){list.open=true;list.querySelector('summary').focus();}
}
function diagHeatMap(findings) {
  const narratives = findings.filter(diagIsNarrative);
  const zones = [0,0,0,0];
  const bins = new Map();
  let pending = 0, located = 0;
  for (const finding of narratives) {
    const point = diagPosition(finding);
    if (!point) continue;
    const weights = diagAxes.map(axis=>Number(point[axis]));
    const sum = weights.reduce((a,b)=>a+b,0);
    if (!(sum>0) || weights.some(n=>!Number.isFinite(n)||n<0)) continue;
    located++;
    if (diagPositionStatus(finding)==='Por revisar') pending++;
    const max = Math.max(...weights);
    zones[weights.filter(n=>n===max).length>1 ? 3 : weights.indexOf(max)]++;
    const x = (180*weights[0]+32*weights[1]+328*weights[2])/sum;
    const y = (25*weights[0]+290*(weights[1]+weights[2]))/sum;
    const key = Math.round(x/14)+','+Math.round(y/14);
    const bin = bins.get(key) || {x:0,y:0,n:0};
    bin.x+=x; bin.y+=y; bin.n++; bins.set(key,bin);
  }
  const labels = [...diagAxisLabels,'Mixta'];
  const largest = Math.max(...zones);
  const top = labels.filter((_,i)=>zones[i]===largest);
  const peak = Math.max(1,...Array.from(bins.values(),b=>b.n));
  const dots = Array.from(bins.values(),b=>{
    const level = b.n/peak;
    return '<circle cx="'+b.x/b.n+'" cy="'+b.y/b.n+'" r="'+(5+7*level)+'" fill="hsl('+(50-46*level)+' 92% 59%)"><title>'+b.n+' narrativa(s)</title></circle>';
  }).join('');
  return `<div><p class="diag-mini">${located} de ${narratives.length} narrativas ubicadas</p>
    <p>${located ? (top.length===1?'Mayor concentración en ':'Empate entre ')+top.join(' y ')+' · '+largest+' de '+located+' ubicadas.' : 'Aún no hay narrativas ubicadas.'}</p>
    <div class="diag-triad"><svg viewBox="0 0 360 320" role="img" aria-label="Distribución de micronarrativas en la tríada"><polygon points="180,25 32,290 328,290" fill="#0c4053" stroke="#4ac9d1"/>${dots}<text x="180" y="17" text-anchor="middle">Capacidad</text><text x="32" y="309" text-anchor="start">Motivación</text><text x="328" y="309" text-anchor="end">Entorno</text></svg></div>
    <p>${labels.map((label,i)=>label+' '+zones[i]).join(' · ')}</p><small>Los puntos más grandes y rojos agrupan más narrativas cercanas. ${pending} ubicadas por revisar · ${narratives.length-located} sin ubicación.</small>${diagPatternSummary(narratives)}</div>`;
}

function diagTriadSelect(ev){const svg=ev.currentTarget,point=svg.createSVGPoint();point.x=ev.clientX;point.y=ev.clientY;const local=point.matrixTransform(svg.getScreenCTM().inverse()),px=local.x,py=local.y;
 const A=[180,25],B=[32,290],C=[328,290],den=(B[1]-C[1])*(A[0]-C[0])+(C[0]-B[0])*(A[1]-C[1]);let a=((B[1]-C[1])*(px-C[0])+(C[0]-B[0])*(py-C[1]))/den,b=((C[1]-A[1])*(px-C[0])+(A[0]-C[0])*(py-C[1]))/den,c=1-a-b;
 if(Math.min(a,b,c)<-0.000001)return;diagPositionReviewed=true;document.getElementById("diag-position-status").textContent="Revisado";document.getElementById("diag-triad-dot").removeAttribute("visibility");diagTriad={capacidad:Math.round(a*100),motivacion:Math.round(b*100),entorno:Math.round(c*100)};document.getElementById('diag-triad-values').textContent=`Capacidad ${diagTriad.capacidad}% · Motivación ${diagTriad.motivacion}% · Entorno ${diagTriad.entorno}%`;document.getElementById('diag-triad-dot').setAttribute('cx',px);document.getElementById('diag-triad-dot').setAttribute('cy',py)
}
function diagSaveFinding(e){e.preventDefault();let x=current();diagInit(x);let f=e.target,z=Object.fromEntries(new FormData(f));let categories=Array.from(f.querySelectorAll('[name="category"]:checked')).map(q=>q.value),behaviors=Array.from(f.querySelectorAll('[name="behavior"]:checked')).map(q=>q.value),factors=Array.from(f.querySelectorAll('[name="factorLink"]:checked')).map(q=>q.value);let old=x.diagnosisFindings.find(v=>v.id===diagEditId);
 let record={id:old?.id||diagId(),text:z.text.trim(),evidenceType:z.evidenceType,role:z.role,source:z.source.trim(),indicator:z.indicator.trim(),categories,behaviors,factors,triad:diagTriad,triadStatus:diagPositionReviewed?"reviewed":"pending",processedAt:categories.length||factors.length||['Barrera','Facilitador','Observación'].includes(z.role)?new Date().toISOString():null,updatedAt:new Date().toISOString()};if(!record.text)return;
 try{if(f.elements?.diagScopeMode)record.scopeV1=diagScopeValidate(x,diagScopeRead(f),[]);}catch(error){alert(error.message);return;}
 // Conservar las referencias históricas por índice y agregar IDs estables al confirmar esta selección.
 if(typeof ensureBehaviorIds==='function'){ensureBehaviorIds(x);record.behaviorIds=behaviors.includes('__transversal__')?['__transversal__']:behaviors.map(v=>x.behaviors[Number(v)]?.id).filter(v=>v!=null).map(String);}
 if(old)Object.assign(old,record);else x.diagnosisFindings.push(record);save();diagReturnToFindings()}
function diagSaveHypothesis(e){e.preventDefault();let x=current();diagInit(x);let t=new FormData(e.target).get('text').trim();if(!t)return;x.diagnosisHypotheses.push({id:diagId(),text:t,createdAt:new Date().toISOString()});save();render()}
function diagEsc(v){return safe(v||'')}
function diagTabButton(key,label,active=diagTab){return `<button type="button" class="secondary ${active===key?'active':''}" ${active===key?'aria-current="page"':''} onclick="diagSwitch('${key}')">${label}</button>`}
function diagModuleMenu(active=diagTab){return `<section class="panel diag-module-menu"><nav class="diag-tabs hcx-section-tabs" aria-label="Componentes de Diagnóstico"><button type="button" class="secondary ${active==='encuestas'?'active':''}" ${active==='encuestas'?'aria-current="page"':''} onclick="go('Encuestas y experiencias')">${diagGlyph('rules')} Encuestas y experiencias</button>${diagTabButton('conductual',diagGlyph('brain')+' Diagnóstico conductual',active)}${diagTabButton('hallazgos',diagGlyph('findings')+' Hallazgos y micronarrativas',active)}${diagTabButton('visual',diagGlyph('dashboard')+' Tablero integrado',active)}</nav></section>`}
function diagBehaviorOptions(x,selected=[]){return x.behaviors.length?`<div class="diag-linklist"><label><input type="checkbox" name="behavior" value="__transversal__" onchange="behaviorScopeToggle(this)" ${selected.includes("__transversal__")?"checked":""}>Transversal</label>${x.behaviors.map((b,i)=>`<label><input type="checkbox" name="behavior" onchange="behaviorScopeToggle(this)" value="${i}" ${selected.includes(String(i))?'checked':''}>${diagEsc(b.name)}</label>`).join('')}</div>`:'<p class="diag-hint">Los comportamientos se recuperan de Diseño cuando estén disponibles.</p>'}
function diagFactorOptions(x,selected=[]){let list=Object.entries(x.behaviorDiagnosis).filter(([k,v])=>v);return list.length?`<div class="diag-linklist">${list.map(([k,v])=>`<label><input type="checkbox" name="factorLink" value="${diagEsc(k)}" ${selected.includes(k)?'checked':''}>${diagEsc(v.factor)}</label>`).join('')}</div>`:'<p class="diag-hint">Puedes registrar hallazgos sin seleccionar factores conductuales.</p>'}
function diagConductual(x){
 if(diagFactorCatalogInitiative!==String(x.id)){diagFactorCatalogInitiative=String(x.id);diagFactorCatalogExpanded=null;diagSelectedFactorsExpanded=false}
 const active=Object.entries(x.behaviorDiagnosis).filter(([k,v])=>v),allRows=diagScopeFactorRows(x),filter=diagScopeUI(x),rows=allRows.filter(r=>diagScopeMatches(x,r,filter));
 const visibleKeys=new Set(rows.map(r=>r.key)),items=DIAG_FACTORS[diagDim],dimensions=['Capacidad','Motivación','Entorno'];
 const valued=allRows.filter(v=>v.role&&v.role!=='Por explorar').length;
 const groups=dimensions.map(d=>{
  const factors=active.filter(([k,v])=>v.dimension===d&&(visibleKeys.has(k)||diagScopeEditor?.key===k));
  return `<div class="diag-matrix-column" style="--diag-column-accent:${DIAG_TONES[d]}"><div class="diag-matrix-heading"><span class="diag-matrix-heading-title">${diagEsc(d)}</span><span class="diag-matrix-count">${factors.length}</span></div><div class="diag-matrix-factors">${factors.length?factors.map(([k,v])=>diagScopeFactorHTML(x,k,v,rows)).join(''):'<p class="diag-matrix-empty">Sin factores para este filtro.</p>'}</div></div>`;
 }).join('');
 return `<section class="panel diag-step-panel"><div class="diag-step-label">01 · ¿QUÉ INFLUYE?</div><h2>Factores conductuales</h2><p class="muted">Selecciona los factores relevantes y clasifica cómo podrían influir.</p><details class="diag-factor-catalog" ${(diagFactorCatalogExpanded===null?true:diagFactorCatalogExpanded)?'open':''}><summary onclick="diagFactorCatalogExpanded=!this.parentElement.open">${active.length?'Modificar selección de factores':'Elegir factores conductuales'}</summary><div class="diag-factor-catalog-body"><div class="diag-tabs">${Object.keys(DIAG_FACTORS).map(d=>`<button class="secondary ${diagDim===d?'active':''}" style="--diag-accent:${DIAG_TONES[d]}" aria-pressed="${diagDim===d}" onclick="diagSetDim('${d}')">${d}</button>`).join('')}</div><div class="diag-cards">${items.map(([icon,n,desc])=>{let v=x.behaviorDiagnosis[diagFactorKey(diagDim,n)];return `<button type="button" aria-pressed="${!!v}" class="diag-card ${v?'selected':''}" style="--diag-accent:${DIAG_TONES[diagDim]}" onclick="diagToggle('${diagDim}','${n}')"><span class="diag-icon">${diagGlyph(icon)}</span><b>${diagEsc(n)} ${v?'✓':''}</b><small>${diagEsc(desc)}</small></button>`}).join('')}</div></div></details></section>
 <section class="panel diag-matrix-panel"><details class="diag-selected-factor-details" ${diagSelectedFactorsExpanded?'open':''}><summary onclick="diagSelectedFactorsExpanded=!this.parentElement.open"><div class="diag-matrix-overview"><div><h2>Factores seleccionados <span class="diag-matrix-total">(${active.length})</span></h2><p class="muted">Clasifica cada factor por comportamiento, audiencia o grupo.</p></div>${active.length?`<span class="diag-matrix-progress" title="Factores interpretados, no validez del diagnóstico">${valued} interpretaciones registradas</span>`:''}</div><span class="diag-selected-factor-chevron" aria-hidden="true"></span></summary><div class="diag-selected-factor-content">
 ${active.length?diagScopeFiltersHTML(x)+`<p class="diag-mini">${rows.length} interpretaciones visibles · ${allRows.length} totales</p><div class="diag-matrix-columns">${groups}</div>`:'<div class="empty">Selecciona uno o varios factores en la sección superior para interpretarlos.</div>'}</div></details></section>
 ${diagCausesPanel(x)}`;
}
function diagTriadHTML(v){let t=v||null,xx=t?180*t.capacidad/100+32*t.motivacion/100+328*t.entorno/100:180,yy=t?25*t.capacidad/100+290*(t.motivacion+t.entorno)/100:205;return `<div class="diag-triad"><svg viewBox="0 0 360 320" onclick="diagTriadSelect(event)" role="img" aria-label="Tríada opcional: capacidad, motivación y entorno"><polygon points="180,25 32,290 328,290" fill="#0c4053" stroke="#4ac9d1" stroke-width="2"/><text x="180" y="17" text-anchor="middle">Capacidad</text><text x="32" y="309" text-anchor="start">Motivación</text><text x="328" y="309" text-anchor="end">Entorno</text><circle visibility="${t?'visible':'hidden'}" id="diag-triad-dot" cx="${xx}" cy="${yy}" r="8" fill="#f4c776" stroke="#fff" stroke-width="2"/></svg><div class="diag-hint" id="diag-triad-values">${t?`Capacidad ${t.capacidad}% · Motivación ${t.motivacion}% · Entorno ${t.entorno}%`:'Haz clic dentro del triángulo para interpretar la experiencia (opcional).'}</div></div>`}
function diagHallazgos(x){let edit=x.diagnosisFindings.find(z=>z.id===diagEditId)||null;diagTriad=edit?diagPosition(edit):null;diagPositionReviewed=!!edit?.triad&&edit.triadStatus!=='pending';return `<details class="panel diag-disclosure" name="diag-findings" ${edit?'open':''}><summary>${edit?'Editar hallazgo':'Registrar hallazgo o micronarrativa'}</summary><form id="diag-finding-form" onsubmit="diagSaveFinding(event)"><label>Descripción / Micronarrativa<textarea name="text" oninput="diagRefreshPreview()" required placeholder="Describe una situación, experiencia, observación o hallazgo relevante para la iniciativa.">${diagEsc(edit?.text)}</textarea></label><div class="grid"><label>Tipo de evidencia<select name="evidenceType" onchange="diagRefreshPreview()">${['Cualitativa','Cuantitativa','Mixta'].map(t=>`<option ${edit?.evidenceType===t?'selected':''}>${t}</option>`).join('')}</select></label><label>Interpretación<select name="role">${['Sin determinar','Barrera','Facilitador','Observación'].map(t=>`<option ${edit?.role===t?'selected':''}>${t}</option>`).join('')}</select></label><label>Fuente<input name="source" placeholder="Encuesta, entrevista, observación, indicador…" value="${diagEsc(edit?.source)}"></label><label>Indicador / dato de soporte (opcional)<input name="indicator" placeholder="Ej. 65 % de respuestas; índice 3,8/5" value="${diagEsc(edit?.indicator)}"></label></div><details><summary class="dash-link">Categorías del hallazgo (opcional)</summary><div class="diag-linklist">${DIAG_CATEGORIES.map(c=>`<label><input type="checkbox" name="category" value="${diagEsc(c)}" ${edit?.categories?.includes(c)?'checked':''}>${diagEsc(c)}</label>`).join('')}</div></details><details><summary class="dash-link" style="margin:14px 0">Relacionar con comportamientos y factores (opcional)</summary><h3>Alcance de audiencia</h3>${diagScopeFields(x,edit?.scopeV1)}<h3>Comportamientos de Diseño</h3>${diagBehaviorOptions(x,edit?.behaviors||[])}<h3>Factores conductuales</h3>${diagFactorOptions(x,edit?.factors||[])}</details><details><summary class="dash-link" style="margin:14px 0">Ubicación en la tríada · <span id="diag-position-status">${edit?diagPositionStatus(edit):'Por revisar · Sin ubicación'}</span></summary><p class="diag-hint">La sugerencia se ubica según las expresiones del relato. Toca el triángulo para ajustar el punto o confirma la ubicación.</p><div data-triad-preview>${diagTriadHTML(diagTriad)}</div><button type="button" class="secondary" onclick="diagConfirmPosition()">Confirmar ubicación</button></details><div class="flex"><button class="primary">${edit?'Guardar cambios':'+ Guardar hallazgo'}</button>${edit?'<button type="button" class="secondary" onclick="diagReturnToFindings()">Cancelar</button>':''}</div></form></details>${diagRegisteredFindings(x)}${diagMapPanel(x)}` }
function diagHallazgosRadar(categories){
 const registered=categories.filter(([,count])=>Number(count)>0);
 if(!registered.length)return '<div class="diag-radar-empty" role="status">Aún no hay hallazgos categorizados.</div>';
 // El radar se mantiene como única visualización. Los ejes vacíos no muestran cifras.
 const displayed=registered.slice(0,10);
 const fallback=DIAG_CATEGORIES.filter(c=>!displayed.some(([name])=>name===c)).slice(0,Math.max(0,5-displayed.length)).map(name=>[name,0]);
 const axes=[...displayed,...fallback],len=axes.length;
 const largest=Math.max(1,...displayed.map(([,n])=>n)),cx=360,cy=200,radius=126,labelRadius=169;
 const coord=(i,dist)=>{const angle=-Math.PI/2+(Math.PI*2*i/len);return [cx+Math.cos(angle)*dist,cy+Math.sin(angle)*dist]};
 const point=(i,dist)=>coord(i,dist).map(v=>v.toFixed(1)).join(',');
 const grid=[0.25,0.5,0.75,1].map(k=>`<polygon points="${axes.map((v,i)=>point(i,radius*k)).join(' ')}" fill="${k===1?'rgba(30,97,115,.10)':'none'}" stroke="#2d5365" stroke-width="1"/>`).join('');
 const spokes=axes.map((v,i)=>{const [x,y]=coord(i,radius);return `<line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="#2b5364" stroke-width="1"/>`}).join('');
 const polygon=axes.map(([name,n],i)=>point(i,radius*n/largest)).join(' ');
 const splitLabel=(label)=>{const words=String(label).split(/\s+/),lines=[];let current='';for(const w of words){if(current&&current.length+w.length+1>21){lines.push(current);current=w}else current+=(current?' ':'')+w;}if(current)lines.push(current);if(lines.length>3){lines.length=3;lines[2]=lines[2].slice(0,17).trimEnd()+'…'}return lines};
 const labels=axes.map(([name,count],i)=>{
  const [px,py]=coord(i,labelRadius);const anchor=px>cx+28?'start':px<cx-28?'end':'middle';
  const lines=splitLabel(name);const baseline=Math.max(21,Math.min(348,py-(lines.length-1)*6));
  const countLabel=count>0?`<tspan fill="#83e4d7" font-weight="750"> · ${count}</tspan>`:'';
  const spans=lines.map((line,j)=>`<tspan x="${px.toFixed(1)}" dy="${j===0?0:14}">${diagEsc(line)}${j===lines.length-1?countLabel:''}</tspan>`).join('');
  return `<text x="${px.toFixed(1)}" y="${baseline.toFixed(1)}" fill="#c0dce8" font-size="12" text-anchor="${anchor}"><title>${diagEsc(name)}${count>0?' · '+count+' hallazgos':''}</title>${spans}</text>`;
 }).join('');
 const dots=axes.map(([name,count],i)=>{if(count<=0)return '';const [px,py]=coord(i,radius*count/largest);return `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="4.3" fill="#6de5d2" stroke="#082335" stroke-width="1.4"><title>${diagEsc(name)}: ${count} ${count===1?'hallazgo':'hallazgos'}</title></circle>`}).join('');
 return `<div class="diag-radar-wrap"><svg class="diag-hallazgos-radar" viewBox="0 0 720 400" role="img" aria-label="Mapa de hallazgos por categoría, con la cantidad de registros en cada etiqueta"><title>Frecuencia de hallazgos por categoría</title>${grid}${spokes}<polygon points="${polygon}" fill="rgba(83,214,195,.23)" stroke="#70e4d5" stroke-width="2.5" stroke-linejoin="round"/>${dots}${labels}</svg>${registered.length>displayed.length?`<p class="diag-radar-note">Se muestran las 10 categorías con mayor frecuencia de ${registered.length} con registros.</p>`:''}<p class="diag-radar-note">Cantidad de hallazgos por categoría. Un hallazgo puede pertenecer a más de una.</p></div>`;
}

function diagBarComparativo(factors){
 if(!factors.length)return '<div class="diag-chart-empty">Aún no hay factores seleccionados.</div>';
 const values=Object.keys(DIAG_FACTORS).map(d=>({dimension:d,quantity:factors.filter(f=>f.dimension===d).length,available:DIAG_FACTORS[d].length}));
 const max=Math.max(1,...values.map(row=>row.quantity));
 return `<div class="diag-count-bars" role="img" aria-label="Cantidad de factores seleccionados por dimensión">
 ${values.map(({dimension,quantity,available})=>`<div class="diag-count-row"><div class="diag-count-head"><span>${diagEsc(dimension)}</span><strong>${quantity} <small>de ${available}</small></strong></div><div class="diag-count-track"><span class="diag-count-fill" style="width:${(quantity/max*100).toFixed(2)}%" title="${quantity} factores seleccionados"></span></div></div>`).join('')}</div><p class="diag-chart-caption">Comparación de cantidades seleccionadas; no representa influencia ni magnitud.</p>`;
}
function diagFactoresApilados(factors){
 if(!factors.length)return '<div class="diag-chart-empty">Selecciona factores para ver su distribución.</div>';
 const roles=[['Barrera','#e58a74'],['Facilitador','#59d6b2'],['Ambivalente','#f1c270'],['Por explorar','#769bb2']];
 const total=factors.length,rows=roles.map(([name,color])=>({name,color,quantity:factors.filter(f=>(f.role||'Por explorar')===name).length}));
 const pct=n=>((n/total)*100).toLocaleString('es-CO',{maximumFractionDigits:1});
 return `<div class="diag-stacked-layout"><div class="diag-role-stack" role="img" aria-label="Composición de las ${total} interpretaciones visibles">
 ${rows.filter(row=>row.quantity>0).map(row=>`<span class="diag-role-segment" style="width:${(row.quantity/total*100).toFixed(5)}%;background:${row.color}" title="${row.name}: ${row.quantity} (${pct(row.quantity)} %)"></span>`).join('')}</div>
 <div class="diag-role-legend">${rows.map(row=>`<div class="diag-role-legend-item ${row.quantity?'':'is-empty'}"><span class="diag-legend-dot" style="background:${row.color}"></span><span>${row.name}</span><strong>${row.quantity} <small>· ${pct(row.quantity)} %</small></strong></div>`).join('')}</div></div><p class="diag-chart-caption">Distribución de interpretaciones registradas, no de personas ni de intensidad.</p>`;
}
function diagEvidenciasDonut(findings){
 if(!findings.length)return '<div class="diag-chart-empty">Todavía no hay registros de evidencia.</div>';
 const types=[['Cualitativa','#5fd5bd'],['Cuantitativa','#8faafa'],['Mixta','#f2bf75']];
 const rows=types.map(([name,color])=>({name,color,quantity:findings.filter(f=>f.evidenceType===name).length}));
 const unclassified=findings.length-rows.reduce((sum,row)=>sum+row.quantity,0);
 if(unclassified>0)rows.push({name:'Sin clasificar',color:'#758b9e',quantity:unclassified});
 const count=findings.length,radius=53,circ=2*Math.PI*radius;
 let accumulated=0;
 const segments=rows.filter(row=>row.quantity).map(row=>{
  const portion=row.quantity/count*circ;
  const offset=-accumulated;accumulated+=portion;
  return `<circle cx="78" cy="78" r="${radius}" fill="none" stroke="${row.color}" stroke-width="19" stroke-dasharray="${portion.toFixed(5)} ${(circ-portion).toFixed(5)}" stroke-dashoffset="${offset.toFixed(5)}" transform="rotate(-90 78 78)"><title>${diagEsc(row.name)}: ${row.quantity}</title></circle>`;
 }).join('');
 const pct=n=>(n/count*100).toLocaleString('es-CO',{maximumFractionDigits:1});
 return `<div class="diag-donut-layout"><div class="diag-donut-viz"><svg viewBox="0 0 156 156" role="img" aria-label="Distribución de ${count} registros de evidencia"><circle cx="78" cy="78" r="${radius}" fill="none" stroke="#1a4357" stroke-width="19"/>${segments}<text x="78" y="74" text-anchor="middle" fill="#eefaff" font-size="28" font-weight="800">${count}</text><text x="78" y="94" text-anchor="middle" fill="#a1c4d3" font-size="10">registros</text></svg></div><div class="diag-donut-legend">${rows.map(row=>`<div class="diag-donut-legend-row ${row.quantity?'':'is-empty'}"><span class="diag-legend-dot" style="background:${row.color}"></span><span>${row.name}</span><strong>${row.quantity} <small>(${pct(row.quantity)} %)</small></strong></div>`).join('')}</div></div><p class="diag-chart-caption">Proporción de registros según su tipo de evidencia.</p>`;
}

let diagBuilderState=null;
function diagBuilderBehavior(x,ref){if(ref==='__transversal__')return {id:ref,name:'todos los comportamientos de la iniciativa'};return (x.behaviors||[]).find((b,i)=>String(b.id||'index:'+i)===String(ref))}
function diagBuilderDefaultRelation(role){return role==='Barrera'?'dificultar':role==='Facilitador'?'facilitar':'influir'}
function diagBuilderInit(x){
 if(diagBuilderState&&diagBuilderState.initiativeId===String(x.id))return diagBuilderState;
 const saved=(x.diagnosisHypotheses||[]).find(h=>h.kind==='guided-primary');
 const keys=Object.keys(x.behaviorDiagnosis||{}).filter(k=>x.behaviorDiagnosis[k]);
 const firstLinked=keys.find(k=>(x.diagnosisFindings||[]).some(f=>(f.factors||[]).includes(k)));
 const factorKey=keys.includes(saved?.factorKey)?saved.factorKey:(firstLinked||keys[0]||'');
 const behaviorId=diagBuilderBehavior(x,saved?.behaviorId)?String(saved.behaviorId):String(x.behaviors?.[0]?.id||(x.behaviors?.length?'index:0':''));
 const linked=(x.diagnosisFindings||[]).find(f=>(f.factors||[]).includes(factorKey));
 const findingId=(x.diagnosisFindings||[]).some(f=>String(f.id)===String(saved?.findingId))?String(saved.findingId):String(linked?.id||'');
 const relation=['dificultar','facilitar','influir'].includes(saved?.relation)?saved.relation:diagBuilderDefaultRelation(x.behaviorDiagnosis?.[factorKey]?.role);
 diagBuilderState={initiativeId:String(x.id),factorKey,behaviorId,findingId,relation,customText:saved?.text||null,search:''};
 return diagBuilderState;
}
function diagBuilderFocus(){document.getElementById('diag-builder')?.scrollIntoView({behavior:'smooth',block:'start'})}
function diagBuilderSet(field,value){
 const x=current();if(!x)return;const d=diagBuilderInit(x);
 if(field==='factorKey'){
  if(!x.behaviorDiagnosis?.[value])return;
  d.factorKey=value;d.relation=diagBuilderDefaultRelation(x.behaviorDiagnosis[value].role);
  d.findingId=String((x.diagnosisFindings||[]).find(f=>(f.factors||[]).includes(value))?.id||'');d.search='';
 }else if(field==='behaviorId'){
  if(!diagBuilderBehavior(x,value))return;d.behaviorId=value;
 }else if(field==='relation'){
  if(!['dificultar','facilitar','influir'].includes(value))return;d.relation=value;
 }else if(field==='findingId'){
  if(value&&!(x.diagnosisFindings||[]).some(f=>String(f.id)===String(value)))return;d.findingId=String(value||'');d.search='';
 }else return;
 d.customText=null;if(typeof diagCauseFormOpen!=='undefined'){diagCauseEditId=null;diagCauseFormOpen=true;}diagTab='conductual';render();diagBuilderFocus();
}
function diagBuilderText(x,d){
 const f=x.behaviorDiagnosis?.[d.factorKey],b=diagBuilderBehavior(x,d.behaviorId);
 if(!f||!b)return '';
 const verb={dificultar:'dificultando',facilitar:'facilitando',influir:'influyendo en'}[d.relation]||'influyendo en';
 let text='Planteamos que '+f.factor+', interpretado como '+(f.role||'Por explorar').toLowerCase()+', podría estar '+verb+' la realización del comportamiento «'+b.name+'».';
 const finding=(x.diagnosisFindings||[]).find(z=>String(z.id)===String(d.findingId));
 if(finding)text+=' '+((finding.factors||[]).includes(d.factorKey)?'El hallazgo vinculado indica: ':'Para contrastarlo, se seleccionó el hallazgo: ')+'«'+String(finding.text||'').trim().slice(0,260)+'».';
 return text+' Esta explicación es provisional y no demuestra causalidad.';
}
function diagBuilderOptions(x,query){
 const d=diagBuilderInit(x),term=String(query||'').trim().toLocaleLowerCase('es');
 const all=(x.diagnosisFindings||[]).filter(f=>f.id&&String(f.text||'').trim());
 const linked=all.filter(f=>(f.factors||[]).includes(d.factorKey));
 let matches=term?all.filter(f=>[f.text,f.source,...(f.categories||[])].join(' ').toLocaleLowerCase('es').includes(term)).slice(0,8):linked.slice(0,5);
 const selected=all.find(f=>String(f.id)===String(d.findingId));
 if(selected&&!matches.includes(selected))matches=[selected,...matches].slice(0,8);
 const button=(f)=>{
  const linked=(f.factors||[]).includes(d.factorKey),isSelected=String(f.id)===String(d.findingId);
  return '<button type="button" class="diag-bld-finding '+(isSelected?'is-selected':'')+'" data-value="'+diagEsc(f.id)+'" onclick="diagBuilderSet(\'findingId\',this.dataset.value)"><span>'+diagEsc(String(f.text||'').slice(0,145))+'</span><small>'+(linked?'Vinculado al factor':'No vinculado al factor')+'</small></button>';
 };
 return '<button type="button" class="diag-bld-finding '+(!d.findingId?'is-selected':'')+'" onclick="diagBuilderSet(\'findingId\',\'\')">Sin evidencia seleccionada</button>'+
 (matches.length?matches.map(button).join(''):'<p class="muted">No hay resultados. Prueba otra búsqueda.</p>');
}
function diagBuilderSearch(value){
 const x=current();if(!x)return;const d=diagBuilderInit(x);d.search=String(value||'');
 const container=document.getElementById('diag-bld-results');if(container)container.innerHTML=diagBuilderOptions(x,d.search);
}
function diagBuilderRestore(){
 const x=current();if(!x)return;const d=diagBuilderInit(x);d.customText=null;
 const textarea=document.getElementById('diag-bld-text');if(textarea)textarea.value=diagBuilderText(x,d);
}
function diagBuilderSave(e){
 e.preventDefault();const x=current();if(!x)return;diagInit(x);const d=diagBuilderInit(x);
 if(!x.behaviorDiagnosis?.[d.factorKey]||!diagBuilderBehavior(x,d.behaviorId))return alert('Selecciona un factor y un comportamiento.');
 const text=String(new FormData(e.target).get('text')||'').trim();
 if(!text)return alert('La hipótesis no puede estar vacía.');
 const now=new Date().toISOString();let primary=x.diagnosisHypotheses.find(h=>h.kind==='guided-primary');
 const fields={text,factorKey:d.factorKey,behaviorId:d.behaviorId,findingId:d.findingId,relation:d.relation,updatedAt:now};
 if(primary)Object.assign(primary,fields);
 else x.diagnosisHypotheses.push({id:diagId(),kind:'guided-primary',createdAt:now,...fields});
 d.customText=text;save();render();diagBuilderFocus();
}
function diagRelationsCompact(x){
 const findings=x.diagnosisFindings||[],d=diagBuilderInit(x);
 const factors=Object.entries(x.behaviorDiagnosis||{}).filter(([k,v])=>v).map(([key,v])=>({key,name:v.factor,role:v.role,kind:'factor',related:findings.filter(f=>(f.factors||[]).includes(key))}));
 const behaviors=(x.behaviors||[]).map((b,i)=>({key:String(b.id||'index:'+i),name:b.name,role:'',kind:'behavior',related:findings.filter(f=>(f.behaviors||[]).some(ref=>ref==='__transversal__'||String(ref)===String(i)||String(ref)===String(b.id)))}));
 const row=item=>{
  const chosen=item.kind==='factor'?d.factorKey===item.key:d.behaviorId===item.key;
  const action=item.kind==='factor'?'factorKey':'behaviorId';
  return '<div class="diag-rel-compact-row"><button type="button" class="diag-rel-use '+(chosen?'selected':'')+'" data-value="'+diagEsc(item.key)+'" onclick="diagBuilderSet(\''+action+'\',this.dataset.value)"><span>'+diagEsc(item.name)+'</span>'+(item.role?'<small>'+diagEsc(item.role)+'</small>':'')+'<em>'+(chosen?'✓':'Usar')+'</em></button>'+
  (item.related.length?'<details class="diag-rel-evidence"><summary>'+item.related.length+' '+(item.related.length===1?'hallazgo vinculado':'hallazgos vinculados')+'</summary>'+item.related.slice(0,5).map(f=>'<p>'+diagEsc(String(f.text||'').slice(0,180))+'</p>').join('')+(item.related.length>5?'<small>Otros '+(item.related.length-5)+' disponibles en Hallazgos.</small>':'')+'</details>':'')+'</div>';
 };
 const group=(name,items)=>{
  const withLinks=items.filter(z=>z.related.length).sort((a,b)=>b.related.length-a.related.length);
  const without=items.filter(z=>!z.related.length);
  return '<div class="diag-rel-compact-group"><div class="diag-rel-compact-heading"><h3>'+name+'</h3><small>'+withLinks.length+' de '+items.length+' con vínculos</small></div>'+
   (items.length?withLinks.map(row).join('')+(without.length?'<details class="diag-rel-hidden"><summary>'+without.length+' sin vínculos registrados</summary>'+without.map(row).join('')+'</details>':''):'<p class="muted">Aún no hay registros.</p>')+'</div>';
 };
 return '<section class="panel diag-rel-compact"><h2>Relaciones de evidencia</h2><p class="muted">Revisa los vínculos registrados. Al elegir un factor o comportamiento, podrás explorar sus posibles causas en Diagnóstico conductual. Sin vínculos no significa sin evidencia.</p><div class="diag-rel-compact-grid">'+group('Factores',factors)+group('Comportamientos',behaviors)+'</div></section>';
}
function diagBuilderPanel(x){
 const d=diagBuilderInit(x),factorKeys=Object.keys(x.behaviorDiagnosis||{}).filter(k=>x.behaviorDiagnosis[k]);
 const behaviors=x.behaviors||[],finding=(x.diagnosisFindings||[]).find(f=>String(f.id)===String(d.findingId));
 const primary=(x.diagnosisHypotheses||[]).find(h=>h.kind==='guided-primary');
 const previous=(x.diagnosisHypotheses||[]).filter(h=>h.kind!=='guided-primary');
 const options=(rows,currentValue)=>rows.map(([key,title])=>'<option value="'+diagEsc(key)+'" '+(String(key)===String(currentValue)?'selected':'')+'>'+diagEsc(title)+'</option>').join('');
 const factorOptions=factorKeys.map(key=>[key,x.behaviorDiagnosis[key].factor+' · '+(x.behaviorDiagnosis[key].role||'Por explorar')]);
 const behaviorOptions=behaviors.map((b,i)=>[String(b.id||'index:'+i),b.name||'Sin nombre']);
 const linked=finding&&(finding.factors||[]).includes(d.factorKey);
 const evidence=finding?'<div class="diag-bld-selected"><span>'+diagEsc(String(finding.text||'').slice(0,230))+'</span><small>'+(linked?'Hallazgo vinculado':'Hallazgo seleccionado sin vínculo con este factor')+'</small></div>':'<p class="muted">No hay evidencia seleccionada. Puedes contrastar esta hipótesis posteriormente.</p>';
 const preview=d.customText===null?diagBuilderText(x,d):d.customText;
 let html='<section class="panel diag-bld" id="diag-builder"><div class="diag-bld-head"><div><h2>Hipótesis de trabajo</h2><p class="muted">Elige los elementos; HACERLO propone la explicación automáticamente.</p></div><span class="diag-bld-tag">'+(primary?'Guardada':'Por contrastar')+'</span></div>';
 if(factorKeys.length&&behaviors.length){
  html+='<form onsubmit="diagBuilderSave(event)"><div class="diag-bld-columns"><label>Factor conductual<select onchange="diagBuilderSet(\'factorKey\',this.value)">'+options(factorOptions,d.factorKey)+'</select></label><label>Comportamiento<select onchange="diagBuilderSet(\'behaviorId\',this.value)">'+options([['__transversal__','Transversal'],...behaviorOptions],d.behaviorId)+'</select></label></div>';
  html+='<div class="diag-bld-columns"><label>Relación a explorar<select onchange="diagBuilderSet(\'relation\',this.value)">'+options([['dificultar','Podría dificultar'],['facilitar','Podría facilitar'],['influir','Podría influir en']],d.relation)+'</select></label><div class="diag-bld-evidence"><strong>Evidencia (opcional)</strong>'+evidence+'<details><summary>Buscar o cambiar el hallazgo</summary><input type="search" placeholder="Buscar hallazgos de la iniciativa" value="'+diagEsc(d.search)+'" oninput="diagBuilderSearch(this.value)"><div id="diag-bld-results">'+diagBuilderOptions(x,d.search)+'</div></details></div></div>';
  html+='<div class="diag-bld-preview"><div class="diag-bld-preview-head"><strong>Hipótesis propuesta</strong><span>Por contrastar</span></div><textarea id="diag-bld-text" name="text" rows="5" required oninput="diagBuilderInit(current()).customText=this.value">'+diagEsc(preview)+'</textarea><small>La evidencia seleccionada no crea vínculos nuevos ni demuestra causalidad.</small></div><div class="diag-bld-actions"><button class="primary" type="submit">'+(primary?'Actualizar hipótesis principal':'Guardar hipótesis principal')+'</button><button class="secondary" type="button" onclick="diagBuilderRestore()">Restaurar propuesta</button></div></form>';
 }else{
  html+='<p class="muted">Para construir la hipótesis, selecciona un factor y registra un comportamiento en Diseño.</p><div class="flex"><button class="secondary" onclick="diagSwitch(\'conductual\')">Explorar factores</button><button class="secondary" onclick="go(\'Diseño de comportamientos\')">Abrir Diseño</button></div>';
 }
 if(previous.length)html+='<details class="diag-bld-history"><summary>Hipótesis anteriores ('+previous.length+')</summary>'+previous.map(h=>'<div class="diag-bld-history-item"><p>'+diagEsc(h.text)+'</p><button type="button" class="secondary" data-id="'+diagEsc(h.id)+'" onclick="diagRemoveHypothesis(this.dataset.id)">Eliminar</button></div>').join('')+'</details>';
 return html+'</section>';
}
function diagVisual(x){
 const filter=diagScopeUI(x),rows=diagScopeFactorRows(x).filter(r=>diagScopeMatches(x,r,filter)),keys=new Set(rows.map(r=>r.key)),factors=Object.entries(x.behaviorDiagnosis).filter(([key,v])=>v&&keys.has(key)).map(([,v])=>v),findings=x.diagnosisFindings.filter(f=>diagScopeMatches(x,f,{...filter,dimension:''})&&(!filter.dimension||(f.factors||[]).some(k=>x.behaviorDiagnosis[k]?.dimension===filter.dimension))),beh=x.behaviors;
 const categories=DIAG_CATEGORIES.map(c=>[c,findings.filter(f=>(f.categories||[]).includes(c)).length]).filter(z=>z[1]).sort((a,b)=>b[1]-a[1]);
 return `<section class="panel"><h2>Filtrar barreras y facilitadores</h2>${diagScopeFiltersHTML(x,filter)}<p class="diag-mini">${rows.length} interpretaciones visibles · ${findings.length} hallazgos</p></section><div class="triple"><section class="panel"><p class="muted">Factores explorados</p><div class="metric">${factors.length}/21</div></section><section class="panel"><p class="muted">Hallazgos</p><div class="metric">${findings.length}</div></section><section class="panel"><p class="muted">Comportamientos de Diseño</p><div class="metric">${beh.length}</div></section></div>
 <div class="diag-analytics-grid">
 <section class="panel diag-analytics-card"><h2>Mapa conductual</h2>${diagBarComparativo(factors)}</section>
 <section class="panel diag-analytics-card"><h2>Interpretación de factores</h2>${diagFactoresApilados(rows)}</section>
 <section class="panel diag-analytics-card diag-analytics-card--radar"><h2>Mapa de hallazgos</h2>${diagHallazgosRadar(categories)}</section>
 <section class="panel diag-analytics-card diag-analytics-card--evidence"><h2>Tipo de evidencia</h2>${diagEvidenciasDonut(findings)}</section>
 </div>${diagRelationsCompact(x)}<p class="notice">La cantidad de hallazgos no mide por sí misma la magnitud del efecto. Las asociaciones registradas no demuestran causalidad.</p>`}
function diagnosisPage(x){diagInit(x);return hcxHero('Diagnóstico',x,'Explora barreras, facilitadores y experiencias para comprender el comportamiento.','RDAIM · RESULTADOS','◈')+diagModuleMenu(diagTab)+(diagTab==='conductual'?diagConductual(x):diagTab==='hallazgos'?diagHallazgos(x):diagVisual(x))}

function diagFindingItem(z){return `<div class="diag-item"><div class="flex">${diagIsNarrative(z)?'<span class="diag-pill">'+diagPositionStatus(z)+'</span>':''}<span class="diag-pill">${diagEsc(z.evidenceType)}</span><span class="diag-pill">${diagEsc(z.role)}</span><span class="diag-pill">${diagEsc(diagScopeNames(current(),z.scopeV1))}</span>${(z.categories||[]).map(c=>`<span class="diag-pill">${diagEsc(c)}</span>`).join('')}</div><p>${diagEsc(z.text)}</p><div class="diag-mini">${diagEsc(z.source)}${z.indicator?' · '+diagEsc(z.indicator):''}</div><div class="flex"><button class="secondary" onclick="diagEditFinding('${diagEsc(z.id)}')">Editar</button><button class="secondary" onclick="diagRemoveFinding('${diagEsc(z.id)}')">Eliminar</button></div></div>`;}
function diagIsSurveyFinding(z){return !!z.surveyId&&String(z.sourceKey||'').startsWith('ee:'+z.surveyId+':');}
function diagSurveyFindingGroups(x,surveyId,questionId){const s=(x.surveys||[]).find(s=>s.id===surveyId);if(!s)return null;const q=s.questions.find(q=>q.id===questionId);if(!q)return null;const labels=new Set([q.label,...(s.questionTextHistory||[]).flatMap(h=>(h.changes||[]).filter(c=>c.questionId===q.id).flatMap(c=>[c.previous,c.current]))]),groups=new Map(),answered=new Set();for(const f of (x.diagnosisFindings||[]).filter(f=>f.surveyId===s.id&&String(f.sourceKey||'').startsWith('ee:'+s.id+':text:'))){const prefix='ee:'+s.id+':text:',r=s.responses.find(r=>String(f.sourceKey).startsWith(prefix+r.id+':'));if(!r)continue;const label=String(f.sourceKey).slice((prefix+r.id+':').length);if(f.questionId?f.questionId!==q.id:!labels.has(label))continue;const text=String(f.text||'').trim();if(!text)continue;answered.add(r.id);const normalized=text.normalize('NFC').replace(/\s+/g,' ').toLocaleLowerCase('es');if(!groups.has(normalized))groups.set(normalized,{text,responses:new Set(),findings:[]});const g=groups.get(normalized);g.responses.add(r.id);g.findings.push(f);}return {survey:s,question:q,total:s.responses.length,answered:answered.size,groups:[...groups.values()].map(g=>({text:g.text,count:g.responses.size,percent:s.responses.length?100*g.responses.size/s.responses.length:0,findings:g.findings})).sort((a,b)=>b.count-a.count||a.text.localeCompare(b.text,'es'))};}
function diagRegisteredFindings(x){const imported=(x.diagnosisFindings||[]).filter(diagIsSurveyFinding),manual=(x.diagnosisFindings||[]).filter(z=>!diagIsSurveyFinding(z)),surveys=(x.surveys||[]).filter(s=>imported.some(z=>z.surveyId===s.id));return `<details class="panel diag-disclosure" name="diag-findings" id="diag-registered-findings"><summary>Hallazgos registrados <small>${x.diagnosisFindings.length}</small></summary><details><summary>Hallazgos de encuestas · ${imported.length} registros</summary><label>Instrumento<select id="diag-survey-select" onchange="diagChooseSurvey(this.value)"><option value="">Selecciona una encuesta</option>${surveys.map(s=>`<option value="${diagEsc(s.id)}">${diagEsc(s.title)}</option>`).join('')}</select></label><div id="diag-survey-question"></div><div id="diag-survey-groups"></div></details><details><summary>Otros hallazgos y micronarrativas · ${manual.length}</summary><div class="diag-list">${manual.map(diagFindingItem).join('')||'<p class="muted">Sin otros hallazgos.</p>'}</div></details></details>`;}
function diagChooseSurvey(id){const x=current(),s=(x.surveys||[]).find(s=>s.id===id);document.getElementById('diag-survey-groups').innerHTML='';document.getElementById('diag-survey-question').innerHTML=s?`<small class="muted">${diagEsc(s.title)} · ${s.responses.length} respuestas en el instrumento</small><label>Pregunta<select id="diag-question-select" onchange="diagShowSurveyGroups(0)"><option value="">Selecciona una pregunta</option>${s.questions.filter(q=>diagSurveyFindingGroups(x,s.id,q.id)?.answered).map(q=>`<option value="${diagEsc(q.id)}">${diagEsc(q.label)}</option>`).join('')}<option value="__metrics__">Hallazgos numéricos del instrumento</option></select></label>`:'';}
function diagSurveyGroupsHTML(x,surveyId,questionId,page=0){const s=(x.surveys||[]).find(s=>s.id===surveyId);if(!s)return '';if(questionId==='__metrics__'){const ff=(x.diagnosisFindings||[]).filter(f=>diagIsSurveyFinding(f)&&f.surveyId===s.id&&!String(f.sourceKey).startsWith('ee:'+s.id+':text:'));return `<small class="muted">${diagEsc(s.title)}</small><div class="diag-list">${ff.map(diagFindingItem).join('')||'<p>Sin hallazgos numéricos.</p>'}</div>`;}const data=diagSurveyFindingGroups(x,surveyId,questionId);if(!data)return '';const pages=Math.max(1,Math.ceil(data.groups.length/8)),p=Math.max(0,Math.min(pages-1,Number(page)||0)),fmt=n=>Number(n).toLocaleString('es-CO',{maximumFractionDigits:1});return `<h4>${diagEsc(data.question.label)}</h4><small class="muted">${diagEsc(s.title)} · ${data.answered} respuestas en esta pregunta · ${data.total} en el instrumento</small><p class="diag-mini">Porcentaje sobre el total del instrumento. Se agrupan respuestas iguales, ignorando mayúsculas y espacios. Incluye todos los momentos.</p><div class="diag-list">${data.groups.slice(p*8,p*8+8).map(g=>`<article class="diag-item"><b>${g.count} de ${data.total} respuestas · ${fmt(g.percent)} %</b><p>${diagEsc(g.text)}</p><small class="muted">${diagEsc(s.title)} · ${diagEsc(data.question.label)}</small><details><summary>Ver registros de este grupo</summary><label>Registro<select onchange="if(this.value)diagEditFinding(this.value)"><option value="">Selecciona un registro para editar</option>${g.findings.map((f,i)=>`<option value="${diagEsc(f.id)}">Registro ${i+1} · ${diagPositionStatus(f)}${f.wave?' · '+diagEsc(f.wave):''}</option>`).join('')}</select></label></details></article>`).join('')||'<p>Sin comentarios registrados.</p>'}</div>${pages>1?`<div class="flex"><button class="secondary" ${p===0?'disabled':''} onclick="diagShowSurveyGroups(${p-1})">Anterior</button><small>${p+1} de ${pages}</small><button class="secondary" ${p===pages-1?'disabled':''} onclick="diagShowSurveyGroups(${p+1})">Siguiente</button></div>`:''}`;}
function diagShowSurveyGroups(page=0){const surveyId=document.getElementById('diag-survey-select').value,questionId=document.getElementById('diag-question-select').value;document.getElementById('diag-survey-groups').innerHTML=diagSurveyGroupsHTML(current(),surveyId,questionId,page);}


// Alcance explícito de una interpretación; los registros históricos no se vuelven transversales.
const DIAG_SCOPE_MODES=[['unassigned','Sin audiencia asignada'],['transversal','Audiencias transversales'],['audiences','Audiencias específicas'],['groups','Grupos específicos']];
const DIAG_SCOPE_ROLES=['Por explorar','Barrera','Facilitador','Ambivalente'];
const diagScopeIds=v=>[...new Set((Array.isArray(v)?v:[]).filter(v=>v!=null&&String(v)!=='').map(String))];
function diagScopeCatalog(x){
 return {audiences:(x.audiences||[]).filter(a=>a?.id!=null),groups:(x.audienceGroupsV1||[]).filter(g=>g?.id!=null),behaviors:(x.behaviors||[]).filter(b=>b?.id!=null)};
}
function diagScopeNormalize(v){
 const mode=DIAG_SCOPE_MODES.some(r=>r[0]===v?.mode)?v.mode:'unassigned';
 return {mode,audienceIds:mode==='audiences'?diagScopeIds(v?.audienceIds):[],audienceGroupIds:mode==='groups'?diagScopeIds(v?.audienceGroupIds):[]};
}
function diagScopeNames(x,raw){
 const d=diagScopeNormalize(raw),c=diagScopeCatalog(x);
 const labels=(ids,rows)=>ids.map(id=>rows.find(r=>String(r.id)===id)?.name||'No disponible');
 if(d.mode==='transversal')return 'Audiencias transversales';
 if(d.mode==='audiences')return 'Audiencias: '+(labels(d.audienceIds,c.audiences).join(', ')||'Sin selección');
 if(d.mode==='groups')return 'Grupos: '+(labels(d.audienceGroupIds,c.groups).join(', ')||'Sin selección');
 return 'Sin audiencia asignada';
}
function diagScopeBehaviorNames(x,ids){
 ids=diagScopeIds(ids);
 if(ids.includes('__transversal__'))return 'Comportamientos transversales';
 return ids.length?ids.map(id=>diagScopeCatalog(x).behaviors.find(b=>String(b.id)===id)?.name||'Comportamiento no disponible').join(', '):'Sin comportamiento asignado';
}
function diagScopeGroupAudiences(x,ids){
 if(typeof audGroupScope==='function')return audGroupScope(x,ids);
 const c=diagScopeCatalog(x),valid=new Set(c.audiences.map(a=>String(a.id)));
 return diagScopeIds(c.groups.filter(g=>ids.includes(String(g.id))).flatMap(g=>g.audienceId?[g.audienceId]:(x.audiencePeople||[]).filter(p=>(g.personIds||[]).map(String).includes(String(p.id))).flatMap(p=>[p.audienceId,...(p.additionalAudienceIds||[])]))).filter(id=>valid.has(id));
}
function diagScopeMatches(x,row,filter={}){
 const d=diagScopeNormalize(row.scopeV1),b=diagScopeIds(row.behaviorIds),c=diagScopeCatalog(x);
 if(filter.role&&row.role!==filter.role)return false;
 if(filter.dimension&&row.dimension!==filter.dimension)return false;
 if(filter.behaviorId==='__unassigned__'&&b.length)return false;
 if(filter.behaviorId&&filter.behaviorId!=='__unassigned__'&&!b.includes('__transversal__')&&!b.includes(filter.behaviorId))return false;
 if(filter.mode&&d.mode!==filter.mode)return false;
 const selectedBehavior=c.behaviors.find(b=>String(b.id)===String(filter.behaviorId));
 if(selectedBehavior?.scope==='specific'){
  const allowed=diagScopeIds(selectedBehavior.audienceIds);
  if(filter.audienceId&&!allowed.includes(String(filter.audienceId)))return false;
  if(filter.groupId&&!diagScopeGroupAudiences(x,[String(filter.groupId)]).some(id=>allowed.includes(id)))return false;
 }
 // Unclassified evidence never participates in a targeted filter.
 if(filter.audienceId){
  const id=String(filter.audienceId);
  if(!c.audiences.some(a=>String(a.id)===id))return false;
  if(d.mode!=='transversal'&&!(d.mode==='audiences'&&d.audienceIds.includes(id))&&!(d.mode==='groups'&&diagScopeGroupAudiences(x,d.audienceGroupIds).includes(id)))return false;
 }
 if(filter.groupId){
  const id=String(filter.groupId);
  if(!c.groups.some(g=>String(g.id)===id))return false;
  // Group-specific interpretations remain distinct. Audience-level context is shown in audience filters, not asserted for an interaudience group.
  if(d.mode!=='transversal'&&!(d.mode==='groups'&&d.audienceGroupIds.includes(id)))return false;
  if(filter.audienceId&&!diagScopeGroupAudiences(x,[id]).includes(String(filter.audienceId)))return false;
 }
 return true;
}
function diagScopeFactorRows(x){
 const rows=[];
 for(const [key,f] of Object.entries(x.behaviorDiagnosis||{})){
  if(!f)continue;
  const base={key,factor:f.factor,dimension:f.dimension};
  const assessments=(Array.isArray(f.scopeAssessmentsV1)?f.scopeAssessmentsV1:[]).filter(r=>r?.id);
  if(!assessments.length||f.role&&f.role!=='Por explorar')rows.push({...base,id:'legacy',role:f.role||'Por explorar',scopeV1:diagScopeNormalize(null),behaviorIds:[]});
  for(const a of assessments)rows.push({...base,id:String(a.id),role:DIAG_SCOPE_ROLES.includes(a.role)?a.role:'Por explorar',scopeV1:diagScopeNormalize(a.scopeV1),behaviorIds:diagScopeIds(a.behaviorIds),updatedAt:a.updatedAt});
 }
 return rows;
}
function diagScopeUsable(x,scope,behaviorIds){
 const d=diagScopeNormalize(scope),ids=diagScopeIds(behaviorIds),c=diagScopeCatalog(x);
 if(d.mode==='unassigned'||!ids.length)return false;
 try{diagScopeValidate(x,d,ids);}catch{return false;}
 const audienceIds=d.mode==='audiences'?d.audienceIds:d.mode==='groups'?diagScopeGroupAudiences(x,d.audienceGroupIds):c.audiences.map(a=>String(a.id));
 if(!audienceIds.length)return false;
 const bs=ids.includes('__transversal__')?c.behaviors:c.behaviors.filter(b=>ids.includes(String(b.id)));
 return bs.length>0&&bs.every(b=>b.scope!=='specific'||diagScopeIds(b.audienceIds).some(id=>audienceIds.includes(id)));
}
function diagScopeDecisionSignals(x){
 const output=[];
 for(const r of diagScopeFactorRows(x)){
  if(!['Barrera','Facilitador','Ambivalente'].includes(r.role))continue;
  const target=diagScopeNames(x,r.scopeV1),behavior=diagScopeBehaviorNames(x,r.behaviorIds),known=diagScopeUsable(x,r.scopeV1,r.behaviorIds);
  const suggestion=r.role==='Barrera'?'Revisar la barrera y contrastar qué intervención puede reducirla.':r.role==='Facilitador'?'Considerar aprovechar este facilitador y validar su contribución.':'Contrastar cómo cambia la interpretación según el contexto.';
  output.push({key:'factor:'+JSON.stringify([r.key,r.id]),source:'Diagnóstico',rank:r.role==='Barrera'?2:3,title:(r.role==='Barrera'?'Revisar barrera: ':r.role==='Facilitador'?'Aprovechar facilitador: ':'Contrastar factor: ')+r.factor,detail:r.dimension+' · '+target+' · '+behavior+'. '+(known?suggestion:'Completar el alcance antes de recomendar una intervención segmentada.'),target:'Diagnóstico',scopeV1:r.scopeV1,behaviorIds:r.behaviorIds,role:r.role,dimension:r.dimension});
 }
 for(const f of x.diagnosisFindings||[]){
  if(!f?.id||!['Barrera','Facilitador'].includes(f.role))continue;
  const scope=diagScopeNormalize(f.scopeV1),ids=diagScopeIds(f.behaviorIds),known=diagScopeUsable(x,scope,ids);
  output.push({key:'finding:'+String(f.id),source:'Diagnóstico',rank:f.role==='Barrera'?2:3,title:f.role==='Barrera'?'Revisar barrera registrada':'Revisar facilitador registrado',detail:(String(f.text||'').slice(0,500)||'Hallazgo por revisar.')+' · '+diagScopeNames(x,scope)+' · '+diagScopeBehaviorNames(x,ids)+'. '+(known?'Contrastar en ese alcance; la evidencia no demuestra causalidad.':'Completar el alcance antes de segmentar la intervención.'),target:'Diagnóstico',scopeV1:scope,behaviorIds:ids,role:f.role});
 }
 return output;
}
function diagScopeValidate(x,scope,behaviorIds){
 const d=diagScopeNormalize(scope),c=diagScopeCatalog(x),b=diagScopeIds(behaviorIds);
 const valid=(ids,rows)=>ids.length>0&&ids.every(id=>rows.some(r=>String(r.id)===id));
 if(d.mode==='audiences'&&!valid(d.audienceIds,c.audiences))throw Error('Selecciona una o más audiencias vigentes.');
 if(d.mode==='groups'&&!valid(d.audienceGroupIds,c.groups))throw Error('Selecciona uno o más grupos vigentes.');
 if(b.length&&!(b.length===1&&b[0]==='__transversal__')&&!valid(b,c.behaviors))throw Error('Revisa los comportamientos seleccionados.');
 return d;
}
let diagScopeFilter={},diagScopeProject=null,diagScopeEditor=null;
function diagScopeUI(x){
 const key=String(x._cloudId||x.id||'');
 if(diagScopeProject!==key){diagScopeProject=key;diagScopeFilter={};diagScopeEditor=null;}
 return diagScopeFilter;
}
function diagScopeSetFilter(k,v){
 const x=current();diagScopeUI(x);diagScopeFilter[k]=v;diagScopeEditor=null;diagSelectedFactorsExpanded=true;render();
}
function diagScopeClear(){diagScopeFilter={};diagScopeEditor=null;diagSelectedFactorsExpanded=true;render();}
function diagScopeFiltersHTML(x,filter=diagScopeUI(x)){
 const c=diagScopeCatalog(x),fields=[['behaviorId','Comportamiento',[['','Todos'],['__transversal__','Transversal'],['__unassigned__','Sin asignar'],...c.behaviors.map(b=>[String(b.id),b.name])]],['mode','Alcance',[['','Todos'],...DIAG_SCOPE_MODES]],['audienceId','Audiencia',[['','Todas'],...c.audiences.map(a=>[String(a.id),a.name])]],['groupId','Grupo',[['','Todos'],...c.groups.map(g=>[String(g.id),g.name+(g.audienceId?' · '+(c.audiences.find(a=>String(a.id)===String(g.audienceId))?.name||'Audiencia no disponible'):' · Interaudiencias')])]],['dimension','Dimensión',[['','Todas'],...Object.keys(DIAG_FACTORS).map(d=>[d,d])]],['role','Interpretación',[['','Todas'],...DIAG_SCOPE_ROLES.map(r=>[r,r])]]];
 return '<div class="diag-scope-filter"><div class="grid">'+fields.map(([k,label,rows])=>'<label>'+label+'<select onchange="diagScopeSetFilter(\''+k+'\',this.value)">'+rows.map(([id,name])=>'<option value="'+diagEsc(id)+'" '+(String(filter[k]||'')===id?'selected':'')+'>'+diagEsc(name)+'</option>').join('')+'</select></label>').join('')+'</div><button class="secondary" type="button" onclick="diagScopeClear()">Limpiar filtros</button></div>';
}
function diagScopeCheckboxes(rows,name,selected){
 return rows.length?'<div class="diag-linklist">'+rows.map(([id,label])=>'<label><input type="checkbox" name="'+name+'" value="'+diagEsc(id)+'" '+(selected.includes(id)?'checked':'')+' '+(name==='diagScopeBehavior'?'onchange="diagScopeBehaviorToggle(this)"':'')+'>'+diagEsc(label)+'</label>').join('')+'</div>':'<p class="diag-hint">No hay registros disponibles.</p>';
}
function diagScopeFields(x,raw,behaviorIds=null){
 const d=diagScopeNormalize(raw),c=diagScopeCatalog(x),b=diagScopeIds(behaviorIds);
 const groupRows=c.groups.map(g=>[String(g.id),g.name+(g.audienceId?' · '+(c.audiences.find(a=>String(a.id)===String(g.audienceId))?.name||'Audiencia no disponible'):' · Interaudiencias')]);
 const unavailable=(ids,rows)=>ids.filter(id=>!rows.some(r=>r[0]===id)).map(id=>[id,'Registro no disponible']);
 const audRows=c.audiences.map(a=>[String(a.id),a.name]),behRows=c.behaviors.map(v=>[String(v.id),v.name]);
 return '<div class="diag-scope-fields"><label>Alcance de audiencia<select name="diagScopeMode" onchange="diagScopeModeChanged(this)">'+DIAG_SCOPE_MODES.map(([id,label])=>'<option value="'+id+'" '+(d.mode===id?'selected':'')+'>'+label+'</option>').join('')+'</select></label>'+
 '<div data-diag-scope-mode="audiences" '+(d.mode!=='audiences'?'hidden':'')+'><strong>Audiencias</strong>'+diagScopeCheckboxes([...audRows,...unavailable(d.audienceIds,audRows)],'diagAudience',d.audienceIds)+'</div>'+
 '<div data-diag-scope-mode="groups" '+(d.mode!=='groups'?'hidden':'')+'><strong>Grupos</strong>'+diagScopeCheckboxes([...groupRows,...unavailable(d.audienceGroupIds,groupRows)],'diagGroup',d.audienceGroupIds)+'</div>'+
 (behaviorIds===null?'':'<details '+(b.length?'open':'')+'><summary>Comportamientos · '+diagEsc(diagScopeBehaviorNames(x,b))+'</summary>'+diagScopeCheckboxes([['__transversal__','Transversal'],...behRows,...unavailable(b.filter(id=>id!=='__transversal__'),behRows)],'diagScopeBehavior',b)+'</details>')+'</div>';
}
function diagScopeBehaviorToggle(el){if(!el.checked)return;const items=el.closest('.diag-scope-fields').querySelectorAll('[name="diagScopeBehavior"]');items.forEach(item=>{if(item!==el&&(el.value==='__transversal__'||item.value==='__transversal__'))item.checked=false;});}
function diagScopeModeChanged(el){el.closest('.diag-scope-fields').querySelectorAll('[data-diag-scope-mode]').forEach(d=>{d.hidden=d.dataset.diagScopeMode!==el.value;});}
function diagScopeRead(form){const checked=n=>Array.from(form.querySelectorAll('[name="'+n+'"]:checked')).map(el=>el.value);return diagScopeNormalize({mode:form.elements.diagScopeMode?.value,audienceIds:checked('diagAudience'),audienceGroupIds:checked('diagGroup')});}
function diagScopeEdit(key,id='new'){
 const x=current();diagScopeUI(x);if(!x.behaviorDiagnosis?.[key])return;diagScopeEditor={key,id};diagSelectedFactorsExpanded=true;render();
}
function diagScopeCancel(){diagScopeEditor=null;render();}
function diagScopeSaveRecord(x,key,record,assessmentId='new',getId=diagId){
 const f=x.behaviorDiagnosis?.[key];if(!f)throw Error('El factor ya no está disponible.');
 if(!DIAG_SCOPE_ROLES.includes(record.role))throw Error('Selecciona una interpretación válida.');
 const behaviorIds=diagScopeIds(record.behaviorIds);if(behaviorIds.includes('__transversal__')&&behaviorIds.length!==1)throw Error('Selecciona Transversal o comportamientos específicos, no ambos.');
 const scopeV1=diagScopeValidate(x,record.scopeV1,behaviorIds);
 if(scopeV1.mode==='unassigned'&&(assessmentId!=='legacy'||behaviorIds.length))throw Error('Selecciona el alcance de audiencia para añadir una interpretación.');
 const records=Array.isArray(f.scopeAssessmentsV1)?f.scopeAssessmentsV1:[];
 const previous=records.find(r=>String(r.id)===assessmentId);
 if(assessmentId!=='new'&&assessmentId!=='legacy'&&!previous)throw Error('La interpretación ya no está disponible.');
 const fingerprint=r=>JSON.stringify([diagScopeNormalize(r.scopeV1).mode,[...diagScopeNormalize(r.scopeV1).audienceIds].sort(),[...diagScopeNormalize(r.scopeV1).audienceGroupIds].sort(),diagScopeIds(r.behaviorIds).sort()]);
 const next={id:previous?.id||getId(),role:record.role,scopeV1,behaviorIds,updatedAt:new Date().toISOString()};
 if(records.some(r=>String(r.id)!==assessmentId&&fingerprint(r)===fingerprint(next)))throw Error('Ya existe una interpretación para ese mismo alcance. Edítala en lugar de duplicarla.');
 if(assessmentId==='legacy'){if(scopeV1.mode==='unassigned'){f.role=record.role;return null;}f.role='Por explorar';}
 f.scopeAssessmentsV1=[...records.filter(r=>String(r.id)!==assessmentId),next];return next;
}
function diagScopeSave(e){
 e.preventDefault();const x=current(),form=e.target;
 try{diagScopeSaveRecord(x,form.dataset.factor,{role:form.elements.role.value,scopeV1:diagScopeRead(form),behaviorIds:Array.from(form.querySelectorAll('[name="diagScopeBehavior"]:checked')).map(el=>el.value)},form.dataset.assessment);save();diagScopeEditor=null;diagSelectedFactorsExpanded=true;render();}
 catch(error){alert(error.message);}
}
function diagScopeRemove(key,id){const x=current(),f=x.behaviorDiagnosis?.[key];if(!f||!confirm('¿Eliminar esta interpretación del factor?'))return;f.scopeAssessmentsV1=(f.scopeAssessmentsV1||[]).filter(r=>String(r.id)!==String(id));diagScopeEditor=null;save();render();}
function diagScopeEditorHTML(x,key,f){
 if(diagScopeEditor?.key!==key)return '';
 const id=diagScopeEditor.id,r=id==='legacy'?{role:f.role,scopeV1:null,behaviorIds:[]}:diagScopeFactorRows(x).find(a=>a.key===key&&a.id===id)||{role:'Barrera',scopeV1:null,behaviorIds:[]};
 return '<form class="diag-scope-editor" data-factor="'+diagEsc(key)+'" data-assessment="'+diagEsc(id)+'" onsubmit="diagScopeSave(event)"><label>Interpretación<select name="role">'+DIAG_SCOPE_ROLES.map(role=>'<option '+(r.role===role?'selected':'')+'>'+role+'</option>').join('')+'</select></label>'+diagScopeFields(x,r.scopeV1,r.behaviorIds)+'<div class="flex"><button class="primary" type="submit">Guardar interpretación</button><button class="secondary" type="button" onclick="diagScopeCancel()">Cancelar</button></div></form>';
}
function diagScopeFactorHTML(x,key,f,rows){
 const filtered=rows.filter(r=>r.key===key);
 return '<div class="diag-matrix-factor"><div class="diag-matrix-factor-title"><b>'+diagEsc(f.factor)+'</b></div>'+
 filtered.map(r=>'<div class="diag-scope-row" data-role="'+diagEsc(r.role)+'"><strong>'+diagEsc(r.role)+'</strong><small>'+diagEsc(diagScopeNames(x,r.scopeV1))+' · '+diagEsc(diagScopeBehaviorNames(x,r.behaviorIds))+'</small><div class="flex"><button type="button" class="secondary" data-key="'+diagEsc(key)+'" data-id="'+diagEsc(r.id)+'" onclick="diagScopeEdit(this.dataset.key,this.dataset.id)">'+(r.id==='legacy'?'Clasificar / asignar alcance':'Editar')+'</button>'+(r.id==='legacy'?'':'<button type="button" class="secondary" data-key="'+diagEsc(key)+'" data-id="'+diagEsc(r.id)+'" onclick="diagScopeRemove(this.dataset.key,this.dataset.id)">Quitar</button>')+'</div></div>').join('')+
 '<button type="button" class="secondary" data-key="'+diagEsc(key)+'" onclick="diagScopeEdit(this.dataset.key)">＋ Interpretación por audiencia</button>'+diagScopeEditorHTML(x,key,f)+'</div>';
}
