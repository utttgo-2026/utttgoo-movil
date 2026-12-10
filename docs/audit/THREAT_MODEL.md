# Modelo de Amenazas — UTTT-Go Móvil

**Versión:** 1.2.1  
**Package:** mx.edu.utt.uttgo  
**Fecha:** 2026-12-08  
**Metodología:** Identificación de activos, amenazas, controles actuales y riesgo residual. Basado en evidencia real del código.

---

## Activos identificados

| Activo | Descripción | Sensibilidad |
|--------|-------------|--------------|
| Credenciales de usuario | Email + password (en tránsito, no almacenados localmente) | Alta |
| JWT de sesión | Token de autenticación en SecureStore | Alta |
| Perfiles de usuario | Nombre, email, rol (comprador/vendedor/admin) | Media |
| Pedidos | Detalles de compra, productos, cantidades, estados | Media |
| Imágenes de productos/entrega | Fotos subidas por vendedores y compradores | Media |
| Device token FCM | Token para notificaciones push | Media |
| QR delivery token | Token de entrega para validación presencial | Media |
| Datos personales | Información de perfil y contacto | Alta |

---

## Amenazas y controles

| ID | Amenaza | Impacto | Control actual | Test/Evidencia | Riesgo residual |
|----|---------|---------|----------------|----------------|-----------------|
| T01 | Robo de sesión (JWT extraído del dispositivo) | Alta | SecureStore (cifrado nativo), sesión en memoria React, SESSION_REPLACED handling, logout limpia estado. | src/context/AuthContext.tsx; src/services/sessionStorage.ts | Medio (depende de seguridad del dispositivo) |
| T02 | Token leakage (JWT en logs o almacenamiento inseguro) | Alta | No hay console.log de tokens. SecureStore no AsyncStorage para sesión. .gitignore protege secretos. | src/context/AuthContext.tsx; .gitignore | Bajo |
| T03 | Deep-link manipulation | Media | No hay configuración de deep links explícita en app.json. Navegación mediante Expo Router rutas internas. | app.json | Medio (no hay deep links expuestos) |
| T04 | Push spoofing (notificaciones falsificadas) | Media | FCM vía expo-notifications. validatePushOrder verifica ownership antes de navegar desde push. | src/context/AuthContext.tsx (validatePushOrder) | Medio |
| T05 | Acceso a pedido ajeno | Alta | runCommerce verifica status==='authenticated'. orderService valida ownership del pedido. issueDeliveryToken/confirmOrderDelivery con token. | src/services/api/orderService.ts; src/context/AuthContext.tsx | Bajo |
| T06 | Almacenamiento inseguro de credenciales | Alta | No se almacenan contraseñas. JWT solo en SecureStore. | src/services/sessionStorage.ts | Bajo |
| T07 | MITM (Man-in-the-Middle) | Alta | HTTPS obligatorio para API. /health permite HTTP solo sin credenciales. Etapa 005 bloquea contraseñas/JWT por HTTP. | src/services/api/config.ts | Bajo (si HTTPS configurado correctamente) |
| T08 | Dependencia vulnerable | Media | npm audit --audit-level=high: 0 critical, 0 high. 27 moderate en dependencias de dev. | package-lock.json; npm audit report | Bajo-Medio |
| T09 | APK/AAB manipulado | Alta | Firma con upload key oficial. SHA-256 verificado contra Google Play. R8 minify en release. | keytool -printcert del AAB; android/app/build.gradle | Bajo |
| T10 | Permisos excesivos | Bajo | Release: solo POST_NOTIFICATIONS y CAMERA. SYSTEM_ALERT_WINDOW, READ_EXTERNAL_STORAGE, WRITE_EXTERNAL_STORAGE y RECORD_AUDIO bloqueados en el overlay de Release. | android/app/src/release/AndroidManifest.xml; app.config.ts | Muy Bajo |
| T11 | Exposición accidental de secretos | Alta | .gitignore protege .env*, *.jks, *.keystore, google-services.json, keystore.properties, signing.dpapi, credentials.json. git ls-files confirma 0 secretos trackeados. | .gitignore; git ls-files | Bajo |
| T12 | Sin reverse-engineering protection | Media | No se afirma protección. R8 ofuscación básica en release. No hay detección de emulador/root. | android/app/build.gradle (minifyEnabled) | Medio (no afirmado como control) |
| T13 | Ausencia de pruebas en dispositivo físico | Media | Pruebas solo en Jest (entorno node). No hay automatización en dispositivo Android físico. | src/**/__tests__/ | Medio (documentado como P1) |
| T14 | Abuso de prompt/contenido en generación IA | Alta | La petición viaja a `POST /api/v1/products/generate-description` vía backend con JWT de sesión y Seller activo; el cliente no contiene SDK ni credenciales AWS. El backend aplica cuota (10 req/min). | src/services/api/productDescriptionService.ts; src/services/authSession.ts | Medio (moderación de texto depende del backend) |
| T15 | Descripción generada engañosa o alucinada | Media | El texto sugerido nunca se publica automáticamente: el usuario debe editarlo y pulsar "Usar descripción". La UI advierte eliminar datos no confirmados. | src/components/seller/ProductDescriptionAssistant.tsx | Bajo-Medio |
| T16 | Backend de IA no disponible (503) o caído | Media | Timeout de 12 s, cancelación con AbortController, sin reintento automático de inferencia, error comprensible y redacción manual siempre disponible. | src/services/api/productDescriptionService.ts; src/services/api/httpClient.ts | Bajo |
| T17 | Abuso de rate limit / bucles de generación | Baja | Guardia de vuelo único por generación en AuthSession, bloqueo del botón durante la petición y respeto de `Retry-After` en 429. | src/services/authSession.ts; src/components/seller/ProductDescriptionAssistant.tsx | Bajo |
| T18 | Generación IA no autorizada (sin sesión Seller) | Alta | `suggestProductDescription` valida generación de sesión, usuario y Seller activo antes de la llamada; pin de origen verificado. | src/services/authSession.ts (`suggestProductDescription`, `activeSeller`) | Bajo |
| T19 | Publicación de imagen no moderada | Alta | Solo el estado `Approved` habilita `mediaAssetId` al crear/editar; `PendingUpload`, `PendingModeration`, `Rejected`, `ProcessingFailed` y `Deleted` no permiten asociación. Se revalida antes de escribir el producto. | src/hooks/useProductPhotoFlow.ts; src/services/api/mediaPr33Client.ts | Bajo |
| T20 | Mezcla de propiedad de assets (asset de otra cuenta/producto) | Alta | El scope `{account, sessionRevision, productId}` se verifica en cada operación; un asset ajeno o de revisión anterior se rechaza. | src/services/authSession.ts (`productPhotoOperation`, `ownPhotoAttempt`) | Bajo |

