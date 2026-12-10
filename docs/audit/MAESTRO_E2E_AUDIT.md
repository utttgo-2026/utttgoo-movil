# UTTT-GO — Maestro E2E Audit

## Tooling evidence

- Maestro CLI: `2.13.0`
- Official source: `mobile-dev-inc/Maestro` GitHub release `cli-2.13.0`
- SHA-256 verified before installation:
  `ccc536679ed35e3a84b7e9e5c364f2371204c291fb331fec8c00e3e496dda5ff`
- Java: OpenJDK 21
- ADB: installed in the Android SDK; not exposed on the current PowerShell PATH
- Local AVD: `Medium_Phone_API_37.0`
- Physical device: detected but intentionally not used

Maestro documentation currently recommends Android API 29–34 for CLI execution. The available local AVD is API 37, so local execution is **BLOCKED** until a compatible dedicated AVD is available.

## Implemented flows

| Flow | Scope | Backend | State |
|---|---|---|---|
| `smoke/startup.yaml` | Launch and public catalog | No | Implemented, not executed |
| `auth/validation.yaml` | Login validation | No | Implemented, not executed |
| `recovery/validation.yaml` | Recovery validation with synthetic email | No real account | Implemented, not executed |
| `navigation/catalog-filters.yaml` | Public catalog and filters | No | Implemented, not executed |

## Blocked scenarios

- Real login and session persistence: QA account required.
- Recovery email and reset: authorized mailbox and backend QA required.
- Orders, push, QR, reviews, seller flows: backend/device test data required.
- Cold-start deep link: compatible APK and authorized recovery token required.

No Maestro PASS is claimed until a compatible emulator executes the flows. The local test run was not attempted because only API 37 is available and the connected physical device is out of scope.
