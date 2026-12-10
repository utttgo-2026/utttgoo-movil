# Release Android 1.2.2 — VersionCode 10

## Estado

**BUILD SUCCESSFUL / CANDIDATO DE RELEASE VALIDADO**

## Identidad

- **Package:** `mx.edu.utt.uttgo`
- VersionName: 1.2.2
- VersionCode: 10
- **Mecanismo:** `-PuttgoPlayRelease=true -PuttgoVersionCode=10`

## Base

- **Main base:** `ccc2c7c`
- **Release branch:** `release/android-1.2.2-vc10`
- **Git SHA:** `ccc2c7c9202b42883535892e03358dd8dc170d82`

## Calidad

- **TypeScript:** PASS — 0 errors
- **Lint:** PASS — 0 errors, 21 warnings
- **Security tests:** `183/183 PASS`
- **Full tests:** `1082/1082 PASS`
- **Expo install:** PASS
- **Expo Doctor:** `19/19 PASS`
- **npm audit:** 0 Critical, 0 High, 27 Moderate
- **Gitleaks:** 0 leaks
- **Semgrep:** NOT VERIFIED LOCALLY — validated through GitHub Actions on the integration branch; pending CI verification for the release branch

## Android Release permissions

- **SYSTEM_ALERT_WINDOW:** ABSENT
- **READ_EXTERNAL_STORAGE:** ABSENT
- **WRITE_EXTERNAL_STORAGE:** ABSENT
- **RECORD_AUDIO:** ABSENT
- **CAMERA:** PRESENT
- **POST_NOTIFICATIONS:** PRESENT
- **Merged Release manifest:** VERIFIED

## Firebase

- **Project:** `uttt-go`
- **Android package:** `mx.edu.utt.uttgo`
- **google-services.json:** LOCAL / IGNORED BY GIT

## Funcionalidad incluida

- ProductDescriptionAssistant
- productDescriptionService
- generación de descripción por backend/Bedrock
- Media real
- `/api/v1/media/{mediaAssetId}/complete`
- moderación Media
- Approved enforcement
- FCM
- seguridad/auditoría final

## IA / Bedrock

- **Mobile integration:** IMPLEMENTED
- **Successful Bedrock inference:** NO VERIFICADO
- **Última evidencia conocida:** `503 AI_DESCRIPTION_UNAVAILABLE`

No se afirma que Bedrock E2E funcione sin evidencia nueva.

## Media

- **Upload:** VERIFIED
- **S3 PUT:** VERIFIED
- **Complete:** VERIFIED
- **Approved enforcement:** VERIFIED
- **Rekognition-specific trace:** NOT VERIFIED

## AAB

- **Build:** BUILD SUCCESSFUL
- **AAB:** GENERATED
- **Path:** `android/app/build/outputs/bundle/release/app-release.aab`
- **Package:** `mx.edu.utt.uttgo`
- **VersionName:** `1.2.2`
- **VersionCode:** `10`
- **Size:** `94277616` bytes
- **File SHA-256:** `AF9DE9C165D53AF945C2BB8E7962D7F19089B6487111561A94D21AA4381E9B04`
- **ZIP valid:** YES

## Firma

- **Upload key:** MATCH
- **SHA-256 esperado:** `0C:45:BF:69:7C:D2:E2:E7:92:8B:75:48:0E:C2:81:CA:1A:54:D0:9F:7E:61:CA:93:FB:15:81:EA:4E:CD:88:4D`
- **Signing SHA-256 observado:** `0C:45:BF:69:7C:D2:E2:E7:92:8B:75:48:0E:C2:81:CA:1A:54:D0:9F:7E:61:CA:93:FB:15:81:EA:4E:CD:88:4D`

No se incluyen passwords ni secretos.

## Google Play

- **Target:** Closed Testing — Alpha
- **Upload:** PENDING
- **Release anterior:** 1.2.1 / VC9

## Seguridad

Este documento no contiene `credentials.json`, passwords, keystores, key passwords, AWS secrets ni Firebase private credentials.
