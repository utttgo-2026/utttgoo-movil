# Matriz de Trazabilidad — UTTT-Go Móvil

**Fecha:** 2026-12-08  
**Versión:** 1.2.1

---

## Columnas

| Feature | Screen/Component | Service | Backend endpoint | Test | Security test | Status | Gap |
|---------|-----------------|---------|------------------|------|---------------|--------|-----|

---

## Matriz

| Feature | Screen/Component | Service | Backend endpoint | Test | Security test | Status | Gap |
|---------|-----------------|---------|------------------|------|---------------|--------|-----|
| Auth Login | (auth)/login.tsx | services/api/authService.ts | POST /auth/login | src/context/__tests__/AuthContext.test.tsx | Sesión en SecureStore, no contraseñas | CUMPLE | — |
| Auth Register | (auth)/register.tsx | services/api/authService.ts | POST /auth/register | src/services/__tests__/registrationFlow.test.tsx | Registro 202 no crea sesión | CUMPLE | — |
| Auth Logout | (auth)/welcome.tsx, buyer/profile.tsx | services/authSession.ts | POST /auth/logout | src/context/__tests__/AuthContext.test.tsx | Limpia estado, revocation pending | CUMPLE | — |
| Session Restore | AuthProvider (useEffect) | services/sessionStorage.ts | GET /auth/session | src/context/__tests__/AuthContext.test.tsx | SESSION_REPLACED handling | CUMPLE | — |
| Session Replaced | AuthContext (subscribeInvalidation) | services/authSession.ts | — | src/context/__tests__/AuthContext.test.tsx | status='blocked' + re-login | CUMPLE | — |
| Profile | buyer/profile.tsx | services/api/userService.ts | GET/PUT /users/me | src/context/__tests__/AuthContext.test.tsx | editOwnProfile con ownership | CUMPLE | — |
| Account Deletion | components/account/AccountDeletionStatus.tsx | services/accountDeletion.ts | DELETE /account | src/services/__tests__/ | Reautenticación antes de eliminar | CUMPLE | — |
| Buyer Home | buyer/index.tsx | services/mock.ts (mock) / services/api/categoryService.ts | GET /categories | src/navigation/__tests__/buyerFlow.test.tsx | — | CUMPLE | Mock en desarrollo |
| Product Search | buyer/search.tsx | services/api/productService.ts | GET /products | src/services/__tests__/ | — | CUMPLE | — |
| Product Category | buyer/category.tsx | services/api/categoryService.ts | GET /categories/:id | src/services/__tests__/ | — | CUMPLE | — |
| Product Detail | buyer/food/[id].tsx | services/api/productService.ts | GET /products/:id | src/services/__tests__/ | — | CUMPLE | — |
| Cart (single-vendor) | context/CartContext.tsx | services/mock.ts | — | src/context/__tests__/ | Un vendedor por compra | CUMPLE | Regla de negocio en cliente |
| Order Create | buyer/confirm-order.tsx | services/api/orderService.ts | POST /orders | src/services/__tests__/ | validatePushOrder ownership | CUMPLE | — |
| Order List | buyer/orders.tsx | services/api/orderService.ts | GET /orders | src/navigation/__tests__/orderRefresh.test.tsx | — | CUMPLE | — |
| Order Tracking | buyer/order-tracking.tsx | services/api/orderService.ts | GET /orders/:id | src/navigation/__tests__/completedOrderNavigation.test.tsx | — | CUMPLE | — |
| Order Rate | buyer/rate-order.tsx | services/api/orderService.ts | POST /orders/:id/rate | src/services/__tests__/ | — | CUMPLE | — |
| Order Cancel | buyer/cancel-order.tsx | services/api/orderService.ts | POST /orders/:id/cancel | src/services/__tests__/ | — | CUMPLE | — |
| Notifications | buyer/notifications.tsx | services/api/devicePushService.ts | POST /push/register | src/components/push/ | FCM token no en claro | CUMPLE PARCIALMENTE | No test de dispositivo físico |
| QR Delivery | components/seller/DeliveryScanner.tsx | services/api/orderService.ts | POST /orders/:id/delivery-token | — | Token de entrega con validación | CUMPLE | — |
| Seller Activation | seller/activation.tsx | services/api/sellerService.ts | POST /sellers/activate | src/context/__tests__/sellerRefresh.test.tsx | — | CUMPLE | — |
| Seller Products | seller/products.tsx | services/api/productService.ts | GET /sellers/me/products | src/services/__tests__/ | — | CUMPLE | — |
| Seller Orders | seller/orders.tsx | services/api/orderService.ts | GET /sellers/me/orders | src/services/__tests__/ | — | CUMPLE | — |
| Seller Order Detail | seller/order-detail.tsx | services/api/orderService.ts | GET /sellers/me/orders/:id | — | — | CUMPLE | — |
| Product Draft | seller/product-draft.tsx | services/api/productService.ts | POST /products | src/services/__tests__/ | — | CUMPLE | — |
| Product Description AI | seller/product-draft.tsx; seller/products.tsx; components/seller/ProductDescriptionAssistant.tsx | services/api/productDescriptionService.ts; services/authSession.ts | POST /api/v1/products/generate-description | components/seller/__tests__/ProductDescriptionAssistant.test.tsx; services/api/__tests__/productDescriptionService.test.ts | JWT de sesión, Seller activo, sin credenciales AWS, confirmación del usuario | MOBILE IMPLEMENTED | Bedrock E2E NO VERIFICADO (backend 503) |
| Product Photo (Media real) | components/seller/ProductPhotoPanel.tsx; hooks/useProductPhotoFlow.ts | services/api/mediaPr33Client.ts; services/authSession.ts | POST /media/upload-url; PUT S3 firmado; POST /media/{mediaAssetId}/complete; GET /media/{mediaAssetId} | services/__tests__/realPhotoScreens.test.tsx; services/api/__tests__/mediaPr33Client.test.ts | Solo `Approved` asocia; scope account/sessionRevision/productId | CUMPLE | Traza Rekognition NOT VERIFIED |
| FCM Device Token | components/push/OrderPushCoordinator.tsx | services/api/deviceTokenService.ts | POST /devices/token | src/components/push/ | No almacenamiento en claro | CUMPLE PARCIALMENTE | Verificación estática |
| Media/Images | components/catalog/AwsProductImage.tsx | services/api/mediaService.ts | POST /media | src/services/__tests__/realPhotoScreens.test.tsx | Placeholders Unsplash documentados | CUMPLE PARCIALMENTE | Catálogo Buyer aún con placeholders |
| Chat | (No implementado - Etapa 7) | — | — | — | — | NO CUMPLE | Etapa 7 pendiente |
| Admin Dashboard | (No implementado - Etapa 5) | — | — | — | — | NO CUMPLE | Etapa 5 pendiente |

