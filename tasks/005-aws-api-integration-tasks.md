# Tasks 005 — AWS-API-INTEGRATION

- [x] Sincronizar los cambios locales de sesión con respaldo individual y comprobar TypeScript.
- [ ] Verificar en un teléfono la apertura de Login y el inicio de sesión desde la APK personal sin Metro.

### Recuperación, Perfil y aviso público
- [x] Contrastar UI-005 y UI-025 con código y fuentes del backend; no se acreditó recuperación operativa ni aviso aprobado.
- [x] Verificar con Jest la navegación pública, regresiones de Perfil y ausencia de envío simulado.
- [ ] Obtener contrato de recuperación y aviso aprobado; verificar el recorrido en Expo Go físico.

### Hardening móvil
- [x] Contrastar campos con OpenAPI de referencia y validadores; documentar diferencias y unificar guardas de UI/transporte.
- [x] Añadir revalidación en foreground y regresiones locales de red, 401 tardío, reingreso y doble inicio.
- [ ] Verificar Expo Go/Android físico y despliegue real; confirmar contrato de reemplazo con Backend.

### Perfil y cierre de cuenta
- [x] Implementar aislamiento v2 por cuenta, migración v1 tolerante a interrupciones y reserva serializada entre coordinadores, con pruebas locales A→B→A, diarios ambiguos, resultados tardíos y limpieza de A sin afectar B.
- [ ] Acreditar en Android físico el cambio A→B y la recuperación v1/v2 con JWT revocado antes de publicar.
- **Estado general:** servicio disponible con sesión HTTPS validada y reautenticación. Pendientes para publicación: aislar el diario v1 `possible` entre cuentas, preservar comprobantes `409` al ocupar su clave y acreditar el recorrido completo en un build de distribución; acceso hasta Verificar identidad en Expo Go físico confirmado por el mantenedor. Las tareas piloto que siguen son históricas.
- [x] Implementar baja propia en el servicio normal, retirar controles del piloto y validar migración, roles y confirmación con pruebas locales.
- [ ] Validar la versión general en Android físico antes de publicación.
- [x] Verificar la UI final sin diagnósticos: identidad, confirmación, conflicto, seguimiento y cierre en regresiones locales.
- [x] Verificar por LAN el manifiesto con la autorización sucesora y probar que el botón de reconciliación no depende de habilitar DELETE.
- [ ] Confirmar en el teléfono la revisión `recuperación-v2` y registrar la reconciliación excepcional.
- [x] Implementar el evento excepcional y sus regresiones sin reconstruir el comprobante histórico.
- [ ] Recibir constatación actual de Backend y registrar el evento en el teléfono antes de habilitar un permiso sucesor.
- [x] Verificar con dobles que el comprobante durable de `409` se reconcilia sin GET adicional, manteniendo el bloqueo si falta el comprobante.
- [x] Conservar el comprobante de conflicto en SecureStore y verificar su reconciliación con un permiso nuevo en pruebas.
- [ ] Cotejar con Backend evidencia del `409` histórico y verificar el diario en el dispositivo antes de autorizar otro envío.
- [x] Distinguir el `409 ACTIVE_ORDER_CONFLICT` recibido en memoria de un diario restaurado; mostrar etapa, HTTP, código y hora local de recepción.
- [x] Implementar y cubrir reconciliación archivada con permiso nuevo, rechazo de GET ambiguo y seguimiento de una operación encontrada.
- [ ] Comprobar en el teléfono el GET contractual y la reconciliación; completar solo la confirmación manual autorizada.
- [x] Diferenciar rechazos comprobados antes de transporte y resultados inciertos, con pruebas de reinicio y exclusión de doble envío.
- [ ] Correlacionar la primera operación del teléfono con Backend; el diario histórico no acredita por sí mismo si se invocó el transporte.
- [x] Distinguir progreso, error y resultado de la reconsulta; probar recuperación sin JWT con el proof original.
- [ ] Verificar la operación real desde el Expo Go que conserva su SecureStore, sin volver a despachar DELETE.
- [x] Contrastar el guard de PR #77 y el CD #291; vincular el despacho al token exacto del login y cubrir sesión distinta, identidad, caducidad y rechazo de revalidación con dobles.
- [ ] Validar físicamente `reauth-v5` con la cuenta piloto autorizada.
- [x] Confirmar que Metro no sirve el mensaje anterior y añadir marca de revisión y etapa sanitizada.
- [ ] Cotejar marca y etapa en el teléfono al reintentar la reautenticación.
- [x] Distinguir errores de login y reautenticación; cubrir sesión rechazada, credenciales, `auth_time` ausente e identidad distinta.
- [ ] Confirmar en Expo Go el resultado de reautenticación de la cuenta piloto.
- [x] Corregir detección Expo Go mediante el módulo nativo y cubrir el falso negativo y un cliente Android ordinario.
- [ ] Verificar físicamente que la sesión autorizada muestra «Verificar identidad» por QR LAN tras la corrección.
- [x] Mostrar comprobaciones sanitizadas del piloto bloqueado en desarrollo y probar la fábrica con manifiesto presente/ausente, cuenta y origen distintos.
- [ ] Leer los booleanos en el teléfono afectado para aislar la condición concreta que falla en su sesión.
- [x] Restringir la carga del permiso Expo Go al arranque local explícito y verificar el manifiesto Android servido por LAN.
- [ ] Cotejar sesión y completar la prueba manual autorizada desde el QR LAN.
- [x] Separar el permiso privado Expo Go de Git y verificar que no se cargue en EAS.
- [x] Distinguir en la pantalla el piloto bloqueado de la revisión que permite avanzar a reautenticación.
- [x] Preparar excepción temporal Expo Go para una sola cuenta, con permiso local inicialmente nulo y pruebas con dobles.
- [ ] Obtener el ID interno exacto de la cuenta desechable, validar Expo Go Android y ejecutar manualmente una sola confirmación autorizada.
- [x] Preparar preflight de solo lectura en loopback y secuencia E2E Buyer/Seller para Android local.
- [ ] Obtener puerto y configuración efectiva del host de pruebas; verificar TLS y JWT en Android y obtener autorización separada para DELETE.
- [x] Preparar validación del origen TLS del APK local y documentar requisitos de host/Auth.
- [ ] Acreditar host local accesible, JWT firmado y confianza TLS desde Android; solicitar autorización expresa antes de ejecutar el DELETE piloto.
- [x] Verificar snapshot estático de `main` y preparar barreras de compilación/origen para un futuro entorno aislado.
- [x] Preparar coordinación, seguimiento, limpieza y regresiones de baja con transporte inyectado.
- [x] Contrastar OpenAPI y fuente del SHA de CD #281; cablear el adaptador bajo aprobación explícita de piloto (actualmente nula).
- [ ] Acreditar DTO exitoso, JWT reciente y resiliencia en staging y Android físico; autorizar el origen del piloto.
- [x] Contrastados OpenAPI, fuente API-005/API-007 y Figma UI-026/030.
- [x] Implementación local de edición personal y de negocio, confirmación tras relectura, regresiones y bundle Android.
- [x] Alinear los nueve paquetes señalados por Expo; instalación al día y Expo Doctor 20/20.
- [ ] Prueba física de edición y revisión de cierre sin solicitud.
- [ ] Habilitar eliminación solo tras acreditar los requisitos en `docs/PERFIL_Y_CIERRE_EXPO_GO.md`.

