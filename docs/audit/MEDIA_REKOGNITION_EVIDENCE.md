# Evidencia Media / Rekognition — VC11

**Fecha:** 2026-12-09  
**Media moderation state observed:** VERIFIED — `Approved` observado en evidencia Android previa.  
**Rekognition-specific invocation trace:** NOT VERIFIED.

## Flujo

`POST /api/v1/media/upload-url` → `PUT` S3 firmado → `POST /api/v1/media/{mediaAssetId}/complete` → `GET /api/v1/media/{mediaAssetId}`.

La evidencia previa acredita estados HTTP de subida/completado y `Approved`, pero no conserva una traza backend que vincule el `mediaAssetId` (redactado), timestamp y decisión con una invocación concreta de Rekognition.

No se registran signed URLs completas, JWT, PII ni tokens.
