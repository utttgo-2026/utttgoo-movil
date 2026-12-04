# AUDITORÍA MÓVIL — Validación técnica y física

- **Fecha:** 03/12/2026
- **Branch:** `integration/hrdcore-fcm-20261202`
- **Version:** `1.2.0`
- **Package:** `mx.edu.utt.uttgo`
- **EAS projectId:** `52014672-c800-4cf6-af6a-330cb13986e8`

**Alcance:** preguntas y criterios móviles de Auditoría v2 transcritos en la solicitud, más la ejecución automatizada en dispositivo físico. No se encontró el formulario v2 por separado entre los archivos rastreados; [AUDITORIA_UTTT_GO.md](../AUDITORIA_UTTT_GO.md) es el inventario histórico de Figma, no el formulario v2. `PASS` acredita el criterio tal como está formulado; una prueba simulada no acredita funcionamiento físico. No se enviaron mutaciones al backend.

## Matriz de auditoría

| ID | Criterio auditoría | Estado | Evidencia | Resultado | Pendiente |
|---|---|---|---|---|---|
| M01 | ¿Persiste la sesión al cerrar y reabrir sin logout? | PARTIAL | `index.test.tsx`, `authSession.test.ts`, `sessionStorage.test.ts`, `awsLoginFlow.test.tsx` | SecureStore → identidad/perfil → decisión `/buyer` o `/login` cubierta localmente | Login autorizado, cierre y apertura sin interacción; capturar ruta y eventos sanitizados |
| M02 | ¿Se implementa el logout consumiendo un endpoint? | PASS | `authSession.ts`, `authService.ts`, `awsLoginFlow.test.tsx` | `POST /api/v1/auth/logout`, contrato 204; test verifica método y Bearer sintético | Confirmar 204 y reapertura en `/login`; verificar baja FCM cuando haya registro |
| M03 | ¿Se implementa Push y en qué flujo se usa? | PARTIAL | `OrderPushCoordinator.tsx`, `devicePushRegistration.test.ts`, `deviceTokenService.test.ts`, `orderPushNavigation.test.ts` | FCM nativo Android para cambios de pedidos; registro, rotación y navegación validada con dobles | Firebase, POST real 200/201, recepción primer/segundo plano, tap y DELETE al salir |
| M04 | ¿Qué permisos solicita Android y cómo maneja denegación? | PARTIAL | `app.json`, manifiesto CNG y código de cámara/push | Inventario estático en §2 | Confirmar manifiesto fusionado/aplicación instalada y conceder/denegar en dispositivo |
| M05 | ¿Hay módulo para eliminar la propia cuenta? | PASS | `delete-account.tsx`, `accountDeletion*.ts`, `AccountDeletionFlow.test.tsx`, suites de diario y contrato | Confirmación y reautenticación, diario por cuenta/origen, DELETE propio, GET con prueba, recuperación y limpieza comprobados con fixtures | Prueba física **BLOCKED BY TEST DATA**: solo cuenta desechable autorizada |
| M06 | ¿Se valida la carga de imágenes contra contenido inapropiado? | PARTIAL | `mediaPr33Client.ts`, `productMedia.ts`, `realPhotoScreens.test.tsx`, documentación backend [007](../specs/007-seller-products/backend-handoff.md) | Cliente valida archivo y destino; backend documentado decide moderación. Subida real móvil solo habilitada en desarrollo controlado | Probar una imagen válida con cuenta Seller autorizada y confirmar política de release |
| M07 | ¿Se modera texto inapropiado? | NOT IMPLEMENTED | `apiValidation.ts`, `productForm.ts`, `rate-order.tsx`, contratos móviles | Validar tipo, longitud y forma no modera contenido; no se acreditan reglas para producto, reseñas, chat, notas o perfiles | Contrato backend y regresiones de política para los campos habilitados |
| M08 | ¿Funciona el QR de entrega comprador y el escáner vendedor? | BLOCKED | `DeliveryQrCard.tsx`, `DeliveryScanner.tsx`, `orderJourneyScreens.test.tsx` | Emisión, escaneo y confirmación cubiertos localmente con mocks; sin ejecución en teléfono | Dispositivo, cuentas Buyer/Seller y pedido autorizado en `Ready` |
| M09 | ¿Se ejecuta una suite automatizada con dispositivo físico desde terminal? | NOT IMPLEMENTED | `package.json`, scripts, workflows y fuentes rastreadas | Sin Maestro, Detox, Appium, instrumentación Gradle ni runner ADB. Jest no ejecuta el dispositivo | Implementar runner y ejecutar en teléfono conectado con conteo y artefacto |
| M10 | ¿Cuántos endpoints se consumen y qué evidencia existe por endpoint? | PASS | §3: llamadas y servicios trazados a tests | Inventario de 35 operaciones alcanzables, incluidas las condicionales | Mantener trazabilidad cuando cambien contratos |
| M11 | ¿En qué pantallas faltan pruebas unitarias, de seguridad o integración? | PASS | §4: matriz de rutas y flujos | Brechas explícitas; integración local y física separadas | Cerrar las brechas de cobertura e integración real |
| M12 | ¿Cuántas pruebas hay por tipo y qué cobertura tienen? | PASS | §5: clasificación exclusiva con conteos Jest | Conteos por finalidad predominante, no por etiqueta informal | Mantener clasificación al agregar suites |
| M13 | ¿Hay evidencia de DevSecOps y OWASP Mobile? | PARTIAL | §6: workflows, npm Audit, SecureStore, transporte y autorización | Controles implementados, varios acreditados solo localmente | Verificar CI remoto del SHA final y controles en APK/dispositivo |
| M14 | ¿Hay agentes, Skills, MCP, memoria, ML o IA generativa? | PASS | §7: inventario de evidencia, incluido valor cero | Se reporta lo documentado y se distingue cliente móvil de backend | Aportar evidencia adicional si se declara uso fuera del repositorio |
| M15 | ¿Arranca el development build físico con Metro y sin error de EventEmitter? | BLOCKED | Prebuild CNG y export Metro Android de Parte 2, `adb devices -l` vacío en esta revisión | No se ejecutó Gradle para instalar ni se comprobó runtime; sin prueba en Expo Go | Conectar un teléfono autorizado y confirmar instalación, ejecución y consola |