## Información General
- **Spec**: 005-aws-api-integration
- **Versión**: 1.0
- **Fecha**: 2026-11-11
- **Estado**: EN PRUEBAS — infraestructura implementada; integración real de auth NO completada.

Las casillas registran implementación o evidencia técnica puntual; no sustituyen el cierre funcional con HTTPS, contrato verificado y Expo Go exigido por Constitución.

## Tareas
### Fase 1: SDD
- [x] Especificación de requisitos, aceptación, estrategia de pruebas y bloqueos.
- [x] Plan técnico y migración no destructiva de AsyncStorage.
- [x] Tareas creadas antes de implementar código.

### Fase 2: Configuración y transporte
- [x] .env, .env.example y exclusión Git; lectura estática centralizada.
- [x] Cliente GET/POST/PATCH, JSON, Bearer, timeout y errores.
- [x] Bloqueo previo a fetch para todo HTTP excepto health público (tests).
- [x] Servicios de los endpoints acordados; respuestas desconocidas sin contratos inventados.
- [x] Validación institucional y listas blancas PATCH (estructural; faltan límites/formatos backend).

### Fase 3: Sesión y pantallas
- [x] SecureStore 58.0.3 instalado con expo install, solo JWT, errores y logout (tests con módulo simulado).
- [x] AuthContext único sin fallback ficticio; restauración preparada con validación remota y protección frente a carreras.
- [x] Adaptar login/registro/perfil y retirar simulación de verificación/recuperación sin rediseño. Exploración como invitado sin sesión ficticia.
- [x] Conservar datos legacy sin leerlos/borrarlos para autenticar (test de Context).
- [x] Decodificadores de login/auth-me/users-me implementados según contratos definitivos proporcionados; integración técnica verificada, recorrido real pendiente.
- [ ] Validar sesión real y almacenamiento nativo en dispositivo.

### Fase 4: Verificación
- [x] Tests unitarios Jest de transporte, servicios, Context y sesión: 7 suites, 104 tests aprobados.
- [x] npx tsc --noEmit → 0 errores.
- [x] npm run lint → 0 errores, 69 advertencias en módulos existentes fuera de los archivos de código adaptados.
- [x] npm run test:ci → 7 suites, 104 tests aprobados (fetch/SecureStore simulados, no AWS).
- [x] Ejecutar npx expo-doctor → inicialmente 19/20; después de los diez parches autorizados, **20/20**.
- [x] Revisión posterior con `npx expo install --check`: confirma los mismos 10 parches SDK58; propuesta entregada, dependencias sin modificar en esta revisión.
- [x] Aprobar y aplicar los 10 ajustes de parche propuestos; repetir compatibilidad, tsc, lint, Jest y Doctor (ver evidencia posterior).
- [x] Resolver desalineación de versiones Expo y obtener Doctor 20/20; check aprobado sin exclusiones.
- [x] GET /health real desde desarrollo con evidencia.
- [x] Arranque Metro con caché limpia y .env cargado; prueba acotada de 25 segundos, offline, puerto 8091.
- [x] CI: habilitar Jest y gate, Node 24; YAML validado localmente.
- [x] CI remoto del commit91799ca aprobado tras autorización anterior; esta continuación HTTPS no hace nuevos commits/pushes ni ejecuta CI remoto nuevo.
- [ ] /health desde Expo Go en dispositivo.

### Fase 5: Memoria y cierre
- [x] Actualizar Constitución/AGENTS por cambio de alcance.
- [x] Actualizar memoria.md y SDD_CHANGELOG.md con resultados reales; README advierte cambio respecto al historial mock.
- [ ] Verificación completa HTTPS + contratos + Expo Go antes de COMPLETADO.

## Bloqueos
Contratos de login, identidad y perfil Buyer ya implementados. Falta la validación física autorizada del recorrido completo (incluida recepción SMTP y lazy sync Active), seguridad/almacenamiento nativo y datos reales del servidor. SMTP Gmail/Token es reporte de backend, no observación móvil. Otros roles, vendedores/admin y recuperación/refresh no confirmados siguen fuera del alcance implementado; no inventar sus contratos. La etapa no está completada aunque pasen los tests con mocks.

## Evidencia — 2026-11-11 (hora local; headers de servidor en UTC)

