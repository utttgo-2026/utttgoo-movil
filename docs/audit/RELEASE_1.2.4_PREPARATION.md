# Preparación Release Android 1.2.4

## Estado

Preparación local; no se ha generado AAB ni se ha publicado en Google Play.

## Metadatos

- Package: `mx.edu.utt.uttgo`
- VersionName: `1.2.4`
- VersionCode local: `5`
- VersionCode Play propuesto: `12`, pendiente de confirmar contra el máximo de Play Console.
- Scheme: `uttgo`
- Redirect de recuperación: `uttgo://reset-password`
- Base: merge del PR #16 (`75e8927`)

El código Play se conserva parametrizado en Gradle:

```powershell
.\gradlew.bat -p android :app:bundleRelease `
  -PuttgoPlayRelease=true `
  -PuttgoVersionCode=12
```

Este comando queda pendiente de disponibilidad confirmada de `versionCode 12`,
la configuración Firebase Release y las credenciales de la clave oficial de
carga. No se ejecutó durante esta preparación.

## Pendientes antes de distribución

- Confirmar el máximo `versionCode` utilizado en todas las pistas de Play Console.
- Verificar la firma contra el certificado de carga registrado.
- Confirmar disponibilidad local de `UTTGO_UPLOAD_*` y del keystore oficial,
  sin incorporar sus valores al repositorio.
- Confirmar `google-services.json` de Release y notificaciones push.
- Ejecutar y auditar el AAB firmado.
- Validar la aplicación Release sin Metro, incluido el enlace de recuperación
  en arranque frío.
- Obtener evidencia backend de expiración, reutilización e invalidación de
  sesiones de tokens de recuperación.