## Trazabilidad post-integración 2026-12-09

| Feature | Screen/Component | Service | Backend endpoint | Tests | Security | Evidence | Status | Gap |
|---|---|---|---|---|---|---|---|---|
| Product Description AI | ProductDescriptionAssistant, product-draft | productDescriptionService, AuthSession | POST /api/v1/products/generate-description | ProductDescriptionAssistant, productDescriptionService | JWT, Seller activo, timeout, no retry | HTTP 200 documentado; model no capturado | CUMPLE PARCIALMENTE | Persisted save autorizado pendiente |
| Bedrock Guardrails | product-draft, product form | useTextModeration, product/review services | POST/PATCH products, activation, profile, reviews | useTextModeration | 422/503 sanitizados; formulario preservado | Contrato y fixtures | CUMPLE PARCIALMENTE | E2E autorizado pendiente |
| Seller Store Moderation | SellerActivationForm, AccountProfileEditor | seller/user services | POST /api/v1/sellers/activation-requests; PATCH /api/v1/sellers/me | seller screens | contenido no se registra | código y contrato | CUMPLE PARCIALMENTE | backend E2E pendiente |
| Buyer Inbox | buyer/(tabs)/notifications | BuyerInboxContext, notificationService | GET /api/v1/notifications | BuyerInboxContext, notificationService | memoria, account isolation | Android 200 documentado | CUMPLE PARCIALMENTE | lectura autenticada completa pendiente |
| Inbox unread count | notifications | notificationService | GET /api/v1/notifications/unread-count | notificationService | reconciliación GET | Android 200 documentado | CUMPLE | — |
| Mark read | notifications | notificationService | PATCH /api/v1/notifications/{id}/read | notificationService | no cuerpo sensible | 200/204 soportados | CUMPLE | — |
| Mark all read | notifications | notificationService | POST /api/v1/notifications/read-all | notificationService | reconciliación por GET | 200/204 soportados | CUMPLE PARCIALMENTE | contrato físico pendiente |
| FCM → inbox invalidation | OrderPushCoordinator | inboxEvents, devicePushRegistration | push + notification GET | inboxPresentation, push tests | ownership y sesión reemplazada | código/test | CUMPLE PARCIALMENTE | entrega física pendiente |
| Review creation | RateOrder | reviewService | POST /api/v1/orders/{orderId}/review | reviewService, reviews | Delivered, own order, 1–5, hasReview | contrato y tests | CUMPLE PARCIALMENTE | POST 201 autorizado pendiente |
| Public Seller Reputation | SellerReputation | reviewService | GET /api/v1/sellers/{sellerId}/reviews; GET seller | reviewService, reviews | solo APPROVED, sin identidad Buyer | código y tests | CUMPLE PARCIALMENTE | 200 autenticado pendiente |
| Seller Mis reseñas | seller/reviews | reviewService | GET /api/v1/sellers/me/reviews | reviewService | ownership seller | código y tests | CUMPLE PARCIALMENTE | 200 autenticado pendiente |
| hasReview | RateOrder | reviewService | seller/order review contract | review tests | evita duplicados | hasReview false + 409 | CUMPLE | — |
| Session refresh | AuthContext | authSession | POST /api/v1/auth/refresh | authSession, security tests | SecureStore, single rotation, SESSION_REPLACED | código/test | CUMPLE | E2E físico pendiente |
| Media/S3/Rekognition | ProductPhotoPanel | mediaPr33Client, useProductPhotoFlow | upload-url; PUT S3; complete; GET media | media tests | solo Approved, ownership | Approved 200 documentado | CUMPLE PARCIALMENTE | traza Rekognition no verificada |

