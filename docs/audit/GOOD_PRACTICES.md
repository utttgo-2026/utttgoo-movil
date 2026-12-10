# Buenas Prácticas — UTTT-Go Móvil

**Versión:** 1.2.3 / VC11
**Fecha:** 2026-12-09

---

## Implementadas y verificables

| Práctica | Descripción | Evidencia | Comando |
|----------|-------------|-----------|---------|
| TypeScript strict | tsconfig.json con strict mode. 0 errores en tsc --noEmit. | tsconfig.json | `npm.cmd run typecheck` |
| Lint limpio | ESLint con eslint-config-expo. 0 errores (solo 21 warnings de estilo). | eslint.config.js | `npm.cmd run lint` |
| Pruebas automatizadas | 78 suites, 1082 tests, 0 fallidos. | package.json (jest config) | `npm.cmd run test:ci -- --runInBand` |
| Separación de servicios y componentes | src/services/ para lógica de API, src/components/ para UI reutilizable | src/services/, src/components/ | `ls src/services/ src/components/` |
| DTO/Contratos tipados | src/types/models.ts y src/services/api/*Contracts.ts para contratos de API | src/types/, src/services/api/ | `ls src/types/ src/services/api/` |
| No secretos en código | .gitignore protege .env*, *.jks, *.keystore, google-services.json, credentials.json, signing.dpapi | .gitignore; git ls-files | `git ls-files` |
| Almacenamiento seguro de sesión | JWT en expo-secure-store, no en AsyncStorage como autoridad de sesión | src/services/sessionStorage.ts | `cat src/services/sessionStorage.ts` |
| Manejo de errores asíncrono | ApiError con status, code, outcomeUncertain. Manejo de ORDER_OUTCOME_UNCERTAIN, ORDER_STATE_CONFLICT. | src/services/api/errors.ts | `cat src/services/api/errors.ts` |
| Verificación de ownership | validatePushOrder(orderId, audience) antes de navegar desde push | src/context/AuthContext.tsx | `grep -n "validatePushOrder" src/context/AuthContext.tsx` |
| Permisos de mínimo privilegio | Release: solo POST_NOTIFICATIONS y CAMERA; cuatro permisos sensibles bloqueados, incluido RECORD_AUDIO. | app.config.ts; android/app/src/release/AndroidManifest.xml | `npm.cmd run audit:mobile` |
| Package lock versionado | package-lock.json committeado para reproducibilidad de dependencias | package-lock.json | `npm.cmd ci` |
| Release firmada | Upload key oficial con SHA-256 verificado contra Google Play | android/keystores/uttgo-upload.jks (no trackeada) | `keytool -printcert -jarfile ...` |
| Separación de entornos | app.config.ts diferencia beta/producción/local debug con google-services.json | app.config.ts | `cat app.config.ts` |
| No logs sensibles | No hay console.log de tokens, contraseñas o JWT en el código revisado | src/ (inspección estática) | `grep -rn "console.log.*token\|console.log.*password" src/` |
| Manejo de sesión reemplazada | SESSION_REPLACED → status='blocked' + mensaje + invalidationRevision++ | src/context/AuthContext.tsx | `grep -n "replaced" src/context/AuthContext.tsx` |
| Eliminación de cuenta con reautenticación | Flujo completo: reauthenticateDeletion → submitDeletion → refreshDeletion | src/services/accountDeletion.ts | `cat src/services/accountDeletion.ts` |

---

## Warnings conocidos (no bloqueantes)

| Tipo | Cantidad | Descripción |
|------|----------|-------------|
| Lint warnings | 21 | Variables no usadas, importaciones duplicadas en react-native. No afectan funcionalidad. |
| Dependencias moderate | 27 | glob y minimatch en dependencias de Jest/Expo (desarrollo/testing). No afectan runtime de producción. |

---

## DevSecOps y controles pendientes

| Elemento | Estado | Nota |
|----------|--------|------|
| SAST (Semgrep) | CONFIGURED | .github/workflows/semgrep.yml, versión fija 1.188.0, reglas JS/TS/React y `--error` bloqueante | `semgrep --version` |
| SAST (CodeQL) | NOT AVAILABLE | Manual/referencia únicamente; Code Security no habilitado para el repositorio privado | `git diff .github/workflows/codeql.yml` |
| Secret scanning (Gitleaks) | CONFIGURED | .github/workflows/gitleaks.yml (CLI reproducible, bloqueante) | `gitleaks detect --source . --no-banner --exit-code 1 --verbose` |
| Dependency Review | NO AVAILABLE | Requiere GitHub Code Security / plan correspondiente | — |
| DAST móvil | NO CUMPLE | No hay MobSF/MASTG/testing dinámico | — |
| Pruebas en dispositivo físico | NO CUMPLE | Documentado como P1 | — |
| Deep linking | NO CUMPLE | No configurado en app.json | — |