### AWS público desde desarrollo, sin credenciales
- GET /health en el origen configurado: **HTTP/1.1 200 OK**, `Server: nginx`, `Content-Type: application/json; charset=utf-8`, `Transfer-Encoding: chunked`, `Connection: keep-alive`, `Vary: Accept-Encoding`.
- Header `Date: Thu, 12 Nov 2026 02:30:41 GMT`; duración 0.376 segundos; IP remota coincide con .env.
- JSON observado: `{"status":"Healthy","checks":{"mongodb":"Healthy","redis":"Healthy"}}`.
- HTTPS al mismo host: curl error 7, sin respuesta HTTP, conexión a 443 no establecida (~2.62s). No se llegó a verificar certificado; no atribuir a Security Group/nginx sin acceso a AWS.
- No probaron login, registro ni endpoints autenticados reales. Solo health público y prueba HTTPS de health.

### Entorno y checks
- .env excluido: `git check-ignore -v .env` confirma regla `.gitignore:34:.env`. IP solo en .env; ejemplo sin valor para evitar duplicarla.
- Node local 25.4.0: advertencias EBADENGINE (Expo/Metro requieren ramas 22/24/26 compatibles). CI ahora Node 24; no se ejecutó GitHub Actions.
- Primer intento de tests descubrió configuración heredada de transformIgnorePatterns incompatible con ESM de Expo; resuelto usando el preset jest-expo sin sobrescribir sus transformaciones. Tipos Jest/Node/React explícitos para TypeScript 6.
- Resultado final de Jest: **104/104 tests, 7/7 suites**. Cobertura de líneas `src/services/api`: 100%; cobertura global 34.85%, pues las pantallas históricas no tienen pruebas de este alcance. No equivale a verificación nativa ni de contratos reales.
- Doctor: faltan parches de `@expo/ui`, `expo`, `expo-constants`, `expo-font`, `expo-linking`, `expo-router`, `expo-splash-screen`, `expo-status-bar`, `expo-symbols`, `expo-web-browser`. SecureStore sí coincide con SDK 58. No se aplicó actualización masiva ajena al alcance.
- Metro mostró `.env` cargado, React Compiler, raíz `src/app` y `Waiting on http://localhost:8091`. Proceso de comprobación detenido al finalizar ventana; no prueba de render/bundle completo.
- `adb devices` no pudo ejecutarse porque adb no está instalado/en PATH. No existe evidencia de dispositivo Expo Go accesible; verificación móvil pendiente.

## Prueba manual inicial (histórica: configuración HTTP)
El procedimiento vigente HTTPS/registro está en `specs/005-aws-api-integration/https-registration-verification.md`. Los pasos siguientes conservan el diagnóstico original; ya no describen la URL efectiva actual.
1. Usar Node 24 LTS recomendado, ejecutar `npx expo start -c`, abrir proyecto en Expo Go Android y esperar splash/bienvenida.
2. Ir a Login, tocar **Comprobar conexión** (solo __DEV__). Registrar HTTP/estado MongoDB/Redis o mensaje de red; no ingresar credenciales reales. El diagnóstico llama healthService sin token.
3. Con datos ficticios @uttt.edu.mx, confirmar que login/registro se bloquean por HTTPS y no crean sesión. Login valida el dominio antes del transporte: con @utt.edu.mx debe rechazar el correo. Registro verifica HTTPS antes de validar correo en el coordinador: con la configuración HTTP actual debe mostrar primero bloqueo HTTPS, incluso para dominio incorrecto. La validación institucional del servicio de registro está cubierta por revisión de código/tests; no confundir el orden de mensajes con una petición enviada.
4. Verificar **Seguir explorando**: catálogo mock accesible sin autenticar. Perfil debe mostrar Invitado, no usuario demo. No se reescribe el carrito/pedido/QR.
5. Verificación/recuperación deben indicar contrato pendiente, sin afirmar que se envió o validó un OTP/enlace.
6. Cuando backend entregue HTTPS y contratos: implementar decodificadores runtime, probar login de usuario verificado/no verificado, 202 sin sesión, validación de roles, perfil, restauración, logout y errores de SecureStore en dispositivo.
7. Si Expo Go bloquea HTTP, registrar plataforma/versión/log nativo; no desactivar globalmente ATS/cleartext. El éxito desde PC no garantiza acceso desde dispositivo.

## Revisión de continuidad — propuesta de dependencias (sin instalación)

> Registro histórico de la revisión previa. La autorización e instalación posterior se documentan al final de este archivo.

Se ejecutó `npx expo install --check` en el estado actual de la etapa. Expo cargó .env y reportó `Found outdated dependencies`; esto confirma desalineación de compatibilidad, no un fallo de conexión a AWS.

| Paquete | Instalado | Recomendado por Expo |
|---------|-----------|----------------------|
| @expo/ui | 58.0.27 | ~58.0.28 |
| expo | 58.0.23 | ~58.0.24 |
| expo-constants | 58.0.15 | ~58.0.16 |
| expo-font | 58.0.11 | ~58.0.12 |
| expo-linking | 58.0.16 | ~58.0.17 |
| expo-router | 58.0.30 | ~58.0.31 |
| expo-splash-screen | 58.0.13 | ~58.0.14 |
| expo-status-bar | 58.0.4 | ~58.0.5 |
| expo-symbols | 58.0.4 | ~58.0.5 |
| expo-web-browser | 58.0.7 | ~58.0.8 |

Todos son cambios de parche 58.0.x recomendados por la herramienta de compatibilidad. Propuesta: alinear únicamente estos diez mediante expo install, manteniendo SDK58 y verificando regresiones de navegación, splash, fuentes y arranque. React 19.3.0, React Native 0.88.1 y SecureStore 58.0.3 no requieren ajuste según este check. La recomendación no equivale a actualización aplicada o verificada en móvil. Pendiente aprobación antes de modificar package.json/package-lock.json.

