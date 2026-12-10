# Maestro E2E — UTTT-GO

CLI fijada para esta suite: **Maestro 2.13.0**.

## Alcance

- Flujos smoke independientes del backend.
- Validaciones de autenticación y recuperación sin credenciales reales.
- Navegación pública del catálogo y filtros.
- Flujos autenticados/productivos clasificados como bloqueados hasta disponer de APK, emulador compatible y ambiente QA autorizado.

Todos los flows usan `appId: mx.edu.utt.uttgo`. No contienen tokens, contraseñas ni datos personales.

## Ejecución local

```powershell
maestro test --format junit --output maestro-results.xml .maestro/flows/smoke
maestro test --format junit --output maestro-results.xml .maestro/flows
```

La documentación oficial consultada para esta automatización es:

- https://docs.maestro.dev/maestro-cli/how-to-install-maestro-cli
- https://docs.maestro.dev/maestro-flows/workspace-management/project-configuration

La suite requiere un emulador Android compatible con la versión instalada de Maestro. No usar dispositivos personales ni ambientes productivos.