## 1. Evidencia física y Firebase

`adb devices -l` devolvió únicamente `List of devices attached`. **PHYSICAL DEVICE = BLOCKED**. No hay archivo local en la raíz ni `GOOGLE_SERVICES_JSON` con archivo válido: **FIREBASE_CONFIG_PRESENT = NO / FIREBASE CONFIG FILE REQUIRED**. `git check-ignore` confirma la regla; `git ls-files` no encuentra el archivo ni keystores. Se puede verificar la resolución de `android.googleServicesFile` sin mostrar valores privados cuando se proporcione el archivo legítimo para `mx.edu.utt.uttgo`.

**FIREBASE SHA REQUIRED = NO** para FCM estándar. No se encontró una integración Firebase Auth/Google Sign-In que requiera SHA en el móvil. Si se añade una función que lo requiere, usar el certificado del binario instalado: Play Console → Integridad de la app → certificado de firma para instalación desde Play; para cliente local, el certificado que efectivamente lo firmó. No sustituir la firma de Play ni la upload key.

- **Build, Metro, EventEmitter, login, restauración:** smoke test manual Expo Go acreditado el 04/12/2026 en dispositivo físico (`npx expo start --go --lan -c`): arranque PASS, login PASS, navegación básica PASS, session restore PASS, logout PASS, restore after logout PASS, EventEmitter NO reproducido. FCM remoto sigue **BLOCKED / PENDING DEVELOPMENT BUILD** (no disponible en Expo Go Android). Ruta observada según flujo manual; capturas sanitizadas de eventos de arranque no adjuntas. Para el acta formal, capturar `SECURESTORE_READ_SUCCESS`, `SESSION_FOUND`, `SESSION_VALIDATE_SUCCESS`, `PROFILE_LOAD_SUCCESS`, `AUTH_HYDRATION_COMPLETE` y `NAVIGATION_DECISION`, sin valores de sesión.
- **Logout:** test con doble acredita `POST /auth/logout` autenticado y limpieza local. La baja de dispositivo se intenta antes de revocar; si falla, queda pendiente, no se certifica éxito remoto. Después de logout, la ruta esperada al reabrir es `/login`. Ambas comprobaciones físicas pendientes.
- **Push:** `order.created` + `Pending` para Seller; `order.status.changed` + `Accepted`, `InPreparation`, `Ready` o `Delivered` para Buyer. Pide permiso explícito, usa `getDevicePushTokenAsync`, envía el token FCM nativo e ID de instalación al backend, y persiste `deviceTokenId` y hash, no el token en claro. Al tocar: parseo/allowlist, deduplicación `eventId`, GET autenticado, ownership Buyer o negocio Seller y solo entonces navegación. El envío lo inicia el backend a través de Firebase; no se acreditó tráfico real, token, alta, recepción, tap ni baja. **REMOTE PUSH FCM = BLOCKED / PENDING DEVELOPMENT BUILD** (04/12/2026).
- **QR:** Buyer genera y muestra la credencial de entrega en seguimiento; Seller escanea en detalle del pedido y confirma al backend. Sin datos de pedido ni teléfono: `QR E2E = BLOCKED BY TEST DATA`, además del bloqueo ADB.
- **Baja:** reautenticación y confirmación explícita, `operationId` y `proof`, envío propio, recuperación `Processing` y resultado/limpieza local con contratos simulados. No se acreditó una cuenta segura ni se probó contra producción.
- **Imágenes:** selección local, MIME/tamaño/bytes, `POST /media/upload-url`, PUT binario a URL firmada, `POST /media/confirm` (no se consume `complete`), consulta de moderación; solo `Approved` permite asociar a un producto. Devuelve `imageUrl` o se mantiene/rechaza según estado. El handoff backend documenta Rekognition; no es atestación del despliegue vigente. La subida real móvil está cerrada fuera de desarrollo controlado. No se subió ninguna imagen en esta revisión.
- **Texto:** producto, notas y perfiles validan forma/longitud, sin clasificación semántica documentada. Reseñas son mock o estado pendiente; no hay endpoint móvil de publicación de reseñas/chat en el inventario. No se comprobó un servicio backend de moderación semántica. No contabilizar validación de DTO como moderación.