### Verificaciones efectivamente realizadas en esta revisión
- Inspección de useApiHealth, botón de login, AppButton, healthService, transporte, coordinador y contrato de sesión. El hook solo consulta al pulsar, limpia resultado anterior, maneja loading/error y evita setState de resultados al desmontar. AppButton se deshabilita durante loading; diagnóstico solo __DEV__. No se implementó de nuevo ningún servicio.
- `npm test -- --runTestsByPath src/services/api/__tests__/httpClient.test.ts src/services/__tests__/authSession.test.ts`: **48/48 tests, 2/2 suites aprobadas**. Incluye bloqueo HTTP antes de fetch y ausencia de llamadas autenticadas al bloquear login/registro/restauración. Pruebas con mocks, no captura de tráfico de celular.
- `sessionContract` sigue null y los guardas HTTPS se mantienen. Ninguna autenticación real habilitada.
- Seguir explorando continúa navegando directamente a /buyer sin crear sesión (inspección estática). Funcionamiento visual/catálogo en dispositivo pendiente del reporte del usuario.
- No se reejecutaron tsc/lint/Doctor completos en esta revisión sin cambios de código/dependencias. Sus resultados de la fase anterior se conservan como evidencia histórica.
- No hay aún resultados nuevos de Expo Go aportados por el usuario; las casillas móviles permanecen pendientes.

### Observaciones para la prueba guiada
- Metro: esperar carga de .env/exportación de EXPO_PUBLIC_API_BASE_URL, servidor listo y bundle Android al abrir el proyecto. Registrar errores de resolución de módulos, excepción de ejecución o incompatibilidad con Expo Go si aparecen.
- No hay console.log de peticiones en este código: Metro no tiene por qué imprimir GET /health o el resultado del botón. La ausencia de logs no prueba ausencia de tráfico. Para esa comprobación adicional usar inspector de red disponible o logs del backend, sin publicar credenciales/tokens.
- Celular: botón Comprobar conexión con indicador de carga, después HTTP 200 y los estados realmente devueltos, o mensaje de timeout/red/respuesta inválida. Mostrar Healthy solo si vino del servidor. Un error de red genérico no identifica por sí solo si la causa es AWS o política nativa.
- Recopilar versión de Expo Go/Android, resultado del botón o captura, logs relevantes de Metro, mensajes de login/registro con datos ficticios y resultado de Seguir explorando. Documentar cada resultado reportado como evidencia del usuario, separado de inspección estática/Jest.

## Actualización controlada de los 10 parches — aplicación y verificación

### Estado registrado ANTES de modificar dependencias
- Usuario autoriza únicamente los diez parches recomendados por Expo; conservar SDK58, React19.3.0, React Native0.88.1 y toda la implementación AWS existente.
- `git status --short --branch`: rama HRDCORE, con cambios previos sin commit. Había 18 archivos tracked modificados: `.github/workflows/ci.yml`, `.gitignore`, `AGENTS.md`, `CONSTITUTION.md`, `README.md`, `SDD_CHANGELOG.md`, `app.json`, `memoria.md`, `package-lock.json`, `package.json`, cinco pantallas auth, `src/app/buyer/profile.tsx`, `src/context/AuthContext.tsx` y `tsconfig.json`.
- Ya existían sin seguimiento `.env.example`, spec/plan/tasks005, tipos/validación API, hook health, servicios AWS/sesión y siete archivos de tests. Estos son trabajo de la fase anterior, no archivos creados por el ajuste de dependencias.
- Diff inicial de package.json: SecureStore58.0.3, maxWorkers2, alias Jest y eliminación del override transformIgnorePatterns. Diff inicial de lock: SecureStore añadido. Conservar todos estos cambios.
- Se conservaron snapshots de package/lock como objetos Git sin commit, staging ni cambio de rama: package.json `18984db7ba552a9b6f125106154734db58b52345`; package-lock.json `1eb75342eef03d26bfd6175ab6bc3234de56b2fc`. Se pueden inspeccionar con `git show <hash>`.
- Huella agregada de los otros 130 archivos tracked/untracked no ignorados: `72ae82bb8ced387c9d94ec1affd812d71f50bdc9`. Se excluyen únicamente package.json, package-lock.json y los tres documentos SDD autorizados para esta revisión. Se contrastará al finalizar para detectar cambios fuera de alcance.
- Node local confirmado: v25.4.0. Mantener registro de warnings engines; Node24 LTS recomendado, sin cambiar el entorno global automáticamente.

### Ejecución y verificaciones posteriores
- [x] Instalar los diez parches aprobados mediante expo install, sin cambiar otras dependencias directas.
- [x] Comparar package/lock contra snapshots iniciales y verificar huella de archivos fuera del alcance.
- [x] Ejecutar todos los checks solicitados y repetir las 48 pruebas de seguridad/sesión.
- [x] Registrar resultados reales y mantener pruebas físicas Expo Go pendientes.

### Versiones aplicadas (2026-11-11)
| Dependencia directa | Antes | Después instalado | Rango en package.json |
|---------------------|-------|-------------------|-----------------------|
| @expo/ui | 58.0.27 | 58.0.28 | ~58.0.28 |
| expo | 58.0.23 | 58.0.24 | ~58.0.24 |
| expo-constants | 58.0.15 | 58.0.16 | ~58.0.16 |
| expo-font | 58.0.11 | 58.0.12 | ~58.0.12 |
| expo-linking | 58.0.16 | 58.0.17 | ~58.0.17 |
| expo-router | 58.0.30 | 58.0.31 | ~58.0.31 |
| expo-splash-screen | 58.0.13 | 58.0.14 | ~58.0.14 |
| expo-status-bar | 58.0.4 | 58.0.5 | ~58.0.5 |
| expo-symbols | 58.0.4 | 58.0.5 | ~58.0.5 |
| expo-web-browser | 58.0.7 | 58.0.8 | ~58.0.8 |

