# Password Recovery — Backend Handoff

## Redirect URL

La app actual registra el scheme `uttgo` y la ruta de Expo Router es `/reset-password`.

Configurar en Supabase Auth, exactamente:

```text
uttgo://reset-password
```

El fragmento de recovery puede contener `access_token`, `refresh_token`, `expires_in`, `token_type` y `type=recovery`. La app usa únicamente `access_token` en memoria y descarta el refresh token.

## API móvil esperada

```text
POST /api/v1/auth/forgot-password
{ "email": "usuario@uttt.edu.mx" }
```

```text
POST /api/v1/auth/reset-password
{ "accessToken": "<recovery_access_token>", "newPassword": "<new_password>" }
```

Ambos endpoints son públicos. La app no envía Bearer y no reintenta automáticamente.

## Pendientes de integración conjunta

- Confirmar allowlist de `uttgo://reset-password`.
- Confirmar Site URL y recovery flow de Supabase.
- Confirmar expiración, uso único e invalidación de sesiones.
- Confirmar política de contraseña y `Retry-After`.
- Probar con una cuenta sintética/autorizada, sin usuarios reales.

## Evidencia manual reportada

La responsable móvil reportó satisfactoriamente la solicitud de recuperación,
recepción del correo, apertura del enlace en Android, visualización del formulario,
restablecimiento de contraseña e inicio de sesión con la nueva contraseña.
No se incorporan logs, tokens, credenciales ni respuestas HTTP en este documento.

El responsable del backend confirmó el uso de la redirección
`uttgo://reset-password`. Aún debe confirmarse conjuntamente la expiración,
reutilización e invalidación de sesiones del token, así como el rechazo de tokens
normales de sesión y la política efectiva de contraseña.

No se debe declarar E2E certificado con pruebas unitarias solamente.
