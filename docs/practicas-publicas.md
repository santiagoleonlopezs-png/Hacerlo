# Prácticas por enlace
La pantalla de simulación permite elegir **Chat** o **Llamada por voz**. El enlace externo reproduce la modalidad elegida con la regla de inicio de sesión definida y presenta consentimiento antes de enviar texto al proveedor. El enlace guarda una copia independiente del escenario, las audiencias y comportamientos asociados, fecha de inicio/finalización, número de respuestas y evaluación formativa. El diseño decide acceso con cuenta de HACERLO (ID verificado) o sin sesión (código o nombre obligatorio, declarado). Se registra cada respuesta con el turno correspondiente y el resultado formativo; no se guarda audio. El historial de trabajo se limpia al finalizar o en intentos abandonados y las respuestas registradas se conservan para el responsable. Evitar datos confidenciales. No es evidencia directa de adopción ni evaluación laboral.

## Controles de seguridad
- Edge administrativa valida JWT con Auth, iniciativa mediante RLS y permiso can_edit_org; los resultados no se exponen a participantes.
- Capacidad aleatoria de 256 bits para el enlace, sesión con token distinto y hash, ticket del trabajador de un solo uso (140 segundos).
- Tablas con RLS y acceso exclusivo al service_role; sólo RPC de consumo de ticket disponible para anon, operación de elevación en esquema no expuesto y protegida por ticket.
- Cada enlace admite 1–50 intentos (25 por defecto) y expira tras 7 días. Cada sesión tiene 10 respuestas y hasta 15 solicitudes incluyendo reintentos, reservadas atómicamente con bloqueos. Modelo público exclusivamente openrouter/free; sujeto a disponibilidad del proveedor, sin fallback a modelo pagado.
- Guardado de resultados en servidor, no acepta evaluación propuesta por el visitante. Al cerrar enlace, no se admiten nuevas prácticas.
- La limpieza de intentos abandonados es oportunista; para producción configurar una tarea de mantenimiento periódica y política de retención/consentimiento.

## Despliegue y verificación
1. Revisar/aplicar SQL `supabase/schema/practice_links.sql` a través de una migración. Nunca dar acceso a tablas a anon/authenticated. Verificar que no haya tablas ni funciones preexistentes del mismo nombre. Ejecutar asesor de seguridad y pruebas negativas de RLS y ticket.
2. Desplegar motor Render existente con marcador `public_practice: ticket-v1`. Configuración actual del proveedor; no necesita nuevas credenciales ni cambios de plan. Verificar health.
3. Desplegar Edge `hacerlo-practice` con verify_jwt=false, porque realiza autorización propia por JWT/permiso en acciones administrativas y capacidad aleatoria para acciones públicas. No cambiar la verificación JWT de funciones existentes.
4. Publicar la rama en Pages. Probar un enlace de prueba controlado, un turno, evaluación y resultados; cerrar enlace y verificar rechazo, sin usar información real.


## Configuración explícita de roles (v4)
- Define roles de IA y participante, quién inicia, emoción inicial, intensidad 1–10, adaptación emocional y guion base. El motor genera un escenario editable con intención, límites, apertura y criterios ponderados (suman 100%).
- Tanto las prácticas locales como los enlaces respetan el turno inicial. El rol del personaje no cambia; la IA rechaza salidas con etiquetas de interlocutores y evalúa solo respuestas del participante al finalizar. Las emociones son simuladas, no mediciones de estados reales.
- Los enlaces antiguos mantienen apertura del personaje y pesos iguales cuando no hay configuración nueva. Los criterios sin evidencia se excluyen del promedio ponderado.
- Desplegar primero el motor de Render (rama main, health `adaptive_lab: practice-v4-roles`), luego aplicar la migración `20261228040500_practice_roles_starter.sql` conservando los permisos service_role, desplegar la función `hacerlo-practice` con su verify_jwt=false existente, y finalmente publicar la rama de Pages. No cambia la cuota de solicitudes ni el proveedor gratuito de las prácticas públicas.
