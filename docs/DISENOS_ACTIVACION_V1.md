# Diseño comunicacional, diseño del aprendizaje y vistas filtradas de Intervenciones

## Orden de Diseño
1. Gestión de audiencias
2. Diseño de comportamientos
3. Diseño comunicacional
4. Diseño del aprendizaje

Los dos diseños se guardan por iniciativa: communicationDesignV1 y learningDesignV1.
Cada diseño selecciona una audiencia y únicamente comportamientos aplicables (alcance general o audiencia específica). Aprendizaje sugiere la última relación válida de comunicación cuando existe. Se pueden registrar múltiples diseños. Una vez hay acciones vinculadas, conserva sus vínculos y crea un nuevo diseño para otros objetivos.

## Acciones: una fuente de verdad
Los botones Agregar al plan de cambio crean registros en initiative.actions, con ID, dimensión, origen, designOrigin, audienceIds y behaviorIds. Las fichas del diseño leen esas mismas acciones; no hay copia de cronograma ni doble registro. Comunicado: Entendimiento por defecto, seleccionable; se crea un borrador de activación independiente con audiencia y mensaje, nunca se envía ni programa automáticamente. Actividad de aprendizaje: Aprendizaje (dimensión existente para conocimiento), tema del diseño, método opcional y criterio de medición. Los cambios posteriores en el diseño no alteran retroactivamente borradores o acciones ya creadas. No hay cambios de esquema.

## IA
POST /api/ai/communication-design en Render, destino communication_design en la pasarela de Supabase. Auth y RLS verifican la iniciativa; can_edit_org exige permiso de edición. Solo se envía tema, grupo, comportamiento, criterio y mecanismo elegido, sin registros individuales. Propuestas editables, no diagnóstico de sesgos ni envío. Evitar presión, pérdida exagerada y normas sociales inventadas. Límite piloto 12 solicitudes por hora.

## Intervenciones
Filtros combinables de audiencia, comportamiento y dimensión (también sin vincular) afectan Kanban, Gantt, calendario y vista agrupada de la iniciativa. La vista agrupada permite elegir dimensión, audiencia o comportamiento. Una acción puede aparecer en varias columnas; el total siempre es de acciones únicas. Los índices originales se mantienen al editar y abrir. Las vistas generales de Inicio no se filtran.

## Verificación
- node tests/disenos_activacion_v1.cjs
- node tests/acciones_tiempo_v1.cjs
- node tests/implementation_v2_edit.cjs
- PYTHONPATH=backend python -m unittest discover -s backend/tests -p 'test_communication_design*.py' -v (API simulada)
