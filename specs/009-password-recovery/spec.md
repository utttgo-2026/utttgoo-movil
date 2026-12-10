# Spec 009 — Recuperación de contraseña

## Estado

IMPLEMENTACIÓN VALIDADA — E2E FÍSICO REPORTADO; VALIDACIONES BACKEND PENDIENTES

## Alcance

Implementar solicitud y restablecimiento de contraseña mediante:

- `POST /api/v1/auth/forgot-password`
- `POST /api/v1/auth/reset-password`

La base URL se obtiene exclusivamente de `EXPO_PUBLIC_API_BASE_URL` mediante el cliente HTTP existente.

## Flujo

1. Login → `/forgot-password`.
2. El usuario introduce un correo válido de hasta 254 caracteres.
3. La app envía únicamente `{ email }`, sin Bearer.
4. HTTP 200 muestra una confirmación genérica y recomendación de revisar Spam.
5. Supabase abre `uttgo://reset-password#...`.
6. El handler central valida scheme, ruta, `type=recovery`, token único y errores.
7. El token queda solo en memoria.
8. El usuario introduce y confirma la nueva contraseña.
9. La app envía únicamente `{ accessToken, newPassword }`, sin Bearer ni refresh token.
10. HTTP 200 limpia el token y redirige a Login sin crear sesión.

## Seguridad

- No se revela si el correo existe.
- No se almacena el access token.
- No se registra el access token ni el refresh token.
- `refresh_token` se ignora.
- La validación final del token pertenece al backend.
- No hay reintentos automáticos.
- Un enlace duplicado no se procesa dos veces en memoria.

## Deep Link

Scheme existente: `uttgo`.

Redirect URL recomendada para Supabase:

```text
uttgo://reset-password
```

El scheme ya está registrado en Android. La ruta de Router se agrega en este cambio; no requiere cambiar el manifest.

## Criterios de aceptación

- Solicitud genérica para cuentas existentes y no existentes.
- Validación de correo, contraseña y confirmación.
- Mapeo de 400, 401, 429, 503, red y timeout.
- Cold start, warm start y enlace repetido.
- Sin Bearer en endpoints públicos.
- Regresión de login, registro, sesión y navegación.
- TypeScript, lint y tests sin errores nuevos.

## Pendientes backend

- Allowlist exacta de `uttgo://reset-password` en Supabase.
- Site URL y configuración de recovery.
- Expiración y reutilización del token.
- Invalidez de tokens normales.
- Política efectiva de contraseña.
- Invalidación de sesiones previas.
- E2E con cuenta de prueba autorizada.

## Evidencia manual reportada

La responsable móvil reportó como satisfactorias, en un dispositivo físico Android,
las siguientes acciones: solicitud de recuperación, recepción del correo, apertura
del enlace, visualización del formulario, restablecimiento de contraseña e inicio
de sesión con la nueva contraseña. Este registro conserva el origen de la
evidencia; no implica que el repositorio contenga logs HTTP ni que se hayan
verificado automáticamente las propiedades del backend.

Siguen pendientes de confirmación conjunta: reutilización y expiración real del
token, rechazo de tokens normales de sesión, invalidación de sesiones anteriores,
política efectiva de contraseña y prueba de arranque frío en una build Release.