## 2. Permisos Android

Inventario exacto del **manifiesto principal generado** (`android/app/src/main/AndroidManifest.xml`, CNG local de desarrollo) y permisos de librería identificados. Sin APK instalado ni manifiesto final fusionado inspeccionado; el inventario efectivo por variante permanece pendiente. `GRANTED` significa observado en dispositivo, no inferido.

| Permiso | Declared | Requested at runtime | Granted | Denied handling |
|---|---|---|---|---|
| `CAMERA` | Sí; cámara en config resuelta/manifiesto | Sí: escáner Seller y foto Seller | No medido | El escáner no abre; mensaje/ajustes cuando no puede pedir de nuevo; foto muestra error |
| `POST_NOTIFICATIONS` | Sí; `app.json` y manifiesto | Sí en Android aplicable al activar avisos | No medido | La pantalla ofrece abrir ajustes; no se registra sin permiso |
| `INTERNET` | Sí, manifiesto | No, permiso normal | No medido | Fallos de transporte manejados por cliente, no diálogo |
| `VIBRATE` | Sí, manifiesto | No, permiso normal | No medido | N/A: no se encontró solicitud explícita |
| `READ_EXTERNAL_STORAGE` | Sí en dev CNG; bloqueado por perfil production | No se llama a solicitar; selector del sistema para foto | No medido | Sin acceso requerido para continuar; selección cancelable |
| `WRITE_EXTERNAL_STORAGE` | Sí en dev CNG; bloqueado por perfil production | No identificado | No medido | N/A; revisar fusión y retirar sobrantes si aplica |
| `RECORD_AUDIO` | Sí en dev CNG; `expo-camera` tiene `recordAudioAndroid: false` | No identificado | No medido | N/A; revisar origen de la declaración y necesidad en variante final |
| `SYSTEM_ALERT_WINDOW` | Sí en dev CNG; bloqueado por perfil production | No identificado | No medido | N/A: permiso especial sin solicitud identificada |
| `RECEIVE_BOOT_COMPLETED` | Declarado por manifiesto de `expo-notifications` | No, permiso normal | No medido | N/A: sujeto a fusión final |

## 3. Inventario de endpoints consumidos

**TOTAL ENDPOINTS CONSUMED = 35**: 31 rutas AWS/API (incluye `/health` de desarrollo), 2 de Supabase Auth y 2 operaciones con una URL temporal de S3. La unidad es método + patrón de destino, no cada ID, consulta, renovación o pantalla. Prefijo `A` = `/api/v1`; S3 cuenta por método aunque use URLs distintas. Se excluyen servicios huérfanos (`adminService`, `sellerService.getById`, `mediaService` legacy), simuladores, helpers de diagnóstico y transporte previo Expo push; no se cuentan `complete`, password reset ni URLs capturadas solo en documentación. FCM downstream y apertura de páginas legales externas no son endpoints de aplicación consumidos directamente por el cliente.

