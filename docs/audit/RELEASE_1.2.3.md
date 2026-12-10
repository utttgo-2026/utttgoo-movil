# Release Android 1.2.3 / VC11

**Estado:** BUILD SUCCESSFUL / AAB GENERATED
**Package:** `mx.edu.utt.uttgo`
**VersionName:** `1.2.3`
**VersionCode:** `11` mediante `-PuttgoPlayRelease=true -PuttgoVersionCode=11`
**Branch:** `release/android-1.2.3-vc11`
**Git SHA:** see `git rev-parse --short HEAD` after the final local commit

## Gates

| Control | Resultado |
|---|---|
| TypeScript | PASS — 0 errors |
| Lint | PASS — 0 errors, 21 warnings |
| Tests / coverage | PASS — 83 suites, 1119 tests, 87.68% lines |
| Security tests | PASS — 11 suites, 183 tests |
| Expo install / Doctor | PASS — 19/19 checks |
| `npm audit` | PASS — 0 Critical, 0 High, 31 Moderate |
| Semgrep | PASS local, 0 findings; installed local version 1.145.0, workflow fixed at 1.188.0 |
| Gitleaks | NOT AVAILABLE locally; GitHub workflow pending |
| Manifest release | PASS — package and permission overlay validated |
| Firebase | proyecto `uttt-go`, package `mx.edu.utt.uttgo`; `google-services.json` ignorado |

## Funcionalidades incluidas

- IA / Amazon Bedrock / Nova Lite: cliente implementado; evidencia HTTP 200 según documentación consolidada, sin afirmar persistencia autorizada.
- Guardrails: mapeo 422/503 y conservación de formularios.
- Media: upload-url, PUT S3 firmado, complete y asociación únicamente de assets `Approved`.
- Buyer Inbox: listado, no leídos, marcar leído/todo leído y reconciliación.
- FCM: registro/eliminación de token e invalidación de Inbox; entrega física pendiente.
- Reviews: creación elegible, reputación pública y mis reseñas; POST 201 real pendiente.
- Session refresh: par access/refresh, rotación única y `SESSION_REPLACED`.

## Artefacto

**Estado:** BUILD SUCCESSFUL / AAB GENERATED

**Path:** `android/app/build/outputs/bundle/release/app-release.aab`
**Size:** `96,497,951` bytes
**File SHA-256:** `96A33CC678ADFCA42EFBE3E17C245F2A26FAFD5EC93F2AA27ECDD410EE20E577`
**ZIP valid:** YES
**Signing SHA-256:** `0C:45:BF:69:7C:D2:E2:E7:92:8B:75:48:0E:C2:81:CA:1A:54:D0:9F:7E:61:CA:93:FB:15:81:EA:4E:CD:88:4D`
**Upload key match:** PASS
**Manifest:** package `mx.edu.utt.uttgo`, versionName `1.2.3`, versionCode `11`; forbidden permissions absent; CAMERA and POST_NOTIFICATIONS present.
**AAB:** `android/app/build/outputs/bundle/release/app-release.aab`
**SHA-256:** pendiente
**Firma:** pendiente de validar contra la upload key oficial
**Manifest:** pendiente de `processReleaseManifest`

## Pendientes físicos

- PHYSICAL E2E: NOT VERIFIED.
- FCM physical delivery: NOT VERIFIED.
- Rekognition-specific backend trace: NOT VERIFIED.
- Product save with generated text: PENDING AUTHORIZED E2E.
