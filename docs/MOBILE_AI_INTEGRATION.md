# IA para el catálogo Seller

## Moderación textual con Bedrock Guardrails

Contrato verificado en la [guía backend §4.9](https://github.com/utttgo-2026/utttgo-backend/blob/main/docs/guia-integracion-movil.md#49-moderaci%C3%B3n-de-texto-amazon-bedrock-guardrails), PR #103 (`023efad`), y OpenAPI de producción:

| Operación | Campos revisados |
| --- | --- |
| `POST /api/v1/products` | `name`, `description`, `ingredients[i]` |
| `PATCH /api/v1/products/{productId}` | Esos mismos campos, solo si se envían |
| `POST /api/v1/products/generate-description` | Entrada: `name`, `ingredients[i]`; salida: `generatedDescription`. Un `200` devuelve `suggestedDescription`, `model`, `generatedAt` |
| `POST /api/v1/sellers/activation-requests` / `PATCH /api/v1/sellers/me` | `storeName`, `description`; el teléfono no se modera |

`422 CONTENT_MODERATION_REJECTED` usa `rejectedFields[]` para mostrar mensajes del servidor bajo las entradas afectadas. Los ingredientes se editan por separado y mantienen el orden del arreglo enviado. Una respuesta anterior a un cambio de ingredientes no puede marcar una fila nueva. Los campos desconocidos se cubren con el mensaje general. Un rechazo de `generatedDescription` no deja usar la sugerencia. `422 IMAGE_NOT_APPROVED` conserva el tratamiento de Media. `503 TEXT_MODERATION_UNAVAILABLE` confirma que no se guardó contenido: se conservan el formulario y la foto para un reintento manual. Sigue separado de `503 AI_DESCRIPTION_UNAVAILABLE`. Las trazas `[text-moderation-http]` incluyen estado, código y correlación cuando llega; no imprimen texto enviado ni credenciales.

### Prueba en Android con Seller activo

Development Build del emulador `emulator-5560` con Metro 8093. Se usó únicamente la generación, que no guarda el alimento.

| Caso (9 de diciembre de 2026, UTC) | Resultado | Evidencia |
| --- | --- | --- |
| `Tacos de lengua`, 18:39:53 | `200`, 1 755 ms; DTO de éxito validado | `[bedrock-http]` |
| Variante con separadores en el nombre, 18:40:42 | `422 CONTENT_MODERATION_REJECTED`; mensaje debajo del nombre | `req-zqzymsmbqeylgvfhgjgchscnhqhakcad` · `.expo/static-tmp/guardrails-nombre.png` |
| `Queso` y variante con números en el segundo ingrediente, 18:42:53 | `422 CONTENT_MODERATION_REJECTED`; mensaje en **Ingrediente 2**; la descripción original se conservó | `req-gzsazdedycsmfnnexwdindcklyactvdl` · `.expo/static-tmp/guardrails-ingrediente.png` |
| Corrección del segundo ingrediente a `Chile`, 18:43:25 | `200`, 2 040 ms; sugerencia editable | `.expo/static-tmp/guardrails-permitido.png` |

Verificación local: **1,103 pruebas en 81 suites**, TypeScript sin errores, ESLint de `src` con 0 errores y 21 advertencias existentes, y `git diff --check` limpio. Queda por validar en producción el rechazo al publicar/editar, el alta y la edición de un establecimiento con recursos de prueba autorizados. Una nueva comprobación real de subida requiere autorización porque crea un asset; las regresiones locales cubren conservar la foto aprobada durante `422` y `503`. La indisponibilidad de Guardrails y el rechazo de salida se prueban con fixtures, no se provocaron en AWS.

### Revalidación de generación antes de la APK final

En Android, con el borrador de tacos y los ingredientes `Queso` y `Chile`, se verificaron los siguientes intentos sin guardar:

| Tono / acción | Hora UTC | HTTP | Duración |
| --- | --- | --- | --- |
| Amigable tras corregir el ingrediente | 18:43:25 | `200` | 2 040 ms |
| Neutral | 18:52:09 | `200` | 2 403 ms |
| Regenerar en Neutral | 18:52:39 | `200` | 2 216 ms |
| Conciso después de descartar la sugerencia anterior | 18:53:28 | `200` | 1 850 ms |

Extractos de las sugerencias observadas en pantalla: Amigable, «¡No te pierdas nuestros deliciosos tacos de pastor con piña!»; Neutral, «Tacos de pastor con piña: una explosión de sabores»; Conciso, «Tacos de pastor con piña, un clásico irresistible». La sugerencia Conciso se editó y **Usar descripción** transfirió el texto editado al campo del borrador. Capturas locales: `.expo/static-tmp/guardrails-permitido.png`, `.expo/static-tmp/guardrails-neutral.png`, `.expo/static-tmp/guardrails-conciso.png` y `.expo/static-tmp/guardrails-aplicado.png`. Estas trazas validaron el DTO, pero no conservaron el valor exacto de `model` ni un correlationId para los éxitos. La guía backend reporta `us.amazon.nova-lite-v1:0`; los identificadores de los rechazos están en la tabla anterior.

Controles repetidos: **1,103 pruebas aprobadas en 81 suites**, TypeScript sin errores, ESLint de `src` con 0 errores y 21 advertencias existentes, y `git diff --check` limpio. Para la prueba persistente falta identificar el Seller, el establecimiento, el producto y la imagen autorizados, y acordar si el único producto será nuevo o existente. Para probar rechazos de guardado reales se requiere un entorno aislado o un mecanismo que garantice que la escritura no se publique. En esta sesión no se creó un asset, ni se guardaron ni restauraron registros.

### Preparación de la prueba conjunta

El emulador mostró una sesión Seller activa para **Tacos el wero**; queda pendiente la confirmación de que es la cuenta autorizada. `GET /api/v1/categories` respondió `200` y devolvió **Comida Preparada**, categoría elegida para el nuevo alimento `Tacos de pastor — Prueba QA`. MediaStore no mostró imágenes indexadas en el emulador; falta importar o seleccionar la foto autorizada. Aún no se creó ningún producto ni asset ni se modificó el establecimiento. La prueba de rechazo durante un guardado queda pendiente mientras no exista un entorno aislado o una garantía de que el contenido no se publique.

## Validación Nova Lite y APK v5

Backend reportó que resolvió el `503 AI_DESCRIPTION_UNAVAILABLE` al migrar de Claude Haiku 4.5 a Amazon Nova Lite (`us.amazon.nova-lite-v1:0`, región `us-east-2`). El contrato HTTP no cambió y el cliente acepta el identificador de modelo que devuelve la API, sin fijar un modelo específico. El historial de `503` de abajo corresponde a las pruebas anteriores a esta migración; no se identificó la excepción interna exacta del proveedor.

| Tono | 9 de diciembre de 2026, UTC | Resultado | Duración |
| --- | --- | --- | --- |
| Amigable | 03:57:21.363 | HTTP 200 válido | 1424 ms |
| Neutral | 03:57:31.558 | HTTP 200 válido | 2516 ms |
| Conciso | 04:04:43.919 | HTTP 200 válido | 815 ms |

Conciso mostró: «Tacos de pastor: carne al pastor, piña, cebolla y cilantro. Una explosión de sabores en cada bocado.» Captura local: `.expo/static-tmp/nova-conciso.png`. Los diagnósticos no registran el contenido de las sugerencias ni los valores de `model` y `generatedAt`; esos campos pasaron la validación, pero sus valores exactos no se conservaron. Los textos de Amigable y Neutral tampoco quedaron en la captura.

En la misma sesión Android, Media devolvió `201` en `upload-url` (448 ms), `200` al subir a S3 (2094 ms) y `200 Approved` en `complete` (812 ms); la consulta de estado confirmó `Approved` (426 ms). No se probó rechazo real. TypeScript y ESLint pasaron (21 advertencias existentes), y Jest reportó 1083 pruebas aprobadas en 78 suites.

`assembleRelease` terminó correctamente. APK autónoma: `android/app/build/outputs/apk/release/app-release.apk`, paquete `mx.edu.utt.uttgo`, `versionName 1.0.0`, `versionCode 5`, `arm64-v8a`, 51 032 262 bytes, SHA-256 `CEFEBF996F83F94E444AF92133673AF2D0F66800230D67CC3B638AC898B49B42`. Se verificó que el APK instalado en el teléfono coincide con el archivo, que Firebase inició y que el formulario mostró el asistente. El tester reportó una sugerencia en el teléfono; la captura independiente de esa sugerencia y la prueba real de edición quedaron pendientes.

Rama móvil `feature/mobile-ai-integration`, base `5ca601f`. [Guía backend 1.9, §§4.7–4.8](https://github.com/utttgo-2026/utttgo-backend/blob/b78cfc63de12bd346584c623f98fba92fe49cf6d/docs/guia-integracion-movil.md) y [PR #99](https://github.com/utttgo-2026/utttgo-backend/pull/99), integrado en `main` en `b78cfc6`. El CD de ese SHA reportó éxito; el OpenAPI de producción respondió 200 y publica las rutas. Estos datos no demuestran por sí solos una invocación real de Bedrock/Rekognition.

## Continuar esta entrega desde otra laptop

Si ya clonaste el repositorio privado, ejecuta `git fetch origin` y `git switch --track origin/feature/mobile-ai-integration` (o `git switch feature/mobile-ai-integration` si ya tienes la rama local). En una clonación nueva usa `git clone --branch feature/mobile-ai-integration https://github.com/JakZamora/uttt-go-movil-entrega.git`. Instala con `npm ci` y configura `.env` y Firebase siguiendo [PLAY_STORE.md](PLAY_STORE.md). En Android Studio usa el proyecto nativo `android/` y una Development Build. Inicia `npx expo start --dev-client --localhost`; si usas USB o emulador, ejecuta `adb -s SERIAL reverse tcp:8081 tcp:8081`. Para Media en Metro usa `EXPO_PUBLIC_MEDIA_REAL=controlled` y deja vacío el modo demo.

**Punto pendiente: Bedrock devuelve 503.** El intento real de Expo del 8 de diciembre de 2026 a las `22:32:59.582 UTC`, tono `neutral`, terminó en `619 ms` con `503 AI_DESCRIPTION_UNAVAILABLE`, antes del timeout cliente de `12000 ms`. La captura no dio un `correlationId` utilizable. Esto descarta el timeout móvil en ese intento, no identifica la dependencia que falló en servidor. Pide al equipo backend correlacionar por ruta y hora, y comprobar el resultado de Bedrock, el acceso al perfil cross-region y el paso de cuota/autorización. No se observó una sugerencia de AWS exitosa en esta prueba.

Para aislar Expo, ejecuta `& .\scripts\test-bedrock-direct.ps1` desde PowerShell, introduce en el prompt oculto el access token de una sesión Seller de prueba autorizada y usa las mismas entradas y tono del formulario. El script comprueba `/auth/me` y `/sellers/me` y ejecuta un solo POST. Conserva HTTP, duración, código y correlación si está disponible; si responde `200`, verifica `suggestedDescription`, `model` y `generatedAt`. No compartas el token ni las cabeceras. El intento independiente queda pendiente hasta disponer de esa sesión.

### Revalidación del asistente (9 de diciembre de 2026 UTC)

La pantalla de creación cargó **Asistente de escritura con IA**, con Amigable como tono inicial. La captura de Android está guardada localmente en `.expo/static-tmp/uttgo-bedrock-final.png`. Los intentos reales devolvieron `503 AI_DESCRIPTION_UNAVAILABLE`: Amigable a las `00:39:53.745 UTC` (609 ms) y `00:40:15.765 UTC` (677 ms); Neutral a las `00:40:02.414 UTC` (1001 ms). No se capturó un `correlationId` utilizable. El backend puede usar esas horas y la ruta para distinguir un error del proveedor, cuota/autorización o una salida no válida. No hay texto generado ni modelo confirmado para estos intentos.

La captura del selector de tonos está en `.expo/static-tmp/uttgo-bedrock-assistant.png`. Después se probó Conciso en Android: `00:44:27.238 UTC`, `520 ms`, `503 AI_DESCRIPTION_UNAVAILABLE`, sin `correlationId` utilizable. TypeScript sin errores, ESLint sin errores (21 advertencias existentes) y 1,083 pruebas en 78 suites. La prueba real de Media con `Approved` descrita abajo es anterior a este cambio de interfaz; sus regresiones volvieron a pasar. La verificación final requiere un `200` real para los tres tonos, aplicación del texto al borrador y prueba en edición sin publicar cambios no autorizados.

## Bedrock

`POST /api/v1/products/generate-description`, Bearer y Seller activo. Solicitud `{name, ingredients?, tone?}`: nombre hasta 120, hasta 20 ingredientes de 1–60 caracteres, tono `friendly`, `neutral` o `concise`. El cliente omite `categoryId` opcional. Respuesta `200 {suggestedDescription, model, generatedAt}`. No se recorta la sugerencia; el usuario la edita y pulsa **Usar descripción**. El formulario valida 500 caracteres y solo publica o guarda tras una acción separada. Al editar, el PATCH de producto permite enviar `description` sin modificar precio, stock o foto.

Se usa `AuthSession` para validar identidad y vendedor activo; la llamada no se reenvía automáticamente. El cliente usa un timeout de 12 s y cancela al salir o cambiar de formulario. La cancelación impide aplicar una respuesta tardía; no garantiza que el servidor detenga una inferencia ya despachada. `400` (`VALIDATION_ERROR` o `INVALID_REQUEST`), `401`, `403`, `429` y `503` muestran una acción comprensible y la redacción manual permanece disponible. El backend aplica 10 solicitudes/minuto; ante `429` se respeta `Retry-After`, o se espera un minuto si no llega.

## Media y Rekognition

Se reutiliza `POST /api/v1/media/upload-url` con `{fileName, mimeType, size}`. Devuelve `201` con `{mediaAssetId, uploadUrl, expiresAt, headers}`. El PUT usa los bytes y el `Content-Type` firmado sin JWT. Se confirma con `POST /api/v1/media/{mediaAssetId}/complete`, sin cuerpo. Cuando sigue pendiente se consulta `GET /api/v1/media/{mediaAssetId}` hasta tres veces por ciclo (1, 2 y 3 s). Un `429` detiene el ciclo y condiciona la siguiente consulta. Cancelar la consulta no vuelve a subir el archivo ni cancela una moderación ya iniciada en el servidor.

`PendingUpload` y `PendingModeration` no habilitan publicar con foto. Solo `Approved` permite vincular el asset propio y se verifica nuevamente antes de escribir el producto. `Rejected`, `ProcessingFailed` y `Deleted` no habilitan la asociación. La guía distingue `400 VALIDATION_ERROR` de los fallos de archivo `422 MEDIA_SIZE_MISMATCH`, `MEDIA_MIME_MISMATCH` y `MEDIA_CONTENT_INVALID`; no hay un código de políticas específico confirmado para el `400`. Se muestra un error de validación seguro en ese caso y un rechazo de políticas solo cuando la API devuelve `Rejected`. Un PUT incierto se reconcilia mediante lectura, sin reenviar bytes automáticamente. Al editar, la foto publicada permanece hasta guardar explícitamente una nueva foto aprobada.

En Development Build, configura `EXPO_PUBLIC_MEDIA_REAL=controlled`. La APK nueva habilita Media de forma predeterminada, incluso sin flags de desarrollo; `EXPO_PUBLIC_MEDIA_RELEASE=disabled` permite deshabilitarla explícitamente. Mantén vacío `EXPO_PUBLIC_MEDIA_DEMO`. La autorización de vendedor, el origen HTTPS y el requisito `Approved` se conservan. Las trazas `[media-step]` en desarrollo permiten comprobar selección y etapas HTTP sin exponer URLs firmadas, URI o Bearer. No se añaden SDK ni credenciales AWS al móvil.

## Verificación real

**Media en Android, 8 de diciembre de 2026 (UTC):** una foto JPEG de 64 255 bytes fue seleccionada en el emulador. Lectura local 6 ms; `POST /media/upload-url` → `201` (634 ms); `PUT` a S3 → `200` (2276 ms); `POST /media/{mediaAssetId}/complete` → `200`, `Approved` (1040 ms). Esta evidencia acredita subida y aprobación, no publicación del producto ni lectura de su foto en el catálogo Buyer. Las variantes PNG y WebP no se comprobaron en esta sesión real. El equipo necesita una nueva APK para recibir la corrección del bloqueo de Release.

**Segunda prueba real en el mismo formulario**, después del `503` de Bedrock: `upload-url` → `201` en 273 ms a las `22:36:51.497 UTC`; PUT a S3 → `200` en 1497 ms; `complete` → `200` con `Approved` en 797 ms a las `22:36:55.133 UTC`. Android mostró «Fotografía aprobada». Esto confirma que el error de IA no bloqueó la subida ni la moderación en ese formulario. La captura quedó local en `.expo/static-tmp/uttgo-ai-media-approved.png`. Para atribuir la decisión a una invocación específica de Rekognition, coteja con la traza de backend. El rechazo real y la visualización posterior de una foto publicada quedan pendientes de una prueba autorizada.

Verificación local: **1,081 pruebas en 78 suites**, TypeScript sin errores, ESLint sin errores (21 advertencias existentes).

Con una cuenta Seller activa y autorizada, abre **Agregar alimento** en Metro, completa nombre e ingredientes, y ejecuta **una** generación. Registra solo HTTP, correlación, modelo y fecha si se dispone de ellos; edita y aplica la sugerencia sin publicar el formulario. Después selecciona una foto de alimento autorizada y sube una sola vez; acredita `Approved` en la aplicación. Para probar rechazo, acuerda primero la imagen de prueba con backend. Antes de editar un producto publicado o publicar uno nuevo, obtiene autorización específica. Conserva capturas del asistente y de los estados de fotografía cuando se haga la prueba; las pruebas Jest son fixtures, no evidencia de AWS.