En la tabla el nombre abreviado de una suite indica una prueba localizada (consultable por nombre en `src/**/__tests__`); `—` indica que no se acreditó prueba específica de ese tipo. **Integración local** significa componentes/servicios coordinados con transporte o dependencias sustituidas. El workflow `backend-smoke.yml` también incluye un GET de salud remoto, no ejecutado en esta corrida.

| ID | Method | Route | Service | Screen/flow | Unit test | Security test | Integration test local |
|---|---|---|---|---|---|---|---|
| E01 | GET | `/health` | `healthService` | Login diagnóstico `__DEV__` | `services` | `httpClient` | — |
| E02 | POST | `A/auth/login` | `authService` | Login y reautenticación | `services`, `authSession` | `httpClient`, `authSession` | `awsLoginFlow`, `accountDeletion` |
| E03 | POST | `A/auth/register` | `authService` | Registro | `services` | `registrationSecurity`, `httpClient` | `registrationFlow`, `authRouterFlow` |
| E04 | GET | `A/auth/me` | `authService` | Arranque, login y controles privados | `sessionContract` | `authSession`, `sessionContract` | `awsLoginFlow`, `sellerRefresh` |
| E05 | POST | `A/auth/logout` | `authService` | Perfil/logout y reintento | `authSession` | `authSession` | `awsLoginFlow` |
| E06 | GET | `A/users/me` | `userService` | Arranque, perfil y operaciones privadas | `services`, `sessionContract` | `authSession`, `sessionContract` | `awsLoginFlow` |
| E07 | PATCH | `A/users/me` | `userService` | Editar perfil personal | `services`, `apiValidation` | `apiValidation`, `awsLoginFlow` | `awsLoginFlow` |
| E08 | DELETE | `A/users/me` | `accountDeletionTransport` | Eliminar cuenta propia | `accountDeletionService` | `accountDeletion`, `accountDeletionJournal` | `accountDeletion` |
| E09 | GET | `A/users/me/deletion/{operationId}` | `accountDeletionTransport` | Seguimiento y recuperación | `accountDeletionService` | `accountDeletion`, `accountDeletionJournal` | `accountDeletion` |
| E10 | POST | `/auth/v1/verify` | `supabase/verificationClient` | Verificar correo OTP | `verificationClient` | `verificationClient` | `sdkTransport`, `verificationScreen` |
| E11 | POST | `/auth/v1/resend` | `supabase/verificationClient` | Reenviar OTP | `verificationClient` | `verificationClient` | `sdkTransport`, `verificationScreen` |
| E12 | GET | `A/categories` | `categoryService` | Catálogo, filtros y alta de producto | `commercialContracts` | — | `awsCatalog` |
| E13 | GET | `A/products` | `productService` | Catálogo Buyer | `catalogQueryRegression` | `httpClient`, `catalogQueryRegression` | `awsCatalog` |
| E14 | GET | `A/products/{id}` | `productService` | Detalle, renovación y consulta Seller | `catalogQueryRegression`, `commercialContracts` | `productImageContract`, `commerceSession` | `productImageRenewal`, `awsCatalog`, `sellerScreens` |
| E15 | POST | `A/products` | `productService` | Publicar producto | `commercialContracts` | `commerceSession`, `apiValidation` | `sellerScreens`, `realPhotoScreens` |
| E16 | PATCH | `A/products/{id}` | `productService` | Editar producto/foto | `commercialContracts` | `commerceSession`, `apiValidation` | `sellerScreens`, `realPhotoScreens` |
| E17 | PATCH | `A/products/{id}/availability` | `productService` | Pausar/reactivar producto | `pr24Contracts` | `commerceSession` | `sellerScreens` |
| E18 | POST | `A/sellers/activation-requests` | `sellerService` | Activación Seller | `commercialContracts` | `sellerSession` | `sellerScreens`, `sellerRefresh` |
| E19 | GET | `A/sellers/me` | `sellerService` | Entrada a Seller, roles y ownership | `services` | `sellerSession`, `commerceSession` | `sellerRefresh`, `awsLoginFlow` |
| E20 | PATCH | `A/sellers/me` | `sellerService` | Editar negocio | `services`, `apiValidation` | `awsLoginFlow`, `apiValidation` | `awsLoginFlow` |
| E21 | POST | `A/orders` | `orderService` | Confirmar compra | `buyerOrdersPr27` | `commerceSession` | `awsOrderFlow`, `orderJourneyScreens` |
| E22 | GET | `A/orders/mine` | `orderService` | Mis pedidos Buyer | `buyerOrdersPr27` | `commerceSession` | `awsOrderFlow`, `orderRefresh` |
| E23 | GET | `A/sellers/me/orders` | `orderService` | Pedidos Seller | `orderJourneyContracts` | `commerceSession` | `orderJourneyScreens` |
| E24 | GET | `A/orders/{id}` | `orderService` | Comprobante, seguimiento, cancelación, Seller y tap push | `buyerOrdersPr27` | `commerceSession`, `orderPushNavigation` | `awsOrderFlow`, `orderJourneyScreens` |
| E25 | POST | `A/orders/{id}/cancel` | `orderService` | Cancelar pedido Buyer | `orderJourneyContracts` | `commerceSession` | `orderJourneyScreens` |
| E26 | PATCH | `A/orders/{id}/status` | `orderService` | Actualizar estado Seller | `orderJourneyContracts` | `commerceSession` | `orderJourneyScreens` |
| E27 | POST | `A/orders/{id}/delivery-token` | `orderService` | QR Buyer | `orderJourneyContracts` | `commerceSession` | `orderJourneyScreens` |
| E28 | POST | `A/orders/{id}/delivery-confirmations` | `orderService` | Escáner Seller | `orderJourneyContracts` | `commerceSession`, `orderJourneyContracts` | `orderJourneyScreens` |
| E29 | POST | `A/notifications/device-tokens` | `deviceTokenService` | Avisos; login/restore y token rotation | `deviceTokenService` | `devicePushRegistration`, `deviceTokenService` | — para UI→native→API |
| E30 | DELETE | `A/notifications/device-tokens/{id}` | `deviceTokenService` | Cierre de sesión | `deviceTokenService` | `devicePushRegistration`, `authSession` | — para UI→native→API |
| E31 | POST | `A/media/upload-url` | `mediaPr33Client` | Seller foto controlada | `mediaPr33Client` | `mediaPr33Transport` | `realPhotoScreens` |
| E32 | PUT | URL temporal S3 de subida | `mediaPr33Client` / `expo/fetch` | Subir bytes | `mediaPr33Client` | `mediaPr33Transport`, `mediaContracts` | `realPhotoScreens` con doble |
| E33 | POST | `A/media/confirm` | `mediaPr33Client` | Confirmar asset | `mediaPr33Client` | `mediaPr33Transport` | `realPhotoScreens` |
| E34 | GET | `A/media/{assetId}` | `mediaPr33Client` | Estado de moderación | `mediaPr33Client` | `mediaPr33Transport`, `commerceSession` | `realPhotoScreens` |
| E35 | GET | URL temporal S3 de lectura | `RefreshingProductImage` / `expo-image` | Catálogo, detalle y vista Seller según datos | `productImageContract`, `foodMedia` (contrato/render) | `productImageContract` | `productImageRenewal` (renovación simulada, sin descarga real) |