Comando ejecutado:
```powershell
npx expo install "expo@~58.0.24" "@expo/ui@~58.0.28" "expo-constants@~58.0.16" "expo-font@~58.0.12" "expo-linking@~58.0.17" "expo-router@~58.0.31" "expo-splash-screen@~58.0.14" "expo-status-bar@~58.0.5" "expo-symbols@~58.0.5" "expo-web-browser@~58.0.8"
```

### Control de alcance y lockfile
- Comparación contra snapshot: package.json cambia **exactamente las diez entradas aprobadas**. Todas las otras propiedades (scripts, Jest, devDependencies, SecureStore y demás dependencias) se preservan. npm ls confirma React19.3.0, React Native0.88.1 y SecureStore58.0.3.
- package-lock.json sincronizado con package.json y las versiones instaladas; la comparación del grafo verifica que ninguna otra dependencia directa cambió de versión instalada y ninguna dependencia directa se eliminó.
- El lockfile contiene además **41 entradas transitivas con cambio de versión y una retirada transitiva (`getenv@2.0.0`)**. npm dejó de necesitar getenv porque las nuevas herramientas Expo ya no lo declaran. No es una eliminación de dependencias de la aplicación ni se ejecutó uninstall.
- Entre los cambios transitivos están @expo/config58.0.11→58.0.12, @expo/config-plugins58.0.12→58.0.13, @expo/metro-config58.0.21→58.0.22 y babel-preset-expo58.0.24→58.0.25. Expo58.0.24 requiere expo-modules-core/autolinking58.1.0 y expo-modules-cli0.5.0; Router58.0.31 requiere expo-server58.1.0. Estos cambios internos proceden del grafo publicado de los diez paquetes aprobados y no cambian SDK58 ni React Native. No se forzaron overrides incompatibles para mantener transitivas obsoletas.
- Expo CLI añadió incidentalmente plugins expo-status-bar/expo-web-browser a app.json. Se retiraron únicamente esas dos adiciones para restablecer el contenido inicial aprobado; SecureStore y los plugins anteriores permanecen. app.json conserva su huella inicial.
- Huella final de los 130 archivos fuera de los cinco archivos autorizados: **72ae82bb8ced387c9d94ec1affd812d71f50bdc9**, idéntica al inicio. AWS, restricciones HTTPS, AuthContext, pantallas, categorías, navegación, scroll y pruebas no recibieron cambios.
- Snapshots posteriores para auditoría sin commit: package.json `bc29d4ea7563c5059c9e41f03aa18cecd81e00b6`; package-lock.json `f836dc3bd8b3ee7b5370c3dc73518d42911c348f`. Comparar con `git diff <snapshot-inicial> <snapshot-posterior>`.

### Resultados reales posteriores a la instalación
| Comando / comprobación | Resultado |
|------------------------|-----------|
| npx expo install --check | Dependencies are up to date |
| npx tsc --noEmit | 0 errores, salida exitosa |
| npm run lint | 0 errores, mismas 69 advertencias existentes |
| npm run test:ci | 104 aprobadas, 0 fallidas, 7 suites aprobadas |
| npm test -- --runTestsByPath src/services/api/__tests__/httpClient.test.ts src/services/__tests__/authSession.test.ts | 48 aprobadas, 0 fallidas, 2 suites; son parte de las 104, no tests adicionales |
| npx expo-doctor | **20/20 checks passed. No issues detected!** |
| git diff --check | Sin errores de whitespace; avisos LF→CRLF habituales en Windows |
| npm ls --depth=0 | Diez versiones objetivo instaladas, React/RN intactos, sin dependencias directas inválidas |
| Metro tras actualización | Arrancó con caché limpia, .env cargado, raíz src/app y Waiting on http://localhost:8091 |

La prueba Metro usó `start -c --offline --port 8091` con CI=1 solo en el proceso hijo; ventana de 25 segundos y detención del proceso al concluir. No se dejó CI configurado globalmente ni un servidor ocupando ese puerto. No se compiló/renderizó en teléfono ni se hicieron nuevas peticiones AWS en esta actualización.

### Pendientes y arranque físico
- Node local25.4.0 sigue emitiendo EBADENGINE; recomendar Node24 LTS (>=24.3) antes de probar en Expo Go. No cambiar automáticamente Node global.
- Las 69 advertencias de lint son previas, fuera de este alcance. npm install también reporta 28 avisos de auditoría (1 low/27 moderate); sin npm audit fix ni cambios de seguridad no autorizados.
- Etapa005 permanece EN PRUEBAS. Auth real sigue bloqueada por HTTPS/JSON/Supabase y falta evidencia de Expo Go. El check de dependencias/Doctor ya no es bloqueo.
- El usuario puede ejecutar `npx expo start -c` en la raíz, abrir Expo Go compatible con SDK58 por QR (PC y teléfono en la misma red) y comprobar splash/bienvenida, login→Comprobar conexión, bloqueo HTTPS con datos ficticios, registro y Seguir explorando. Esperar bundle Android en Metro; no afirmar éxito de dispositivo hasta recibir resultado/captura real.
- Enviar versión de Expo Go/Android, resultado del arranque y botón health, cualquier error de Metro y resultado de exploración invitado. Registrar cada reporte por separado; aún no hay validación física de esta actualización.

