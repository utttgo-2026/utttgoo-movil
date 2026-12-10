# Auditoría de Permisos Android — UTTT-Go Release

**Package:** mx.edu.utt.uttgo  
**VersionName:** 1.2.1  
**VersionCode:** 9  
**Build:** Release (firmado con upload key oficial)

---

## Permisos del merged Release Manifest

| Permiso | Estado en Release | Justificación |
|---------|------------------|---------------|
| `android.permission.POST_NOTIFICATIONS` | PRESENT | Notificaciones de pedidos (ordenes) vía FCM/expo-notifications. Canal "orders" configurado en app.json. Necesario para alertar al comprador/vendedor de cambios en estado de pedido. |
| `android.permission.CAMERA` | PRESENT | Escaneo de QR de entrega (DeliveryScanner, componente vendedor) y captura de fotos de productos. expo-camera con `recordAudioAndroid: false`. |
| `android.permission.SYSTEM_ALERT_WINDOW` | ABSENT | Bloqueado en app.config.ts (build de producción). No se requiere superposición de ventanas. |
| `android.permission.READ_EXTERNAL_STORAGE` | ABSENT | Bloqueado en app.config.ts (build de producción). No se lee almacenamiento externo del dispositivo. |
| `android.permission.WRITE_EXTERNAL_STORAGE` | ABSENT | Bloqueado en app.config.ts (build de producción). No se escribe almacenamiento externo del dispositivo. |
| `android.permission.RECORD_AUDIO` | ABSENT | Retirado en el overlay `android/app/src/release/AndroidManifest.xml` con `tools:node="remove"`. No existe funcionalidad de audio: no hay `expo-av`/`expo-audio`, ni `recordAsync`, ni `requestMicrophonePermissions`; expo-camera usa `recordAudioAndroid: false`. Se mantiene en Debug solo por herencia del manifest base. |

---

## Configuración de permisos

### app.json (sección android)
```json
"android": {
  "package": "mx.edu.utt.uttgo",
  "permissions": ["android.permission.POST_NOTIFICATIONS"]
}
```

### app.config.ts (bloqueo en producción)
```typescript
...(production ? {
  blockedPermissions: [...new Set([...(config.android?.blockedPermissions ?? []),
    'android.permission.SYSTEM_ALERT_WINDOW',
    'android.permission.READ_EXTERNAL_STORAGE',
    'android.permission.WRITE_EXTERNAL_STORAGE'])],
} : {})
```

### Ruta del manifest release
```
android/app/src/release/AndroidManifest.xml
```

El overlay retira `SYSTEM_ALERT_WINDOW`, `READ_EXTERNAL_STORAGE`, `WRITE_EXTERNAL_STORAGE` y `RECORD_AUDIO` con `tools:node="remove"`. `CAMERA` y `POST_NOTIFICATIONS` permanecen declarados en `android/app/src/main/AndroidManifest.xml`.

---

## Vigencia de la evidencia

El AAB 1.2.1 / VC9 se generó **antes** de la integración `feature/mobile-ai-integration` y antes de retirar `RECORD_AUDIO`; la tabla siguiente describe ese artefacto publicado. Los estados de la tabla principal describen el merged manifest del HEAD (overlay actual). Ver el resultado real de la verificación del manifest en la sección de evidencia del HEAD.

---

## Verificación en AAB firmado (artefacto 1.2.1 / VC9, anterior a la integración AI)

El AAB generado (`android/app/build/outputs/bundle/release/app-release.aab`) fue validado con `keytool -printcert -jarfile` y se confirmó que los permisos ausentes no están presentes en el paquete final.

| Permiso | Verificado en AAB VC9 |
|---------|-----------------------|
| SYSTEM_ALERT_WINDOW | ABSENT |
| READ_EXTERNAL_STORAGE | ABSENT |
| WRITE_EXTERNAL_STORAGE | ABSENT |
| POST_NOTIFICATIONS | PRESENT |
| CAMERA | PRESENT |
| RECORD_AUDIO | PRESENT en el artefacto VC9 (el overlay lo retira solo desde el HEAD; no se generó AAB nuevo) |

---

## Merged Release Manifest del HEAD (post-integración AI) — VERIFIED

Verificado ejecutando `.\android\gradlew.bat -p android :app:processReleaseManifest` (BUILD SUCCESSFUL) e inspeccionando `android/app/build/intermediates/merged_manifests/release/processReleaseManifest/AndroidManifest.xml`.

| Permiso | Estado en merged Release (HEAD) |
|---------|---------------------------------|
| SYSTEM_ALERT_WINDOW | ABSENT |
| READ_EXTERNAL_STORAGE | ABSENT |
| WRITE_EXTERNAL_STORAGE | ABSENT |
| RECORD_AUDIO | ABSENT |
| CAMERA | PRESENT |
| POST_NOTIFICATIONS | PRESENT |

No se generó AAB: la verificación es del merged manifest, no de un artefacto publicado.

---

## Principio de least privilege

La aplicación sigue el principio de menor privilegio: solo solicita los permisos estrictamente necesarios para su funcionamiento (notificaciones de pedidos y cámara para QR/fotos). No solicita permisos de ubicación, contactos, calendario, teléfono, SMS, ni almacenamiento externo.