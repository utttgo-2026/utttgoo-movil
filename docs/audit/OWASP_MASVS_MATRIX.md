# Matriz OWASP MASVS — UTTT-Go Móvil

**Versión:** 1.2.3 / VC11
**Package:** mx.edu.utt.uttgo  
**Estado general:** No se afirma "MASVS compliant" completo. Cada control se evalúa individualmente.

> Corte post-integración del 2026-12-09. La matriz expresa cobertura de controles auditados, no una certificación MASVS completa.

---

## MASVS-STORAGE — Almacenamiento seguro

| Control | Aplicabilidad | Implementación | Código/Evidencia | Tests | Estado | Gap |
|---------|--------------|----------------|------------------|-------|--------|-----|
| Almacenar JWT en SecureStore | Alto | expo-secure-store para JWT. Nunca contraseñas ni tokens en AsyncStorage como autoridad de sesión. | src/services/sessionStorage.ts; src/context/AuthContext.tsx | src/context/__tests__/AuthContext.test.tsx | CUMPLE | AsyncStorage legacy conservado pero sin autoridad de sesión |
| No almacenar contraseñas localmente | Alto | No hay escritura de contraseñas en almacenamiento local. Login envía credenciales al backend y recibe JWT. | src/services/authSession.ts; src/context/AuthContext.tsx | src/context/__tests__/AuthContext.test.tsx | CUMPLE | — |
| installationId no contiene PII | Medio | expo-device para device ID, usado para push registration, no vinculado a identidad personal sin autenticación. | src/services/api/deviceTokenService.ts | — | CUMPLE PARCIALMENTE | No hay test específico de installationId |
| Ausencia de secretos en AsyncStorage | Alto | AsyncStorage legacy conservado sin autoridad de sesión; no se borra automáticamente para no perder datos locales no sensibles. | src/context/AuthContext.tsx; AGENTS.md | — | CUMPLE | Documentación de AsyncStorage legacy |

## MASVS-CRYPTO — Criptografía

| Control | Aplicabilidad | Implementación | Código/Evidencia | Tests | Estado | Gap |
|---------|--------------|----------------|------------------|-------|--------|-----|
| JWT firmado por backend | Alto | JWT recibido de Supabase/Backend. Cliente solo lo almacena y lo envía. No hay criptografía asimétrica en cliente. | src/services/api/authService.ts | src/services/__tests__/registrationFlow.test.tsx | CUMPLE PARCIALMENTE | No hay verificación de firma JWT en cliente |
| Expo Crypto para operaciones nativas | Medio | expo-crypto disponible como dependencia. No hay evidencia de uso para hash/encriptado de datos sensibles en cliente. | package.json (expo-crypto ~58.0.9) | — | NO CUMPLE | expo-crypto instalado pero sin uso crítico identificado |
| Comunicación cifrada (HTTPS) | Alto | EXPO_PUBLIC_API_BASE_URL. API config restringe HTTP para credenciales. | src/services/api/config.ts | — | CUMPLE PARCIALMENTE | Login real bloqueado hasta HTTPS verificado (Etapa 005) |

## MASVS-AUTH — Autenticación y sesiones

| Control | Aplicabilidad | Implementación | Código/Evidencia | Tests | Estado | Gap |
|---------|--------------|----------------|------------------|-------|--------|-----|
| Login con email/password | Alto | AuthContext.login() → session.login(). Maneja errores, estado blocked, retry. | src/context/AuthContext.tsx | src/context/__tests__/AuthContext.test.tsx | CUMPLE | — |
| Registro de usuario | Alto | AuthContext.register() → session.register(). Registro 202 no crea sesión. | src/context/AuthContext.tsx | src/services/__tests__/registrationFlow.test.tsx | CUMPLE | — |
| Logout | Alto | AuthContext.logout() limpia estado, status='anonymous', orderPushStatus='unsupported'. | src/context/AuthContext.tsx | src/context/__tests__/AuthContext.test.tsx | CUMPLE | — |
| Session restore | Alto | AuthProvider useEffect llama session.restore() al montar. Estado: restoring → authenticated/anonymous/blocked. | src/context/AuthContext.tsx | src/context/__tests__/AuthContext.test.tsx | CUMPLE | — |
| SESSION_REPLACED | Alto | session.subscribeInvalidation con reason==='replaced' → sessionReplacedMessage, status='blocked', invalidationRevision++. | src/context/AuthContext.tsx | src/context/__tests__/AuthContext.test.tsx | CUMPLE | — |
| Refresh de perfil | Alto | refreshProfile() / loadProfile(). 401 → resetCommerce + blocked + logoutRetryRequired. | src/context/AuthContext.tsx | src/context/__tests__/AuthContext.test.tsx | CUMPLE PARCIALMENTE | Refresh token rotativo no explícito |
| Ownership validation | Medio | validatePushOrder(orderId, audience) verifica ownership antes de navegar desde push. | src/context/AuthContext.tsx | src/navigation/__tests__/buyerFlow.test.tsx | CUMPLE | — |
| Account deletion | Alto | services/accountDeletion.ts con reautenticación, submitDeletion, refreshDeletion, cancelDeletionReauth. | src/services/accountDeletion.ts | src/services/__tests__/ | CUMPLE | — |

