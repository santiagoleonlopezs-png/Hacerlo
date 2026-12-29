# P5B · WhatsApp Business de producción en el Centro de Activación

## Funcionalidad
Compartir → Destinatarios → Confirmación → **Enviar directamente o programar · WhatsApp**. El usuario selecciona celulares únicos registrados o manuales, revisa autorización, registra referencias de consentimientos explícitos (no datos sensibles), elige el enlace publicado de HACERLO, revisa la plantilla y confirma. La solicitud inmediata queda en cola; la programada no se procesa antes de la fecha. Se comprueba el estado en el mismo diálogo; se pueden cancelar pendientes y revocar autorizaciones (también si se pausa la conexión). Los envíos aceptados por Meta no se presentan como entregados. El webhook firmado registra enviado, entregado, leído, fallido y revocación por respuestas BAJA/STOP. Nunca se reenvía automáticamente una solicitud incierta.

No reutiliza el número ni el token de prueba, y conserva toda la distribución manual. La primera modalidad de producción distribuye **enlaces propios publicados** con una plantilla, no adjuntos ni texto libre. Para otro contenido se conserva Compartir manualmente. La cuenta remitente se liga a una única organización para no compartir credenciales entre fábricas. El límite operativo configurable es de 1 a 1000 mensajes por fábrica/día de programación y de 1000 destinatarios por operación; no se impone el antiguo límite de 40. Se reserva la cuota por día UTC en una transacción. El costo real depende de las condiciones de Meta; elegir presupuesto y límite antes de activar.

## Pasos de puesta en marcha (sin compartir secretos en chat)
1. Registrar un número de WhatsApp Business **de producción**, distinto del de prueba y perteneciente a la cuenta WABA de la organización. Confirmar permisos, perfil y estado de la cuenta y condiciones de facturación con Meta.
2. Crear una plantilla de texto con un nombre como `hacerlo_recurso_v1`, idioma `es_CO` (o el código exacto aprobado), único componente BODY y dos parámetros posicionales. Propuesta de cuerpo exacto, pendiente de aprobación de Meta:

   Tu organización te comparte un recurso de HACERLO: {{1}}. Accede aquí: {{2}}. Si no deseas recibir estas comunicaciones, responde BAJA.

   Los parámetros son título y URL. No usar botones o encabezados en esta primera versión. Meta determina la categoría y aprobación; HACERLO comprueba que la plantilla exacta esté APPROVED, no lo presupone.
3. Configurar los secretos en Supabase Edge Functions usando el dashboard, no el código ni el navegador de HACERLO:
   - WHATSAPP_PROD_ORG_ID: UUID de la fábrica que utilizará ese remitente.
   - WHATSAPP_PROD_PHONE_ID y WHATSAPP_PROD_WABA_ID: identificadores de producción.
   - WHATSAPP_PROD_ACCESS_TOKEN: token de usuario del sistema autorizado y de larga vigencia, con los permisos necesarios para mensajes y lectura de plantillas/números.
   - WHATSAPP_PROD_TEMPLATE y WHATSAPP_PROD_LANGUAGE: nombre e idioma aprobados.
   - WHATSAPP_PROD_DAILY_LIMIT: decisión explícita de cuota de la fábrica (1–1000).
   - WHATSAPP_PROD_WORKER_SECRET: secreto aleatorio exclusivo de al menos 32 caracteres; guardar el mismo valor en Supabase Vault bajo el nombre `hacerlo_whatsapp_worker_secret`. No utilizar service_role como token del trabajador.
   - WHATSAPP_PROD_APP_SECRET y WHATSAPP_PROD_WEBHOOK_VERIFY_TOKEN: secreto de aplicación Meta y token de verificación privado elegido por el operador.
   - WHATSAPP_PROD_ENABLED: configurar como `true` **solo después** de aprobación y revisión del presupuesto. Ausencia o false bloquea todo envío nuevo.
4. Aplicar la migración `20261228223000_whatsapp_distribution_queue.sql`, validar RLS y permisos exclusivos de service_role y desplegar `hacerlo-whatsapp-distribution` con sus dos archivos. `verify_jwt=false` es intencional: cada ruta verifica por separado JWT de usuario, secreto de trabajador o HMAC de Meta. Configurar webhook HTTPS en la URL de esta función y suscribir mensajes de la WABA. Verificar desafío y firma antes de activar envíos.
5. Habilitar las extensiones pg_cron y pg_net en el proyecto (actualmente no instaladas). Cuando los secretos y plantilla estén listos, usar el script de activación del trabajador a continuación; no se instala automáticamente ni se invoca Meta hasta que se confirme la conexión. El token de Vault es exclusivo de la ejecución de una cola ya autorizada.
6. Comprobar conexión desde Compartir. Debe verificar número, plantilla y heartbeat del trabajador. Registrar autorizaciones reales; no deducirlas del campo celular. Cualquier prueba de envío real requiere destinatario autorizado y confirmación de costo.
7. Para pausar, poner WHATSAPP_PROD_ENABLED=false y desprogramar el cron por nombre. Los pendientes se pueden cancelar en Seguimiento; no se envían automáticamente mientras la conexión permanezca deshabilitada. Los jobs con más de 24 horas de atraso o sin consentimiento o permiso vigente se cancelan, y los que quedan en proceso más de 5 minutos pasan a inciertos, sin reintento automático.

## Script de activación del trabajador (solo después de configurar)
El esquema no crea este trabajo. Ejecutar mediante administración del proyecto después de habilitar extensiones y guardar el secreto en Vault. El token se obtiene del Vault sin retornarlo ni imprimirlo. Nunca usar una clave principal.

```sql
select cron.schedule(
 'hacerlo-wa-distribution-worker',
 '* * * * *',
 $job$
 select net.http_post(
   url := 'https://mflakxgdkpuhemgslgsa.supabase.co/functions/v1/hacerlo-whatsapp-distribution',
   headers := jsonb_build_object('Content-Type','application/json','Authorization','Bearer '||s.decrypted_secret),
   body := '{"action":"worker"}'::jsonb,
   timeout_milliseconds := 25000
 )
 from vault.decrypted_secrets s
 where s.name='hacerlo_whatsapp_worker_secret'
   and length(s.decrypted_secret)>=32;
 $job$
);
```

Para detener la programación: `select cron.unschedule('hacerlo-wa-distribution-worker');`. No programar más de un trabajo con ese nombre. La comprobación de conexión no envía mensajes. La cola usa `for update skip locked`, claves únicas, libro de autorizaciones, reserva de cuota, corrección de estados y protección contra duplicaciones. La prueba de WhatsApp existente permanece separada.

## Validación
`tests/whatsapp_distribution_p5b.cjs` y `tests/distribucion_destinatarios_p4.cjs` prueban con identidades, eventos y números ficticios: configuración ausente, token expirado, plantilla no aprobada, tenant, consentimiento, programación, cancelación, webhook y prevención de reenvíos. Nunca llaman a Meta real. La instalación de la migración y la operación del cron deben validarse en Supabase cuando se autoricen. 
