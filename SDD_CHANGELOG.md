# UTTT-Go Móvil — SDD Change Log

## 04/12/2026 — Smoke test manual Expo Go acreditado (gate commit)

Prueba manual en dispositivo físico Android con `npx expo start --go --lan -c`: arranque de la app PASS, login PASS, navegación básica PASS, restauración de sesión PASS, logout PASS, reapertura sin sesión PASS y `EventEmitter` no reproducido. FCM remoto permanece **BLOCKED / PENDING DEVELOPMENT BUILD** por indisponibilidad en Expo Go Android; no se convierte Push a PASS. TypeScript 0 errores, lint 0 errores, security gate HIGH/CRITICAL PASS (lockfile final con cross-spawn 7.1.2 y ws ≥7.5.14/8.23.1) y Expo Doctor 20/20. Gate previo al commit de `AGENTS.md` satisfecho.

## 04/12/2026 — Security High/Critical gate = PASS (lockfile final)

El bloqueo registrado en la validación inicial HRDCORE/FCM queda remediado. Sin overrides ni cambios adicionales a `package.json`, el lockfile pasa de `cross-spawn` 7.0.6 a 7.1.2, `ws` raíz 7.5.13 a 7.5.14 y `ws` de jsdom 8.22.1 a 8.23.1. La copia de `ws` de Expo permanece en 8.23.1. Tras `npm ci`, `npm audit --audit-level=high` pasa: 0 críticos, 0 altos y 26 moderados. TypeScript sin errores, lint 0 errores/22 avisos, Jest 81 suites/1032 pruebas aprobadas, Expo Doctor 20/20 y dependencias Expo alineadas. La prueba física sigue pendiente.

## Auditoría móvil v2 — 03/12/2026

[Informe de auditoría móvil](docs/AUDITORIA_MOVIL_FINAL_2026-12-03.md): 35 endpoints inventariados y 81 suites/1032 pruebas locales aprobadas, con clasificación exclusiva y cobertura de CI. El gate npm Audit pasa (0 altos/críticos). ADB sin dispositivo autorizado y Firebase sin archivo; la evidencia física permanece pendiente. No existe suite automatizada sobre teléfono ni se acreditó moderación semántica de texto.

## Validación local HRDCORE/FCM — prueba física pendiente

SDK 58 verificado con instalación limpia, TypeScript tras regenerar tipos de rutas, Expo Doctor 20/20 y lint 0 errores/22 avisos. Jest: 81 suites/1032 pruebas, incluido el gate de cobertura. Metro excluye `src/app/**/__tests__` del bundle para conservar la regresión de arranque sin registrarla como pantalla. Prebuild CNG Android confirma `mx.edu.utt.uttgo` y `1.2.0`. ADB sin dispositivo y Firebase sin archivo: no se acreditan sesión en frío, entrega FCM ni otros flujos físicos. El gate npm Audit sigue bloqueado por hallazgos preexistentes alto y crítico; no se modifican sus umbrales.

## Validación móvil final y device tokens — EN PRUEBAS

`main` se actualizó al merge `d40b8af` y el trabajo continúa en `feature/final-mobile-validation`. El baseline real de esta rama fue 72 suites y 923 tests aprobados; tras integrar device tokens quedó en 73 suites y 930 tests aprobados. TypeScript mantiene 0 errores, lint 0 errores/22 avisos preexistentes, Expo Doctor 20/20, dependencias alineadas y diff check sin errores. Se integró `POST /api/v1/notifications/device-tokens` y la baja `DELETE /api/v1/notifications/device-tokens/{deviceTokenId}` con registro solo tras sesión válida, deduplicación por ciclo, baja no bloqueante durante logout y sin persistir/loguear el token Expo. E2E físico auth/seller/orders/QR/push continúa pendiente.

## Verificación local para HRDCORE — 2026-12-02

Se alinearon `expo`, `@expo/ui`, `expo-file-system`, `expo-notifications` y `expo-router` con las versiones recomendadas del SDK 58. TypeScript sin errores, Jest 991/991 en 72 suites, lint con 0 errores y 21 avisos previos, Expo Doctor 20/20 y bundle Android de Hermes generado. La prueba física documentada hasta «Verificar identidad» corresponde a una revisión anterior; falta confirmar la revisión actual en Expo Go. La entrega real de notificaciones requiere un build Android con Firebase.

**Excepción autorizada por el mantenedor (2026-12-02):** se permite el commit y push de esta revisión a `HRDCORE` con la prueba física de Expo Go pendiente. La autorización se limita a este push y no habilita un merge ni un release.

## Aislamiento del diario de baja (005)

El seguimiento se separa por hash de origen HTTPS e identidad validada. Los diarios v1 se copian y verifican sin borrado, los ambiguos bloquean nuevas bajas pero no el login de otras cuentas, y los `409` se archivan antes de otro intento. Un puntero de seguimiento y marcador de migración permiten reinicio/limpieza sin resucitar el v1; reserva serializada impide doble envío entre coordinadores. Pendiente verificación física de esta migración en dispositivo compartido; ver `docs/ELIMINACION_CUENTA_BUILD.md`.

## Baja propia en Expo Go y builds oficiales (005)

`AuthSession` dispone del servicio HTTPS sin manifiesto especial ni autorización de prueba. Buyer, Seller y rol combinado requieren reautenticación y confirmación separada. Los registros v1 terminales no bloquean un nuevo intento manual; los pendientes se conservan. Suite vigente: 962 pruebas en 68 suites, TypeScript sin errores, Expo Doctor 20/20 y bundle Android HTTP 200. El mantenedor acreditó acceso físico a Verificar identidad con una cuenta distinta; faltan prueba completa del build general y aislamiento del diario `possible` de otra cuenta antes de distribución. Ver `docs/ELIMINACION_CUENTA_BUILD.md`.

Las pantallas de eliminación muestran únicamente advertencias, verificación de identidad, confirmación y seguimiento. Se retiraron marcas de versión, diagnósticos de transporte y acciones de reconciliación de la interfaz. La restricción de disponibilidad se conserva. 971 pruebas locales aprobadas y TypeScript limpio.

El piloto de recuperación recalcula la elegibilidad al abrir/cerrar la ventana y volver a primer plano. El diagnóstico muestra el modo y las fechas UTC cargadas; el manifiesto y bundle Android de la revisión nueva se verificaron por LAN, no en el teléfono.

La reconciliación excepcional del piloto requiere confirmación actual de Backend, identidad activa, diario ausente y permiso anterior consumido. Guarda un evento nuevo ligado al sucesor; no reconstruye el comprobante de `409` ni modifica diarios existentes.

La reconciliación de un `409` con comprobante durable verifica y archiva el diario sin consultar la operación rechazada. El permiso local continúa en `follow-up` hasta verificar la evidencia en el dispositivo.

El `409 ACTIVE_ORDER_CONFLICT` se guarda ahora como comprobante ligado al intento. Permite archivar el rechazo con un permiso sucesor revisado, pero no reconstruir un diario que la versión anterior retiró.

El aviso de pedidos activos identifica la respuesta contractual `409 ACTIVE_ORDER_CONFLICT` y su hora UTC local en desarrollo. El diario de recuperación no recrea ese aviso.

Recuperación explícita del piloto: GET 404 contractual y permiso anterior consumido permiten archivar el diario sin restablecerlo. El cambio de pantalla no cancela el tratamiento de una respuesta después de invocar el transporte.

La baja distingue un rechazo comprobado antes de invocar el transporte de un resultado incierto. Un rechazo local conserva el diario y el permiso gastado y registra solo su código sanitizado. El intento histórico sigue en seguimiento exclusivo.

El seguimiento de baja distingue consulta en curso, errores de GET y resultados confirmados. Un error conserva el registro seguro; el piloto en `follow-up` solo permite GET.

PR #77/CD #291 habilita el uso del JWT exacto marcado por el login por contraseña. El móvil revalida vigencia e identidad antes de despachar y no sustituye la credencial por la sesión activa o renovada.

Compatibilidad PR #76 en modo de solo verificación para `iat`: requiere respuesta al login por contraseña, emisión reciente y el mismo perfil. El guard publicado no distingue renovación y queda bloqueado el despacho con dicho token.

Reautenticación de baja: marca `reauth-v3` en desarrollo y etapa, HTTP y código sanitizados ante fallos. Metro activo verificado sin el mensaje anterior; ejecución física pendiente.

Reautenticación de baja comparte el login por contraseña y muestra causas sanitizadas por fase. La ausencia de `auth_time` ya no se presenta como contraseña incorrecta ni permite continuar.

El piloto Expo Go usa `isRunningInExpoGo()` del SDK 58 para el diagnóstico y la selección del transporte. La regresión cubre Expo Go sin etiqueta `StoreClient` y un cliente Android sin módulo nativo Expo Go.

Diagnóstico local de elegibilidad Expo Go: manifiesto, validez y caducidad del permiso, entorno, identidad validada y transporte. Se comprobó el manifiesto y origen del Metro activo; los predicados de la sesión afectada requieren comprobación en el teléfono.

El piloto Expo Go admite QR por Wi-Fi privada mediante Metro `--offline`. El permiso local no se carga en túnel, proxy ni arranque normal. Manifiesto Android por IP Wi-Fi comprobado; prueba física pendiente.

La aprobación temporal de Expo Go pasa a un archivo local ignorado por Git, cargado únicamente con el selector privado de Metro y fuera de EAS. 956 pruebas; falta el ID verificado de la cuenta desechable.

La pantalla de cierre informa si el piloto no está habilitado para la sesión y solo presenta la acción de revisión cuando puede avanzar a reautenticación. La autorización Expo Go sigue nula hasta identificar la cuenta desechable.

Piloto Expo Go Android para una cuenta desechable (registro histórico). La implementación actual está en `docs/ELIMINACION_CUENTA_BUILD.md`.

El piloto Android local dispone de un preflight de loopback de solo lectura y un recorrido E2E Buyer/Seller. Sigue deshabilitado hasta verificar el listener, el aislamiento y Android y recibir autorización explícita.

## Preparación de piloto Android local (005)

Aprobación y validación de origen compartidas entre Expo y el runtime (registro histórico del piloto local). La configuración actual está en `docs/ELIMINACION_CUENTA_BUILD.md`.

## Aislamiento para el futuro APK de baja (005)

Snapshot de `main` contrastado con el OpenAPI servido. La configuración aprobada queda vacía: la compilación piloto falla sin aprobación y una configuración runtime piloto errónea no usa la API compartida ni el Supabase directo. Pasos de activación en `docs/ELIMINACION_CUENTA_BUILD.md`.

## Cableado piloto de baja (005)

OpenAPI y CD #281 contrastados. Se reconoce el objeto de purga declarado y el alias del controlador. La fábrica solo instala el transporte con origen autorizado en código y APK interno dedicado; no hay origen aprobado aún. Ver `docs/ELIMINACION_CUENTA_BUILD.md`.

## Preparación de baja durable (005, transporte bloqueado)

