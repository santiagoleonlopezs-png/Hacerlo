# HACERLO · Motor de inteligencia comportamental adaptativa: paquetes 5–8

## Integración
No se crea un módulo principal ni una base nueva. En Inteligencia integrada, los cuatro nuevos acordeones amplían Memoria, Decisión, Experimentación y Adaptación. El motor calcula en el navegador autenticado con la iniciativa activa; guarda versiones de modelos y pruebas controladas en behavioralLearningV1 dentro del app_state existente. No hay nuevos proveedores, dependencias externas, autoenvíos ni entrenamiento entre organizaciones. La interpretación IA solicitada manualmente puede consultar resúmenes de evaluación de modelos y pruebas, sin coeficientes ni registros individuales nuevos.

## Paquete 5 — Infraestructura de aprendizaje
- Construye el conjunto elegible desde contrastes bia1 prospectivos ya registrados; usa IDs de comportamiento, audiencia, intervención e indicador y la definición de la métrica.
- Exige línea base anterior al comienzo, medición dentro del periodo y fuente. Excluye retrospectivos, registros inválidos y ventanas solapadas de la misma audiencia/indicador/ámbito.
- Etiqueta 1 si el contraste alcanza la meta registrada en la dirección definida; 0 en otro caso. La etiqueta no es un indicador individual de adopción.
- Variables preintervención: línea base, diferencia hacia la meta y duración prevista. No se incorpora el resultado observado entre las variables explicativas, ni atributos personales sensibles.
- Se incluye k-means exploratorio de tres centroides para contextos, si hay suficientes registros y diversidad. No segmenta personas.

## Paquete 6 — Motor predictivo
- Regresión logística L2, estandarización ajustada exclusivamente al conjunto de entrenamiento.
- Corte temporal aproximado 70/30; excluye intervalos que atraviesan el corte. Umbral inicial de 24 entrenamiento y 12 validación con al menos 5/3 casos por clase respectivamente; no representa una garantía de validez estadística.
- Compara Brier, pérdida logarítmica y exactitud del modelo con la referencia constante de tasa histórica. Se conserva versión, fecha, ámbito, características, coeficientes, huella de los registros y evaluación. Máximo de 20 versiones recientes por iniciativa.
- El motor permanece en modo de evaluación incluso si supera la referencia; no hay decisiones operativas basadas en probabilidades. La estimación prospectiva se bloquea si el contexto queda fuera del rango entrenado, cambió la fuente, o el modelo no superó la referencia.
- Monitorea resultados nuevos fuera del periodo evaluado; exige 12 casos nuevos y ambas clases antes de comparar desempeño. La recalibración se hace mediante un nuevo entrenamiento explícito, no automático.
- La demostración de 100 casos sintéticos es determinista, aislada, no persiste como observaciones ni crea modelos reales.
- En esta primera implementación se predice alcanzar la meta agregada del indicador, no la adopción de una persona. Random Forest, boosting y otros modelos quedan para posteriores comparaciones.

## Paquete 7 — Motor causal
- Crea ensayos prospectivos con intervención, comparador, hipótesis, métrica fija, dirección y periodo; requiere de 8 a 16 audiencias (al menos cuatro por brazo), declaración de independencia y rechaza solapamientos de membresía conocidos.
- Asigna al azar con generador criptográfico, conserva la asignación inicial y bloquea ensayos superpuestos con el mismo indicador, comportamiento y audiencias.
- No distribuye acciones ni controla su ejecución: el usuario debe aplicar el protocolo, verificar fuentes y registrar desviaciones. Registra línea base anterior a la asignación y resultado en el periodo; bloquea duplicados y análisis incompleto.
- Estima diferencia de cambios medios a favor de la dirección planificada, con el mismo peso por audiencia, y prueba exacta bilateral de aleatorización por permutación. No trata personas de un mismo grupo como observaciones independientes. Validez condicionada al diseño, cumplimiento, independencia, medición y ausencia de pérdidas; p no es probabilidad de causalidad.
- No es todavía una plataforma de ensayos clínicos, diseños factoriales, métodos de diferencias en diferencias o inferencia causal observacional general. No ofrece intervalos de confianza calibrados de efecto; muestra el efecto y prueba de aleatorización. Para diseños grandes se necesitan más métodos y validación.

## Paquete 8 — Optimización adaptativa
- Posterior beta-binomial con prior Beta(1,1) por intervención y estrato comparable (misma audiencia, indicador, comportamiento, definición, dirección, meta y duración). Recalcula al abrir la iniciativa.
- Las metas alcanzadas se contabilizan una vez por contraste prospectivo compatible. Los resultados son descriptivos y no se interpretan como efecto causal. La priorización es supervisada y exploratoria; compara alternativas solo si ambas tienen al menos tres registros y los posteriores difieren.
- Las pruebas controladas completas generan señales para revisar su efecto, p y desviaciones, visibles en Decisión. No se ejecuta automáticamente una política ni se atribuyen diferencias a la intervención cuando el diseño no lo sustenta.
- No se implementó un bandit contextual que asigne personas o acciones de manera automática. Los modelos de decisión deberán validarse antes de promoverse a operación.

## Pruebas
`node tests/aprendizaje_adaptativo_v1.cjs`, `node tests/motor_adaptativo_v1.cjs`, `node tests/centro_senales_v1.cjs`. La suite incluye prueba de entrenamiento real sobre fixtures sintéticos, aislamiento de demostración, validación temporal, versiones, bloqueo por ámbito y rango, persistencia JSON, agrupación, asignación fija y prueba exacta, datos incompletos, exclusión de audiencias solapadas y señales en Decisión.
