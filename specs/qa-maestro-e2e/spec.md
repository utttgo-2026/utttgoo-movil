# Especificación QA — Maestro E2E

## Alcance

Automatizar smoke, validaciones de autenticación/recuperación y navegación pública del frontend Android. Las operaciones que requieren backend, cuentas o datos persistentes se clasifican como bloqueadas hasta disponer de un ambiente QA autorizado.

## Requisitos funcionales

- La aplicación debe arrancar con `mx.edu.utt.uttgo`.
- El usuario debe poder llegar a bienvenida, login, recuperación y catálogo público.
- Los formularios deben rechazar entradas inválidas sin enviar credenciales.
- Los flows deben poder ejecutarse con estado limpio.

## Requisitos no funcionales

- Maestro CLI fijado en 2.13.0.
- Sin secretos en YAML, capturas o logs.
- Ejecución en emulador Android dedicado.
- No uso de producción, cuentas reales ni operaciones destructivas.

## Casos de uso

| ID | Caso | Tipo | Estado esperado |
|---|---|---|---|
| M-001 | Arranque y catálogo público | Smoke | Automatizado |
| M-002 | Login con campos inválidos | Validación | Automatizado |
| M-003 | Solicitud de recuperación con correo sintético | Validación | Automatizado sin cuenta real |
| M-004 | Navegación a filtros | Navegación | Automatizado |
| M-005 | Login real y persistencia | Backend autorizado | Bloqueado |
| M-006 | Reset con enlace real | Cuenta/buzón QA | Bloqueado |
| M-007 | Pedido, push, QR y review | Backend/dispositivo | Bloqueado |

## Criterios de aceptación

- Ningún flow automatizado usa tokens o credenciales reales.
- Los flows smoke y de validación son reproducibles en un APK debug.
- CI ejecuta los flows mediante `workflow_dispatch` y conserva reportes.
- Un fallo de Maestro no se convierte en PASS ni se oculta.

## Riesgos y dependencias

- La versión instalada de Maestro soporta oficialmente API 29–34; el AVD local disponible es API 37.
- Falta un APK debug autocontenido en este corte.
- Firebase Debug, URL de API y ambiente QA no están disponibles.
- Las pruebas físicas de FCM, cámara y deep link quedan fuera de la ejecución local actual.
