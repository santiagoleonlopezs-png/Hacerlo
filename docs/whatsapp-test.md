# Prueba WhatsApp Business API en HACERLO

En Meta, crea una cuenta y un número de prueba, verifica un celular destinatario y envía el mensaje inicial. Responde desde el celular para abrir la ventana de conversación. El número de envío está fijado en el servidor al Phone Number ID de prueba 1515794274952098. No utiliza remitentes de producción, plantillas ni envíos automáticos. No se comparten archivos binarios.

En el panel de Supabase > Edge Functions > Secrets añade:
- WHATSAPP_TEST_ACCESS_TOKEN: token nuevo de Meta (si expiró, renovar; si quedó expuesto, revocar el anterior).
- WHATSAPP_TEST_RECIPIENT: un único celular verificado por Meta, en formato internacional, solo dígitos (ej. 573001234567).
- WHATSAPP_TEST_OPERATOR_EMAIL: correo verificado de inicio de sesión de la persona autorizada en HACERLO.

No guardar credenciales en Git, frontend, capturas ni chats. No reutilizar tokens expuestos. La función comprueba en el servidor la identidad autenticada, el correo verificado, los permisos de edición de la iniciativa y el destinatario exacto. El servidor devuelve únicamente si Meta aceptó el envío; esto no acredita entrega, lectura ni adopción.

Para probar: Centro de activación > contenido o ruta publicada > Compartir > ingresar celular verificado > confirmar permiso > WhatsApp Business API · prueba > enviar. Revisar la recepción desde el celular. Cuando expire la ventana de conversación, responder otra vez desde el celular. No activar producción ni campañas sin revisar consentimiento, plantillas, permisos, costos y aislamiento por organización.

Desactivar la prueba eliminando WHATSAPP_TEST_ACCESS_TOKEN o WHATSAPP_TEST_OPERATOR_EMAIL de los secretos de la función.