## Publicación HRDCORE — parche adicional autorizado (2026-11-12)
- Usuario solicita subir los cambios a `utttgo-2026/utttgoo-movil`, rama HRDCORE. Git fetch confirma HEAD y origin/HRDCORE sin divergencia antes del commit.
- Doctor19/20 recomienda Expo58.0.25; el usuario autoriza expresamente actualizar ese parche y lockfile, verificar y después publicar. No actualizar otras dependencias directas ni modificar servicios/contratos.
- Snapshots Git previos sin commit: package.json `bc29d4ea7563c5059c9e41f03aa18cecd81e00b6`, lock `f836dc3bd8b3ee7b5370c3dc73518d42911c348f`. Huella37 archivos protegidos (sin manifest/lock/plan/tasks005): `34da1bb65f37b94cb59fa367ee96e0c589d34744`.
- [x] Aplicar Expo58.0.25 y revisar diferencias del lockfile: solo rango raíz y entrada de Expo (versión/resolved/integrity), ninguna transitiva ni otra dependencia directa modificada respecto al snapshot.
- [x] Repetir verificaciones: tsc0errores, lint0errores/30warnings,178tests/15suites, Doctor20/20, bundle Android HTTP200/1402módulos/12564ms. Sin prueba física nueva.
- [x] Contrastar huella37 archivos:34da1bb65f37b94cb59fa367ee96e0c589d34744 intacta. app.json, AWS, contextos, rutas y clasificación conservados.
- Publicación commit/push autorizada; el resultado de ejecución se comprueba en historial Git y GitHub Actions, no se presume antes de subir. CI remoto de HEAD anterior1e9ee15 figura success.
- .env, coverage y .expo ignorados; .env.example contiene únicamente configuración vacía. No credenciales nuevas en el commit. GitHub CLI portable temporal, sin instalación global ni persistencia de tokens.

## Continuación puntual HTTPS y registro — 2026-11-12 (sin commit/push)
- [x] Revisar .env/config y fuente efectiva: .env ya contiene https://3.129.142.54.nip.io, variable de shell ausente, sin .env.local ni otras variantes encontradas. No atribuir a esta corrección un cambio local que ya existía.
- [x] Consultar OpenAPI HTTPS: cuerpo RegisterRequest=email/password/displayName; respuesta200 sin esquema. servers anuncia HTTP, inconsistencia documentada, no configuración de la app.
- [x] Verificar TLS/health y consultar rutas sin credenciales ni POST real: health200, HEAD/OPTIONS registro405 AllowPOST, GET auth/me y users/me401, ninguno con Location.
- [x] Actualizar ejemplo HTTPS y revisar precedencia: development/production/test cargan el mismo HTTPS; bundle real src/app contiene ese origen y no la antigua IP HTTP. .env ya era correcto y no se reescribió.
- [x] Diagnósticos sanitizados __DEV__ y aceptación200/202 sin sesión; cuerpo exacto sin cambios, validación institucional y guardas HTTP intactas.
- [x] Pruebas focalizadas80/80 en6suites; tsc0errores; lint0errores/30warnings; Jest193/193 en17suites; Doctor20/20. Fallo de tipo __DEV__ del test corregido antes del resultado final.
- [x] Documentar procedimiento manual/backend y resultados reales en `specs/005-aws-api-integration/https-registration-verification.md`.
- [ ] Registro real autorizado desde Expo Go y confirmación MongoDB con desarrollador backend.

Certificado Let's Encrypt YE1, CN/SAN3.129.142.54.nip.io, Node authorizedtrue/TLSv1.3 y curl Schannel con confianza predeterminada, vigente2026-11-12 15:11:44→2027-02-10 15:11:43UTC. Health200 Healthy/mongodbHealthy/redisHealthy. HEAD/OPTIONS registro405 AllowPOST; auth/me y users/me401 anónimos, ninguno con Location. No POST real ni cuentas creadas. No se puede extrapolar la ausencia de redirects de HEAD/GET al POST pendiente: confirmar con backend. OpenAPI servers HTTP es inconsistencia pendiente, nunca fuente de URL de la app.

Bundle Android con root explícito src/app: HTTP200,2414módulos,15887ms,11685754caracteres; formulario/diagnóstico/origenHTTPS presentes, IPHTTP antigua ausente. Caché limpia, puerto8095 y proceso detenido. No dispositivo ni render físico. AuthContext, SecureStore, dependencias y006 intactos. No commits/pushes en esta continuación.

## Implementación OTP — contrato confirmado, sin commits/pushes
- [x] Registrar arquitectura: AWS crea identidad Supabase+perfil MongoDB Buyer/PendingEmailVerification; Expo verifica email OTP/reenvía signup, nunca registra de nuevo.
- [x] Instalar supabase-js2.119.0 y polyfill4.0.0; variables públicas creadas vacías en .env/.env.example, AWSHTTPS intacto.10 paquetes añadidos, sin otras versiones cambiadas.
- [x] Cliente aislado sin persistencia/refresh/URL sessions; instancia efímera initialize→operación→dispose, sin signOut ni acceso SecureStore. Sesión Supabase no escapa de la fachada ni sustituye JWT AWS.
- [x] Estado efímero del registro (30min, no expiración del OTP), correo fuera de URL, lock/id de flujo y pantalla OTP/cooldown accesibles, sin cambios006. Comparación estática con referencia Figma de verificación; prueba física pendiente.
- [x] Tests OTP/error/expiración/reenvío/límites/red/config/duplicación/sesiónAWS:244/244 en21suites,193previos+51nuevos; SDK real con fetch simulado y UI con proveedor simulado.
- [x] tsc0errores; lint0errores/30warnings previos; Doctor20/20; diffcheck sin errores. Bundle Android HTTP200/2469módulos/16335ms y huella77 protegidos d2b637eb2c7d3aebd9777e18126d08a14d7c5d65 intacta.
- [x] Clave publishable local aportada y cargada por Expo; presencia/formato e inicialización comprobados sin red en la continuación final. No implica aceptación remota.
- [ ] Entrega real en entorno autorizado; SMTP Gmail/plantilla Token reportados configurados por backend, no observados en Expo Go.
- [ ] Verificar transición lazy PendingEmailVerification→Active en el primer login (mecanismo confirmado por el equipo).
- [x] Contrato JSON JWT/login recibido y parser implementado; falta prueba real autorizada y contratos separados de /me.
- [ ] Prueba física de OTP/reenvío en Expo Go.