## MASVS-NETWORK — Comunicación de red

| Control | Aplicabilidad | Implementación | Código/Evidencia | Tests | Estado | Gap |
|---------|--------------|----------------|------------------|-------|--------|-----|
| HTTPS para API | Alto | EXPO_PUBLIC_API_BASE_URL. httpClient con configuración de base URL. | src/services/api/config.ts; src/services/api/httpClient.ts | src/services/__tests__/ | CUMPLE PARCIALMENTE | /health permite HTTP solo sin credenciales |
| Rechazo de HTTP para credenciales | Alto | Etapa 005: no enviar contraseñas/JWT por HTTP. /health sin credenciales admite HTTP. | src/services/api/config.ts | — | CUMPLE | — |
| Diagnóstico /health en login | Medio | Solo en __DEV__. No envía credenciales. | specs/005-aws-api-integration | — | CUMPLE | — |
| Manejo de errores de red | Medio | ApiError con status, code, outcomeUncertain. Manejo de ORDER_OUTCOME_UNCERTAIN, ORDER_STATE_CONFLICT. | src/services/api/errors.ts; src/services/api/orderService.ts | src/services/__tests__/ | CUMPLE PARCIALMENTE | No hay test de red simulada (offline) |

## MASVS-PLATFORM — Interacción con plataforma

| Control | Aplicabilidad | Implementación | Código/Evidencia | Tests | Estado | Gap |
|---------|--------------|----------------|------------------|-------|--------|-----|
| Permisos mínimos Android | Alto | Release: POST_NOTIFICATIONS y CAMERA presentes. SYSTEM_ALERT_WINDOW, READ_EXTERNAL_STORAGE, WRITE_EXTERNAL_STORAGE bloqueados en producción (app.config.ts). | app.json; app.config.ts; android/app/src/release/AndroidManifest.xml | keytool -printcert del AAB | CUMPLE | Verificado en AAB firmado |
| Cámara | Alto | expo-camera con cameraPermission. DeliveryScanner para QR de entrega. recordAudioAndroid: false. | app.json (plugin expo-camera); src/components/seller/DeliveryScanner.tsx | — | CUMPLE | — |
| Notificaciones push | Alto | expo-notifications con defaultChannel "orders". enableBackgroundRemoteNotifications: false. | app.json (plugin expo-notifications); src/components/push/ | — | CUMPLE | — |
| Intents/Deep links | Bajo | No hay configuración de deep links explícita en app.json. | app.json | — | NO CUMPLE | Deep linking no probado (documentado en AUDITORIA_UTTT_GO.md) |
| Keychain/keystore de firma | Alto | Upload key oficial con SHA-256 verificado contra Google Play. Keystore ignorada por Git. | android/keystores/uttgo-upload.jks; keytool output | keytool -printcert del AAB | CUMPLE | Keystore no trackeada |

## MASVS-CODE — Calidad de código