---

## Matriz de riesgo residual

| Nivel | Amenazas | Acciones |
|-------|----------|----------|
| Bajo | T02, T05, T06, T07, T09, T10, T11, T16, T17, T18, T19, T20 | Controles implementados y verificables |
| Medio | T01, T03, T04, T08, T12, T13, T14, T15 | Controles parciales; mejoras documentadas como P1/P2 |
| Alto | Ninguna identificada con evidencia actual | — |

## Amenazas añadidas por la integración consolidada

| ID | Amenaza | Control móvil | Estado |
|---|---|---|---|
| T21 | Prompt abuse | Seller activo, JWT, timeout, cuota backend y sin retry automático | CUMPLE PARCIALMENTE |
| T22 | Generated misleading content | sugerencia editable y confirmación explícita; no auto-publicación | CUMPLE |
| T23 | Guardrails unavailable/rejection mapping | 503 `TEXT_MODERATION_UNAVAILABLE`, 422 `CONTENT_MODERATION_REJECTED`, `rejectedFields[]` | CUMPLE |
| T24 | Moderation bypass/stale result | generación de operación y preservación de formulario/foto | CUMPLE PARCIALMENTE |
| T25 | Unauthorized/duplicate review | pedido propio, Delivered, `hasReview`, 409 | CUMPLE |
| T26 | Review visibility leakage | solo APPROVED y perfil público sin identidad Buyer | CUMPLE PARCIALMENTE |
| T27 | Account-switch Inbox leakage | caché memoria, account key, descarte e invalidación | CUMPLE |
| T28 | Foreign-order notification navigation | `validatePushOrder` antes de navegar | CUMPLE |
| T29 | Unread count inconsistency | contador, pageSize, filtro y reconciliación por GET | CUMPLE PARCIALMENTE |
| T30 | FCM spoofing/stale refresh/session replacement | ownership, unregister, single rotation y `SESSION_REPLACED` | CUMPLE PARCIALMENTE |
| T31 | Media ownership/non-Approved publish | scope de cuenta/sesión/producto y estado `Approved` obligatorio | CUMPLE |

---

## Suposiciones y limitaciones

- El modelo de amenazas se basa en inspección estática del código fuente y configuración de build.
- No se ha realizado pruebas de penetración ni DAST móvil.
- El backend (Supabase) se asume configurado correctamente; el cliente no controla la seguridad del servidor.
- La inferencia Bedrock exitosa no está verificada desde móvil: el backend respondió HTTP 503 `AI_DESCRIPTION_UNAVAILABLE` en la prueba real del 2026-12-08. La integración del cliente está implementada; el resultado del modelo no.
- La moderación específica de Rekognition no se atribuye: solo se acreditó el estado `Approved` devuelto por Media.
- Media real está habilitada por defecto en builds Release del HEAD (opt-out `EXPO_PUBLIC_MEDIA_RELEASE=disabled`); el AAB publicado no contiene este cambio.
- Los secretos de firma (upload key) se gestionan fuera del repositorio.