Evidencia, manejo de sesión devuelta, plantilla Confirm sign up con Token, procedimiento manual y límites del reporte en sección8 de `specs/005-aws-api-integration/https-registration-verification.md`. Backend debe confirmar Active, no se añade webhook/endpoint supuesto. No envío real probado, cuentas creadas, commits ni pushes en esta implementación. Las casillas técnicas no cierran la integración funcional.

## Configuración pública real y login confirmado — continuación
- [x] Revisar cliente OTP/reenvío/pantalla/configuración/coordinador existentes; no reconstruir autenticación.
- [x] Registrar URL Supabase y JSON login proporcionados; sincronización lazy de Active a cargo de AWS. /me sigue sin esquema en OpenAPI.
- [x] URL https://tabhbylbhewtehvirexn.supabase.co en .env/.env.example; AWSHTTPS intacto. Solo se comprobó presencia/formato booleano de clave: aún vacía, no se imprimió su valor.
- [x] Parser de login y capacidades de sesión parciales: token/duración/Bearer/id/Buyer/Active antes de almacenar, User mínimo sin nombre remoto supuesto; /me siguen null.
- [x] Pruebas:69focalizadas/4suites y290totales/23suites (244previas+46nuevas); login/storage/restauración segura/logout y regresión OTP.
- [x] tsc0errores, lint0errores/30warnings previos, Doctor20/20, diffcheck limpio; bundleAndroidHTTP200/2469módulos/16011ms y huella81 protegidos b49d9050ef82167766813a3fff187582e58ad980 intacta.
- [x] Configuración pública local completa e inicialización sin red comprobadas en la continuación final.
- [ ] SMTP autorizado y recepción física de OTP.
- [x] Contratos /auth/me y /users/me recibidos e implementados en la continuación final, restauración/perfil cubiertos con simulación.

Detalle vigente en sección9 de https-registration-verification.md. Login habilitado solo para el DTO confirmado, no interpretación inventada de /me. Con JWT persistido y sin esos contratos, restauración bloqueada sin borrar el token; logout seguro conserva comportamiento. Ningún POST/reenvío real ni cambios006/AuthContext/SecureStore/dependencias. No commits/pushes.

## Comprobación de clave pública local aportada — sin operaciones de correo
- [x] Expo development carga .env: URL esperada, publishable presente/formato válido, AWSHTTPS conservado. Variables Supabase heredadas ausentes; sin .env.local. Resultado solo booleano, sin imprimir valores de claves.
- [x] Inicializar/disponer SDK real con entorno efectivo y fetch interceptado:3/3 pruebas locales, cero intentos de red y cero logging del SDK; sin operaciones OTP/login/registro.
- [x] Pantalla sin error de configuración con contexto sintético, OTP editable/Verificar habilitado; guarda de entrada directa y cooldown conservados, sin pulsar acciones.
- [x] tsc0errores, lint0errores/30warnings,293/293pruebas/24suites, Doctor20/20; bundleHTTP200/2469módulos/17845ms, variables insertadas mediante comprobaciones booleanas. Sin imprimir clave ni bundle.
- [x] Estado y manual actualizados en sección10 de https-registration-verification.md: configuración local comprobada, entrega SMTP/login físico/contratos de restauración aún pendientes.

Huella127 archivos productivos/configuración/006 bd6623e723e247dbcb8af31980b0ce7c77e48156 preservada. El test local carga dotenv development y usa Jest test para evitar el timeout inicial del runner, sin cambiar lógica ni contratos. Ningún registro/reenvío/login real, JWT recibido, cambios de .env, commits o pushes.

## Contratos definitivos /me — integración técnica final, pendiente recorrido real
- [x] Registrar contratos AuthMe/UsersMe y SMTP Gmail/plantilla Token confirmados por compañero backend. SMTP no observado desde Expo Go.
- [x] Configuración efectiva comprobada solo con booleanos: ambas URLs correctas y publishable presente/formato válido.
- [x] DTOs/validadores /me y coherencia id/email/Buyer/Active; phone/avatarUrl null preservados, sin permisos o datos ficticios.
- [x] Login/restauración/perfil coordinados y protección contra carreras de sesión/perfil;401 limpia JWT, red/timeout/403/5xx bloquean datos sin borrado automático.
- [x] OTP→login con correo efímero5min sin URL, contraseña solicitada/vacía y sin auto-login; prueba StrictMode y Router real con login previo.
- [x] Perfil privado hidratado durante login/restauración, sin bucle de refresh y con estilos/rutas intactos; invitados conservan acceso público.
- [x]337/337pruebas/26suites (293previas+44nuevas),122focalizadas/6suites y Router1/1; tsc0errores, lint0errores/30warnings, Doctor20/20, diffcheck limpio. Expectativas de bloqueo /me anteriores actualizadas, ninguna suite eliminada ni regresión pendiente.
- [ ] Recorrido físico autorizado, recepción SMTP, lazy sync Active y validación final del usuario. No COMPLETADA antes de esta evidencia.

SDK real/config local opt-in3/3 sin red. BundleAndroidHTTP200/2469módulos/12253ms y huella97 protegidos c65a49324aa5c17d44a1b11490ab7e1365b3d9fb intacta. No nuevas dependencias ni edición de .env; nada de catálogo/carrito/QR/pedidos ni006 modificado. Binding de datos de perfil autorizado sin restyle. Evidencia y guía completa en sección11 de https-registration-verification.md; no cuentas, correos o logins reales automáticos, commits ni pushes.

