# Reseñas y reputación

Esta página conserva el diagnóstico histórico, la implementación y la evidencia. Los bloqueos de contrato del diagnóstico fueron corregidos posteriormente. IA, Avisos y Reseñas ya están consolidados en `feature/mobile-integration-complete`; consulta la [guía de entrega](ENTREGA_MOVIL.md) para clonar y ver las verificaciones. La prueba física conjunta sigue pendiente.

## Diagnóstico histórico y plan inicial

Estado posterior: la implementación definitiva y la evidencia de producción están en `D:/MovilGO-reviews/docs/REVIEWS_INTEGRATION.md`, worktree de `feature/mobile-reviews` basado en `35595d0`. Backend corrigió el bloqueo descrito abajo; el worktree de reseñas consume el contrato actualizado. Este archivo conserva el diagnóstico inicial. La publicación real de prueba queda pendiente de autorización sobre el pedido exacto.

La estrategia de consolidación está en la sección **Validación conjunta: inventario y consolidación** de ese mismo documento; el inventario de recursos y la secuencia de Avisos están en [BUYER_INBOX.md](BUYER_INBOX.md).

## Estado móvil

- `src/app/buyer/(private)/rate-order.tsx` contiene el prototipo de estrellas: en modo mock no captura un comentario ni crea una reseña, y al enviar navega a la confirmación de pedido. En AWS muestra `AwsOrdersPending`.
- El detalle real Buyer (`AwsBuyerTracking`, en `src/components/catalog/AwsOrderFlow.tsx`) ya usa pedidos del servidor y distingue `Delivered`, pero no ofrece calificar. El detalle Seller y los pedidos recibidos tampoco muestran reseñas.
- `src/components/catalog/AwsCatalog.tsx` tiene el detalle real del producto, pero no un perfil público del establecimiento. `src/components/seller/SellerEntry.tsx` muestra el perfil **privado** del negocio y sus accesos; no hay «Mis reseñas».
- `src/types/api.ts` y `src/services/api/catalogContracts.ts` ya tipan y decodifican `ratingAverage` y `ratingCount` de productos; no hay cliente ni DTO móvil de reseñas. Las estrellas y cifras de `src/data/mock/{foods,users}.ts` y las vistas mock no son reputación real. La constante `/admin/reviews` no acredita una pantalla funcional.

## Contrato contrastado

