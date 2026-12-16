# Laboratorio adaptativo — piloto v1

Entrada: HACERLO → Implementación → Laboratorio → Simulaciones personalizadas.
Los juegos del dominio laboratorio.hacerlofc.com permanecen independientes.

1. Seleccionar comportamiento objetivo, audiencia y dificultad.
2. Autorizar el uso de un resumen metodológico sin datos personales/confidenciales; la IA propone personaje ficticio, situación, apertura, criterios observables y técnicas conductuales BCT.
3. Editar y guardar en `initiative.app_state.adaptiveLabV1` (máximo 15 escenarios por iniciativa). Practicar por chat o con dictado y reproducción de voz del navegador.
4. Finalizar desde una respuesta, máximo 10 respuestas; evaluación formativa por criterio 0–4 con cita literal de la intervención del participante, mostrando los no observados sin puntaje. El resultado global usa solo criterios observados e indica cobertura.

No se publican enlaces externos ni se sincronizan conversaciones con otros laboratorios. Los escenarios guardados quedan en la iniciativa; conversaciones y evaluaciones viven en la memoria de la pantalla, no en app_state. Las solicitudes de texto se envían al proveedor de IA; la voz depende del navegador, que puede usar un servicio externo. HACERLO no almacena audio. No usar datos personales, salud, información confidencial ni evaluación laboral automatizada. El puntaje no representa adopción real, competencia profesional ni evidencia causal.

## Servicios
- Render: POST /api/ai/adaptive-lab. Supabase Auth, lectura con RLS, generación exige can_edit_org; límite piloto 35 solicitudes/hora por usuario. El proveedor OpenRouter existente se reutiliza (HACERLO_LAB_MODEL opcional; por defecto openrouter/free).
- Supabase: la pasarela existente añade adaptive_lab, conserva JWT y rutas anteriores. Sin nuevas tablas.
- UI: módulo independiente, panel desplegable. Voz por turnos, no voz simultánea ni telefonía; ambas requieren integración aparte, revisión de costos y consentimiento. Chat como alternativa.

## Pruebas
- node tests/laboratorio_adaptativo_v1.cjs
- node tests/laboratorio_acceso_v2.cjs
- node tests/laboratorio_resultados_v1.cjs
- PYTHONPATH=backend python -m unittest discover -s backend/tests -p 'test_adaptive_lab*.py' -v (API simulada, requiere dependencias backend y cliente HTTP).