Se integra el coordinador, seguimiento en raíz y regresiones para Buyer/Seller con dobles. La instalación no dispone de transporte de baja: OpenAPI público no publica DTO ni `mediaPurgeStatus` y falta acreditar el despliegue. Ver `docs/ELIMINACION_CUENTA_BUILD.md`.

## Edición de perfil y revisión de cierre (005/007)

Perfil personal Buyer/Seller y negocio Seller tienen editores separados con PATCH propio y confirmación tras relectura. Configuración ofrece revisión de cierre sin enviar solicitud; API-005 solo acredita en fuente una baja local que puede quedar parcial. Alineados nueve paquetes de SDK 58, con Expo Doctor 20/20 e instalación al día. 918 pruebas en 65 suites, TypeScript limpio, lint 0/21 y bundle Android HTTP 200. Evidencia y prueba física pendiente: `docs/PERFIL_Y_CIERRE_EXPO_GO.md`.

## DevSecOps fase 1 — H01, M01, M02 y M05

Diario durable para compras y cambios de pedido, generación invalidada por 401 vigente, revocación de logout y retiro de la credencial persistida. Los GET anteriores o no concluyentes ya no desbloquean una escritura. H01 mitigado localmente; recuperación por clave pendiente de contrato backend. Jest 902/902 en 65 suites, TypeScript limpio, lint 0 errores/21 avisos, Expo Doctor 20/20, diff check limpio y bundle Android HTTP 200. Sin mutaciones reales; prueba nativa pendiente.

## Registro → OTP obligatorio — en pruebas físicas

Registro estándar y Beta comparten la sustitución del formulario por Verificar correo tras acuse; se elimina la salida Beta a Login pendiente, conservando su gate y diagnósticos. Títulos de OTP ajustados; Login explícito conserva solo correo efímero. Guía y SDD 005 actualizados. 894/894 pruebas, TypeScript limpio, lint 0 errores/21 avisos existentes, Doctor 20/20, diff check limpio y bundle Android 200. Prueba física, incluida navegación Atrás en Android, pendiente.

## OTP de seis casillas y cierre de verificación — en pruebas físicas

Contrato de seis dígitos documentado por backend. Una sola entrada nativa admite escritura y pegado; seis casillas visuales, reenvío explícito con espera y confirmación sin sesión. Registro aceptado sustituye el formulario en el flujo estándar; después del OTP, Iniciar sesión cierra la verificación y entrega el correo efímero al Login. Solo AWS activa el perfil local. Jest 894/894 en 65 suites, TypeScript limpio, lint 0 errores/21 avisos existentes, Doctor 20/20 y bundle Android HTTP 200. Dashboard y recorrido físico pendientes de corroboración.

## Retoma de OTP real — en pruebas

Entrada pegable de seis dígitos y mensajes de verificación/reenvío en español, retorno desde Login al registro reciente, y bloqueo de repetición del alta de resultado incierto. Validado el mecanismo de activación durante el login en fuente backend y documentada la discrepancia de Beta local activa. Pruebas simuladas 891/891 en 65 suites; TypeScript limpio, lint 0 errores/21 avisos existentes, Doctor 20/20 y bundle Android HTTP 200. Recepción, reenvío y activación real pendientes de prueba física autorizada.

## Navegación de compra y entrega — en pruebas físicas

Cierre de checkout a las tabs, un comprobante encima de Mis pedidos y seguimiento por sustitución; salidas directas desde entrega, publicación y cierre de sesión. QR limitado a seguimiento. Relecturas sin spinner periódico, descarte de versiones atrasadas sin renovar frescura y consultas acotadas que terminan en estados cerrados. Verificadas regresiones con Router real en memoria: 890/890, 65 suites; TypeScript limpio, lint 0 errores/21 avisos existentes, Doctor 20/20 y bundle Android HTTP 200 con Hermes/React Compiler. Gesto, Back físico y fluidez en Expo Go pendientes.

## Pedidos recibidos: acceso, conflictos y detalle verificado — EN PRUEBAS

El vendedor no encontró la bandeja en Expo Go; no se verificó un PATCH físico. Perfil ofrece acceso directo Seller conservando SellerEntry. Bandeja con Todos/filtros de servidor y paginación; PATCH con versión de GET, reconsulta sin reenvío ante 409, actualización con detalle verificado y protección contra lecturas atrasadas. Entrega exige confirmación y GET Delivered; trazas `[orders-http]` sanitizadas. TypeScript limpio, Jest 882/882 en 64 suites, lint 0 errores/21 avisos previos, Doctor 20/20, diff check limpio, bundle Android HTTP 200/13,305,304 bytes. Pendiente prueba física con el pedido existente.

## Recuperación de arranque ExpoCrypto — confirmada por usuario

Auditados SDK real58 y árbol/lock sin duplicados de expo58.0.26, crypto58.0.8, core58.1.0, router58.0.32 y RN0.88.1; install --check actualizado y Doctor20/20. Diferenciados tickets Go54020 y bare/release51198; usuario informaGo58.0.6+, sin atribución automática. Arranque en frío (forzar detención y expo start --go -c) recuperó inicio y retiró ambos errores según usuario. Conservados import estático, proveedor criptográfico, auth y credenciales; sin parches ni versiones cambiadas. Añadida regresión bootstrap3/3 y guía docs/EXPO_CRYPTO_ANDROID.md con comprobación física sin POST/logs sensibles. Actualizados SDD003 y memoria. TypeScript limpio, Jest871/871 en64suites, lint0errores/21avisos existentes, Doctor20/20, diff check limpio y bundleAndroid200/13,296,432bytes Hermes/ReactCompiler; Metro propio detenido. Ejecución física UUID/SHA/login/bandejas/QR todavía por confirmar específicamente; no confundir bundle con Kotlin. Sin commit/push.

## Pedidos comprador/vendedor y entrega QR real — EN PRUEBAS

OpenAPI vivo y fuente backend8d48ae9 confirman ocho rutas Orders, DTO PR27, efectivo/MXN, pageSize≤50, transiciones y token43/expiración. GET de bandejas sin credenciales401 confirmado; no mutaciones reales. Mis pedidos vuelve a página1 al foco/foreground/compra/refresh, pagina y deduplica, no filtra roles silenciosamente ni depende de memoria; lecturas no-cache/no-store y diagnóstico seguro de creación reciente ausente en una página. Recibo recuperable por GET y seguimiento/timeline/cancelación conectados. Bandeja/detalle Seller con versión, propiedad y GET posterior; cámara Expo Go, token exclusivo backend, expiración/foreground/lecturas acotadas y hashes temporales contra reuso. Idempotency-Key UUIDv4 por preparación y aceptación201/200; creación incierta no se reenvía. Retirado también QR de JSON local en maqueta histórica, ahora identificada explícitamente como demostración. Actualizados SDD003/007, mapa y guía docs/PEDIDOS_REALES_EXPO_GO.md. TypeScript limpio, Jest868/868 en63suites, lint0errores/21avisos restantes, Doctor20/20, diff check limpio y bundleAndroid200/13,296,432bytes Hermes/ReactCompiler; Metro propio detenido. Pruebas físicas de dos cuentas/cámara/Figma pendientes. Sin commit/push.

## UX de fotografías para público — EN PRUEBAS

Usuario confirma fotografías reales funcionando. Limpieza de creación/vista previa, listado/editor y catálogo/detalle, incluidas guardas y filtros vinculados. Retirados IDs, estados wire, infraestructura y mensajes de activación/desarrollo; estados públicos breves y recuperación conservada. Panel de imagen redondeado con iconos/acciones compactas, miniaturas/precio en listado según originales Figma UI-035/036/037 y UI-006/013. Presentación traduce errores sin modificar diagnóstico interno ni transportes, contratos, gates, autorización, validaciones, duplicados o renovación. Consulta de edición desde tarjetas, sin campo de ID público. TypeScript limpio, Jest792/792 en60suites, lint0errores/27avisos, diff check limpio y bundle Android200/13,182,408bytes Hermes/ReactCompiler; Metro propio detenido. Doctor19/20 y repetición18/20 por fallos externos Directory/timeout exp.host, pendiente repetir; aceptación visual física pendiente. Sin commit/push.

## Catalog-v2: diagnóstico por pantalla y reintento condicionado — EN PRUEBAS

Solicitudes Catalog etiquetadas por pantalla/operación, URL/query HTTPS segura con marca de redacción, versión y hora. Errores distinguen validación local/HTTP400, servicio5xx, transporte y contrato; conservan message estático y details permitidos sin datos privados. Regresiones de URL, correlación y redacción; TypeScript limpio, Jest781/781 en59suites, lint0errores/27avisos y Doctor20/20. Backend reporta corregida la promoción causante de503 y permite reutilizar Approved, pero el intento concreto requiere verificación antes de otro POST. Guía actualizada: Approved físico observado, publicación/imagen pendientes; bloqueo preservado, sin bypass ni mutaciones reales. Bundle AndroidHTTP200/13,177,135bytes Hermes/ReactCompiler y diff check sin errores; Metro propio detenido. Sin commit/push.

## Catalog físico: GET400 resuelto y POST503 protegido — EN PRUEBAS

GET100 reproduce400 y GET50/20/default200; listado Seller corregido50, wire sorts camelCase confirmados y vacíos omitidos. DiagnósticoHTTP ahora preserva correlationId .NET/header, hora y requestCatalog sanitizado sin datos personales/secretos. POST503 no se oculta como errorDTO: conservaHTTP y bloqueo incierto también enUI, formulario/Approved permanecen mientras viva el estado. Backend debe comprobar la persistencia del intento original; no hay reconciliación ficticia. TypeScript limpio, Jest778/778 en58suites, lint0errores/27avisos, Doctor20/20, diff check limpio, bundleAndroid200Hermes/compiler. Sin POST/PUT/PATCH reales, commit ni push.


## Corrección de activación de fotografías en Expo Go — EN PRUEBAS

Retirado booleano Media capturado al importar; UI, hook y cliente consultan getter común. ProductPhotoPanel reemplaza el mensaje ambiguo por estado de fotografía y diagnóstico público seguro media-gate-v2. Se conservan producción bloqueada, autorización Seller, ID válido/Approved y prevención de duplicados. Expo development local confirma controlled/demo vacío; no se inspeccionó el bundle físico anterior ni se atribuye a Fast Refresh una causa no demostrada. TypeScript limpio; Jest770/770 en57suites; lint0errores/27avisos; Doctor20/20; diff check limpio; bundle AndroidHTTP200Hermes/ReactCompiler tras cambios finales. Guía de recarga y pruebas actualizada. Sin mutaciones AWS, commit ni push.


## Seguimiento de imágenes: retención y revisión de producción

Actualización documental por confirmación backend: último CD-Deploy compartido c809f60ffd422acb759d31fe54b4916b7fbc4da0, anterior a cambios finales PR #45; SHA más reciente pendiente de verificar. Lifecycle S3 elimina objetos staging/ a30días, incluidos Approved de productos; no equivale a expiración de URLs5min y renovar no recupera objetos eliminados. Almacenamiento approved/{owner}/{assetId} es una solución planeada, no acreditada como desplegada. Actualizados SDD007, tareas/handoff, guía Expo Go y memoria. Integración real controlada, contratos y placeholders conservados sin cambios runtime, operaciones AWS, commit ni push.


