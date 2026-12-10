# Tasks 009 — Recuperación de contraseña

## Estado

EN VALIDACIÓN — BACKEND E2E PENDING

## Implementación

- [x] Contratos tipados de solicitud y restablecimiento.
- [x] Servicios públicos sin Bearer ni campos extra.
- [x] Validación de correo general de 254 caracteres.
- [x] Validación de contraseña sin transformación.
- [x] Pantalla de solicitud con confirmación genérica.
- [x] Pantalla de nueva contraseña.
- [x] Handler central cold/warm link.
- [x] Token exclusivamente en memoria.
- [x] Limpieza tras éxito, error definitivo y cancelación.
- [x] Ruta `/(auth)/reset-password`.

## Pruebas

- [x] Contratos exactos de ambos endpoints.
- [x] Deep link válido, inválido, expirado y duplicado.
- [x] Rechazo de scheme/ruta/tipo incorrectos.
- [x] Ignorar refresh token.
- [x] Prueba funcional física reportada por la responsable móvil: solicitud, correo, enlace, cambio de contraseña e inicio de sesión.
- [x] Confirmación de la redirección Supabase `uttgo://reset-password` reportada por el responsable del backend.
- [ ] Evidencia automatizada conjunta con backend ENVER.
- [ ] Prueba de expiración y reutilización real.

## Gates

- [x] TypeScript.
- [x] ESLint sin errores nuevos (21 warnings preexistentes).
- [x] Jest completo (85 suites, 1142 tests) y `test:ci`.
- [x] Auditoría móvil (98 PASS, 0 WARN, 0 FAIL).
- [ ] Expo Doctor (comando no disponible en el entorno del worktree).
- [ ] Gitleaks local (CLI no instalado; workflow CI existente).
- [ ] Revisión humana antes de commit/PR.

## Pendientes Release/backend

- [ ] Confirmar expiración y reutilización real del token.
- [ ] Confirmar rechazo de tokens normales de sesión.
- [ ] Confirmar invalidación de sesiones anteriores.
- [ ] Confirmar política efectiva de contraseña y `Retry-After`.
- [ ] Validar arranque frío en una build Release autónoma, sin Metro ni Dev Launcher.
