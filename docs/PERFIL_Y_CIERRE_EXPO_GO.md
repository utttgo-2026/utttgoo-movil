# Edición de perfil y cierre de cuenta — Android / Expo Go

> La edición de perfiles sigue vigente. Los párrafos de baja descritos abajo son evidencia histórica. El flujo actual y sus límites de publicación están en [Eliminación de la cuenta propia](ELIMINACION_CUENTA_BUILD.md).

## Lo que ofrece la app

| Pantalla | Contrato | Campos editables |
| --- | --- | --- |
| Perfil → Editar perfil (Buyer o Seller) | `GET/PATCH /api/v1/users/me` | `displayName`: 1–100 caracteres; `phone`: 10–15 dígitos con `+` inicial opcional. |
| Mi negocio → Editar mi negocio (Seller activo) | `GET/PATCH /api/v1/sellers/me` | `storeName`: 1–100; `description`: 1–500; `phone`: 3–32 caracteres. |

UI-026 y UI-030 son las referencias visuales. El correo institucional personal es de solo lectura; contraseña, avatar, identidad, rol, estado e identificadores quedan fuera de ambos PATCH. Se recortan espacios exteriores y se envían solo campos cambiados. No se envían `null` ni cadenas vacías; un teléfono personal aún no informado se puede agregar, pero no borrar mediante este contrato. Los validadores de la fuente fijan estos límites; el de perfil personal los describe como candidatos, no como una política definitiva.

`GET /api/v1/auth/me` aporta identidad y rol. Los formularios consultan datos propios y muestran «Datos actualizados» solo cuando tanto la respuesta al PATCH como una relectura autenticada coinciden con los cambios solicitados. El perfil confirmado actualiza `AuthContext`; el negocio confirmado hace que «Mi negocio» vuelva a consultar. El cliente descarta respuestas de sesiones anteriores. Un 401 vigente invalida la sesión; ante 409 o resultado incierto se pide una consulta explícita de los datos y no se reenvía automáticamente.

En **Perfil → Configuración de cuenta → Eliminar mi cuenta**, la versión actual requiere contraseña y confirmación final independiente; ver `ELIMINACION_CUENTA_BUILD.md`.

## Evidencia histórica de la primera auditoría

