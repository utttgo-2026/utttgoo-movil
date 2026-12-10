# UTTT-GO — Auditoría móvil final post-integración

**Fecha:** 2026-12-09  
**Fuente:** `origin/feature/mobile-integration-complete`  
**Source HEAD:** `49ee153`  
**Release base:** `1f3aac9` (`release/android-1.2.2-vc10`)  
**Integration branch:** `integration/mobile-complete-20261209`  
**Release branch:** `release/android-1.2.3-vc11`  
**Release HEAD:** see `git rev-parse --short HEAD` after the final local commit  
**Estado:** BUILD SUCCESSFUL; AAB VC11 y firma oficial validados.

## Respuestas académicas

| # | Pregunta conceptual | Respuesta | Estado |
|---:|---|---|---|
| 1 | Arquitectura | Expo SDK 58, React Native 0.88.2, Expo Router, TypeScript strict, Context API y servicios API por capas. | CUMPLE |
| 2 | Nube utilizada | El cliente consume el backend HTTP/HTTPS documentado; integra Supabase para verificación y Firebase para push. EC2/Redis/LB son backend. | CUMPLE PARCIALMENTE |
| 3 | Despliegue | Build Android nativo versionado, EAS/Expo y publicación manual en Google Play Closed Testing. | CUMPLE PARCIALMENTE |
| 4 | Servicios externos | Firebase/FCM, Amazon Bedrock/Guardrails vía backend, S3 firmado, Rekognition vía estado Media, Supabase y Expo. | CUMPLE |
| 5 | Controles de seguridad | SecureStore, TLS/origen verificado, ownership, sesión reemplazada, permisos mínimos, firma, SAST y secret scanning. | CUMPLE |
| 6 | OWASP | Matriz OWASP MASVS documentada; no se afirma cumplimiento total. | CUMPLE PARCIALMENTE |
| 7 | Critical/High | `npm audit --audit-level=high`: 0 Critical y 0 High; 31 Moderate. | CUMPLE |
| 8 | CI | Workflow con TypeScript, lint, tests y Expo Doctor; Node 24. | CUMPLE |
| 9 | CD | Workflow de build disponible; subida a Play es manual y no automática. | CUMPLE PARCIALMENTE |
| 10 | Endpoints | Auth, refresh, productos, pedidos, media, notificaciones, FCM, IA, reviews y reputación están trazados en la matriz. | CUMPLE |
| 11 | Agents | AGENTS.md es guía operativa; no hay agente del producto ejecutándose en el bundle. | NO APLICA |
| 12 | Skills | No hay Skills de OpenCode dentro del repositorio. | NO APLICA |
| 13 | Memoria | `memoria.md` registra decisiones y estado del proyecto. | CUMPLE |
| 14 | MCP | No hay MCP configurado en el repositorio. | NO APLICA |
| 15 | Pruebas unitarias | Jest/jest-expo y Testing Library cubren componentes, hooks y servicios. | CUMPLE |
| 16 | Pruebas de integración | Existen pruebas de flujos, navegación y contratos; no son E2E físico. | CUMPLE PARCIALMENTE |
| 17 | Pruebas de seguridad | `test:security`: 11 suites, 183 tests aprobados. Semgrep/Gitleaks configurados. | CUMPLE |
| 18 | Otras pruebas | TypeScript, lint, Expo Doctor, npm audit, audit mobile y cobertura Jest. | CUMPLE |
| 19 | Logout | Limpieza de sesión local, revocación best-effort y aislamiento de cuenta. | CUMPLE |
| 20 | TLS | HTTPS exigido para operaciones autenticadas; HTTP solo para health sin credenciales. | CUMPLE PARCIALMENTE |
| 21 | Arquitectura de datos | Cliente sin credenciales AWS; backend controla persistencia, autorización y moderación. | CUMPLE |
| 22 | CDN/imágenes | Media usa upload URL, PUT S3 firmado y asociación solo con `Approved`; CDN/backend no es controlado por el cliente. | CUMPLE PARCIALMENTE |
| 23 | Observabilidad | Diagnósticos sanitizados y correlación cuando existe; no hay observabilidad móvil completa. | CUMPLE PARCIALMENTE |
| 24 | JWT/session storage | Pareja access/refresh en SecureStore, memoria para sesión activa y `SESSION_REPLACED`. | CUMPLE |
| 25 | Caching local | Caché de Inbox solo en memoria, invalidación agrupada y descarte al cambiar de cuenta. | CUMPLE |
| 26 | Rate limiting | Cliente respeta 429/Retry-After; la cuota efectiva es control backend. | CUMPLE PARCIALMENTE |
| 27 | JSON validation | DTOs, contratos y validación de respuestas/errores en servicios. | CUMPLE |
| 28 | Versionamiento | SemVer 1.2.3 y versionCode Play 11 mediante propiedades Gradle; package sin cambio. | CUMPLE |
| 29 | IA generativa | Asistente editable, tonos friendly/neutral/concise, timeout, cancelación, 429/503 y confirmación explícita. | CUMPLE |
| 30 | Machine Learning móvil | No se encontraron TensorFlow, TFLite, PyTorch, ONNX, CoreML, pesos ni inferencia local. | NO VERIFICADO |
| 31 | Moderación de texto | Guardrails vía backend para productos, sellers y reviews según contrato; mapea 422/503 sin perder formulario/foto. | CUMPLE PARCIALMENTE |
| 32 | Moderación de imágenes | Flujo S3/Rekognition backend; el móvil consume estados y solo permite `Approved`. Traza específica Rekognition pendiente. | CUMPLE PARCIALMENTE |
| 33 | Firebase/FCM | Registro/eliminación de token, ownership, logout, invalidación de Inbox y navegación protegida. Entrega física no verificada. | CUMPLE PARCIALMENTE |
| 34 | Google Play | Package oficial, VC11 candidato y firma pendiente de validar; upload manual a Closed Testing Alpha. | CUMPLE PARCIALMENTE |