## 4. Matriz comprobable por pantalla

`PASS` significa que se encontró cobertura representativa de esa capa en pantalla o en el servicio directamente reutilizado; no implica todos los caminos. `MISSING` significa que no se acreditó cobertura específica de esa capa. `N/A`: sin contrato diferenciado de seguridad para listado público; aplica el control transversal de transporte, no una prueba de autorización de la pantalla. **Todas las pantallas con endpoint tienen pendiente cobertura física**. Guardas transversales (`_layout`, `RequireSession`, `OrderPushCoordinator`) se registran aparte para evitar contar cada pantalla protegida como consumidora de todos los endpoints globales.

| Screen | Endpoints | Unit | Security | Integration local | Physical |
|---|---|---|---|---|---|
| `/` y bootstrap global | E04, E06, E09, E29 | PASS | PASS | PASS | MISSING |
| `/login` | E01–E02, E04, E06; alta push transversal E29 | PASS | PASS | PASS para auth; E01/E29 MISSING | MISSING |
| `/register` | E03 | PASS | PASS | PASS | MISSING |
| `/verify-email` | E10–E11 | PASS | PASS | PASS | MISSING |
| `/buyer`, `/buyer/search`, `/buyer/category`, `/buyer/available-now` | E12–E13, E14 al renovar, E35 | PASS | PASS (contrato imagen/URL) | PASS en catálogo compartido; MISSING descarga real | MISSING |
| `/buyer/filters` | E12 | PASS | N/A (categorías públicas) | MISSING específica para UI+servicio | MISSING |
| `/buyer/food/[id]` | E14, E35 | PASS | PASS | PASS simulado; MISSING descarga real | MISSING |
| `/buyer/confirm-order` | E21 | PASS | PASS | PASS | MISSING |
| `/buyer/order-created` | E24 si requiere consulta | PASS | PASS | PASS | MISSING |
| `/buyer/orders` | E22 | PASS | PASS | PASS | MISSING |
| `/buyer/order-tracking` | E24, E27 | PASS | PASS | PASS | MISSING |
| `/buyer/cancel-order` | E24–E25 | PASS | PASS | PASS | MISSING |
| `/buyer/notifications` y coordinador push (tap/rotación) | E29, E24 | PASS en servicios; MISSING componente coordinador aislado | PASS a nivel parseo/ownership simulado | MISSING de tap/rotación nativos desde UI | MISSING |
| `/buyer/profile` y reintento `RequireSession` | E30, E05 | PASS | PASS | PASS logout; MISSING baja nativa integrada | MISSING |
| `/buyer/edit-profile` | E04, E06–E07 | PASS | PASS | PASS de servicio/contexto; MISSING flujo completo de edición UI→API | MISSING |
| `/buyer/delete-account` y overlay raíz | E02, E04, E06, E08–E09 | PASS | PASS | PASS para coordinador/UI con dobles | MISSING |
| `/seller`, `/seller/activation` | E04, E06, E18–E19 | PASS | PASS | PASS | MISSING |
| `/seller/edit-profile` | E04, E06, E19–E20 | PASS | PASS | PASS de servicio/contexto; MISSING flujo completo de edición UI→API | MISSING |
| `/seller/products` | E19, E14, E16–E17, E31–E35 condicionales | PASS | PASS | PASS con dobles; MISSING moderación/almacenamiento reales | MISSING |
| `/seller/product-draft` | E12, E15, E19, E31–E35 condicionales | PASS | PASS | PASS con dobles; MISSING moderación/almacenamiento reales | MISSING |
| `/seller/orders` | E19, E23 | PASS | PASS | PASS | MISSING |
| `/seller/order-detail` | E19, E24, E26, E28 | PASS | PASS | PASS | MISSING |

