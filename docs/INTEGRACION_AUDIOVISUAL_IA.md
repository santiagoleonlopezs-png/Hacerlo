# Producción audiovisual IA — activación opcional

El Estudio de contenidos conserva las voces del dispositivo, importación/grabación de voz,
avatares locales y exportación en el navegador. Las integraciones están **deshabilitadas
por defecto**. Los conectores no necesitan contratarse para publicar el código.

## Activación por empresa (piloto)

En el servicio existente `hacerlo-engine` de Render, configurar exclusivamente como
variables de entorno privadas; no guardar claves en GitHub ni en el navegador:

- `MEDIA_AI_ALLOWED_ORGS`: UUID de cada organización que autorizó el piloto, separados por coma. Vacío bloquea ambas capacidades.
- `AZURE_SPEECH_REGION`: región del recurso Azure Speech, p. ej. `eastus`.
- `AZURE_SPEECH_KEY`: clave del recurso Speech (preferiblemente F0 durante el piloto).
- `HEYGEN_API_KEY`: clave de la cuenta pagadora de HeyGen, solo cuando se autorice.
- `MEDIA_JOB_SECRET`: secreto aleatorio de al menos 32 caracteres; conserva el mismo valor para poder recuperar solicitudes previas.

Configurar únicamente Azure y la organización si se quiere iniciar con voz. HeyGen queda desactivado.
Nunca enviar secretos por el chat ni ponerlos en index.html. Configurar límites de uso/facturación
en la cuenta de cada proveedor antes de activar. Los límites del piloto en memoria (15.000
caracteres por empresa/día y 3 generaciones de avatar por empresa/día, máximo de 120 s por
avatar) se reinician al reiniciar el proceso; **no son un control durable de facturación**.

## Flujo gratuito (externo)

En Avatar o presentador → Avatar hablando · Importar video, abrir HeyGen,
copiar el guion y generar el clip en el proveedor bajo los límites de su plan gratuito.
Importar el MP4/WebM de hasta 20 MB mediante **Importar avatar con voz**.
Se selecciona automáticamente el audio original del clip; la sincronización existente
se conserva. El flujo manual de HACERLO no utiliza créditos de la API. El proveedor
puede aplicar marcas de agua, cuotas y reglas de uso, y no se deben enviar guiones
confidenciales ni datos personales sin autorización.

## Flujo vía API

Implementación → Centro de Activación → Aprendizaje → Estudio de contenidos → Video.
En Locución, abrir **Voz neuronal IA · Colombia** y comprobar conexión.
Salomé y Gonzalo producen WAV PCM 24 kHz. El audio se incorpora a la biblioteca privada
existente, como la voz humana. El texto enviado está limitado a 2.200 caracteres.
El podcast conserva la lectura local y no exporta MP3 desde texto aún.

En Avatar o presentador, abrir **Avatar con movimiento labial IA**. Requiere PNG/JPG de
un personaje ficticio, propio o autorizado, y una locución WAV PCM de hasta 2 minutos.
El motor descarga únicamente archivos privados permitidos por RLS de la empresa
y envía sus bytes al proveedor tras confirmación. No crea enlaces públicos de la biblioteca.
HeyGen Avatar 6 Turbo genera el video con el audio suministrado. La tarifa de referencia
consultada es US$3/min (1080p); puede cambiar. No se activa automáticamente.
Consultar estado manualmente, guardar el recurso para recuperar la solicitud firmada (7 días,
mismo usuario e iniciativa), e incorporar el MP4 terminado si pesa hasta 20 MB.
Si el resultado utiliza un dominio no permitido por seguridad o supera el límite, descargarlo
desde el panel del proveedor e importarlo manualmente. Desvincular no cancela ni devuelve cargos.
Los archivos pueden conservarse también en el proveedor según sus términos y políticas;
eliminar copias allí desde la cuenta cuando corresponda. Las imágenes y audios originales
se mantienen en la biblioteca privada.

## Validación antes de habilitar un cliente real

- Probar con una empresa de prueba, recurso F0 y guion sin datos de usuarios.
- Comprobar el precio y consumo real de un avatar breve en la cuenta de HeyGen.
- Verificar reproducción, permisos de edición, acceso a almacenamiento, recuperación de solicitud
  y tamaño/dominio del MP4 real.
- Configurar presupuesto durable por organización, registro de consumo y límites por proveedor
  antes de una salida productiva multiempresa. No habilitar empresas sin acuerdo de tratamiento
  de datos, consentimiento para imagen y voz, y presupuesto autorizado.

Referencias:
- https://learn.microsoft.com/azure/ai-services/speech-service/rest-text-to-speech
- https://azure.microsoft.com/pricing/details/speech/
- https://www.heygen.com/docs/reference/create-avatar-6-video
- https://www.heygen.com/docs/reference/upload-asset
- https://www.heygen.com/docs/reference/get-heygen-video
- https://help.heygen.com/en/articles/10060327-heygen-api-pricing-credits-explained