## Información del proyecto

- **Proyecto**: UTTT-Go Móvil
- **Plataforma**: Android
- **Framework**: React Native + Expo
- **Lenguaje**: TypeScript
- **Navegación**: Expo Router
- **Estado actual**: Etapa006 P0/P1/P2 y registro P3 en pruebas;11 fotos pendientes; etapa005 continúa en pruebas; catálogo/pedidos mock
- **Backend**: /health HTTPS/TLS verificado desde PC; contratos login/identidad/perfil implementados, recorrido real OTP/login/restauración pendiente de Expo Go
- **Fuente principal de UI**: Figma

---

# Historial de cambios

## Integración V1.2 en `eas-google-play` (2026-11-18)

- Se integraron selectivamente Seller, activación protegida por sesión, roles explícitos Buyer/Buyer+Seller y operaciones de productos respaldadas por los contratos AWS disponibles.
- Se integraron categorías paginadas, catálogo/producto AWS, pedido directo y pago en efectivo. Producción no usa carrito ni fallback silencioso a mocks; `EXPO_PUBLIC_CATALOG_SOURCE=mock` solo opera con `__DEV__`.
- Se conservaron OTP Supabase, login automático posterior a OTP, contraseña únicamente en memoria, JWT únicamente en SecureStore y las guardas actuales de sesión.
- Se conservaron CI/CD, Security, CodeQL, Gitleaks, Dependabot, EAS, package `mx.edu.utt.uttgo`, Node `22.13.1` y el versionado remoto EAS. No se integraron configuraciones antiguas de V1.2.
- Se integró SDD 007 y se documentan como pendientes `QR_VISUAL_ONLY`, fotografías/S3, historial/seguimiento AWS, notificaciones remotas, dashboard Seller y listado privado no respaldado.
- La versión canónica de Expo queda en `1.2.0`; `versionCode` continúa delegado a EAS `autoIncrement` remoto.
- Estado: `V12_PHYSICAL_TEST_PASSED`. Preview V1.2.0 aprobado en prueba física Android; queda autorizada la preparación del Production AAB. No se ejecuta `eas submit` ni se publica automáticamente en Google Play.

## Preparación Production AAB V1.2.0 (2026-11-19)

- Preview EAS V1.2.0 aprobado: build `4095ca00-b95e-4990-bceb-64ba7561f1a5`, commit `a33041eb166e3a1c47919a77395cc6f3e9e68677`.
- Evidencia confirmada: `645/645` tests en `46` suites, TypeScript sin errores, lint sin errores, Expo Doctor `20/20`, npm audit sin vulnerabilidades Critical/High, CI/Security/CodeQL/Gitleaks exitosos y prueba física Android aprobada.
- Estado de release: `V12_PHYSICAL_TEST_PASSED`; se prepara Production AAB `1.2.0` con versionado remoto EAS. QR backend, S3 completo, notificaciones remotas e historial AWS completo permanecen pendientes.

## Legal y evidencia Production V1.2.0 (2026-11-19)

- Se agregaron enlaces accesibles desde `Perfil > Privacidad y seguridad` para la política de privacidad y la solicitud de eliminación de cuenta, usando el navegador seguro de Expo.
- Se verificó el AAB Production EAS `cd4516ec-4d0c-451b-a77b-2b776380bbc1`: `FINISHED`, versión `1.2.0`, versionCode `3`, paquete `mx.edu.utt.uttgo`.
- La carga a Google Play Closed Testing sigue siendo manual; la URL oficial de Landing continúa pendiente de documentación.

## EAS Production AAB Gate (2026-11-14)

- Se registra `PREVIEW_PHYSICAL_TEST_PASSED` para el build EAS `5b4b0280-71e0-44f9-9a84-87b5062dd84a`, commit validado `6b407e8`.
- Se prepara la transición `READY_FOR_CLOSED_TEST_BUILD` dentro de la fase vigente `004-ci-cd`.
- Se agregan `PROD-EAS-001` a `PROD-EAS-008` para variables Production, gate previo, AAB, ausencia de `eas submit` y destino Closed Testing.
- El perfil EAS `production` declara explícitamente `environment: production` y conserva `autoIncrement`, versionado remoto y `app-bundle`.
- El workflow Production valida las tres variables públicas por nombre antes de ejecutar EAS, sin imprimir valores ni guardarlos como artifacts.

## EAS Preview Environment Gate (2026-11-14)

### Cambios

- Se documentaron `REQ-EAS-ENV-001` a `REQ-EAS-ENV-008` dentro de la fase vigente `004-ci-cd`.
- El perfil EAS `preview` declara explícitamente el ambiente `preview`.
- `.env.example` conserva placeholders vacíos y `.env` continúa ignorado/no versionado.
- El ambiente EAS Preview autorizado contiene las tres variables públicas requeridas; sus valores no se incorporan al repositorio.
- Se mantiene prohibido incluir `service_role`, claves secretas, JWT signing secrets, SMTP passwords o Gmail passwords en el cliente móvil.
- El APK Preview `2abb8a71-9b68-46f0-a3ea-f2e98b27f4fe` queda como evidencia técnica no funcional por haber sido generado con el ambiente vacío.

### Evidencia de build

- CI `43638411063` y Security `43638411132` pasaron correctamente.
- Workflow Preview `43638662372` pasó gates, validó las tres variables por nombre y terminó correctamente.
- EAS Build `5b4b0280-71e0-44f9-9a84-87b5062dd84a`, perfil `preview`, APK interno, commit `6b407e8`.
- Estado: `PREVIEW_BUILD_READY_FOR_PHYSICAL_TEST`. Production AAB, `eas submit` y Google Play permanecen bloqueados.

### Seguridad pendiente

La rotación/revocación del Supabase JWT signing secret expuesto corresponde al equipo Backend/Supabase según la estrategia activa de signing keys. No se realiza desde este repositorio móvil.

## OTP Supabase y activación lazy (2026-11-13)

### Cambios

- Registro móvil mediante `POST /api/v1/auth/register` y pantalla OTP con `verifyOtp`/`resend` oficiales de Supabase.
- OTP válido dispara inmediatamente el login Backend; la contraseña solo vive en memoria y el JWT se guarda únicamente en SecureStore.
- Decodificación runtime separada para `/api/v1/auth/me` y `/api/v1/users/me`, con roles `Buyer`/`Seller`/`Admin` validados explícitamente.
- Variables públicas `EXPO_PUBLIC_SUPABASE_URL` y `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`; nunca se incluyen secretos SMTP o `service_role`.

### Bloqueos y evidencia

- El código Backend devuelve registro `202`; el OpenAPI desplegado publica `200` de forma inconsistente. El cliente exige `202` y no crea sesión con el acuse.
- `decodeLogin` valida exclusivamente `accessToken`, `expiresIn`, `tokenType: Bearer` y el objeto `user` confirmado por los DTOs Backend.
- Validación local: TypeScript 0 errores, lint 0 errores, 205 pruebas, coverage 95.01% statements y export Android exitoso.

## Fase 005 - Demo invitado, onboarding y preparación Play Store

### Estado

**EN DESARROLLO**. Se creó una fase SDD específica antes de implementar.

### Cambios

- Demo invitado 1/2 y 2/2 con datos separados en `src/data/demo`.
- Welcome conectado al demo y Splash con identidad UTTT-GO.
- Login y Registro conectados al `ApiClient` autorizado.
- JWT almacenado con `expo-secure-store`; no se guardan contraseñas locales.
- Verificación de correo adaptada al enlace real de Supabase, sin token ficticio.
- Nombre, icono, adaptive icon, splash y workflows Android actualizados.
- Pruebas específicas del demo y respuesta `202 Accepted` de registro.
- Pruebas de contrato para Welcome, Demo 1, Demo 2 y ausencia de redirect por sesión.
- Flujo inicial corregido: Splash navega directamente a Demo 1; Welcome queda fuera del arranque.
- Expo actualizado a `~58.0.25` para satisfacer la validación de dependencias de Expo Doctor.
- Backend HTTPS verificado el 2026-11-12: base `https://3.129.142.54.nip.io`, health `200`, OpenAPI accesible y TLS válido.
- `EXPO_PUBLIC_API_BASE_URL` documenta la base HTTPS sin `/openapi/v1.json`; Backend Smoke usa HTTPS con validación TLS estricta.
- Deuda documentada: `CartProvider` se conserva por dependencia de pantallas buyer antiguas.
- Launcher simplificado sin texto para icono normal, adaptive icon y monochrome icon.
- Validación local repetida en `eas-google-play`: TypeScript limpio, 16 tests, coverage sobre umbrales,
  Expo Doctor 20/20 y export Android exitoso. Expo Router generó chunks independientes para Welcome,
  Demo 1, Demo 2, Login y Registro en el export web de verificación.
- Preview Android finalizado correctamente con EAS usando el commit `54ee2e9`; Build ID
  `a79cfe03-5d21-4a04-aa5f-e7d192cd9afe`, APK interna y package `mx.edu.utt.uttgo`.

### Bloqueos

`BLOCKED_BY_BACKEND_EMAIL_RESEND`, `BLOCKED_BY_EAS_AUTH`,
`NON_BLOCKING_EAS_WARNING` y `EXPECTED_SIDELOAD_WARNING` quedan sujetos a validación.

## Fase 004 - Preparación CI/CD, DevSecOps y contrato API

### Estado

**EN DESARROLLO**. Se actualizó la fase vigente sin crear una segunda estructura SDD.

### Cambios

- Node 22.13.1 unificado mediante `.nvmrc`, `engines` y workflows.
- Scripts reales de tests, coverage e integración.
- Pruebas deterministas para correo institucional, utilidades y `ApiError`.
- Configuración API por entorno y cliente centralizado aislado de los mocks.
- CI con quality, Expo Doctor y trazabilidad SDD.
- CodeQL, Dependency Review, npm audit, Dependabot y Gitleaks.
- Workflows manuales para Preview EAS, release AAB y smoke test Backend.
- Documentación de entornos, branch protection, evidencias y bloqueos externos.

### Bloqueos