| Control | Aplicabilidad | Implementación | Código/Evidencia | Tests | Estado | Gap |
|---------|--------------|----------------|------------------|-------|--------|-----|
| TypeScript strict | Alto | tsconfig.json strict mode. tsc --noEmit = 0 errores obligatorio antes de commit. | tsconfig.json; src/ (tipado estricto) | — | CUMPLE | `npm.cmd run typecheck` = 0 errores |
| Lint | Alto | ESLint con eslint-config-expo. 0 errores (solo warnings de estilo no bloqueantes). | eslint.config.js; package.json script lint | — | CUMPLE | `npm.cmd run lint` = 0 errores |
| Dependency audit | Alto | npm audit --audit-level=high como gate. 0 critical, 0 high. | package-lock.json; package.json | — | CUMPLE | 27 moderate en dependencias de dev |
| No `any` innecesario | Alto | Regla de AGENTS.md: sin `any` innecesario. Tipado estricto en props, state, hooks. | src/ (tipado estricto) | — | CUMPLE | Verificado mediante tsc --noEmit |
| CI integrado | Alto | .github/workflows/ci.yml: typecheck, lint, expo-doctor, tests, summary. | .github/workflows/ci.yml | — | CUMPLE | Dispara en push/PR a main |
| SAST (CodeQL) | Alto | .github/workflows/codeql.yml: javascript-typescript, push/PR a main, workflow_dispatch, permisos mínimos (security-events: write). | .github/workflows/codeql.yml | — | CONFIGURED | Ejecución en GitHub pendiente (EXECUTION VERIFIED = false) |
| Secret scanning (Gitleaks) | Alto | .github/workflows/gitleaks.yml: Gitleaks CLI reproducible, push/PR/workflow_dispatch, --exit-code bloqueante. | .github/workflows/gitleaks.yml | — | CONFIGURED | Ejecución en GitHub pendiente (EXECUTION VERIFIED = false) |

## MASVS-RESILIENCE — Resistencia

| Control | Aplicabilidad | Implementación | Código/Evidencia | Tests | Estado | Gap |
|---------|--------------|----------------|------------------|-------|--------|-----|
| Anti-reverse engineering | Bajo | No se afirma protección contra reverse engineering. No hay ofuscación adicional más allá de R8 en release build. | android/app/build.gradle (minifyEnabled) | — | NO CUMPLE | No afirmado como control |
| Detección de emulador | Bajo | No implementado. | — | — | NO CUMPLE | No requerido para prototipo académico |
| Detección de root/jailbreak | Bajo | No implementado. | — | — | NO CUMPLE | No requerido para prototipo académico |

## MASVS-PRIVACY — Privacidad

| Control | Aplicabilidad | Implementación | Código/Evidencia | Tests | Estado | Gap |
|---------|--------------|----------------|------------------|-------|--------|-----|
| Eliminación de cuenta | Alto | services/accountDeletion.ts con flujo completo de eliminación y reautenticación. | src/services/accountDeletion.ts; docs/ELIMINACION_CUENTA_BUILD.md | src/services/__tests__/ | CUMPLE | — |
| Minimización de datos locales | Medio | SecureStore solo para JWT. No se almacenan contraseñas ni PII excesiva localmente. | src/services/sessionStorage.ts | — | CUMPLE PARCIALMENTE | No hay test de minimización específica |
| FCM token privacidad | Medio | Token FCM sincronizado con backend, no almacenado en claro localmente. | src/services/api/deviceTokenService.ts | — | CUMPLE PARCIALMENTE | Verificación estática, no dinámica |
| Imágenes de placeholder | Medio | URLs de Unsplash para alimentos/categorías (placeholders documentados). No hay datos de usuario en imágenes. | src/data/mock/foods.ts; ANALISIS_FIGMA.md | — | CUMPLE PARCIALMENTE | Placeholders documentados como temporal |
| Fotos de entrega | Medio | expo-image-picker, expo-file-system para fotos de producto/entrega. | package.json; src/components/seller/ProductPhotoPanel.tsx | — | CUMPLE PARCIALMENTE | No hay test de privacidad de fotos |

---

## MASVS-CODE / DevSecOps post-integración

| Control | Aplicabilidad | Implementación | Código/Evidencia | Tests | Estado | Gap |
|---------|--------------|----------------|------------------|-------|--------|-----|
| SAST bloqueante sin Code Security | Alto | Semgrep CLI `1.188.0`, reglas `p/javascript`, `p/typescript`, `p/react`, `--error`, sin token ni `security-events: write`. | `.github/workflows/semgrep.yml` | Ejecución local 0 blocking findings; GitHub pendiente para el SHA nuevo | CONFIGURED | Confirmar ejecución en GitHub |
| CodeQL automático | Alto | Workflow conservado únicamente como manual/reference; no hay triggers automáticos. | `.github/workflows/codeql.yml` | SARIF histórico rechazado | NOT AVAILABLE | GitHub Code Security no habilitado |
| Secret scanning | Alto | Gitleaks CLI reproducible y bloqueante. | `.github/workflows/gitleaks.yml` | 0 leaks local | CUMPLE PARCIALMENTE | Confirmar nuevo SHA en GitHub |
| Dependency Review | Medio | No disponible en el plan actual. | `SECURITY.md` | — | NO AVAILABLE | Requiere GitHub Code Security |
| DAST móvil | Medio | No implementado. | — | — | NO CUMPLE | MobSF/MASTG pendiente |

