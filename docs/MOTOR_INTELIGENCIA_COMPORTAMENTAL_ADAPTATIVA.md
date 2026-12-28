# Motor de inteligencia comportamental adaptativa — v1

Capa transversal por iniciativa de HACERLO, accesible desde Análisis → Inteligencia integrada y desde el panorama inicial. No agrega otro módulo al menú. La primera implementación es local, determinista y explicable; utiliza la persistencia app_state existente y la IA integrada ya disponible, sin proveedores nuevos ni migración de base.

| Paquete | Primera capacidad funcional |
|---|---|
| Memoria | Índice de comportamientos, audiencias, acciones, indicadores, mediciones, hallazgos y simulaciones. Asignación explícita de IDs faltantes. |
| Decisión | Lectura priorizada de vacíos de línea base, vencimientos, barreras, señales de activación, propuestas grafo/sistema, laboratorio e interpretación IA vigente. |
| Experimentación | Escenarios vinculados por los cuatro identificadores, hipótesis, dirección, valor esperado, unidad, definición y periodo. Contrastes numéricos, trazables, de una misma audiencia. |
| Adaptación | Recomendaciones recalculadas con observaciones compatibles, distinguiendo avances de retrocesos y evitando contar ventanas solapadas como repeticiones independientes. |

## Flujo
1. En Memoria, asignar identificadores faltantes si corresponde y corregir vínculos en el módulo de origen. Se respeta transversalidad y no se transforma una ausencia de vínculo en una asociación.
2. Consultar Decisión, que conserva el origen de cada señal. Las sugerencias no son órdenes ni desencadenan comunicaciones.
3. Crear experimento con comportamiento, audiencia, intervención e indicador compatibles. Los escenarios anteriores permanecen intactos y se pueden reutilizar como hipótesis previa confirmación de alcance.
4. Después de terminar el periodo, registrar línea base anterior al inicio, resultado observado durante el periodo, fuente verificable y aprendizaje. El botón Recuperar mediciones vinculadas exige que los registros existentes tengan los cuatro atributos compatibles (comportamiento, audiencia, indicador, unidad) y fuente y fecha; si no, se requiere entrada explícita.
5. El motor registra contraste declarado y muestra cambio, meta, resultado y experiencia acumulada. Compara descriptivamente experimentos con mismo comportamiento, audiencia, indicador, método, dirección y duración. 
6. Una recomendación exige supervisión humana. No se confunde observación con causalidad ni con salida de simulación. Los experimentos planificados luego del inicio se rotulan retrospectivos.

## Persistencia y compatibilidad
- Se amplían los arreglos existentes x.experiments y x.observations con version bia1. Los registros antiguos siguen visibles; no se sobrescriben ni se convierten automáticamente.
- IDs estables faltantes se asignan solo por acción explícita; los duplicados se reportan, no se reemplazan. Las referencias de diagnóstico por índices anteriores no se adivinan; al guardar un nuevo hallazgo o confirmar una edición se guardan también IDs estables de comportamiento, si están disponibles.
- No se transfieren nuevos datos a externos por ejecutar el motor. La interpretación IA voluntaria conserva la ruta de acceso previa y recibe los campos de alcance, unidad y periodo.
- El guardado usa el flujo existente con confirmación de Supabase; no se cambia la configuración multi-tenant.

## Límites y evolución
- No es todavía un motor predictivo entrenado ni un diseño experimental causal aleatorizado. Las prioridades son reglas explicables, no probabilidades.
- Una medición global no acredita resultados de una audiencia. Mediciones sin ámbito explícito no se importan como evidencia segmentada.
- La adaptación inicial utiliza contrastes de la misma intervención, audiencia, comportamiento e indicador, con la misma definición y dirección. El motor no generaliza entre organizaciones, no crea acciones ni modifica modelos científicos.
- Los contrastes se conservan como historial; futuras versiones podrán incluir correcciones auditadas, grupos de control, cálculo de incertidumbre y calibración causal.
- Falta validar los flujos con usuarios y datos reales tras autorización de publicación.

## Pruebas
`node tests/motor_adaptativo_v1.cjs` y `node tests/centro_senales_v1.cjs`, incluidas en el flujo CI de PR.