`BLOCKED_BY_EXPO_LINK`, `BLOCKED_BY_EXPO_TOKEN`, `BLOCKED_BY_FIRST_EAS_BUILD`, `PENDING_LANDING_URL_DOCUMENTATION` y `MANUAL_GOOGLE_PLAY_UPLOAD`.
## Etapa005 — Registro→Login seguro y auditoría de preparación Play
- Beta true en desarrollo/internal explícita ahora redirige directamente a Login tras200/202 con correo efímero/acuse pendiente y contraseña vacía; false conserva OTP original. No auto-login, bypass de Confirm email/Active ni eliminación de servicios. Cuentas nuevas pendientes siguen rechazadas por AWS: enlace/SSO aprobado es bloqueo contractual, no se inventa endpoint.
- Validación nombre Unicode2–100/NFC/espacios y controles, email string254/local64/dominio exacto, password sin transformación con recomendación12 (política real pendiente) y techo cliente4096. Servicio valida tipos/listas blancas.429 tiene mensaje genérico, controles de consultas/rate-limit/enumeración son responsabilidad backend no auditada.
- Reparadas pruebas Beta de timeout/doble envío, eliminado skip anterior sin debilitar el caso; se usa evento no bloqueante para resolver fetch diferido de RNTL14. app.config tiene defaults name/slug tipados y producción bloquea overlay/almacenamiento externo; flagproductionfalse sigue intacto.
- Checks405/405/28suites,0skipped; tsc0errores, lint0errores/30warnings previos, Doctor20/20 y diffcheck limpio. npm audit28 (27moderados/1bajo), omitdev21; sin actualizaciones automáticas incompatibles. No hallazgos altos/críticos de npm en esta revisión, no significa producción aprobada.
- Auditoría y mensaje backend en specs005/security-play-readiness.md: targetRN36 provisional vs exigencia Play36 consultada, AAB/firma/privacidad/Data safety/eliminación/cuenta de revisión/mocks pendientes. Rotación coordinada del secreto expuesto documentada sin valor. No release/build/push.
- Usuario autoriza commit local del trabajo auth005 relacionado acumulado, incluido OTP/contratos/restauración/Beta seguro y documentación; .env y artefactos excluidos. Prueba física no realizada,005 EN PRUEBAS y publicación bloqueada.

## Etapa005 — contratos definitivos e integración técnica de autenticación (2026-11-13)
- Backend reporta SMTP Gmail y Confirm sign up con Token; no se declara recepción verificada en Expo Go. /auth/me y /users/me confirmados permiten completar validadores separados, id MongoDB coherente y autorización Buyer/Active; phone/avatarUrl string|null se preservan.
- Login ahora valida ambos /me y su coherencia con el DTO de login antes de guardar JWT y autenticar. Restauración valida identidad/perfil desde SecureStore;401 limpia y errores temporales no borran token ni montan datos privados. AuthContext único y storage original conservados; revisiones de perfil/generación bloquean respuestas tardías y401 obsoletos.
- OTP no autentica: Continuar al login transporta solo correo en memoria efímera, sin URL/password. Login prellenado solicita contraseña; prueba Router real con login previo comprueba que no reutiliza contraseña ni autoinicia sesión. AWS ejecuta lazy sync, Expo no modifica MongoDB ni inventa activación/refresh.
- Perfil comprador usa datos validados, nullable avatar y mismo layout; se elimina refresco por remonte que causaría bucle de validación. Sin cambios de catálogo/categorías/imágenes/carrito/QR/pedidos, navegación o SDD006;97 archivos protegidos intactos.
- Checks:337/337pruebas/26suites, tsc0errores, lint0errores/30warnings, Doctor20/20, diffcheck limpio. SDK/config local3/3 sin red y bundleAndroidHTTP200/2469módulos/12253ms. Conservadas suites anteriores, adaptadas expectativas del bloqueo /me ya resuelto; sin regresiones pendientes.
- Guía manual completa en SDD005 sección11 distingue restauración con JWT de reinicio tras logout. Etapa005 EN PRUEBAS hasta validación física del usuario; no operaciones reales automáticas, claves/tokens en logs, commits ni pushes.

## Etapa005 — comprobación de clave pública local sin operaciones de correo
- Expo development carga .env con URL correcta y publishable presente/formato válido; AWSHTTPS intacto, sin overrides heredados ni .env.local. Solo resultados booleanos, sin imprimir/copiar claves o tokens. No se modificó .env.
- Nuevo test de inicialización: SDK real initialize/dispose con entorno efectivo local, cero intentos de red/cero logging; pantalla real sin bloqueo de configuración con contexto sintético. Entrada directa sin registro y cooldown siguen activos. No acciones reales de registro/verifyOtp/resend/login.
- Opt-in local3/3; suite estándar293/293/24suites, tsc0errores, lint0errores/30warnings, Doctor20/20. BundleAndroidHTTP200/2469módulos/17845ms; clave insertada comprobada solo por booleano en memoria, sin imprimir/guardar manualmente bundle. Metro detenido.
-127 archivos productivos/configuración/006 mantienen huella bd6623e723e247dbcb8af31980b0ce7c77e48156. Solo tests/SDD; lógica y contratos validados conservados. Configuración local no equivale a aceptación remota, entrega SMTP, login real o restauración; esos pendientes siguen abiertos en005 EN PRUEBAS. Sin commits/pushes.

## Etapa005 — URL Supabase real y contrato login confirmado (sin commit/push)
- Reutilizados cliente/pantalla OTP/reenvío. URL pública del proyecto configurada en .env y ejemplo; campo de clave local conservado y aún vacío en la comprobación, sin imprimir valores. AWSHTTPS sin cambios ni nuevas dependencias.
- sessionContract implementa parser runtime del DTO accessToken/expiresIn/tokenType/user.id/roles/accountStatus confirmado por el equipo. Rechaza token inválido, duración no positiva/entera, tipo distinto de Bearer, identidad incompleta, rol no acordado y estado no Active antes de guardar JWT.
- Login usa identidad mínima recibida y conserva AuthContext/SecureStore; no inventa nombre ni campos de perfil. AWS realiza lazy sync a Active durante login; Expo no escribe MongoDB ni llama endpoints nuevos. OTP Supabase no crea sesión AWS.
- /auth/me y /users/me siguen sin esquemas confirmados: capacidades separadas null, restauración/perfil fail-closed antes de llamadas, sin borrar token por falta de contrato. Logout local probado; no declarar restauración real terminada desde fixtures.
- Checks: **290/290pruebas,23suites**,69focalizadas/4suites; tsc0errores, lint0errores/30warnings, Doctor20/20, diffcheck limpio; bundleAndroidHTTP200/2469módulos/16011ms.81 archivos protegidos intactos.
- Pendientes: clave publishable local, SMTP, prueba física OTP/login/lazy sync y JSON /me para restauración/perfil. No registros ni envíos reales en pruebas, commits/pushes o cambios006. Evidencia y manual en sección9 de SDD005.

## Etapa005 — implementación Supabase OTP autorizada (sin commit/push)
- Contrato confirmado por el equipo: AWS es el único registro, crea identidad Supabase+perfil MongoDB Buyer/PendingEmailVerification vinculado al sub; Expo verifica email OTP y reenvía signup. Backend exige confirmación y Active antes de login, cuyo JSON/JWT real sigue pendiente.
- Añadidos supabase-js2.119.0 y react-native-url-polyfill4.0.0,10 paquetes en total; sin otras versiones alteradas. .env/.env.example incluyen URL/publishable key públicas vacías hasta entrega del proyecto usado por AWS; AWSHTTPS intacto.
- Fachada verify/resend con cliente efímero: persistSessionfalse/autoRefreshfalse/detectSessionInUrlfalse/debugfalse, initialize y dispose. Sesión devuelta descartada, sin signOut ni escrituras nativas/AWS, no signUp/signInWithOtp.
- Correo reciente solo en memoria tras registro aceptado; no parámetro URL. Pantalla existente habilita OTP6dígitos, verificar, feedback/loading accesible, guardas de concurrencia y reenvío por deadline60s con429/Retry-After. OTP y tokens no se loguean ni persisten. Confirmación no activa MongoDB ni crea sesión; botón explícito al login.
- Verificación: **244pruebas/21suites**, tsc0errores, lint0errores/30warnings previos, Doctor20/20; Metro Android HTTP200/2469módulos/16335ms. Huella77 archivos protegidos intacta. Etapa006, AuthContext, SecureStore y contrato JWT sin cambios.
- Pendientes separados: valores públicos, SMTP/entorno autorizado y entrega real, mecanismo backend de transición a Active, JSON JWT y prueba física OTP en ExpoGo. Manual actualizado en SDD005; no afirmar entrega SMTP ni cierre de autenticación por mocks.

## Etapa005 — corrección puntual HTTPS/registro (2026-11-12, sin commit/push)
- .env local ya contenía https://3.129.142.54.nip.io al iniciar; sin .env.local/variantes ni override heredado. Ejemplo actualizado y Expo development/production/test confirmados con el mismo origen; config.ts mantiene acceso estático único sin fallbackHTTP. Bundle completo de src/app contiene el origenHTTPS y no la IPHTTP antigua.
- Health HTTPS200 Healthy (MongoDB/Redis Healthy), TLSv1.3 autorizado, certificado Let's Encrypt YE1/CN-SAN coincidente, válido hasta2027-02-10UTC, sin desactivar validación. HEAD/OPTIONS registro405 AllowPOST, GET auth/me/users/me401 anónimos, sin Location. No POST automático ni cuentas reales. POST sin downgrade requiere confirmación manual/backend.
- OpenAPI confirma email/password/displayName y respuesta200 sin esquema; se admite200 junto al202 anterior sin autenticar, persistirJWT ni afirmar correo verificado/altaMongoDB. servers HTTP en OpenAPI se documenta como inconsistencia backend, no se consume como origen runtime.
- [aws-register] solo __DEV__: formulario/despacho/iniciofetch/respuesta/status/fallo clasificado. Proyección de campos permitidos, sin datos personales, contraseñas, cuerpos, headers, tokens ni error crudo. Mismo formulario, navegación, guardas HTTPS, AuthContext y SecureStore.
- Tests focalizados80/80,6suites; total193/193,17suites; tsc0errores, lint0errores/30warnings existentes, Doctor20/20. Metro Android root explícito src/app HTTP200/2414módulos/15887ms, proceso detenido; no prueba física.
- SDD005 y procedimiento manual con cuenta institucional autorizada/backend en `specs/005-aws-api-integration/https-registration-verification.md`. Etapa005 EN PRUEBAS; faltan persistencia MongoDB, semántica de respuesta, errores/límites y contratos de verificación/JWT/roles/perfil. Etapa006 y dependencias intactas.

## Preparación de publicación HRDCORE — Expo58.0.25 (2026-11-12)
- Usuario autoriza commit/push de los cambios acumulados005/006 y, tras detectar bloqueo real de CI, el parche adicional Expo58.0.24→58.0.25. Solo cambia ese rango y la entrada Expo del lockfile; otras dependencias directas/transitivas intactas respecto al estado P2/P3.
- Verificación repetida: tsc0errores, lint0errores/30warnings,178pruebas/15suites y **Doctor20/20**. Bundle Android HTTP200/1402módulos/12564ms, sin teléfono. Se resuelve el19/20 registrado en la sección histórica P2/P3, no los bloqueos funcionales005 ni las fotos/pruebas físicas006.
-37 archivos protegidos fuera del parche y SDD mantienen huella34da1bb65f37b94cb59fa367ee96e0c589d34744. .env y artefactos locales excluidos. HRDCORE sin divergencia al preparar; CI remoto anterior success. Resultado de la nueva publicación se comprobará en GitHub Actions.

## Etapa006 — continuación P2/P3 (2026-11-12)