## Beta temporal SOLO REGISTRO — solicitud del usuario
- [x] Registrar incidente reportado: no llega OTP/reenvío; objetivo es confirmar creación Supabase/Mongo con backend, no saltar autenticación.
- [ ] Bandera dev/Beta interna y protección fail-closed de producción; configuración local sin exponer claves.
- [ ] Estado Registro recibido, acceso OTP opcional y exploración invitada; errores sin éxito falso y no retries/duplicados.
- [ ] Diagnósticos de POST/status/validación/timeout/red sanitizados.
- [ ] Tests y tsc/lint/Jest/Doctor; congelación de125 archivos y documentación.
- [ ] Registro real único autorizado y evidencia Supabase Auth/MongoDB/vínculo/estado confirmada por backend.
- [ ] Recepción OTP, login/restauración reales y validación final del usuario;005 EN PRUEBAS.

## Solicitud Registro→Login y preparación Play
- [x] Beta redirige login con correo/acuse pendiente, contraseña vacía y sin acceso automático. False mantiene OTP y true no habilita autorización de cuentas pendientes.
- [x] Validación estructural/Unicode/longitudes en formulario y servicio, feedback en tiempo real y recomendación12 caracteres sin inventar política Supabase. Payloads peligrosos solo en mocks.
- [x] Prueba omitida restaurada y timeout real del HttpClient probado con timers simulados: evitar esperar la promesa pendiente de fireEvent antes de resolver fetch. Sin aumentos de timeout ni tests omitidos.
- [x] Auditoría Play/dependencias y mensaje contractual backend en security-play-readiness.md; no build/publicación. Producción bloquea permisos overlay/storage no utilizados.
- [x] Checks completos/revisión Git/secretos y50 archivos relacionados preparados, sin .env ni artefactos; ejecución del commit local autorizado e identificación se consultan en historial/entrega final, sin push.
- [ ] Titularidad aprobada sin pantalla OTP y recorrido físico; bloqueos de producción abiertos.

Resultados vigentes: npx tsc --noEmit0errores, npm run lint0errores/30warnings previos, npm run test:ci405/405/28suites sin skipped, npx expo-doctor20/20, diffcheck limpio. npm audit28 (27moderados/1bajo), omitdev21 (20moderados/1bajo), sin fix--force/downgrades. Introspección production conserva nombre/package normal, marcadorBeta false; target36 observado en configuración RN instalada, AAB final no compilado ni firmado.
Se solicita commit local del trabajo relacionado005 acumulado desde91799ca, revisado como conjunto y con prueba física pendiente explícita. No se incluyen .env/coverage/.expo ni cambios006 ajenos. La autorización posterior del usuario sustituye el no-commit de iteraciones previas para este conjunto; no autoriza push/release ni declaración COMPLETADA.
Bundle Android dev finalHTTP200/2470módulos, handoff y configuración comprobados solo por booleanos; Metro detenido. Revisión staged50 archivos sin patrones de secreto ni clave publishable local; no garantía criptográfica de scanner. No prueba física, publicación ni registros automáticos.

## Dependencia007 vendedor
Se agregan únicamente requestSellerActivation/consultSeller al Context existente con ejecución dentro del coordinador: Bearer no sale a UI, guardas de sesión y generaciones se conservan,401 invalida estado conforme a política y403 no crea permisos. Login/OTP/SecureStore/contratos /me no se alteran. Regresión449/449/31suites aprobada; estado de vendedor unknown/publicación bloqueada hasta contratos. Detalle en specs007/backend-handoff.md, no cierre de auth005.

Continuación contractual007P0: SellerActiveDTO confirmado y roles [Buyer,Seller] ahora soportados en login/identidad/perfil, además deBuyer. Tras activar/consultar, mismoJWT consulta /me y Context solo adopta el rol revalidado; no rotación automática ni cambio deOTP/loginUI.491pruebas/33suites y todosloschecks aprobados. DTOproductos sigue incompleto y mutaciones bloqueadas; no auth ni publicación completas por mocks.
### Retoma OTP real — en pruebas
- [x] Figma y contrato AWS/Supabase revisados.
- [x] Pulido OTP, recuperación desde Login y exclusión de registros en curso/inciertos. Guía `docs/OTP_EXPO_GO.md`; la prueba debe desactivar Beta local.
- [x] TypeScript sin errores, Jest 891/891 en 65 suites, lint 0 errores/21 avisos existentes y Expo Doctor 20/20. Bundle Android HTTP 200 con Hermes/React Compiler, 13,311,249 bytes, con Beta desactivada mediante override de proceso.
- [ ] Recepción inicial y reenvío reales, verificación y perfil Active con cuenta autorizada en Expo Go.
### OTP definitivo — en pruebas
- [x] Contrato de seis dígitos, Figma y activación en LoginService revisados.
- [x] Casillas, cierre a Login y regresiones. TypeScript sin errores, Jest 894/894 en 65 suites, lint 0 errores/21 avisos existentes, Doctor 20/20 y bundle Android HTTP 200 con Hermes/React Compiler.
- [ ] Confirmación de Dashboard y recorrido físico autorizado.
### Paso obligatorio a OTP
- [x] Localizado el desvío exclusivo de Beta; configuración local revisada sin exponer credenciales.
- [x] Verificada navegación estándar y Beta en Router real en memoria, fallos e incertidumbre con mocks. Jest 894/894 en 65 suites, TypeScript limpio, lint 0 errores/21 avisos existentes, Doctor 20/20, diff check limpio y bundle Android HTTP 200 (13,309,326 bytes, Hermes/React Compiler).
- [ ] Prueba física de OTP, Atrás y login con registro autorizado.
### DevSecOps fase 1
- [x] Diario durable, invalidación y logout; 902/902 pruebas en 65 suites, TypeScript y diff check limpios, ESLint 0 errores/21 avisos existentes, Doctor 20/20 y bundle Android HTTP 200 con Hermes/React Compiler.
- [ ] Validación física Android y garantías backend pendientes.