- **OpenAPI del entorno desplegado:** HTTP 200. Para `/users/me` publica GET/PATCH/DELETE con respuesta genérica `200`. Para `/sellers/me` anuncia GET `200/401/404/429/503` y PATCH `200/400/401/404/409/429/503`. No se observó contrato de elegibilidad, reautenticación, consulta de progreso, cambio de correo ni cambio de contraseña.
- **Entorno desplegado, comprobación sin sesión:** los GET de identidad, perfil y negocio devolvieron 401. No se ejecutaron PATCH autenticados ni DELETE. No se confirmó qué SHA ejecuta el servidor.
- **Fuente pública fijada:** [backend `53e0fdb`](https://github.com/utttgo-2026/utttgo-backend/tree/53e0fdbb4f576ab78f8e8c6cad84ec61c898e218). API-007 y los validadores `UpdateOwnProfileRequestValidator` / `UpdateSellerProfileRequestValidator` sustentan los formularios. [API-005/DEC-003](https://github.com/utttgo-2026/utttgo-backend/blob/53e0fdbb4f576ab78f8e8c6cad84ec61c898e218/specs/bloque-2-funcionalidades/api-005-delete-users-me/spec.md) distingue aprobación de la política local de su estado operativo bloqueado. Las pruebas de endpoint revisadas sustituyen el servicio; las unitarias usan dobles, incluido el caso de 503 tras cambios locales.

### Qué hace la baja en esa fuente

- `AccountDeletionController` obtiene el sujeto del Bearer, sin body ni ID del cliente. Resultados: `204` (baja local completada), `401 UNAUTHORIZED`, `409 ACTIVE_ORDER_CONFLICT`, `503 ACCOUNT_DELETION_UNAVAILABLE`.
- `MongoOrderRepository` consulta por Buyer o Seller: `Pending`, `Accepted`, `InPreparation` y `Ready` bloquean antes de la mutación. No se borran ni se reescriben pedidos, reseñas o chats en este flujo; la referencia futura en registros compartidos se delega a los módulos dueños.
- `MongoUserRepositories` cambia el perfil local a `Deleted` con control de versión, sustituye nombre y correo, limpia teléfono y referencia de avatar y guarda `deletedUserRef`. El flujo mantiene el vínculo local con el sujeto del proveedor. `MongoProductRepository` pausa productos no eliminados del Seller; no los borra ni separa sus assets, y repetir ese paso vuelve a incrementar versión y fecha.
- Después de los cambios locales se revoca en Redis el JWT actual hasta que expire. La baja de dispositivos es opcional y de mejor esfuerzo, igual que el logout global de Supabase. No se elimina la identidad en Supabase Auth ni se limpian objetos de S3 desde el servicio. Un 503 puede ocurrir después de modificar el perfil o los productos; no equivale a «sin cambios». El servicio contempla reintentar con un perfil `Deleted`, pero un JWT expirado/revocado o una respuesta perdida dejan al móvil sin una consulta de estado independiente.

### Handoff a Backend/Infra antes de habilitar el cierre

1. Publicar eligibility/preflight por cuenta y negocio, motivos de bloqueo y una comprobación final del servidor que resuelva pedidos creados en carrera con el cierre. La app no deduce elegibilidad de listados o del contador de pedidos.
2. Definir reautenticación reciente vinculada a la misma identidad y solicitud; no reutilizar OTP de registro ni pedir credenciales para un endpoint supuesto.
3. Publicar respuestas HTTP y cuerpos exactos, incluido qué acredita `204`, y verificar que `409 ACTIVE_ORDER_CONFLICT` precede a cualquier mutación. Definir ejecución recuperable y forma autorizada de consultar si no se inició, quedó parcial o se completó tras timeout, `503` o revocación. Acreditar repetición segura y limpieza persistente de sesiones/dispositivos.
4. Confirmar qué se retira del catálogo, qué registros compartidos se preservan y cómo se anonimiza cada módulo; especificar borrado o retención de fotos/avatares, assets y copias, y destino de la identidad Supabase. Acreditar el comportamiento con pruebas de dependencias reales en entorno no productivo, incluyendo 409 sin mutaciones y fallos parciales.

## Verificación local y prueba física pendiente

TypeScript pasó, Jest pasó 918 pruebas en 65 suites, lint informó 0 errores y 21 advertencias existentes y Metro entregó el bundle Android HTTP 200 con el perfil Hermes/React Compiler (13 366 501 bytes). Las nuevas regresiones cubren regreso con/sin historial, actualización de Mi negocio sin tocar el perfil personal, límites de campos y rechazo de campos administrativos.

`npx expo install --check` quedó al día y `npx expo-doctor` pasó 20/20 tras alinear solo los nueve paquetes directos señalados: `expo` 58.0.26→58.1.0, `@expo/ui` 58.0.29→58.0.30, `expo-crypto` 58.0.8→58.0.9, `expo-file-system` 58.0.14→58.0.15, `expo-glass-effect` 58.0.5→58.0.6, `expo-image` 58.0.18→58.0.19, `expo-router` 58.0.32→58.0.33, `expo-splash-screen` 58.0.14→58.0.15 y `jest-expo` 58.0.15→58.0.16 (solo desarrollo). Se registró el plugin `expo-image` solicitado por el instalador; su ajuste de `libdav1d` es de iOS.

Expo Go usa su propio binario: actualizarlo si la instalación no coincide con el SDK 58 y arrancar Metro con `npx expo start --go -c`. Para un development build o APK propio anterior, reconstruir el binario antes de validarlo con estas versiones de los módulos nativos. El bundle Metro no reconstruye ese binario. Se recomienda Node 24 compatible con CI; Node local 25.4 emitió advertencias de engines en la instalación.

Con cuentas de prueba ya existentes y autorizadas, en un entorno de prueba: abrir Perfil, confirmar precarga y correo de solo lectura, cambiar un dato permitido, guardar, pulsar «Listo» y reabrir para comprobar persistencia. Con Seller activo, repetir desde Mi negocio y verificar que el perfil personal no cambia. Restaurar los valores originales y cambiar de cuenta para verificar que no se muestran los datos anteriores. La validación de la eliminación actual se describe en `ELIMINACION_CUENTA_BUILD.md`. Registrar solo resultado, versión y dispositivo; no adjuntar datos personales ni credenciales.