**Estado: EN PRUEBAS**, P4 diferido. Evidencia física del usuario:7 PASS/1 PENDIENTE de P0/P1, limitada al recorrido reportado; modelo/SO/Expo Go/fecha exacta pendientes. Sin prueba física nueva de P2/P3.

### Cambios
- Layout reactivo mediante useWindowDimensions, matriz320/360/390/430×fontScale1/1.3/1.6/2, grid1/2 columnas por filas estables dentro de una FlatList. Query/input/lista conservados, offset restaurado al reflujo. Tarjetas flexibles, textos escalables y controles por rol, botón loading con geometría reservada. Headers/formularios/tabs/SafeArea actualizados; Poppins y paleta conservados.
- Registro canónico foodMedia para21 ids y FoodImage con expo-image instalado: misma identidad por producto en tarjeta, categoría, detalle, datos/confirmación del pedido. Fallback neutro en error/pendiente y reinicio de carga al cambiar id/resolución. Retirados diccionario por nombre, fallback de hotcakes como Torta y21 URLs legacy del mock. Ningún otro campo comercial cambia en P3.
- **10 productos con foto**:8 alternativas Pexels con autor/página/licencia y2 recortes Figma temporales. **11 productos con foto pendiente**, representados por marcador neutro. Hero/banderola de Tortas recortados de las referencias; no pantalla completa como hero. Titular/beneficios/acciones de bienvenida son componentes nativos, iconos Ionicons en lugar de emojis.
-22 JPEG locales,1241641bytes (≈1,24MB), ambos tamaños y hero/banner incluidos. Script reproducible con jimp-compact ya disponible, originales intactos. Manifiesto de21 ids y JSON de dimensiones/pesos/hashes; recortes con resolución limitada y autor/licencia externa no informados.

### Verificación
| Check | Resultado |
|---|---|
| Checkpoint P2 anterior a P3 | tsc0, lint0errores/30warnings,167/167 en14suites |
| npx tsc --noEmit final | 0 errores |
| npm run lint final | 0 errores,30 warnings remanentes |
| npm run test:ci final | **178 aprobadas,15 suites** (147 anteriores+20 P2+11 P3) |
| npx expo-doctor final | **19/20**: recomienda expo~58.0.25, instalado58.0.24 conservado |
| Bundle Android Metro -c | HTTP200,1402 módulos,13543ms; sin dispositivo |
| git diff --check | Sin errores de whitespace |
| Huella protegida41 archivos | e110daf4583f61239b177a0f3d373ee8b0058d6e, intacta |

Pendientes:11 fotos apropiadas, exports individuales Figma/procedencia, revisión separada del parche recomendado por Doctor y comparación física con escalas/teclado/foco/offset. Recorridos y evidencia en tareas006; no declarar fidelidad completa ni cierre del síntoma de regreso inesperado. Sin cambios AWS/AuthContext/SecureStore/CartContext/rutas/dependencias; no commits/pushes.

## Etapa006 — Figma UI / Navigation Fixes — P0/P1 (2026-11-12)

**Estado: EN PRUEBAS.** Solo alcance P0/P1 autorizado; detener antes de P2/P3/P4.

### Cambios
- Spec, matriz Figma, plan y tareas006 creados antes de implementar. ANALISIS_FIGMA y MAPA_NAVEGACION corregidos con inventario63 PNG y correspondencias verificadas. Constitución/AGENTS aclaran ownership/back/fallback/contadores reales.
- Rutas reales food/[id] tipadas desde listados, sin as any en pantallas. Root/buyer/grupos sin duplicación de hijos; anchor público SDK58.
- Cinco tabs con identidad Figma: Inicio/Buscar/Pedidos/Avisos/Perfil. Archivos reorganizados en (tabs) y (private), conservando URLs. Guardas no montan datos personales de invitado ni crean sesión ficticia; no se modifica AuthContext.
- Flechas restauradas en login/seguimiento/calificación/cancelación; back con historial y fallback seguro sin historial. Gesto nativo conservado, Android con delegación/fallback probado en simulación.
- Diagnóstico sanitizado [navigation], +not-found y ErrorBoundary. Cierre/login inesperado sigue pendiente de reproducción y evidencia física; no se atribuye a AuthContext ni se declara resuelto.
- Seis categorías Figma con mapeo explícito por ids;21 productos conservados. Conteos1/3/3/3/3/0 y8 alimentos sin categoría compatible, aún visibles en general. Solo categoryId normalizado; datos originales restantes intactos.
- Selector en Buscar, categoría seleccionada en UI-012, estado vacío real y parámetros preservados al abrir detalle/regresar. Filtros locales vuelven por dismissTo al origen permitido. Sin carrusel duplicado en Inicio; chips wrap de UI-007.
- Una FlatList vertical por listado, viewport acotado, separación de columnas y encabezado estable. Pedidos/avisos sin ScrollView exterior; sin usar nestedScrollEnabled como solución superficial.

### Verificación ejecutada
| Check | Resultado |
|-------|-----------|
| npx tsc --noEmit | 0 errores |
| npm run lint | 0 errores,34 advertencias remanentes (antes69) |
| npm run test:ci | **147 aprobadas,0 fallidas,12 suites**;104 previas+43 nuevas |
| npx expo-doctor | **20/20** |
| git diff --check | Sin errores de whitespace |
| Bundle Android por Metro | HTTP200,2406 módulos,11637ms; no dispositivo |
| Protección de alcance | Huella28 archivos AWS/contextos/dependencias/SDD005 intacta |

### Pendientes
Expo Go físico: flecha/Android/gesto, scroll final, teclado, deep links y privacidad. HTTPS/contratos siguen bloqueando sesión real de005. Responsividad integral, fotos y negocio de pedidos/QR/cancelar/reseñar permanecen diferidos. No nuevas dependencias, endpoints, commits ni pushes.

Detalles de recorridos, archivos y limitaciones en `tasks/006-figma-ui-navigation-fixes-tasks.md`.

---

## Etapa 005 — AWS-API-INTEGRATION (2026-11-11)

### Continuidad — diez parches autorizados aplicados y verificados
- Registro de git status y snapshots ANTES de instalar para conservar los cambios previos. Comparación contra estado inicial: únicamente package.json, package-lock.json y tasks005/memoria/changelog cambian en esta intervención; huella de los otros130 archivos preservada.
- Actualizadas dependencias directas: @expo/ui58.0.27→58.0.28; expo58.0.23→58.0.24; expo-constants58.0.15→58.0.16; expo-font58.0.11→58.0.12; expo-linking58.0.16→58.0.17; expo-router58.0.30→58.0.31; expo-splash-screen58.0.13→58.0.14; expo-status-bar58.0.4→58.0.5; expo-symbols58.0.4→58.0.5; expo-web-browser58.0.7→58.0.8.
- SDK58, React19.3.0, RN0.88.1, SecureStore y todas las otras dependencias directas conservadas. Lock sincronizado; npm resuelve41 cambios de versión transitivos y elimina getenv ya no referenciado (no dependencia directa). Cambios internos documentados en tareas005; sin overrides ni actualización mayor de Expo/RN.
- Retiradas dos adiciones incidentales de plugins realizadas por Expo CLI: app.json vuelve exactamente a su contenido previo, preservando los cambios anteriores de SecureStore.
- Verificaciones: expo install --check al día; **Expo Doctor20/20**; tsc0errores; ESLint0errores/69warningsprevios; test:ci **104aprobadas/0fallidas,7suites**; pruebas focalizadas **48aprobadas/0fallidas,2suites** (incluidas en104); git diff --check sin errores. npm ls confirma versiones objetivo.
- Metro arrancó con caché limpia/.env, ventana acotada offline25s y proceso detenido. Aún no hay prueba física ni resultados nuevos de AWS en esta intervención. Node25.4 local emite warnings engines; recomendar Node24LTS. Ningún servicio, restricción HTTPS, AuthContext o pantalla modificado respecto al inicio de esta actualización.
- Etapa005 continúa EN PRUEBAS: dependencias resueltas; HTTPS, contratos JSON y Expo Go pendientes. Sin commits/pushes.

### Continuidad — revisión de parches y preparación de prueba manual
- Ejecutado `npx expo install --check`: confirma diez desajustes de parches SDK58 ya reportados por Doctor. Ajustes recomendados documentados en tareas005; pendientes de aprobación, sin modificación de dependencias en esta revisión.
- Revisados hook useApiHealth y botón de diagnóstico, guardas HTTP, contrato bloqueado y ruta de invitado. Prueba física de Expo Go aún pendiente de evidencia del usuario.
- Reejecutadas suites existentes de cliente HTTP y coordinador: 48 tests/2 suites aprobadas, con mocks. No se reconstruyeron servicios ni se habilitó autenticación real.
- Precisado orden de validación para prueba manual: login valida correo antes de HTTPS; registro bloquea por HTTPS antes de validar dominio en el coordinador. Metro no registra automáticamente las peticiones; ausencia de logs no demuestra ausencia de tráfico.

### Alcance implementado (EN PRUEBAS, no cierre de integración real)
- Spec, plan y tareas siguiendo la estructura SDD existente, antes de código.
- .env local ignorado y .env.example; origen centralizado con acceso estático Expo.
- Cliente fetch GET/POST/PATCH, JSON, Bearer, timeout, errores HTTP/red/configuración/respuesta. Solo health público puede usar HTTP; contraseñas/JWT bloqueados antes de fetch.
- Servicios health/auth/users/sellers/admin con rutas/cuerpos/status acordados, parámetros admin conocidos y listas blancas PATCH. Respuestas sin contrato como unknown; sin adaptar User/JWT con campos supuestos.
- SecureStore 58.0.3 y plugin. Coordinador del único AuthContext con storage serializado, restauración preparada y logout/cancelación de respuestas tardías; sin fallback demo, sin contraseñas persistidas.
- Adaptadores de sesión bloqueados (`sessionContract = null`) hasta JSON real. Registro 202 no autentica; verificación/recuperación ya no simulan OTP/enlace exitoso.
- Login/registro/perfil adaptados conservando componentes y estilos; diagnóstico /health solo __DEV__, exploración invitado sin usuario ficticio. Mocks comprador, carrito, pedidos, filtros y QR conservados.
- AsyncStorage legacy conservado sin lecturas de autenticación ni limpieza automática; estrategia no destructiva en plan/memoria.
- Jest existente corregido para transformaciones Expo ESM y tipos TS6. CI habilita tests en gate y Node24. Constitución, AGENTS y README alineados con etapa005.

### Verificación ejecutada
| Check | Resultado |
|-------|-----------|
| npx tsc --noEmit | 0 errores |
| npm run lint | 0 errores, 69 advertencias en archivos existentes fuera del código adaptado |
| npm run test:ci | 7 suites / 104 tests aprobados, fetch/SecureStore simulados |
| npx expo-doctor | 19/20; 10 dependencias existentes requieren parches SDK58 |
| GET /health real desde PC | 200 OK, JSON API/MongoDB/Redis Healthy, ~0.376s |
| HTTPS /health | Conexión a 443 no establecida, curl error 7; sin respuesta HTTP |
| Metro cache limpio | Inicia y carga .env; ventana acotada offline sin dispositivo/render completo |
| Expo Go físico | Pendiente; adb no disponible |
| CI YAML | Validado localmente; GitHub Actions no ejecutado |

