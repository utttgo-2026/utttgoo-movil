# Plan 009 — Recuperación de contraseña

## Diseño

1. Reutilizar `HttpClient` y `authService`; no crear un cliente Supabase ni incluir secretos.
2. Agregar validadores específicos sin cambiar la validación de login/registro.
3. Mantener el token recovery en un módulo de memoria no persistente.
4. Procesar `Linking.getInitialURL()` y eventos `url` desde un handler central dentro del root Router.
5. Navegar con `replace` a `/reset-password` para no dejar el token en el historial.
6. Mantener las pantallas con `Screen`, `AppHeader`, `Surface`, `AppInput` y `AppButton`.
7. Probar servicios y parser con fixtures sintéticos; no llamar al backend.

## Archivos

- `src/services/api/authService.ts`
- `src/services/api/errors.ts`
- `src/utils/apiValidation.ts`
- `src/services/passwordRecovery.ts`
- `src/hooks/usePasswordRecoveryLink.ts`
- `src/app/(auth)/forgot-password.tsx`
- `src/app/(auth)/reset-password.tsx`
- `src/app/_layout.tsx`
- pruebas unitarias de API y deep links

## Verificación

```powershell
npm.cmd run typecheck
npm.cmd run lint
npm.cmd test -- --runInBand
npm.cmd run audit:mobile
git diff --check
```

No se compila Android hasta revisión del cambio y confirmación del backend.