Fuentes: [guía móvil, sección Reseñas](https://github.com/utttgo-2026/utttgo-backend/blob/2e42129a8eb8f7017d067ec6d7094002949ee2fa/docs/guia-integracion-movil.md#7-rese%C3%B1as-api-030-y-api-031), [módulo Reviews revisado](https://github.com/utttgo-2026/utttgo-backend/tree/2e42129a8eb8f7017d067ec6d7094002949ee2fa/src/UTTTGO.Api/Modules/Reviews) y [OpenAPI de producción](https://3.129.142.54.nip.io/openapi/v1.json). Las notas antiguas de la guía que dicen «sin reseñas» no coinciden con los endpoints vivos.

| Ruta | Contrato e implicaciones |
| --- | --- |
| `POST /api/v1/orders/{orderId}/review` | Bearer de cuenta activa, pedido propio en `Delivered`; el backend determina Buyer, Seller y producto. `{rating, comment?}`: entero 1–5 y comentario recortado de hasta 1,000 caracteres. `201 {reviewId,sellerId,productId,rating,comment,createdAt}`. `404 ORDER_NOT_FOUND` si el servicio no encuentra un pedido elegible propio; `409 REVIEW_ALREADY_EXISTS` tras una reseña para el mismo pedido. También `400`, `401`, `403`, `429`, `503 REVIEW_UNAVAILABLE`. El contrato no ofrece lectura por pedido ni un indicador previo de «ya reseñado». |
| `GET /api/v1/sellers/{sellerId}/reviews` | Público, `page` 1–1000 y `pageSize` 1–50 (defaults 1/20); orden de fecha descendente e ID ascendente según código. `200 {items,page,pageSize,totalCount,averageRating,ratingBreakdown}`; desglose `one` a `five`. Cada fila trae `reviewId`, `productId`, `rating`, `comment`, `createdAt`; no incluye identidad Buyer, pedido ni estado de moderación. Tampoco hay filtros por estrellas ni orden elegible. |
| `GET /api/v1/sellers/{sellerId}` | Perfil público; trae nombre público y métricas; no usar el perfil privado `sellers/me` en Buyer. Corroborar existencia con el perfil: el listado de reseñas puede devolver `200` vacío para un ID válido inexistente. |
| `PATCH /api/v1/admin/reviews/{reviewId}/moderation` | Operación Admin con `{status,version}` (`APPROVED`, `REJECTED`, `HIDDEN`), control de versión y auditoría. No concede permisos a Seller. No se encontró contrato de respuesta, reporte, edición o borrado por vendedor, ni listado Seller privado. |

**Sondas sin escritura:** OpenAPI `200`; perfil público `200` y página de reseñas `200` para un vendedor visible, con promedio `null`, total `0` y desglose en cero. Un ID ficticio válido también respondió `200` vacío. Página `0` → `400 VALIDATION_ERROR` (`req-rxtqkhlcexmuzxdkwaqoncyjcvjqsqyo`); POST con ID ficticio y sin Bearer → `401 UNAUTHORIZED` (`req-pjsdrsjkjsvungqnhrrcndoakzjveujf`). Esto no prueba un `201` autenticado ni la lectura de reseñas moderadas.

## Bloqueo de visibilidad y Guardrails

El repositorio revisado asigna `APPROVED` al crear. La ruta Admin cambia el estado, pero `MongoReviewRepository.ListForSellerAsync` filtra solo por `sellerId`; `GetRatingsForSellerAsync` y `GetRatingsForProductAsync` tampoco filtran por estado. Así, según el código revisado, una reseña oculta o rechazada puede seguir en la lista y en los agregados. El DTO público no permite distinguirla. La sonda vacía no verifica cuál es la conducta con datos moderados en producción. No conectar comentarios ni métricas al perfil o al panel Seller hasta confirmar la corrección. Tampoco habilitar publicación en móvil mientras no se pueda garantizar esa política de visibilidad.

`CreateReviewService` no invoca Guardrails, la guía §4.9 no incluye comentarios de reseñas y OpenAPI no documenta `422` de moderación en API-030. La moderación manual existe, pero no sustituye la revisión automática. Backend debe confirmar:

1. Filtrar `APPROVED` antes de paginar y calcular **todos** los totales, promedios y distribuciones públicas (incluidos Seller/Catalog); probar `HIDDEN`, `REJECTED` y re‑aprobación en un entorno controlado.
2. Si se incorpora Guardrails, asegurar que una crítica legítima sea elegible y definir `422 CONTENT_MODERATION_REJECTED` con `rejectedFields: [{field:"comment",message:...}]` y `503 TEXT_MODERATION_UNAVAILABLE` sin escritura. Definir si una reseña exitosa es visible de inmediato o queda pendiente; `201` hoy no incluye estado.
3. Si se quiere ocultar el CTA antes de enviar tras reabrir la app, añadir un indicador propio de elegibilidad/estado de reseña. Los filtros globales, orden alternativo, identidad pública o bandeja Seller diferenciada requieren contratos adicionales. El diseño inicial funciona sin ellos.

## Implementación y pruebas previstas

1. **Cliente y tipos:** añadir `src/services/api/reviewService.ts` con `httpClient`, DTO y decodificadores; integrar escritura en `AuthSession`/`AuthContext`, sin reintento automático tras error ambiguo. Verificar rango, formato, paginación, privacidad y `429`. Tras `201`, reconsultar métricas al volver al perfil en lugar de incrementar agregados localmente.
2. **Buyer:** enlazar `AwsBuyerTracking` → pantalla existente `rate-order.tsx` solo con detalle autenticado propio `Delivered`; volver a comprobar en destino. Mostrar pedido y nombre del establecimiento desde el perfil público por `sellerId`. Reutilizar `AppHeader`, `Surface`, `AppInput` y `AppButton`, estrellas accesibles de 1 a 5 (de «Muy mala» a «Excelente»), descripción, contador, carga y confirmación. `409` muestra «Ya calificaste este pedido», sin inventar texto de una reseña previa. Conservar comentario ante fallos. Usar los tokens de tema disponibles y comprobar contraste en ambos modos sin rehacer el tema global.
3. **Lectura:** añadir un perfil público Buyer enlazado desde el detalle AWS de alimento, y `Mis reseñas` desde Seller activo, con `sellerId` derivado de su propio perfil y estado descartado al cambiar sesión o vendedor. Reutilizar panel de promedio, distribución, tarjetas anónimas con fecha, orden «Más recientes», paginación, refresco y estados vacío/error/carga. El backend verifica la compra al crear; comunicar esa regla general sin añadir identidad ni un distintivo por fila no respaldado por el DTO.
4. **Pruebas:** fixtures para selección y límite del comentario; `201`, `409`, `401/403`, `404` ajeno/no entregado, `429`, fallo ambiguo, cancelación/cambio de sesión, proyección sin identidad, páginas sucesivas, métricas globales y ambas vistas. Con contrato de moderación, probar mensaje junto a comentario, conservación, corrección, `503`, crítica legítima y exclusión efectiva de ocultas/rechazadas. Android con dos Buyers y dos Sellers de prueba en entorno autorizado; ninguna publicación de reseña de prueba en producción sin permiso.

## Aislamiento Git

`D:/MovilGO` permanece en `feature/mobile-ai-integration` (`35595d0`), con modificaciones locales y archivos nuevos de Avisos e IA; `main` está en `5ca601f`. Único cambio de esta entrega: este documento. Una vez aprobado el contrato, abrir una rama de reseñas en un **worktree separado** desde un punto estable acordado; si requiere cambios de IA/Avisos aún locales, esperar a su commit autorizado y usar ese SHA. No mover ni guardar temporalmente el árbol activo con `stash`, ni probar el flujo en el emulador reservado para la validación en curso. Mantener cambios de reseñas en commits propios y correr regresiones conjuntas al integrar.
## Implementación de reseñas

Para clonar la rama consolidada, preparar credenciales por canal privado y revisar los requisitos del futuro AAB, consulta la [guía de entrega móvil](ENTREGA_MOVIL.md).

## Aislamiento

La implementación está en `D:/MovilGO-reviews`, rama `feature/mobile-reviews`, desde `35595d0`, el ancestro compartido con `feature/mobile-ai-integration`. El worktree principal `D:/MovilGO` conserva los cambios locales y el diagnóstico inicial. No se usó `stash`, no se cambió su rama ni se modificó `main` (`5ca601f`). Las pruebas de esta rama usan las dependencias instaladas, sin cambiar el lockfile. Tras integrar el trabajo pendiente de IA y Avisos, reconciliar los puntos compartidos de `AuthContext` y `AuthSession` y repetir la suite en la base combinada.

## Pantallas y contratos

- **Calificar pedido** (`buyer/(private)/rate-order.tsx`): entrada desde la lista y el seguimiento de un pedido propio `Delivered` con `hasReview: false`. El servicio vuelve a verificar esos requisitos antes del `POST /api/v1/orders/{orderId}/review`. El `201` devuelve `reviewId`, `sellerId`, `productId`, `rating`, `comment` y `createdAt`; el `409 REVIEW_ALREADY_EXISTS` indica que el pedido ya se calificó. Ambos confirman el estado en memoria para esa sesión e invalidan la lista; el detalle se reconsulta al volver. Un rechazo de moderación no marca el pedido como calificado.
- **Establecimiento** (`buyer/seller-reputation.tsx`): entrada desde el detalle del catálogo. Comprueba existencia mediante `GET /api/v1/sellers/{sellerId}` antes de consultar las reseñas. Una página vacía no acredita existencia.
- **Mis reseñas** (`seller/reviews.tsx`): entrada desde Mi negocio. Usa `GET /api/v1/sellers/me/reviews` con Bearer y sin `sellerId`; el servidor autoriza y determina el establecimiento. Las lecturas de reputación no se almacenan en caché HTTP y vuelven a consultarse al recuperar el foco o deslizar hacia abajo.
- **Panel compartido** (`SellerReputation.tsx`): promedio, cantidad y distribución del servidor, estrellas, fechas y comentarios anónimos. `GET /api/v1/sellers/{sellerId}/reviews` admite `page` y `pageSize`; se muestra el orden del servidor, sin filtros no contratados. La solicitud se cancela al salir o cambiar de cuenta, vendedor o página. El panel no ofrece modificar, eliminar, responder ni reportar reseñas.
- El decodificador compartido de moderación maneja `422 CONTENT_MODERATION_REJECTED` con `rejectedFields.field = comment` y `503 TEXT_MODERATION_UNAVAILABLE`. Ambos conservan estrellas y texto. No hay filtrado local. `hasReview` llega en `GET /api/v1/orders/mine` y `GET /api/v1/orders/{orderId}`; OpenAPI publica `POST`, no `GET`, para `/api/v1/orders`. Un valor ausente no habilita el formulario. No se publicó un campo de folio independiente: se usa la referencia visible que ya deriva UTTT-Go de `orderId`.

## Contrato actualizado y evidencia

`src/config/reviews.ts` habilita el origen HTTPS de producción verificado. Para una API local aislada mantiene el opt-in `EXPO_PUBLIC_LOCAL_REVIEWS=1` en desarrollo. No hay datos simulados en las rutas.

La [guía móvil](https://github.com/utttgo-2026/utttgo-backend/blob/c34478687cf549fa33e84dde46a18a5a6921da2b/docs/guia-integracion-movil.md), [el módulo Reviews](https://github.com/utttgo-2026/utttgo-backend/tree/c34478687cf549fa33e84dde46a18a5a6921da2b/src/UTTTGO.Api/Modules/Reviews) y [OpenAPI vivo](https://3.129.142.54.nip.io/openapi/v1.json) confirman las rutas, Guardrails y que solo `APPROVED` entra en el listado y los agregados. No hay controles Admin en móvil.

Android (`emulator-5560`, Metro 8094): `GET /sellers/{sellerId}` y `GET /sellers/{sellerId}/reviews` devolvieron `200` y mostraron «Sin calificaciones todavía» para **Tacos el wero**. Las métricas públicas de perfil y listado coincidieron en total `0` y promedio `null`; los cinco valores del desglose fueron `0`. Evidencia visual: `D:/MovilGO/.expo/static-tmp/reviews-public.png`. No se observó un ID de correlación en los `200`.

- `GET /sellers/me/reviews` sin sesión: `401 UNAUTHORIZED`, `req-eipzulkmfiskidfgqmpdvrtnzheinrpm`. Android mostró la guarda de invitado; falta una sesión Seller autorizada para verificar `200` y capturar el panel.
- `GET /orders/mine` sin sesión: `401 UNAUTHORIZED`, `req-sawrgcopezhzfjfgqtllalgkqzcuzxec`. Faltan sesión Buyer y pedido exacto `Delivered` autorizado para observar `hasReview: false → true`, `201`, prevención de duplicados, métricas no vacías y persistencia.
- `422`, `503` y `409` están cubiertos localmente. No se publicaron comentarios de prueba; las transiciones Admin y el rechazo real quedan para un entorno controlado.
- La UI usa los componentes de UTTT-Go; el proyecto configura `userInterfaceStyle: light`. El modo oscuro completo queda pendiente del tema general.

## Verificación local

Suite completa del worktree: **1,096 pruebas en 80 suites**, incluidas las nuevas regresiones de `hasReview`, `201`/`409`, moderación, endpoint Seller, paginación y cancelación. TypeScript sin errores, ESLint de `src` sin errores y con 21 advertencias preexistentes, `git diff --check` limpio. Repetir la suite completa al integrar los cambios locales que produjeron la base de IA de 1,103 pruebas. No se publicaron reseñas, no se desplegó ni se generó una APK.

## Validación conjunta: inventario y consolidación

Ambos worktrees parten de `35595d0`; `main` está en `5ca601f`. Los dos índices reales están sin cambios staged. Los diffs se solapan en `AuthContext.tsx`, `authSession.ts`, `errors.ts`, `httpClient.ts` y `commerceSession.test.ts`; `docs/REVIEWS_INTEGRATION.md` también existe sin seguimiento en ambos árboles, con contenido distinto. El inventario de catálogo y orden de la prueba están en `D:/MovilGO/docs/BUYER_INBOX.md`.

**Lecturas previas:** `GET /sellers/6afb883988182366552756c5` y `GET /sellers/6afb883988182366552756c5/reviews?page=1&pageSize=20` → `200`, sin correlación observada. **Tacos el wero** tiene total `0`, promedio `null` y cinco contadores en `0`; perfil y listado coinciden. Android en Metro 8094 mostró Mis pedidos en modo invitado (sin acceso a pedidos); ADB no detectó el teléfono Seller. Pendientes `hasReview`, `201`, Seller `200`, métricas posteriores y persistencia. El perfil público ya tiene la captura histórica indicada arriba; aún no hay capturas autenticadas de las otras dos pantallas.

**Plan inicial de consolidación (histórico):** los puntos de reconciliación de abajo se aplicaron finalmente en `feature/mobile-integration-complete` sobre `release/android-1.2.2-vc10` (`1f3aac9`), con los dos commits de trabajo preservados:

1. `AuthContext`: conservar métodos de Avisos y Reseñas, `rejectedFields`, `reviewIssue`, guardas por revisión de sesión, invalidación de pedidos y dependencias de `useMemo`.
2. `AuthSession` y pedidos: conservar lectura de Avisos `200/204`, las garantías fail-closed de Guardrails, el conjunto `reviewedOrders` reiniciado por sesión, `hasReview` en lista/detalle y la reconciliación de estados y QR. Un rechazo de texto no debe mutar `hasReview` ni reputación.
3. `errors.ts` y `httpClient.ts`: unificar el decodificador de moderación; sumar códigos de reseñas y Avisos, reglas de caché fresca de ambos flujos, correlaciones sanitizadas y manejo de respuestas sin cuerpo. Mantener las pruebas de comercio de ambos lados y preservar ambos documentos al reconciliar el nombre común.
4. Ejecutar `npm run typecheck`, ESLint, suite completa y `git diff --check` en esa rama; reportar solo el resultado integrado. Usar un puerto Metro separado y un único pedido autorizado para la prueba Android.

Antes del POST, aprobar explícitamente el pedido exacto, estrellas y texto legítimo de prueba. Guardrails `422` real se reserva a entorno controlado. Un operador de backend autorizado debe ejecutar el ciclo APPROVED → HIDDEN → REJECTED → APPROVED, permitir relecturas públicas/privadas y después retirar la reseña de las métricas. Confirmar antes de publicar si esa retirada será ocultación o limpieza mediante un procedimiento autorizado; ocultar una reseña no vuelve elegible al pedido.

**Respaldos previos a la integración:** parches binarios de Git con base `35595d064e3c8e0ea86fee2e2eea6090938a80c1`, que incluyen archivos nuevos no ignorados. Cada parche se reaplicó sobre la base en un índice temporal independiente y reprodujo el árbol esperado. Los índices de trabajo y las ramas no se modificaron. Archivos bajo `%LOCALAPPDATA%\Temp\opencode`:

| Línea | Archivo | Árbol verificado | SHA-256 |
| --- | --- | --- | --- |
| IA / Avisos | `da47a6abd681423c8197fe908b188571-ai-inbox.patch` | `83beede8821c98c88e5b76e91a571bc65723d6c9` | `5B7219E9E66CC651D7C9B6B47467A051184CCB134110824C6FC37331CF6B9C68` |
| Reseñas | `b8d65f05e5944553a81c5cea08f3d238-reviews.patch` | `e11a909669f04c28685c696edd32cb1621bfd240` | `2F670BB9C27F0899FAF9ECC38BC0BDB1FE433F08D16C330A9E19A1FB136E95A6` |

Esta anotación de los hashes se escribió después de generar los parches.