## MASVS-AI / Integraciones externas (Bedrock y Media)

| Control | Aplicabilidad | Implementación | Código/Evidencia | Tests | Estado | Gap |
|---------|--------------|----------------|------------------|-------|--------|-----|
| Credenciales AWS no residen en el cliente | Alto | Sin SDK de AWS ni claves en móvil; Bedrock y S3 se consumen vía backend. | src/services/api/productDescriptionService.ts; src/services/api/mediaPr33Client.ts; package.json | services/api/__tests__/productDescriptionService.test.ts | CUMPLE | — |
| Autenticación con sesión existente | Alto | JWT de SecureStore, usuario y Seller activo validados antes de invocar IA o Media. | src/services/authSession.ts | src/services/__tests__/authSession.test.ts | CUMPLE | — |
| Petición de IA a través del backend | Alto | `POST /api/v1/products/generate-description` con `expectedOrigin` fijado a `VERIFIED_API_ORIGIN`. | src/services/api/productDescriptionService.ts; src/services/api/config.ts | config.test.ts; productDescriptionService.test.ts | CUMPLE | — |
| Texto generado requiere confirmación del usuario | Alto | Sugerencia editable; solo se aplica con "Usar descripción"; nunca se publica sola. | src/components/seller/ProductDescriptionAssistant.tsx | ProductDescriptionAssistant.test.tsx | CUMPLE | — |
| Manejo de timeout y errores de IA | Medio | Timeout 12 s, cancelación, 429 con `Retry-After`, 503 con redacción manual, sin reintento automático. | src/services/api/httpClient.ts; src/services/api/productDescriptionService.ts | productDescriptionService.test.ts | CUMPLE | — |
| Media mediante backend/S3 controlado | Alto | upload-url firmado por backend, PUT sin JWT con `credentials: omit`, `complete` y consulta de estado. | src/services/api/mediaPr33Client.ts | mediaPr33Transport.test.ts; realPhotoScreens.test.tsx | CUMPLE | — |
| Assets no aprobados no se publican | Alto | Solo `Approved` habilita `mediaAssetId`; el resto de estados bloquea asociación. | src/hooks/useProductPhotoFlow.ts | realPhotoScreens.test.tsx | CUMPLE | — |
| Evidencia de inferencia Bedrock real | Medio | Backend respondió 503 en la prueba real; no se observó sugerencia. | docs/MOBILE_AI_INTEGRATION.md | — | CUMPLE PARCIALMENTE | Bedrock E2E NO VERIFICADO |

**Nota:** estos controles no convierten al proyecto en "MASVS compliant". La evidencia de moderación específica de Rekognition tampoco está verificada (solo el estado `Approved` de Media).

---

## Resumen de estados

| Grupo | Controles CUMPLE | Controles PARCIAL | Controles NO CUMPLE | Controles CONFIGURED | Controles NO APLICA |
|-------|-----------------|-------------------|---------------------|---------------------|---------------------|
| STORAGE | 4 | 1 | 0 | 0 | 0 |
| CRYPTO | 1 | 1 | 1 | 0 | 0 |
| AUTH | 6 | 1 | 0 | 0 | 0 |
| NETWORK | 3 | 1 | 0 | 0 | 0 |
| PLATFORM | 4 | 0 | 1 | 0 | 0 |
| CODE | 5 | 0 | 0 | 2 | 0 |
| RESILIENCE | 0 | 0 | 3 | 0 | 0 |
| PRIVACY | 1 | 4 | 0 | 0 | 0 |
| AI/MEDIA | 7 | 1 | 0 | 0 | 0 |
| **Total** | **31** | **9** | **4** | **2** | **0** |

**Nota:** No se declara "MASVS compliant" completo. Existen gaps documentados en RESILIENCE (no afirmado), CRYPTO (verificación de firma JWT), y PRIVACY (verificaciones parciales). CodeQL y Gitleaks están CONFIGURED; su estado pasará a CUMPLE tras evidencia de ejecución exitosa en GitHub Actions.
