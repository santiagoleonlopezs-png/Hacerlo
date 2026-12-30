/* Integración por acceso: el Laboratorio conserva dominio, sesiones y datos propios. */
const HACERLO_LABORATORIO_URL='https://laboratorio.hacerlofc.com/';
function renderLearningLabTile(){
 return `<section class="panel hcx-lab-tile" aria-labelledby="hcx-lab-tile-title">
  <div class="hcx-lab-tile-mark" aria-hidden="true">${typeof hcxModuleIcon==='function'?hcxModuleIcon('Arena de práctica'):'◌'}</div>
  <div class="hcx-lab-tile-copy"><span class="hcx-lab-kicker">IMPLEMENTACIÓN · APRENDER HACIENDO</span>
  <h2 id="hcx-lab-tile-title">Arena de práctica</h2>
  <p>Simuladores, juegos y experiencias para ensayar decisiones y explorar sus consecuencias.</p></div>
  <button class="secondary" type="button" onclick="go('Laboratorio')" aria-label="Explorar el acceso a la Arena de práctica">Explorar arena ↗</button>
 </section>`;
}
function renderLearningLabPage(){
 return `<section class="hcx-hero hcx-lab-hero hcx-module-heading" aria-labelledby="hcx-lab-title">
 ${typeof hcxModuleMark==='function'?hcxModuleMark('Arena de práctica'):''}<div class="hcx-hero-copy"><span class="hcx-eyebrow">RDAIM · IMPLEMENTACIÓN</span>
  <h1 id="hcx-lab-title">Arena de práctica</h1>
  <p>Experimenta y explora las consecuencias de tus decisiones.</p>
  <div class="hcx-lab-actions">
   <a class="hcx-lab-open" href="${HACERLO_LABORATORIO_URL}" target="_blank" rel="noopener noreferrer" aria-label="Abrir Arena de práctica en una nueva pestaña">Abrir arena <span aria-hidden="true">↗</span></a>
   <span class="hcx-lab-hint">Se abre en una nueva pestaña</span>
  </div>
 </div>
 </section>${labLinkedActionsPanel(typeof current==='function'?current():null)}${learningLabRecommendationsSection(typeof current==='function'?current():null)}${labBridgeImportPanel(typeof current==='function'?current():null)}<div class="hcx-lab-note"><strong>Dos plataformas, un ecosistema.</strong> La Arena de práctica funciona de forma independiente de HACERLO. Sus salas, respuestas personales y sesiones permanecen en la Arena de práctica. Puedes importar únicamente consolidados autorizados a HACERLO; no se sincronizan respuestas individuales ni se comparten credenciales.</div>`;
}
