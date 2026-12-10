# Hardening móvil: inventario y contrato

Referencias: [OWASP Input Validation](https://cheatsheetseries.owasp.org/cheatsheets/Input_Validation_Cheat_Sheet.html), [MASVS](https://mas.owasp.org/MASVS/), [fuente y OpenAPI PR33 fijados a `cd98e56`](https://github.com/utttgo-2026/utttgo-backend/tree/cd98e563796cb522276046991426aa4b5fe87c49). El GET de OpenAPI EC2 agotó tiempo; el snapshot no acredita paridad con el despliegue. Donde OpenAPI solo publica tipos se consultaron los validadores C# de los módulos Identity, Sellers, Catalog y Orders. Las longitudes de esos validadores se cuentan en UTF‑16; «local» no implica contrato de servidor.

| Pantalla · campo | Tipo y presencia | Regla previa / problema | Backend de referencia / regla objetivo |
|---|---|---|---|
| Registro común Buyer/Seller · nombre | texto requerido | 2–100 puntos de código, letras/marcas/espacios/apóstrofos/puntos/guiones; normaliza NFC y espacios, feedback parcial | `NotEmpty`, sin máximo en API. Se conserva política local existente; no hay selector de rol ni alta Seller directa |
| Registro / Login · correo | texto requerido | dominio institucional, local ASCII 1–64, hasta 254 bruto, minúsculas, trim; Login sólo comprobaba vacío | `EmailAddress`, dominio `uttt.edu.mx`; política cliente de dot-atom admite `+`; mismo validador antes de enviar |
| Registro · contraseña | texto requerido | no blanca, máximo cliente 4096; recomendación de 12; limpieza al fallar | API `NotEmpty`; política efectiva del proveedor pendiente. Mantener 4096 como protección de solicitud preexistente, no como política del proveedor; sin truncar ni transformar. Borrador en memoria de la pantalla hasta éxito/salida |
| Registro · confirmación | texto requerido | igualdad exacta, error general | local, no se envía; igualdad exacta con mensaje de campo |
| Login / eliminación · contraseña | texto requerido | login comprobaba vacío; servicio no blanca y máximo local 4096 | API `NotEmpty`; conservar valor exacto al enviar y guardarraíl preexistente, sin aplicar mínimos de registro. Se limpia tras el intento; el correo y otros borradores no se borran por un rechazo |
| Recuperación · correo | texto requerido | sólo no vacío | sin contrato activo; reutilizar validación institucional; no se envía enlace |
| Verificación · correo | texto de solo lectura | registro vigente, no parámetro de ruta | Supabase `verifyOtp`/`resend` |
| Verificación · código | texto requerido | 6 dígitos ASCII, limpiaba todo espacio incluido control | 6 en la integración vigente; separadores visibles de pegado sin aceptar controles |
| Perfil · nombre | texto opcional en PATCH | 1–100, error general; trim antes de validar ocultaba controles en extremos | 1–100; validar campo cambiado en bruto |
| Perfil · teléfono | texto opcional en PATCH | 10–15 dígitos, `+` opcional, error general | `^\+?[0-9]{10,15}$` |
| Perfil · correo | texto de solo lectura | no editable | no se envía en PATCH |
| Alta y edición Seller · nombre comercial | texto requerido en alta / opcional en PATCH | alta 1–100 puntos de código, PATCH 1–100 UTF‑16; error general | 1–100 UTF‑16 después de trim |
| Alta y edición Seller · descripción | texto requerido en alta / opcional en PATCH | alta 1–500 puntos de código, PATCH 1–500 UTF‑16; no admitía saltos | 1–500 UTF‑16 después de trim; permitir saltos normales |
| Alta y edición Seller · teléfono | texto requerido en alta / opcional en PATCH | 3–32, teclado genérico en alta | 3–32, no imponer patrón de teléfono personal; admite prefijos, extensiones y separadores |
| Nuevo alimento · nombre | texto requerido | 2–100, contador distinto del backend | 1–120 |
| Nuevo alimento · descripción | texto requerido | 2–500 UI, 2–1000 en transporte; controles y filtro HTML | 1–500, saltos normales; texto plano |
| Nuevo alimento · ingredientes | lista opcional, editor por comas | UI 0–20 elementos de 1–60, sin duplicados; transporte 0–50 de 1–100 | 0–20 de 1–60; misma regla al enviar |
| Nuevo alimento · categoría | selección requerida | membresía del catálogo, sin entrada libre | identificador hex de 24 y categoría válida; backend autoritativo |
| Alta/edición alimento · precio | número requerido en alta / opcional en PATCH | decimal positivo hasta 2 posiciones, máximo efectivo 999999.99 | mayor que 0, hasta 1000000; precisión monetaria local de 2 decimales |
| Alta/edición alimento · stock | entero requerido en alta / opcional en PATCH | UI alta 0–1000000, UI edición solo dígitos, transporte hasta int32 | 0–1000000 |
| Edición alimento · nombre/descripción/ingredientes/categoría | solo nombre visible, sin editores | PATCH móvil de precio/stock/foto | fuente contiene validadores adicionales de texto, snapshot no publica el esquema PATCH; no ampliar la superficie editable con contrato desplegado sin verificar |
| Alta/edición alimento · fotografía | archivo opcional; asset opcional/null | selector validado, bytes/formato/dimensiones; URL manual bloqueada; asociación requiere aprobación y pertenencia | Media PR33: JPEG/PNG/WebP, máximo 4000000 B, asset hex de 24 o null; 6000 px por lado es protección local |
| Lista vendedor · búsqueda | texto opcional | filtro local sin límite | sin solicitud de búsqueda; reutilizar guardarraíl del catálogo |
| Catálogo Buyer · búsqueda | texto opcional | ruta libre, transporte hasta 254 | 1–100 si se envía; vacío omite `search` |
| Filtros · precio máximo | decimal opcional | `Number()` admitía notación no decimal | decimal no negativo; sin máximo monetario publicado para este filtro |
| Filtros · categoría | selección opcional | ID del catálogo, ruta externa | hex de 24 AWS; mock conserva sus propios IDs |
| Filtros · disponibilidad | selección opcional | `all/available/sold-out/scheduled` | sólo mock; lista permitida |
| Filtros · ordenar | selección opcional | opciones cerradas | AWS `createdAtDesc/priceAsc/priceDesc/nameAsc`, mock precio/rating |
| Detalle/Carrito · cantidad | entero requerido | selector, AWS hasta 50 y stock; carrito demo sin guardia sobre argumentos | AWS `MaxQuantityPerOrder` configurable, móvil conserva 1–50 y <= stock; carrito local requiere entero positivo |
| Datos del pedido · notas | texto opcional | máximo 250 crudo, algunos controles permitidos; mensaje local | máximo 250 tras trim en backend; guardarraíl local preexistente 250, conserva tabulación y saltos normales |
| Pedidos vendedor · filtro estado | selección opcional | enum de estados existentes | contrato de pedidos PR27; no texto libre |
| Entrega vendedor · QR | credencial escaneada requerida | formato y propiedad verificados, protección antirrepetición | credencial opaca de entrega PR27; no truncar ni registrar |
| Calificación demo · estrellas | entero requerido 1–5 | selección cerrada, comentario es un elemento visual no editable | sin servicio conectado; control demo existente |
| Eliminación · revisión y confirmación | acciones requeridas | habilitadas en secuencia, reautenticación con doble confirmación | flujo de baja existente; no agregar campos ni reenviar automáticamente |

## Plan BUILD y seguimiento

1. Inventario anterior y comparación de contratos.
2. Reutilizar validadores y límites en entradas y construcción de solicitudes; validar borradores sin persistir secretos.
3. Revalidar sesión en foreground con `/auth/me` y `/users/me` y aplicar invalidación solo a la generación que recibió 401.
4. Probar límites, dobles envíos, red y respuestas tardías; ejecutar gates y registrar pendientes de dispositivo/backend.

Los `maxLength` acotados a N+1 permiten detectar exceso y bloquearlo al validar, en vez de enviar en silencio el prefijo válido de un pegado. Para contraseñas no hay truncado nativo. La validación móvil no sustituye autorización, validación de contenido, control de amplitud ni tratamiento seguro de datos en backend.

## Sesión y DevSecOps

- El cliente HTTP existente exige HTTPS salvo `GET /health` público sin credenciales. Las claves `EXPO_PUBLIC_*` se consideran públicas; la revisión estática no identificó credenciales privilegiadas en el código de producción revisado. Los diagnósticos existentes de registro excluyen las credenciales y el cuerpo. SecureStore conserva el JWT en un slot específico, sin limpieza global; los diarios de eliminación y conciliación de pedidos se preservan. La moderación, pertenencia y lectura de las fotos siguen las reglas PR33. Buyer privado, Seller activo y validación de propiedad de pedidos/push conservan sus barreras; una ruta local no otorga un rol.
- Foreground consulta `/auth/me` y `/users/me` sin reemplazar el perfil ni resetear un borrador durante una comprobación. Los `401` de la generación vigente invalidan el JWT local, protegen contra resultados tardíos y llevan a login con un mensaje genérico. `403`, `429`, timeout y red no equivalen a sesión reemplazada. Ante JWT rechazado se marca push para reconciliar; no se llama logout remoto ni se intenta desvinculación con una credencial rechazada. Una solicitud ya enviada no se puede deshacer con este mecanismo.
- **Contrato pendiente de Backend:** OpenAPI de referencia publica logout y las consultas de sesión, pero no una razón estructurada de reemplazo; `LoginService` verifica JWT y estado del perfil, sin evidenciar retiro de la sesión anterior al iniciar otra. Backend debe mantener una referencia de sesión activa por cuenta, actualizarla de forma atómica en login y verificarla en cada ruta privada (incluidas `/auth/me` y `/users/me`), invalidando también los refresh tokens si se habilitan. Debe documentar un indicador inequívoco, diferenciado de vencimiento y permisos, y la política de revocación de push. La reautenticación para baja necesita una credencial de paso adicional que no se interprete como nuevo login que reemplaza al móvil. Una vez publicado y validado ese contrato, conectar el indicador a la invalidación de la generación afectada y sólo en ese caso mostrar «Tu sesión se cerró porque iniciaste sesión en otro dispositivo». Verificar en dos equipos con la misma cuenta y con cuentas diferentes.
- Pendientes de dispositivo: pegado/teclados, pila tras 401, push nativo, QR, fotos, pedidos y baja en Android real; ningún fixture sustituye esa prueba. Acreditar también TLS y redirects en cliente nativo. Confirmar política de contraseñas de Supabase, versión desplegada de validadores y recuperación de contraseña antes de activar su flujo.

## Evidencia BUILD

- Jest: 1,008/1,008 pruebas, 72 suites. TypeScript strict sin errores; ESLint sin errores (21 advertencias en archivos fuera de este cambio); Expo Doctor 20/20 en la última ejecución; `git diff --check` sin errores. Se obtuvo un bundle Android de desarrollo por HTTP 200 desde Metro local, sin prueba física.
- `npm audit` inicial: 28 hallazgos (1 crítico, 1 alto, 26 moderados). Actualización dirigida y compatible en `package-lock.json`: `cross-spawn` 7.1.2, `terser` 5.51.4 y `ws` 7.5.14/8.23.1. La auditoría posterior quedó con 25 moderados asociados a `glob` y `minimatch`; revisar versiones compatibles aguas arriba de Jest/Expo/ESLint. No se forzaron cambios mayores ni se añadieron dependencias directas. La máquina ejecutó Node 25.4, fuera del rango declarado por parte de Expo/Metro; reproducciones de CI deben usar Node 24.3+ de la rama 24.

## Archivos de esta entrega

- Pantallas de auth: `src/app/(auth)/{forgot-password,login,register,verify-email}.tsx`. Buyer: `src/app/buyer/(private)/delete-account.tsx`, `src/app/buyer/(tabs)/search.tsx`, `src/app/buyer/filters.tsx`. Seller: `src/app/seller/{product-draft,products}.tsx`.
- Componentes: `src/components/account/AccountProfileEditor.tsx`, `src/components/catalog/{AwsCatalog,AwsOrderFlow}.tsx`, `src/components/seller/SellerActivationForm.tsx`.
- Sesión, transporte, reglas y estados: `src/app/_layout.tsx`, `src/context/{AuthContext,CartContext}.tsx`, `src/services/{authSession,emailConfirmation}.ts`, `src/services/api/{orderService,productService}.ts`, `src/utils/{apiValidation,catalog,productForm,sellerValidation}.ts`.
- Pruebas: `src/context/__tests__/AuthContext.test.tsx`, `src/services/__tests__/{authSession.test.ts,awsCatalog.test.tsx,awsOrderFlow.test.tsx}`, `src/services/supabase/__tests__/initialization.test.tsx`, `src/utils/__tests__/{productForm,registrationSecurity,sellerValidation}.test.ts`.
- Lockfile y SDD: `package-lock.json`, este documento, `specs/005-aws-api-integration/spec.md`, `plans/005-aws-api-integration-plan.md`, `tasks/005-aws-api-integration-tasks.md`, `SDD_CHANGELOG.md`, `memoria.md`.