Las preguntas exclusivamente backend —EC2, Redis servidor, Load Balancer, Terraform e índices— son **NO APLICA — MOBILE CLIENT** y no penalizan esta auditoría.

## Evidencia funcional consolidada

- Bedrock successful inference: **VERIFIED**, generación no persistente observada en Android.
- Modelo: backend/documentación identifica `us.amazon.nova-lite-v1:0`; **Model value observed in client evidence: NOT CAPTURED**.
- Product save with generated text: **PENDING AUTHORIZED E2E**.
- Guardrails: implementado; allow/reject y conservación de formularios documentados.
- Review creation `201`: **NO VERIFICADO** con POST autorizado real.
- Rekognition-specific backend trace: **NOT VERIFIED**.
- Machine Learning model in mobile: **NOT IMPLEMENTED / NOT FOUND**.

## DevSecOps

| Control | Resultado |
|---|---|
| TypeScript | PASS, 0 errors |
| Lint | PASS, 0 errors, 21 warnings |
| Tests completos | 83 suites, 1119 tests, 1119 passed, 0 failed, 0 skipped |
| Coverage | 82.22% statements, 79.78% branches, 78.77% functions, 87.68% lines |
| Security tests | 11 suites, 183 passed |
| Expo install | PASS |
| Expo Doctor | 19/19 PASS |
| npm audit | 0 Critical, 0 High, 31 Moderate |
| Semgrep | Configurado 1.188.0; GitHub execution pending |
| Gitleaks | Configurado; GitHub execution pending |
| CodeQL | NOT AVAILABLE — GITHUB CODE SECURITY LIMITATION |
| DAST/MobSF/MASTG | NO CUMPLE / NOT IMPLEMENTED |

## Cobertura de controles auditados

| Área | Numerador | Denominador | Cobertura |
|---|---:|---:|---:|
| Funcionalidad móvil | 16.0 | 18 | 88.89% |
| Calidad y pruebas | 5.0 | 6 | 83.33% |
| Seguridad / DevSecOps | 8.0 | 10 | 80.00% |
| CI/CD y release | 4.0 | 6 | 66.67% |
| Documentación / trazabilidad | 6.0 | 7 | 85.71% |
| IA / ML / moderación | 4.0 | 6 | 66.67% |
| Evidencia física / E2E | 1.0 | 4 | 25.00% |
| **Global** | **44.0** | **57** | **77.19%** |

Fórmula: CUMPLE=1, CUMPLE PARCIALMENTE=0.5, NO CUMPLE/NO VERIFICADO=0; NO APLICA excluido. Este porcentaje representa cobertura de controles/evidencias auditadas y **NO un porcentaje absoluto de seguridad**.

## Pendientes

- **P0:** ninguno detectado en esta ejecución.
- **P1:** physical E2E, FCM físico, review 201 autorizado, seller reviews autenticado, saves con Guardrails, traza Rekognition y DAST/MobSF.
- **P2:** 21 warnings de lint y 31 vulnerabilidades Moderate de dependencias.

## Decisión provisional

**AAB 1.2.3 VC11 READY — SAFE FOR CLOSED TESTING UPLOAD**. La subida a Google Play y los checks remotos de GitHub permanecen manuales/pendientes.

## Evidencia AAB

- Path: `android/app/build/outputs/bundle/release/app-release.aab`
- Size: `96,497,951` bytes
- SHA-256: `96A33CC678ADFCA42EFBE3E17C245F2A26FAFD5EC93F2AA27ECDD410EE20E577`
- ZIP: válido
- Package: `mx.edu.utt.uttgo`
- VersionName / VersionCode: `1.2.3 / 11`
- Upload key SHA-256: coincide exactamente con la clave oficial.
- `credentials.json`: eliminado después de la validación.
