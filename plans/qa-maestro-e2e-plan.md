# Plan QA Maestro E2E

1. Crear un Worktree limpio desde `origin/main`.
2. Auditar rutas, accesibilidad y configuración Android.
3. Instalar Maestro CLI oficial 2.13.0 y verificar checksum.
4. Crear flows independientes del backend.
5. Crear workflow `workflow_dispatch` sin secretos para forks.
6. Compilar APK debug únicamente cuando la configuración local/CI lo permita.
7. Ejecutar Maestro en emulador compatible.
8. Publicar JUnit y evidencias sanitizadas como artifacts.
9. Ejecutar gates unitarios y de seguridad secuencialmente.
10. Documentar bloqueos sin reportar PASS ficticio.

No se modifican dependencias, VersionName, VersionCode, EAS, firma oficial, backend o Google Play.