Rutas **sin consumo dedicado**, fuera de la matriz: `/welcome`, `/forgot-password` (sin envío), `/buyer/account-settings` (navegación), `/buyer/order-data` (preparación local; confirmación hace POST), `/buyer/rate-order` (mock/pantalla pendiente), `/demo-one`, `/demo-two` y not-found. Las marcas físicas MISSING de la tabla son el inventario explícito, no una suposición de que falte todo Jest.

## 5. Pruebas, conteos y reproducibilidad

Clasificación excluyente **por propósito predominante de suite**; las aserciones heterogéneas no se duplican. Seguridad primero en suites explícitas de validación de frontera, contratos de sesión, guardas, procedencia/proof o red privada. Integración para composición de pantalla, contexto o servicios con dobles. Otras para navegación/animación/layout/demo sin verificar HTTP real. El resto son unitarias de servicio, helper o contrato. El número de cada categoría se obtiene sumando casos ejecutados en el JSON de Jest, no contando archivos ni llamadas `test.each` en texto.

| Tipo exclusivo | Suites | Tests | Regla reproducible (basename de suite sin `.test.*`) |
|---|---:|---:|---|
| Unit | 40 | **461** | Todas las suites restantes |
| Security | 10 | **221** | `registrationSecurity`, `apiValidation`, `sessionContract`, `httpClient`, `RequireSession`, `accountDeletionJournal`, `mediaPr33Transport`, `verificationClient`, `devicePushRegistration`, `orderPushNavigation` |
| Integration | 20 | **251** | `AccountDeletionFlow`, `AuthContext`, `sellerRefresh`, `catalogRefresh`, `orderRefresh`, `accountDeletion`, `authRouterFlow`, `awsCatalog`, `awsLoginFlow`, `awsOrderFlow`, `orderJourneyScreens`, `otpLoginTransition`, `pr33Screens`, `productImageRenewal`, `realPhotoScreens`, `registrationFlow`, `sellerScreens`, `verificationScreen`, `initialization`, `sdkTransport` |
| Other | 11 | **99** | `demo`, `foodMedia`, `responsiveGrid`, `responsive`, `buyerFlow`, `completedOrderNavigation`, `motion`, `navigation`, `tabMotionFlow`, `useSafeBack`, `index` (ruta de arranque con contexto sustituido) |
| **Total** | **81** | **1032** | **0 fallidas** |

