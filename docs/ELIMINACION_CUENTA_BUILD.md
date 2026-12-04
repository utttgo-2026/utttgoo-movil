# Eliminación de la cuenta propia — integración general

## Alcance

Buyer, Seller y Buyer+Seller activos acceden desde Perfil → Configuración de cuenta → Eliminar mi cuenta. El destino de la operación es siempre `DELETE /api/v1/users/me`, sin ID de usuario en la ruta o el cuerpo. La fábrica normal utiliza el origen HTTPS configurado en `EXPO_PUBLIC_API_BASE_URL`; ya no hay autorización de piloto, ID fijo, `permitId` nuevo ni manifest especial. Los archivos y diarios históricos de piloto que ya estén en un dispositivo no se borran en masa.

**Publicación pendiente:** antes de distribuir, resolver la migración de registros históricos terminales y acreditar el flujo completo en el build oficial; ver el bloqueo de diarios v1 abajo.

## Flujo

Tras la advertencia irreversible, el usuario introduce su contraseña y realiza un `POST /api/v1/auth/login` explícito. Se contrasta la identidad vigente y el JWT recibido con `GET /api/v1/auth/me` y el perfil validado; `auth_time` o `iat` dentro de la ventana de 15 minutos es obligatorio. El backend exige su marca Redis de login por contraseña para **ese JWT exacto**, que se conserva solo en memoria y se revalida antes de confirmar. Un token renovado no sustituye esa prueba.

La confirmación separada genera UUIDv4 y 32 bytes aleatorios nativos codificados como 64 caracteres hexadecimales. El diario de SecureStore debe verificarse antes del despacho. Se envían por HTTPS únicamente Bearer del token reautenticado, `X-Account-Deletion-Id` y `X-Account-Deletion-Proof`, sin redirecciones ni logs de secretos. Un segundo toque no reenvía el DELETE.

- `409 ACTIVE_ORDER_CONFLICT`: cuenta y sesión conservadas, con enlaces a pedidos Buyer y Seller. Tras resolverlos se permite **un intento manual nuevo**, con nueva contraseña, UUID y proof. El comprobante del conflicto permanece en el diario hasta ese intento.
- `204`: acuse de recepción; se consulta `GET /api/v1/users/me/deletion/{operationId}` con el proof y **sin Bearer**. `Pending`/`Processing` permanecen restringidos; `RequiresIntervention` ofrece asistencia.
- `503`, timeout o respuesta perdida: conservar el diario `possible` y el acceso restringido; consultar con el proof sin reenviar DELETE, también después de reiniciar.
- `Completed`: cierre definitivo. Se escribe un marcador de limpieza sin proof, se retira la credencial solo si pertenece a la cuenta cerrada y se limpia su estado local. La purga física S3 se informa independientemente.

## Verificación y límite de publicación

El usuario acreditó en Android físico con Expo Go la navegación general y el acceso de otra cuenta hasta **Verificar identidad**; no ejecutó DELETE desde esa versión. Las pruebas locales cubren ambas variantes de rol vendedor, errores de contraseña, token cambiado o vencido, doble envío, `409`, incertidumbre, reinicio, seguimiento y `Completed`. El bundle Android, TypeScript, lint, Expo Doctor y `git diff --check` forman parte de la comprobación antes de commit.

**Diarios v2 por cuenta:** el slot de SecureStore se deriva con SHA-256 del origen HTTPS y el ID validado. Un `possible` de A no se reinterpreta como el estado de B ni bloquea su sesión; al volver a A se recupera su proof para consultar sin reenviar DELETE. Mientras A está en seguimiento puede elegir «Iniciar sesión con otra cuenta», lo cual oculta su vista y su perfil en memoria sin tocar el diario de A. Un segundo coordinador no puede reservar otra escritura de la misma cuenta antes de terminar la primera. Se archiva y verifica un `409` terminal antes de sustituirlo por otra intención.

La migración v1 conserva intacta la clave original: solo se atribuye cuando el ID de su registro coincide con la identidad validada de la sesión (o con la huella del JWT persistido anterior para seguir una baja con JWT revocado). Copia y verifica antes de usar el nuevo slot; un corte durante la copia permite reanudar desde v1. Al terminar la limpieza se guarda un marcador de migración que impide que v1 se reactive aunque posteriormente haya otro intento de la misma cuenta. Un v1 ilegible o sin propietario atribuible bloquea **nuevos DELETE** de forma conservadora, pero no el login ni la navegación de otra cuenta; permanece en SecureStore para una reconciliación dirigida. Un puntero seguro a la última operación v2 permite continuar un seguimiento pendiente al reiniciar sin JWT. No se borran en masa diarios ni marcadores históricos del piloto.

**Pendiente para distribución:** el usuario acreditó en Expo Go físico el acceso hasta **Verificar identidad** con una cuenta diferente de la del piloto; todavía falta acreditar reautenticación, confirmación, reinicio y seguimiento completos con el build general. También se requiere el CI del SHA nuevo tras publicar. Las pruebas con dobles no acreditan purga real ni los controles del release.
