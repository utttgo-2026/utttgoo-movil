# Evidencia de Release — UTTT-Go 1.2.1

**Fecha:** 2026-12-08  
**Estado:** Enviado a Google Play Closed Testing (Alpha)

---

## Metadatos del release

| Campo | Valor |
|-------|-------|
| VersionName | 1.2.1 |
| VersionCode | 9 |
| Package | mx.edu.utt.uttgo |
| Artifact | AAB (Android App Bundle) |
| Build | BUILD SUCCESSFUL |
| Canal de distribución | Google Play Closed Testing (Alpha) |
| Publicación | Manual (no CD automático) |

> **Nota de vigencia:** el artefacto de Google Play Closed Testing 1.2.1 / VC9 fue generado **antes** de la integración móvil de IA posterior al release. El HEAD actual del repositorio incluye funcionalidad adicional (asistente de descripción Bedrock vía backend, flujo Media con `/{mediaAssetId}/complete` y Media real habilitada en Release) que aún **no** está en ese artefacto. Las tablas de pruebas y permisos de este documento describen el AAB publicado, no el HEAD.

---

## Firma y upload key

| Campo | Valor |
|-------|-------|
| Upload key SHA-256 | 0C:45:BF:69:7C:D2:E2:E7:92:8B:75:48:0E:C2:81:CA:1A:54:D0:9F:7E:61:CA:93:FB:15:81:EA:4E:CD:88:4D |
| Coincidencia con Google Play | MATCH verificado |
| Keystore | android/keystores/uttgo-upload.jks (no trackeada en Git) |
| Firma verificada en AAB | keytool -printcert -jarfile → SHA-256 MATCH |

---

## Permisos del release

| Permiso | Estado |
|---------|--------|
| POST_NOTIFICATIONS | PRESENT |
| CAMERA | PRESENT |
| SYSTEM_ALERT_WINDOW | ABSENT |
| READ_EXTERNAL_STORAGE | ABSENT |
| WRITE_EXTERNAL_STORAGE | ABSENT |

---

## Firebase

| Campo | Valor |
|-------|-------|
| Proyecto | uttt-go |
| Paquete | mx.edu.utt.uttgo |
| Google Services release | android/app/src/release/google-services.json (no trackeado) |
| Estado | PASS |

---

## Pruebas acreditadas

| Tipo | Resultado |
|------|-----------|
| Suites de prueba | 75/75 PASS |
| Tests individuales | 1054/1054 PASS |
| Fallidos | 0 |
| Omitidos | 0 |
| TypeScript | PASS (tsc --noEmit = 0 errores) |
| Lint | PASS (0 errores) |
| Auditoría de dependencias | 0 critical, 0 high |
| Expo Doctor | 19/19 checks activos PASS |

---

## Android SDK y Gradle

| Campo | Valor |
|-------|-------|
| Android SDK | 37 |
| Gradle preflight | BUILD SUCCESSFUL |
| Release resources | PASS |
| Release manifest | PASS |
| Config Expo ↔ Android | 0 mismatches |

---

## Notas

- El AAB no se subió automáticamente a Google Play; la publicación en Closed Testing Alpha fue manual.
- La versión 1.2.1 / vc9 es la versión estable actual; no se deben romper cambios funcionales salvo vulnerabilidades reales comprobadas.
- Los secretos de firma (keystore, contraseñas) no están trackeados en Git.
- El próximo artefacto de Play debe incrementar versionName/versionCode porque el HEAD ya contiene funcionalidad post-release (IA de descripción + cambios de Media). No se generó un AAB nuevo durante esta integración.

## Integración AI posterior (no incluida en el AAB VC9)

- `feature/mobile-ai-integration` se integró después de generar este artefacto.
- AI móvil: MOBILE IMPLEMENTED; inferencia Bedrock exitosa: NO VERIFICADA (backend respondió HTTP 503).
- Media: VERIFIED (upload-url → PUT S3 → complete → Approved); traza específica de Rekognition: NOT VERIFIED.
- Release overlay del HEAD retira además `RECORD_AUDIO`; el AAB VC9 fue construido antes de ese cambio.
- Manifest merged del HEAD: ver estado real en `docs/audit/ANDROID_PERMISSIONS.md`.