Reproducir en PowerShell con `cmd /d /c 'npm run test:ci -- --json --outputFile=audit-jest.json'` (guardar el artefacto fuera de Git). Por cada `testResults[]`, clasificar su basename con las listas anteriores y sumar `assertionResults.length` una vez. La cobertura del gate CI se mide sobre el alcance de `collectCoverageFrom` en `package.json`: **94.7% líneas**, **85.5% ramas**, **88.49% sentencias**, **91.95% funciones**. Regresión complementaria: TypeScript sin errores, lint 0 errores y 22 advertencias, Expo Doctor 20/20, Expo install check PASS y npm Audit 0 crítico/0 alto/26 moderados.

**Automatización física: NOT IMPLEMENTED.** Herramienta: ninguna. Casos ejecutados / aprobados / fallidos en teléfono: **0 / 0 / 0 (sin ejecución)**. `npm test`/`test:ci` son Jest en el host. El workflow de backend smoke no usa un teléfono. El comando de instalación Expo y la exportación del bundle tampoco son una suite instrumentada.

## 6. DevSecOps y OWASP Mobile Top 10 (2024)

Revalidación local del 04/12/2026 con el lockfile final (`cross-spawn` 7.1.2 y `ws` 7.5.14/8.23.1): `npm ci` seguido de `npm audit --audit-level=high` confirma 0 críticos, 0 altos y 26 moderados. Sin nueva evidencia física ni cambios en los estados de la matriz.

| Control | Implementado | Evidencia | Gap |
|---|---|---|---|
| CodeQL, Gitleaks y Dependency Review | Sí, configurados | [security.yml](../.github/workflows/security.yml) | GitHub Actions del SHA final no ejecutado en esta revisión; prueba local solo por patrón/nombre para secretos |
| npm Audit y escaneo de dependencias | Sí | `npm audit --audit-level=high` local, Dependabot y `security.yml` | 26 moderados fuera del umbral; revisar por separado |
| CI gates y trazabilidad | Sí | [ci.yml](../.github/workflows/ci.yml), Quality Gate, Expo Doctor, cobertura, SDD Traceability | Falta confirmar los checks remotos del SHA final |
| SecureStore | Sí | `sessionStorage`, `accountDeletion` y `devicePushRegistration` | Verificar instalación, backup/logs y reapertura física |
| HTTPS/TLS | Sí en frontera cliente | `httpClient`, `accountDeletionService`, `mediaPr33Client`, `verificationClient`; excepción `/health` sin credenciales de desarrollo | No se midió red ni configuración TLS del dispositivo/despliegue |
| Validación de entradas/salidas | Sí cliente | `apiValidation`, contratos sesión/órdenes, allowlist S3 y push | Cobertura backend completa no acreditada; moderación semántica ausente |
| Gestión de secretos | Sí en configuración | `.gitignore`, variables/Secrets y análisis local del índice; el JWT no se imprime ni se conserva FCM raw | Provisión privada Firebase; verificar credenciales y ejecución remota |
| Auth y sesión | Sí cliente | AuthSession, perfil activo, recuperación 401, baja/revocación, tests con token sintético | Falta probar identidad, ownership, revocación y almacenamiento en dispositivo/backend real |
| Permisos | Parcial | Inventario §2 y código de permisos puntuales | Fusionar manifiestos, verificar mínimos y prompts físicos |
| Push payload authorization | Sí cliente | `parseOrderPushPayload`, `validatePushOrder`, dedupe; validación con pruebas | Acreditar FCM Android y tap con un pedido de otra cuenta de prueba controlada, sin usar datos ajenos reales |

