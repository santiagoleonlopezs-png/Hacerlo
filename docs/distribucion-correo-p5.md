# Paquete 5A · Envío directo y programado de correo

## Uso
El diálogo común de Compartir conserva los pasos Mensaje, Destinatarios y Confirmación, y todas las opciones manuales de WhatsApp, Outlook, Gmail, Teams, descarga y archivo nativo. En Confirmación, el usuario puede desplegar **Enviar directamente o programar · Correo**, elegir ahora o una fecha local, revisar el total y autorizar explícitamente el envío. Se envía un correo privado por persona, sin exponer las otras direcciones. La programación se realiza en Resend (entre 10 minutos y 30 días; no necesita dejar abierta la aplicación después de recibir la confirmación del proveedor). Para archivos, se conserva la descarga; se debe publicar un enlace de HACERLO antes de enviar directamente.

La función `hacerlo-activation-email` verifica sesión, iniciativa, permisos de edición, contenido, destinatarios y consentimiento. Para distribuir se usa `kind=distribucion`, no se vincula a una intervención de comunicación falsa. Una huella de confirmación vincula el mensaje, fecha y lista exacta a la revisión del servidor. Los registros de seguimiento usan `activation_sends` y `activation_email_items` existentes, sin persistir la lista cruda de direcciones. Los envíos grandes reutilizan los lotes, las claves de idempotencia y la continuación existentes. El historial distingue aceptación, programación, parcial, rechazo y entrega cuando el proveedor lo confirma.

La cuota de protección existente (20 correos externos al directorio por usuario y día UTC) se mantiene y se aplica también al ingreso múltiple. La migración reserva de forma atómica los intentos externos, incluso si hay solicitudes simultáneas o fallidas. Los contactos registrados no tienen un límite fijo de 40; aplican las cuotas del proveedor. No se modifican la configuración ni los precios del proveedor.

## Despliegue controlado
1. Revisar/aplicar `supabase/migrations/20261228211500_activation_distribution_email.sql` en HACERLO, verificar constraints, políticas, función y trigger. No activar en producción sin aprobación.
2. Desplegar `supabase/functions/hacerlo-activation-email/index.ts` con la configuración de JWT existente. El secreto de Resend permanece en Vault; no se lee en el navegador. Verificar solicitud anónima rechazada y revisión autorizada sin envío. No enviar correos reales durante las pruebas.
3. Integrar y publicar el frontend; validar que la opción manual y los enlaces publicados sigan operativos. El frontend no habilita el envío si el servidor no devuelve la confirmación y la conexión configurada.
4. Un envío controlado real requiere destinatario y autorización explícita de quien opera HACERLO; no forma parte de las pruebas automáticas.

## WhatsApp — Paquete 5B pendiente
El número de prueba sigue estando restringido y no se reutiliza para distribución masiva. Para envíos directos y programados se necesita una cuenta de WhatsApp Business de producción con número registrado, token válido y permisos, plantillas aprobadas para iniciar conversaciones, consentimiento de los destinatarios y una cola confiable de programación con estados/prevención de duplicados. No se activa ninguna API paga ni se simula que un mensaje fue entregado. Esta versión conserva la opción WhatsApp manual y la prueba existente.