---

## Endpoints del backend extraídos del código

| Endpoint | Servicio | Estado |
|----------|----------|--------|
| POST /auth/login | authService.ts | Implementado en cliente |
| POST /auth/register | authService.ts | Implementado en cliente |
| POST /auth/logout | authService.ts | Implementado en cliente |
| GET /auth/session | sessionStorage.ts | Implementado en cliente |
| GET /categories | categoryService.ts | Implementado en cliente |
| GET /products | productService.ts | Implementado en cliente |
| GET /products/:id | productService.ts | Implementado en cliente |
| POST /orders | orderService.ts | Implementado en cliente |
| GET /orders | orderService.ts | Implementado en cliente |
| GET /orders/:id | orderService.ts | Implementado en cliente |
| POST /orders/:id/rate | orderService.ts | Implementado en cliente |
| POST /orders/:id/cancel | orderService.ts | Implementado en cliente |
| POST /orders/:id/delivery-token | orderService.ts | Implementado en cliente |
| POST /sellers/activate | sellerService.ts | Implementado en cliente |
| GET /sellers/me/products | productService.ts | Implementado en cliente |
| GET /sellers/me/orders | orderService.ts | Implementado en cliente |
| DELETE /account | accountDeletionService.ts | Implementado en cliente |
| POST /devices/token | deviceTokenService.ts | Implementado en cliente |
| POST /media | mediaService.ts | Implementado en cliente |
| POST /products/generate-description | productDescriptionService.ts | Implementado en cliente (IA vía backend; E2E NO VERIFICADO) |
| POST /media/upload-url | mediaPr33Client.ts | Implementado en cliente (VERIFIED 201) |
| PUT <signed S3 URL> | mediaPr33Client.ts | Implementado en cliente (VERIFIED 200) |
| POST /media/{mediaAssetId}/complete | mediaPr33Client.ts | Implementado en cliente (VERIFIED Approved) |
| GET /media/{mediaAssetId} | mediaPr33Client.ts | Implementado en cliente (moderación) |

---

## Gap analysis

| Gap | Prioridad | Descripción |
|-----|-----------|-------------|
| Pruebas en dispositivo físico | P1 | No hay automatización en Android real |
| Suite de pruebas de seguridad | P2 | No hay SAST/DAST automatizado |
| Moderación de imágenes/texto | P2 | Imágenes de producto: backend con estado `Approved` (VERIFIED). Moderación automática de texto de catálogo: no verificada. Traza específica de Rekognition: NOT VERIFIED |
| Bedrock E2E | P1 | Backend respondió 503 `AI_DESCRIPTION_UNAVAILABLE`; falta confirmar una inferencia exitosa |
| Próximo build de Play | P1 | El HEAD contiene funcionalidad post-release (IA + Media); requiere incremento de versionName/versionCode |
| Deep linking | P2 | No configurado ni probado |
| Chat comprador-vendedor | P1 | Etapa 7 pendiente |
| Panel de administración | P1 | Etapa 5 pendiente |
