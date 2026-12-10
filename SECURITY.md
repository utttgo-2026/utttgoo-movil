# Política de Seguridad — UTTT-Go Móvil

**Versión:** 1.2.3 / VC11
**Fecha:** 2026-12-09

---

## Secretos prohibidos

Los siguientes archivos y patrones **NO deben trackearse** en Git bajo ninguna circunstancia:

- `.env` y `.env.*` (excepto `.env.example` como plantilla sin valores)
- `credentials.json` y `credentials/`
- `google-services.json` y `**/google-services.json`
- `*.jks`, `*.keystore`, `*.p12`, `*.key`
- `signing.dpapi`
- `android/keystores/*`
- `**/keystore.properties`
- `**/*service-account*.json`
- `**/*firebase-adminsdk*.json`
- Cualquier archivo que contenga contraseñas, tokens, API keys privadas o service roles

## Variables de entorno

- `.env.example` existe como plantilla con claves vacías o de ejemplo.
- Los valores reales de `.env` nunca se suben al repositorio.
- `EXPO_PUBLIC_API_BASE_URL` y otras variables `EXPO_PUBLIC_*` son configurables por entorno.

## Almacenamiento de tokens y sesiones

- Los JWT se almacenan exclusivamente en `expo-secure-store` (cifrado nativo del dispositivo).
- **Nunca** se almacenan contraseñas ni tokens en `AsyncStorage` como autoridad de sesión.
- `AsyncStorage` legacy se conserva pero no tiene autoridad de sesión y no se borra automáticamente.
- No se escriben tokens, contraseñas o credenciales en `console.log` ni en logs de la aplicación.

## Auditoría de dependencias

- `npm audit --audit-level=high` se ejecuta como gate de calidad. Se permiten vulnerabilidades `moderate`; `critical` y `high` bloquean el CI.
- `package-lock.json` está versionado para supply chain reproducible.
- `npm ci` se usa en CI para instalaciones deterministas.
- Dependency Review: NO AVAILABLE (requiere GitHub Code Security/plan correspondiente).

## Análisis estático de código (SAST)

- Semgrep está configurado en `.github/workflows/semgrep.yml` con versión fija `1.188.0`, que evita el conflicto de importación observado con `1.145.0`.
- Usa reglas oficiales/comunitarias `p/javascript`, `p/typescript` y `p/react`, con `--error`: cualquier hallazgo devuelve código distinto de cero y bloquea el job.
- No requiere GitHub Code Security, token de Semgrep ni `security-events: write`.
- Estado Semgrep: CONFIGURED; la ejecución local del corte reportó 0 hallazgos bloqueantes.
- CodeQL se conserva solo para uso manual/referencia en `.github/workflows/codeql.yml`.
- CodeQL automático no está disponible para este repositorio privado porque GitHub Code Security no está habilitado. Estado: NOT AVAILABLE — PLATFORM / PLAN LIMITATION.
- Evidencia histórica de CodeQL: 254 archivos TypeScript, 4 JavaScript y 4 GitHub Actions escaneados; SARIF rechazado porque Code Security está deshabilitado.

## Escaneo de secretos (Secret Scanning)

- Gitleaks está configurado en `.github/workflows/gitleaks.yml` usando Gitleaks CLI (sin licencia privada, sin tokens de usuario).
- Dispara en `push`, `pull_request` y `workflow_dispatch`.
- Ejecuta `gitleaks detect --source . --no-banner --exit-code --verbose` (bloqueante ante hallazgo real).
- Estado: CONFIGURED; la ejecución local del corte reportó 0 leaks. La verificación del nuevo SHA en GitHub queda pendiente.

## Reglas de secretos (.gitignore)

Los siguientes archivos y patrones están ignorados y protegidos:
- `.env` y `.env.*` (excepto `.env.example` como plantilla sin valores)
- `credentials.json` y `credentials/`
- `google-services.json` y `**/google-services.json`
- `*.jks`, `*.keystore`, `*.p12`, `*.key`
- `signing.dpapi`
- `android/keystores/*`
- `**/keystore.properties`
- `**/*service-account*.json`
- `**/*firebase-adminsdk*.json`


## Seguridad de build y release

- El AAB se firma con una **upload key oficial** cuya SHA-256 está verificada contra Google Play Console.
- El keystore (`android/keystores/uttgo-upload.jks`) no está trackeado en Git.
- Las contraseñas de firma no se almacenan en el repositorio.
- Los permisos de release se limitan al mínimo necesario: `POST_NOTIFICATIONS` y `CAMERA`. `SYSTEM_ALERT_WINDOW`, `READ_EXTERNAL_STORAGE`, `WRITE_EXTERNAL_STORAGE` y `RECORD_AUDIO` están bloqueados en build de producción (`app.config.ts` y overlay `android/app/src/release/AndroidManifest.xml`).

## Reglas para logs

- No imprimir tokens de autenticación.
- No imprimir contraseñas.
- No imprimir credenciales de servicio.
- No imprimir JWT ni fragmentos de claves.
- Usar `errorMessage()` de `src/services/api/errors.ts` para sanitizar mensajes de error antes de mostrarlos.

## Uso de HTTPS

- La API base URL debe usar HTTPS.
- Solo `GET /health` sin credenciales admite HTTP (etapa 005 de integración AWS API).
- No enviar contraseñas ni JWT por HTTP.
- El diagnóstico `/health` en login solo se ejecuta en `__DEV__`.

## Integraciones de IA (Bedrock) y Media

- **Prohibido** incluir AWS Access Keys, AWS Secret Keys, `service_role` o cualquier credencial de proveedor en el código móvil, en `.env` público o en el bundle.
- Bedrock se invoca **solo** mediante el backend autenticado (`POST /api/v1/products/generate-description`). El cliente no usa SDK de AWS ni firma peticiones SigV4.
- La autenticación reutiliza la sesión existente: JWT en SecureStore, usuario y Seller activo verificados antes de la llamada.
- Las operaciones sensibles de IA y Media usan el pin de origen verificado (`VERIFIED_API_ORIGIN` en `src/services/api/config.ts`); nunca se acepta un origen arbitrario.
- La IA no debe registrar contenido sensible: las trazas de desarrollo solo incluyen longitudes, tono, estado HTTP y correlación, nunca el texto generado ni el token.
- La descripción generada **no** se publica automáticamente; requiere edición y confirmación explícita del usuario ("Usar descripción").
- Los assets de Media solo pueden asociarse o publicarse en estado `Approved`. `PendingUpload`, `PendingModeration`, `Rejected`, `ProcessingFailed` y `Deleted` no habilitan publicación.
- El PUT a S3 usa la URL firmada del backend sin JWT y con `credentials: 'omit'`; el cliente no recibe credenciales AWS.

## Reporte de vulnerabilidades

Si se descubre una vulnerabilidad de seguridad:

1. No crear issue público con detalles de la vulnerabilidad.
2. Contactar al mantenedor del repositorio por canales privados.
3. Incluir: descripción del impacto, pasos para reproducir, versión afectada, y posible mitigación.

## Revisión de secretos antes de commit

Ejecutar antes de cualquier commit:

```powershell
git status --short
git ls-files | Select-String -Pattern '\.env$|\.jks$|\.keystore$|credentials|google-services\.json|signing\.dpapi'
git diff --check
```

Si algún archivo sensible aparece trackeado, detener el commit y eliminarlo de Git con `git rm --cached`.