| Riesgo OWASP | Estado | Evidencia y brecha |
|---|---|---|
| M1 Uso indebido de credenciales | PASS | SecureStore, logout/retiro y no logging de JWT; límite: inspección de código y pruebas locales |
| M2 Cadena de suministro insegura | PARTIAL | Gate audit alto/crítico local OK, lockfile reproducible; no se verificó CI remoto y quedan moderados |
| M3 Autenticación/autorización insegura | PARTIAL | Sesión y ownership probados con dobles; falta verificación en dispositivo/backend |
| M4 Validación de entrada/salida insuficiente | PARTIAL | DTO, payload, IDs y formatos validados; sin matriz end-to-end de todos los contratos |
| M5 Comunicación insegura | PARTIAL | HTTPS/redirect/origen protegidos por cliente; falta inspección del tráfico y del APK |
| M6 Privacidad insuficiente | PARTIAL | Baja propia y minimización en logs/proofs documentadas; purga y flujos físicos pendientes |
| M7 Protecciones binarias insuficientes | BLOCKED | Sin APK final inspeccionado; no se acredita resistencia a alteración |
| M8 Configuración insegura | PARTIAL | EAS, permisos y HTTPS preservados; faltan las pruebas de manifiesto final y provisión Firebase |
| M9 Almacenamiento inseguro | PARTIAL | SecureStore y pruebas de retiro/recuperación; falta inspección en dispositivo y de backups |
| M10 Criptografía insuficiente | PARTIAL | SecureStore plataforma, hashes identificadores y transporte TLS; sin auditoría de claves o del despliegue |

**Estimated security compliance: 10% con evidencia suficiente para marcar PASS** (1/10 riesgos en el alcance local); 8 parciales y 1 bloqueado, sin crédito fraccional. No es una certificación MASVS, un pentest ni una evaluación del backend de producción. Método conservador: contar únicamente controles de cada riesgo cerrados con la evidencia disponible y dejar los restantes abiertos.

## 7. IA, MCP, Skills y memoria

| Tema | Evidencia de repositorio | Resultado |
|---|---|---|
| Agentes IA | [`AGENTS.md`](../AGENTS.md) documenta reglas SDD para agentes/desarrolladores | 1 guía operativa; 0 definiciones de agentes IA integrados al móvil acreditadas |
| Skills | No se localizaron `SKILL.md` ni configuración de Skills rastreada | 0 acreditadas en el repo |
| MCP | No se localizaron configuración ni servidores MCP versionados | 0 acreditados |
| Memoria | [`memoria.md`](../memoria.md), [`SDD_CHANGELOG.md`](../SDD_CHANGELOG.md) | 1 memoria principal, changelog complementario |
| Machine Learning | Handoff backend de medios documenta AWS Rekognition | 0 modelos ejecutados por la app móvil; 1 integración backend documentada, pendiente de verificación física |
| IA generativa | No se encontró función o proveedor de IA generativa del producto en código/contratos revisados | 0 acreditadas; guía de agentes no equivale a una función del producto |

## AUDITORÍA MÓVIL — RESUMEN EJECUTIVO

| TOTAL CRITERIOS | PASS | PARTIAL | BLOCKED | NOT IMPLEMENTED | N/A | COMPLIANCE ESTIMATE |
|---:|---:|---:|---:|---:|---:|---:|
| 15 | 6 | 5 | 2 | 2 | 0 | **40%** |

`6 ÷ 15`: los criterios parciales, bloqueados y no implementados cuentan cero. Los PASS de logout y módulo de baja acreditan que la implementación existe y tiene pruebas, no ejecución física. El PASS de inventarios acredita que se documentó la cobertura, no que todas las pantallas estén cubiertas.

**P0 para 100%**

1. Conectar un Android físico autorizado; obtener evidencia de arranque del development client, Metro y ausencia de fallo EventEmitter. Comprobar lectura/restauración, POST logout y reapertura sin sesión.
2. Proveer `google-services.json` legítimo e ignorado; verificar permiso en ejecución, registro FCM, envío real en ambos estados, tap con ownership, rotación y baja en logout.
3. Verificar manifiesto fusionado y concesión/denegación de cámara/push; reproducir QR Buyer → escaneo Seller → confirmación en pedido autorizado. Acreditar baja física con cuenta desechable y una subida de imagen válida en ambiente autorizado.
4. Implementar automatización real en dispositivo y conservar el artefacto con los resultados. Completar las brechas de pantalla y pruebas contra un entorno seguro.
5. Acordar e implementar el contrato de moderación de texto para los campos habilitados y comprobarlo con pruebas autorizadas; confirmar la política de moderación de imágenes aplicable a release.
6. Obtener resultados de CI para el SHA final, verificar provisión de secretos y revisar transporte, privacidad, almacenamiento, permisos e integridad del APK según el alcance OWASP.

**Release:** sin modificación de `main`, Google Play, Closed Testing ni credenciales de firma. Sin build EAS, submit ni push. El informe documenta qué falta para una demostración física, no la sustituye.
