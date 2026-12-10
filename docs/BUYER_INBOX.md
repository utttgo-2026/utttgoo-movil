# Centro de Avisos Buyer

Contrato: guía móvil del backend (§5.10), PR #102 y CD #369. `GET /api/v1/notifications` pagina con `pageSize=20`, y `unread=true` filtra los resultados sin cambiar el significado de `unreadCount` global. OpenAPI publica `200` con el aviso actualizado para `PATCH /api/v1/notifications/{notificationId}/read` y `200 {updatedCount, unreadCount}` para `POST /api/v1/notifications/read-all`. El móvil también acepta `204` y `200` sin cuerpo en ambas escrituras y reconcilia los datos por GET. No envía cuerpo en las escrituras. `GET /api/v1/notifications/unread-count` devuelve `200 {unreadCount}`; se vuelve a consultar después de la lectura global para detectar avisos concurrentes.

La push invalida el historial, sin crear registros. Las invalidaciones cercanas se agrupan y se hace una segunda sincronización a los cinco segundos, una por ráfaga, para dar tiempo a que el evento aparezca en el historial. No hay sondeo continuo. Las preferencias de avisos siguen disponibles; se retiró la prueba local de Android.

La bandeja separa `notificationId`, `eventId`, `orderId` y los tipos del historial y el payload FCM. El botón «Ver pedido» requiere un ID interno y una consulta de autorización Buyer. La caché de pantalla vive en memoria y se descarta al cambiar de cuenta; el historial persistente está en el servidor. Si no hay contador en el listado y la ruta del contador no existe, se omite el indicador. Las respuestas HTTP en desarrollo se registran con `[inbox-http]`, sin incluir contenido de avisos ni credenciales.

## Verificación del despliegue

En producción, OpenAPI respondió `200` pero solo documentó listado y lectura individual (además de los registros de dispositivos); la consulta de listado sin JWT devolvió `401 UNAUTHORIZED` (`req-ltgobtgrgjsboosuuerbdyahqupcvyan`) y el contador devolvió `404 NOT_FOUND` (`req-xjekbcirnexpmtghmxoruexhmmpwgfts`). La sonda `OPTIONS` de `read-all` devolvió `404` (`req-bhgiehzxxrljjyzclltyurtpdrnlbdfd`); esa sonda por sí sola no confirma el comportamiento del POST autenticado.

**Revalidación posterior:** OpenAPI ya publica las cuatro rutas y sus DTO. Sin Bearer, `GET /api/v1/notifications/unread-count` y `POST /api/v1/notifications/read-all` devolvieron `401 UNAUTHORIZED` (`req-tounxzfxptlbwnfrgynsirqnbqaxnxhv` y `req-rrgxisbdeulksbyilceedpnraxpidcwy`). Esto confirma la disponibilidad de las rutas y su protección, no el resultado autenticado ni la persistencia de eventos para una cuenta real.

**Android con Buyer autenticado (Development Build, Metro 8092):** contador `200` (902 ms), historial `200` (822 ms) y filtro Sin leer `200` (383 ms). La bandeja estaba vacía, la UI mostró `0 sin leer` y se verificó que las preferencias siguen activas sin el botón de prueba local. Capturas: `.expo/static-tmp/uttgo-avisos-final.png` y `.expo/static-tmp/uttgo-avisos-sin-leer.png`.

| Ruta sin Bearer | HTTP | correlationId |
| --- | --- | --- |
| `GET /api/v1/notifications` | `401` | `req-xgobvjcshscpjbwfbxzeujxqeyzgapwv` |
| `GET /api/v1/notifications/unread-count` | `401` | `req-ssvyhameneswcvjzmgmzbmfuvdhxymst` |
| `PATCH /api/v1/notifications/{notificationId}/read` (ID ficticio) | `401` | `req-givjjirwuvlvuupgjgjuigrkxckwiacl` |
| `POST /api/v1/notifications/read-all` | `401` | `req-vncqbmyixtidwkiuhjapalzbneclbzif` |

**Validación local:** 1,093 pruebas aprobadas en 80 suites, TypeScript sin errores y ESLint de `src` con 0 errores y 21 advertencias existentes. Pruebas de escritura con `200` (con y sin JSON) y `204`, reconciliación de lectura global con un aviso concurrente, filtrado, paginación, deduplicación, sincronización y cambio de cuenta. Lecturas autenticadas, navegación, persistencia, aislamiento entre cuentas y entrega FCM para las tres transiciones siguen pendientes de la prueba controlada. ADB detectó el emulador Buyer `emulator-5560`, pero no el teléfono Seller.

Para la prueba final, tras confirmar el despliegue, inicia sesión con Buyer de prueba y consulta Avisos. Con autorización del equipo, ejecuta `Accepted`, `InPreparation` y `Ready` en un único pedido de prueba, cotejando push, `eventId`, entrada en el historial y contador. Marca una fila, prueba «Marcar todo como leído», vuelve a abrir la app y verifica aislamiento con otra cuenta. No compartas JWT ni tokens FCM en la evidencia.

## Preparación de la validación conjunta con Reseñas

- `emulator-5560`: el bundle de reseñas (Metro 8094) mostró **Mis pedidos → Exploras como invitado**. No hay pedidos privados verificados ni un Buyer identificado en esta sesión. El teléfono Seller no aparecía en ADB; la evidencia histórica de Seller para **Tacos el wero** no demuestra que siga autenticado.
- Catálogo público: `GET /api/v1/products` → `200`. Candidatos de **Tacos el wero** con stock: Tacos al pastor ($13), Hamburguesas ($50), Producto con foto aprobada ($30), Bubulubus ($10), Azulitos ($100) y Tacos ($25). Ninguno se considera autorizado por aparecer en catálogo.
- Para validar ambos flujos se necesita un pedido **Pending** o autorización para crearlo con un producto concreto. Un `Delivered` sin reseña solo sirve para el tramo de reseñas. Registrar antes del primer cambio el contador y el historial Buyer. En cada transición comparar por separado la notificación nativa, el aviso persistente, el contador y la ausencia de duplicados. Después comprobar filtro y ambos marcados; la lectura global afecta todos los avisos no leídos de esa cuenta, por lo que debe usarse una cuenta de prueba autorizada para esa operación.
- `Ready → Delivered` se realiza mediante el QR/token del pedido, con entrega confirmada por Seller. Verificar de nuevo que el pedido corresponde al recurso autorizado antes de ejecutar cualquier operación. En esta ronda no se creó ni avanzó un pedido ni se marcaron avisos.
- La prueba completa y las verificaciones técnicas consolidadas se harán en el worktree independiente propuesto en `D:/MovilGO-reviews/docs/REVIEWS_INTEGRATION.md`, tras la aprobación de la estrategia. Los resultados previos corresponden a versiones separadas.