### Bloqueos y seguimiento
HTTPS/certificado, contrato JWT/identidad/roles/perfiles/errores/paginación, límites/formato de campos, flujo Supabase-AWS y prueba móvil. Doctor no está aprobado; Node local25.4 fuera de engines recomendados, usar Node24. Solo health se probó contra AWS; tests unitarios no prueban backend. Ningún commit/push realizado.

Archivos/evidencia detallados en `tasks/005-aws-api-integration-tasks.md`. Datos de red fechados localmente 2026-11-11; header servidor UTC 2026-11-12.

---

## Etapa 1 — Inicialización del proyecto

### Objetivo

Configurar la base del proyecto Expo con TypeScript, Expo Router, tema y componentes base.

### Cambios realizados

- Creación del proyecto Expo con template TypeScript
- Configuración de Expo Router con typedRoutes
- Configuración de TypeScript strict mode
- Estructura de carpetas: src/app, src/components, src/context, src/data, src/theme, src/types, src/hooks, src/navigation, src/services, src/utils
- Configuración del tema (colores, tipografía Poppins, espaciado, sombras, radios)
- Componentes base reutilizables: AppText, AppButton, AppInput, Screen, Surface, Avatar, Badge, Divider, EmptyState, LoadingState, SectionHeader, AppHeader, BrandLogo
- Configuración de app.json (nombre UTTT-Go, scheme uttgo, Android package mx.edu.utt.uttgo)
- Configuración de plugins: expo-router, expo-splash-screen, expo-font
- Scripts: start, android, ios, web, typecheck, doctor

### Archivos involucrados

- package.json, app.json, tsconfig.json
- src/theme/colors.ts, spacing.ts, typography.ts, shadows.ts, index.ts
- src/components/ui/*.tsx (14 componentes)
- src/app/_layout.tsx, src/app/index.tsx (scaffold inicial)
- src/context/AuthContext.tsx, CartContext.tsx
- src/data/mock/users.ts, categories.ts, index.ts
- src/types/models.ts
- src/utils/format.ts
- src/services/mockApi.ts
- src/navigation/routes.ts
- src/hooks/use-color-scheme.ts, use-theme.ts, use-color-scheme.web.ts

### Estado

**COMPLETADO**

---

## Etapa 2 — Autenticación

### Objetivo

Implementar el flujo completo de autenticación local con persistencia.

### Pantallas (IDs Figma)

- **UI-001** — Splash
- **UI-002** — Bienvenida
- **UI-003** — Iniciar sesión
- **UI-004** — Registro
- **UI-005** — Recuperar contraseña
- **Verificación del correo institucional** — Verificación

### Funcionalidades

- **Splash**: Logo UTTT-GO, tagline "Del campus a tus manos", auto-navegación a Bienvenida tras 2.5s
- **Bienvenida**: Hero image, headline, 3 feature cards, botones Iniciar sesión/Crear cuenta/Seguir explorando
- **Login**: Header "Acceso UTTT", campos email/contraseña, "¿Olvidaste contraseña?", botón primario, info box acceso institucional, link a registro
- **Registro**: Header "Crear cuenta", campos nombre/email/contraseña/confirmar, botón primario, texto términos
- **Recuperar contraseña**: Icono llave, título, descripción, campo email, botón "Enviar enlace", link volver a login
- **Verificación correo**: Campo email (read-only), campo token, botón "Verificar y continuar", reenviar token
- **Persistencia**: AsyncStorage para usuarios registrados (sobreviven reinicios)
- **Usuarios demo**: 3 cuentas predefinidas (comprador, vendedor, admin) con credenciales 12345678
- **Logout**: Redirige a Welcome reseteando stack

### Correcciones realizadas

- **Expo Router rutas extráneas**: Eliminadas declaraciones `Stack.Screen` redundantes para rutas de auth; Expo Router descubre automáticamente desde sistema de archivos
- **Resolución de imágenes**: Cambio de `require('@/assets/...')` a rutas relativas `require('../../assets/...')` para compatibilidad con Metro
- **Navegación back**: `router.replace` → `router.push` en login/verify-email para mantener historial (back va a login, no a welcome)
- **Logout**: `router.replace('/welcome')` correcto para resetear stack

### Archivos involucrados

- `src/app/(auth)/welcome.tsx` (UI-002)
- `src/app/(auth)/login.tsx` (UI-003)
- `src/app/(auth)/register.tsx` (UI-004)
- `src/app/(auth)/forgot-password.tsx` (UI-005)
- `src/app/(auth)/verify-email.tsx` (Verificación)
- `src/app/index.tsx` (UI-001 Splash)
- `src/app/_layout.tsx` (Stack config)
- `src/context/AuthContext.tsx` (persistencia AsyncStorage)
- `src/data/mock/users.ts` (usuarios demo)
- `src/assets/images/welcome-hero.png` (copia de UI-002)

### Estado

**COMPLETADO**

---

## Etapa 3 — Comprador

### Objetivo

Implementar el flujo principal del comprador con catálogo, categorías, búsqueda, carrito, pedidos y perfil.

### Pantallas (IDs Figma)

| ID Figma | Archivo | Pantalla |
|----------|---------|----------|
| UI-006 | `buyer/index.tsx` | Inicio comprador (Home) |
| UI-007 | `buyer/search.tsx` | Buscar |
| UI-008 | `buyer/filters.tsx` | Filtros |
| UI-010 | `buyer/available-now.tsx` | Disponible ahora |
| UI-012 | `buyer/category.tsx` | Categoría |
| UI-013 | `buyer/food/[id].tsx` | Detalle alimento |
| UI-015 | `buyer/order-data.tsx` | Datos del pedido |
| UI-016 | `buyer/confirm-order.tsx` | Confirmar pedido |
| UI-017 | `buyer/order-created.tsx` | Pedido generado |
| UI-019 | `buyer/orders.tsx` | Mis pedidos |
| UI-020 | `buyer/order-tracking.tsx` | Detalle seguimiento |
| UI-021 | `buyer/rate-order.tsx` | Calificar pedido |
| UI-022 | `buyer/cancel-order.tsx` | Confirmación cancelación |
| UI-024 | `buyer/notifications.tsx` | Notificaciones |
| UI-025 | `buyer/profile.tsx` | Mi perfil |

### Funcionalidades implementadas

- **Home (UI-006)**: Header con saludo + avatar, barra de búsqueda, categorías horizontal scroll (imágenes reales + icono + count), grid 2 cols "Disponible ahora" con imágenes, gradiente overlay, badge favorito, precio, rating, botón agregar
- **Categorías (UI-012)**: Carrusel horizontal con snap, tarjetas con imagen real Unsplash, overlay gradiente, icono Ionicons, nombre + count, snap scroll + deceleración
- **Disponible ahora (UI-010)**: Grid 2 columnas, imágenes reales, gradiente overlay, badge favorito, precio, tiempo, rating, botón "Agregar"
- **Buscar (UI-007)**: Input con icono, filtrado en tiempo real por nombre, resultados en lista con badge rating
- **Filtros (UI-008)**: Disponibilidad, rango precio, tiempo preparación, botones Limpiar/Aplicar
- **Detalle alimento (UI-013)**: Imagen, nombre, vendedor, tags, descripción, stock, selector cantidad, precio total, botón "Agregar al pedido"
- **Flujo pedido**: Datos del pedido → Confirmar pedido → Pedido generado → Rastrear/Volver
- **Mis pedidos (UI-019)**: Lista con badges estado (Pendiente/Preparando/Listo/Entregado/Cancelado), código, items, total, fecha
- **Seguimiento (UI-020)**: Timeline 4 pasos (Pendiente → En preparación → Listo → Entregado), detalle vendedor/pago/total
- **Calificar (UI-021)**: 5 estrellas interactivas, comentario opcional, envío
- **Cancelar (UI-022)**: Motivos radio buttons, confirmar
- **Notificaciones (UI-024)**: Lista con icono por tipo (pedido/chat/sistema), dot no leído, timestamp
- **Perfil (UI-025)**: Avatar, nombre, email, matrícula, settings (tarjeta, dirección, notificaciones, ayuda), logout rojo
- **Carrito single-vendor**: Un solo vendedor por pedido (regla de negocio)
- **Navegación**: Push/pop correcto, historial mantenido, back navigation funcional
- **Scroll Home**: `nestedScrollEnabled` en ScrollView para FlatLists anidados
- **Navegación dinámica**: `/buyer/food/:id` con `useLocalSearchParams`

### Datos Mock

**Categorías (6)**: Desayunos, Comida corrida, Antojitos, Bebidas, Postres, Snacks — cada una con icono Ionicons, color, itemCount

**Alimentos (8)**: Torta de Milanesa, Enchiladas Verdes, Chilaquiles con Huevo, Quesadillas de Hongos, Agua de Horchata, Flan de Coco (agotado), Elote en Vaso, Tacos de Canasta — cada uno con precio, descripción, imagen Unsplash, rating, stock, disponibilidad, tags

**Pedidos (4)**: Estados variados (entregado, preparando, pendiente, cancelado), códigos UTTT-XXXX, items, totales, vendedor, método pago

**Notificaciones (4)**: Tipos order/chat/system, read/unread, timestamps

**Usuarios demo**: 3 roles (comprador, vendedor, admin) con emails UTT, passwords 12345678

### Categorías actuales (mock)

| ID | Nombre | Icono | Color | Items |
|----|--------|-------|-------|-------|
| cat-1 | Desayunos | cafe-outline | #FFF7E7 | 8 |
| cat-2 | Comida corrida | restaurant-outline | #FFF0F0 | 12 |
| cat-3 | Antojitos | fast-food-outline | #ECF8EF | 10 |
| cat-4 | Bebidas | cafe-outline | #EDF5F7 | 6 |
| cat-5 | Postres | ice-cream-outline | #FFF0F0 | 5 |
| cat-6 | Snacks | nutrition-outline | #ECF8EF | 7 |

**Nota**: Las categorías actuales son una propuesta basada en temática universitaria. **PENDIENTE**: Verificar contra Figma UI-012 Categoría.png para confirmar nombres exactos.

### Funcionalidad de filtrado por categoría

- Home: Al tocar categoría → setSelectedCategory + push a `/buyer/category?categoryId=`
- Categoría screen: Horizontal scroll, tap → push a `/buyer/available-now?categoryId=&categoryName=`
- Disponible ahora: Filtra `mockFoods` por `categoryId` y `availability === 'available'`
- Home: Filtra `featuredFoods` por `selectedCategory` si hay selección

### Correcciones realizadas en Etapa 3

- **Rutas extráneas Expo Router**: Eliminadas declaraciones `Stack.Screen` redundantes para rutas buyer
- **VirtualizedList anidado**: Quitado `scroll` prop en `available-now`, `category`; agregado `nestedScrollEnabled` en `Screen` + `scroll` en Home
- **Navegación food**: Query params `?foodId=` → segmento dinámico `/buyer/food/:id` + `useLocalSearchParams`
- **Navegación back**: `router.replace` → `router.push` en login/verify-email
- **Scroll Home**: `scroll` prop en Home + `nestedScrollEnabled` en Screen
- **Diseño Categoría**: Rediseño completo con tarjetas imagen + overlay + icono, horizontal scroll snap
- **Diseño Disponible ahora**: Grid 2 cols con imágenes reales, gradiente, badges
- **Diseño Home**: Categorías horizontal + grid 2 cols alimentos, imágenes reales

### Archivos involucrados

**Nuevos (17 pantallas buyer)**:
- `src/app/buyer/_layout.tsx`
- `src/app/buyer/index.tsx` (UI-006)
- `src/app/buyer/search.tsx` (UI-007)
- `src/app/buyer/filters.tsx` (UI-008)
- `src/app/buyer/available-now.tsx` (UI-010)
- `src/app/buyer/category.tsx` (UI-012)
- `src/app/buyer/food/[id].tsx` (UI-013)
- `src/app/buyer/order-data.tsx` (UI-015)
- `src/app/buyer/confirm-order.tsx` (UI-016)
- `src/app/buyer/order-created.tsx` (UI-017)
- `src/app/buyer/orders.tsx` (UI-019)
- `src/app/buyer/order-tracking.tsx` (UI-020)
- `src/app/buyer/rate-order.tsx` (UI-021)
- `src/app/buyer/cancel-order.tsx` (UI-022)
- `src/app/buyer/notifications.tsx` (UI-024)
- `src/app/buyer/profile.tsx` (UI-025)

**Nuevos datos mock**:
- `src/data/mock/foods.ts` (8 alimentos)
- `src/data/mock/orders.ts` (4 pedidos)
- `src/data/mock/notifications.ts` (4 notificaciones)
- `src/data/mock/index.ts` (exports)

**Modificados**:
- `src/app/_layout.tsx` (rutas buyer)
- `src/app/(auth)/login.tsx` (redirect → /buyer)
- `src/app/(auth)/verify-email.tsx` (redirect → /buyer)
- `src/context/AuthContext.tsx` (AsyncStorage persistence)
- `src/types/models.ts` (sellerName, password opcional)
- `src/data/mock/categories.ts` (6 categorías)
- `src/data/mock/foods.ts` (8 alimentos)
- `src/data/mock/orders.ts` (4 pedidos)
- `src/data/mock/notifications.ts` (4 notificaciones)
- `src/data/mock/index.ts` (exports)
- `src/navigation/routes.ts` (rutas buyer)
- `src/components/ui/Screen.tsx` (nestedScrollEnabled)
- `src/theme/spacing.ts` (utilidades responsivas)
- `src/theme/index.ts` (exports responsivos)
- `src/hooks/useResponsive.ts` (nuevo hook)

**Nuevos hooks**:
- `src/hooks/useResponsive.ts` (useWindowDimensions, moderateScale, verticalScale, horizontalScale, wp, hp, responsiveFontSize)
- `src/hooks/index.ts`

### Estado

**COMPLETADO** (pendiente verificación final de categorías contra Figma)

---

## Estado general del proyecto

| Etapa | Estado | Comentarios |
|-------|--------|-------------|
| 1. Configuración base | ✅ COMPLETADO | Expo + TS + Router + Tema + Componentes |
| 2. Autenticación | ✅ COMPLETADO | 6 pantallas, persistencia, navegación correcta |
| 3. Comprador | ✅ COMPLETADO* | 17 pantallas, mock data, navegación, scroll, responsivo |
| 4. Vendedor | ⏳ PENDIENTE | - |
| 5. Administrador | ⏳ PENDIENTE | - |
| 6. Chat/Estados | ⏳ PENDIENTE | - |
| 7. Revisión visual | ⏳ PENDIENTE | - |

*Etapa 3 marcada como completada con la observación de que las categorías deben verificarse contra Figma UI-012.

---

### Próximos pasos (Etapa 4)

- Flujo Vendedor: Dashboard (UI-029), Mis alimentos (UI-035), Agregar (UI-036), Editar (UI-037), Pedidos recibidos (UI-038), Detalle pedido (UI-039), Perfil vendedor (UI-014), Activación (UI-027/028)

---

### Comandos de verificación

```powershell
cd "C:\Users\kevin\OneDrive\Documentos\10IDSM-G1\EDEL MEZA\UtttGO-Movil\MovilGo"
npx tsc --noEmit          # TypeScript check
npx expo start -c         # Iniciar con cache limpio
npx expo start --android  # Android directo
```

### Corrección de datos mock y categorías (2025-01)

**Commit**: `pending` — "Mock data: categorías coherentes y 21 alimentos distribuidos"

**Cambios**:
- Categorías actualizadas a 6 categorías temáticas universitarias: Desayunos, Comida corrida, Antojitos, Bebidas, Postres, Snacks
- Items actualizados con counts reales: Desayunos(4), Comida corrida(4), Antojitos(4), Bebidas(3), Postres(3), Snacks(3) = 21 alimentos total
- Alimentos redistribuidos por categoría con nombres, descripciones, precios y tags coherentes
- Icono de Bebidas cambiado a 'wine-outline' (más apropiado)
- Featured foods actualizado para usar disponibilidad real

**Archivos modificados**:
- `src/data/mock/categories.ts`
- `src/data/mock/foods.ts`

### Corrección de VirtualizedList + CI/CD Pipeline + QR Code + Efectivo (2025-11-06)

**Commit**: `a00c8d2` → `cf1b88b` → `f3bbe3e` → `01a77b1` → `ffb0961` → `c8ff59c`

**Cambios**:
- **VirtualizedList anidado corregido**: Reestructuración `BuyerHomeScreen` con `FlatList` único + `ListHeaderComponent` (eliminado `ScrollView` anidado)
- **Navegación back corregida**: `router.replace` → `router.push` en login/verify-email (mantiene historial)
- **CI Pipeline** (`.github/workflows/ci.yml`): TypeScript, Lint, Expo Doctor + Summary gate
- **CD Preview Build** (`.github/workflows/build-android.yml`): Android preview via EAS (`workflow_dispatch` + push HRDCORE)
- **EAS Config** (`eas.json`): Perfiles development/preview/production
- **Package.json**: Scripts test (jest, test:watch, test:ci), dependencias test (jest, jest-expo, react-test-renderer, @testing-library/react-native, @testing-library/jest-native, react-native-qrcode-svg, react-native-svg)
- **EAS Config** (`eas.json`): Perfiles development/preview/production
- **App Config**: `app.json` corregido (removido `newArchEnabled`, `edgeToEdgeEnabled`)
- **Dependencias**: `@react-native-async-storage/async-storage@2.2.0`, `jest@30.5.0`, `@types/jest@30.0.0`, `jest-expo@58`, `react-test-renderer@19.3.0`, `@testing-library/react-native@14.1.0`, `@testing-library/jest-native@5.4.3`, `react-native-qrcode-svg@6.3.54`, `react-native-svg@15.16.0`
- **Método de pago**: EFECTIVO en `order-data.tsx`, `confirm-order.tsx`, `order-created.tsx`
- **QR Code real**: Generación dinámica con `react-native-qrcode-svg` en `order-created.tsx`
- **Modelo Order**: `paymentMethod: 'cash'`, `qrPayload` agregado
- **Mock Orders**: `paymentMethod: 'cash'`, `qrPayload` JSON agregado
- **Correcciones lint/tsc**: Errores de lint resueltos (comillas escapadas, tipos)
- **VirtualizedList fix**: `nestedScrollEnabled` en `Screen` + quitar `scroll` en pantallas con FlatList
- **Navegación food**: Query params → segmento dinámico `/buyer/food/:id` + `useLocalSearchParams`

**Archivos creados/modificados**: 30+ archivos

**Verificaciones**: `npx tsc --noEmit` ✅ 0 errores | `npm run lint` ✅ 0 errores | `npx expo-doctor` ✅ 20/20 checks passed

---

### Corrección de VirtualizedList + CI/CD Pipeline + QR Code + Efectivo (2025-11-06)

**Commit**: `a00c8d2` → `cf1b88b` → `f3bbe3e` → `01a77b1` → `ffb0961` → `c8ff59c`

**Cambios**:
- **VirtualizedList anidado corregido**: Reestructuración `BuyerHomeScreen` con `FlatList` único + `ListHeaderComponent` (eliminado `ScrollView` anidado)
- **Navegación back corregida**: `router.replace` → `router.push` en login/verify-email (mantiene historial)
- **CI Pipeline** (`.github/workflows/ci.yml`): TypeScript, Lint, Expo Doctor + Summary gate
- **CD Preview Build** (`.github/workflows/build-android.yml`): Android preview via EAS (`workflow_dispatch` + push HRDCORE)
- **EAS Config** (`eas.json`): Perfiles development/preview/production
- **Package.json**: Scripts test (jest, test:watch, test:ci), dependencias test (jest, jest-expo, react-test-renderer, @testing-library/react-native, @testing-library/jest-native, react-native-qrcode-svg, react-native-svg)
- **EAS Config** (`eas.json`): Perfiles development/preview/production
- **App Config**: `app.json` corregido (removido `newArchEnabled`, `edgeToEdgeEnabled`)
- **Dependencias**: `@react-native-async-storage/async-storage@2.2.0`, `jest@30.5.0`, `@types/jest@30.0.0`, `jest-expo@58`, `react-test-renderer@19.3.0`, `@testing-library/react-native@14.1.0`, `@testing-library/jest-native@5.4.3`, `react-native-qrcode-svg@6.3.54`, `react-native-svg@15.16.0`
- **Método de pago**: EFECTIVO en `order-data.tsx`, `confirm-order.tsx`, `order-created.tsx`
- **QR Code real**: Generación dinámica con `react-native-qrcode-svg` en `order-created.tsx`
- **Modelo Order**: `paymentMethod: 'cash'`, `qrPayload` agregado
- **Mock Orders**: `paymentMethod: 'cash'`, `qrPayload` JSON agregado
- **Correcciones lint/tsc**: Errores de lint resueltos (comillas escapadas, tipos)
- **VirtualizedList fix**: `nestedScrollEnabled` en `Screen` + quitar `scroll` en pantallas con FlatList
- **Navegación food**: Query params → segmento dinámico `/buyer/food/:id` + `useLocalSearchParams`

**Archivos creados/modificados**: 30+ archivos

**Verificaciones**: `npx tsc --noEmit` ✅ 0 errores | `npm run lint` ✅ 0 errores | `npx expo-doctor` ✅ 20/20 checks passed

---

### Última actualización

**Fecha**: 2025-11-06
**Branch**: `HRDCORE` → `origin/HRDCORE` sincronizado
**Commits**: `a00c8d2` → `cf1b88b` → `f3bbe3e` → `01a77b1` → `ffb0961` → `c8ff59c`

---

## Sincronización `HRDCORE` → `eas-google-play` (2026-11-13)

- Se integraron los cambios funcionales de `HRDCORE` (`91799ca`) mediante merge no fast-forward iniciado sobre la rama de publicación.
- Se conservaron CI/CD, DevSecOps, acciones fijadas por SHA, Node 22.13.1, Expo SDK 58, EAS, iconos, splash y origen HTTPS de producción.
- Se incorporaron catálogo responsivo, grupos de navegación, guardas privadas, servicios API tipados, coordinación de sesión con SecureStore y pruebas nuevas.
- El registro conserva `POST /api/v1/auth/register` con respuesta 202 y el flujo de verificación por enlace; no se incorporó OTP/PIN.
- El contrato de identidad del backend permanece bloqueado hasta confirmación, por lo que el login real no se declara operativo.
- Validación de integración: `npm test` 195/195, `npm run test:coverage` 195/195 con 97.57% statements, TypeScript 0 errores, Expo Doctor 20/20 y export Android exitoso.
- Lint termina con 0 errores y 31 warnings preexistentes en pantallas buyer/UI.
- El OpenAPI HTTPS respondió 200 y confirma `auth/login`, `auth/me`, `users/me` y `register`, pero publica `register` como 200 y un `servers.url` HTTP; esto queda como `BLOCKED_BY_BACKEND_CONTRACT` frente al contrato esperado 202/HTTPS.
- El OpenAPI no declara endpoints OTP, Supabase ni resend; `HRDCORE` tampoco contiene SDK/configuración Supabase ni implementación `verifyOtp`. Estado: `BLOCKED_BY_BACKEND_SUPABASE_OTP`.
- CartContext permanece como deuda histórica no activada por el alcance de compra directa.
Servicios POST/mine/detalle usan validadores PR27; sesión valida identidad, páginas y respuesta antes de mostrarlas. Recibo, lista paginada y seguimiento usan orderId real. Pendiente validación física, verificación visual Figma y funcionamiento real privado. No se hicieron mutaciones AWS automatizadas.
TypeScript limpio; suite completa 663/663 antes de agregar una prueba de ownership, que pasa aisladamente; lint 0 errores/27 advertencias; Expo Doctor 19/20 (cinco paquetes recomendados distintos). `expo install --check` confirma las mismas diferencias.
# Creación consecutiva de alimentos — EN PRUEBAS

Confirmación accesible, nuevo formulario explícito, consulta de productos de sesión y validación por campo sin interpretación HTML. TypeScript limpio; Jest 681/681 en 44 suites; lint 0 errores/27 advertencias; Expo Doctor 19/20 por versiones; diff --check sin errores. Sin publicaciones reales ni validación física en esta iteración.
# Media PR28 — BLOQUEADO

Inspección GET de OpenAPI desplegado y código público b79fa80; identificados bloqueos de asociación y verificación/ownership de assets. Sin cambios runtime, dependencias ni mutaciones AWS; no se declara integración S3 funcional. Ver tasks007 y memoria.
# Media: validación aislada

Se agregan parsers de respuestas presigned/confirm con hosts explícitos, vencimiento, coincidencia de asset y Ready; sin red, selector, subida ni publicación con imagen. Tests sintéticos y suite 684/684, TypeScript limpio, lint 0 errores/27 advertencias, Expo Doctor 19/20, diff --check sin errores. GET productos actual sin imageUrl en cuatro elementos. Pendientes SHA desplegado/hosts y resolución de discrepancias backend.
# Correcciones físicas vendedor/pedido — EN PRUEBAS

Panel de éxito visible en la misma pantalla; separar bloqueo de pedido confirmado e incierto y ofrecer historial sin declarar reconciliación. Conservación de marcas al restaurar la misma instancia. Falta prueba Expo Go y estrategia de incertidumbre entre procesos/cuentas; no hubo mutaciones reales.
Comprobaciones: TypeScript sin errores, Jest 689/689 en 45 suites, lint 0 errores/27 advertencias, Expo Doctor 19/20 por versiones recomendadas y diff --check sin errores.
# Foto local de vendedor — EN PRUEBAS

Se agregaron expo-image-picker y expo-file-system, vista previa local, cámara/galería, validación de tamaño/formato/dimensiones y eliminación; POST sin foto envía imageUrl null. Con foto seleccionada publicación bloqueada. S3 no implementado ni habilitado. TypeScript limpio, Jest 696/696 (46 suites), lint 0 errores/27 avisos, Expo Doctor 19/20, diff --check limpio. Expo Go físico pendiente; instalación con Node25 emitió avisos de engines y npm informó 79 vulnerabilidades de dependencias.
# Adaptador Media aislado — EN PRUEBAS

Presigned, PUT binario sin Bearer y confirmación usando hosts concretos y mismo assetId; no conectado a pantalla ni publicación. Tests simulados 700/700, TypeScript limpio, lint 0 errores/27 avisos, Doctor19/20, diff check limpio; bundle Android HTTP200 con perfil Hermes/React Compiler, Metro propio detenido. Sin mutaciones AWS ni validación física. HEAD público 281c19f mantiene rechazo de ImageUrl; OpenAPI actual inaccesible.
# Mis alimentos públicos — EN PRUEBAS

Listado público paginado y filtrado por vendedor autenticado; búsqueda, refresco, confirmación antes de pausar y PATCH solo de precio/stock cambiados. No representa todo el inventario propio ni habilita S3/DELETE. TypeScript limpio; 702/702 tests, lint 0 errores/27 avisos, Expo Doctor 19/20, diff --check limpio y bundle Android HTTP200. Sin prueba Expo Go ni mutaciones reales.
# Fotografía de borrador — EN PRUEBAS

Vista previa local muestra la foto elegida con etiqueta explícita; ningún archivo se sube y asociación continúa bloqueada por evidencia backend. GET público: seis productos sin imageUrl; fuente 0e95070 rechaza imageUrl en creación y media en PATCH. TypeScript limpio; 702/702 pruebas, lint 0 errores/27 avisos, Expo Doctor19/20, diff check limpio y bundle Android HTTP200. Sin validación física.
# Preparación de CI para V1.2 — pendiente de publicación

Expo SDK 58: se ajustaron expo, @expo/ui, expo-router, expo-web-browser y jest-expo a versiones recomendadas; se registró el plugin expo-web-browser y el trigger push V1.2 sin quitar main/HRDCORE. TypeScript limpio, Jest 702/702, lint 0 errores/27 avisos, Expo Doctor 20/20, diff check limpio, bundle Android HTTP200. Node local 25 emitió avisos de engines; CI usa Node24. La prueba física anterior precede la actualización de dependencias y debe repetirse; AGENTS exige CI aprobado antes del push, pero el nuevo SHA no puede ejecutarse en GitHub antes de publicar. No se afirma CI verde del nuevo contenido.
# Política CI: validación del SHA nuevo

Por autorización del mantenedor se formaliza en AGENTS.md el orden verificaciones locales y evidencia física antes del push; GitHub Actions sobre el SHA nuevo después del push y antes de merge/release. Se conserva el gate de todos los jobs y la revisión de secretos. Motivo: Actions necesita recibir el commit para validarlo. El resultado físico actualizado sigue pendiente de comunicación; no se ha hecho commit ni push.

Actualización: el usuario confirma la prueba física de la versión actual y autoriza la subida a V1.2. La integración de imagen real en AWS sigue pendiente; esta confirmación no acredita un flujo S3 que no está conectado. CI del nuevo SHA debe comprobarse después del push.
# Vendedor: edición y bloqueo Media — EN PRUEBAS

Confirmación backend documentada: S3/Media y asociación a Catalog incompletos, sin habilitar publicaciones con foto. Mis alimentos conserva campos precio/stock ante PATCH fallido y distingue estado/disponibilidad real. TypeScript limpio, Jest 703/703, lint 0 errores/27 advertencias, Doctor20/20, diff check sin errores; Expo Go pendiente.
# PR33 Media + Catalog — simulación parcial

Documentos oficiales 6218aad revisados; se agregan simuladores de flujo Media y Catalog con transportes inyectables y fixtures, sin tráfico real. No están conectados a UI ni habilitan publicación con foto. TypeScript limpio; suite 714/714 antes de la última regresión puntual, suites PR33 focalizadas 12/12 después; lint 0 errores/27 advertencias, Doctor20/20 y bundle Android HTTP200 antes de último cambio de simulación. Pendientes UI, sesión, contratos runtime definitivos y prueba física; producción bloqueada.
# Media: límite exacto 4,000,000 bytes — EN PRUEBAS

Constante centralizada y lectura compartida de archivo real antes de intención; validación JPEG/PNG/WebP, vacío/tamaño desconocido y mensaje exacto de exceso. Se mantiene foto previa/formulario si falla selección y publicación sin foto; sin compresión, mutaciones AWS, commit ni push. DTO 6218aad histórico queda sustituido en el límite por confirmación backend; nuevo OpenAPI pendiente. TypeScript limpio, Jest 726/726 en49suites, lint0errores/27avisos, Doctor20/20, diff check sin errores, bundle Android200Hermes/compiler después del código final. Pantallas PR33 y prueba física siguen pendientes.
# PR33 — conexión de pantallas en pruebas

Formulario y editor existentes conectados a demostración local, moderación explícita, catálogo/detalle demo y renovación de imagen temporal. Servicio PR33 tipado y operaciones de sesión preparados con gate de producción cerrado; modos demo y AWS no mezclan inventarios ni IDs. Se conservan publicación sin imagen y protecciones de pedidos. Verificación final: TypeScript sin errores, Jest 748/748 en 54 suites, lint 0 errores/27 advertencias existentes, Expo Doctor20/20, diff check limpio, bundle Android HTTP200 con Hermes/ReactCompiler (13,155,222bytes), Metro propio detenido. Sin commit/push ni mutaciones AWS; prueba física pendiente.
# Media real controlado en Expo Go — EN PRUEBAS

Confirmado despliegue GitHub production cd98e56 success y contrato EC2 actual con imágenes temporales. Actualizada allowlist con bucket real exacto, opt-in de desarrollo exclusivo, PUT UInt8Array crudo conHTTP200 obligatorio, confirmación/estado autenticados y asociación POST/PATCH soloApproved; diagnóstico sanitizado y polling limitado. Adaptador Ready/publicUrl retirado como vía de ejecución. Builds de producción cerrados; ninguna subida/publicación real automática. TypeScript limpio, Jest763/763 en56suites, lint0errores/27advertencias, Doctor20/20, diff check limpio, bundle Android200Hermes/compiler después de todos los cambios runtime. Prueba física manual pendiente; guía actualizada; sin commit/push.
# Primera prueba móvil Media — preparación final

OpenAPI desplegado revalidado sin mutaciones. Ajustada renovación explícita de Mis alimentos para reiniciar GET acotado; fortalecidas pruebas de buffer idéntico, ruta confirm exclusiva y HTTP422/diagnóstico. Guía distingue producción reportada por backend de E2E móvil y PATCH manual pendientes; retención30días documentada. TypeScript limpio, Jest765/765 en56suites, lint0errores/27avisos, Doctor20/20, diff check limpio y bundle Android200Hermes/ReactCompiler. Sin E2E física ejecutada, mutaciones reales automáticas, commit ni push.
