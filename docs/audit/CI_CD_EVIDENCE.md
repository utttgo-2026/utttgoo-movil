# CI/CD Evidence — Maestro

## Workflow

`.github/workflows/maestro-e2e.yml`

The workflow is `workflow_dispatch` only. It does not receive secrets and does not run on untrusted pull requests. It:

1. Checks out the selected commit.
2. Installs Node 24 dependencies with `npm ci`.
3. Configures Java 21 and Android SDK.
4. Builds only `:app:assembleDebug`.
5. Downloads Maestro CLI 2.13.0 from the official release.
6. Verifies the pinned SHA-256.
7. Runs an API 34 emulator.
8. Installs the debug APK.
9. Executes `.maestro/flows`.
10. Uploads JUnit artifacts even on failure.

## Current state

| Item | State |
|---|---|
| Workflow created | PASS |
| Remote workflow execution | PENDING |
| APK build in this audit | NOT EXECUTED |
| Maestro execution in this audit | BLOCKED |
| TypeScript | PASS |
| Expo Doctor (`npx expo-doctor`) | PASS, 19/19 checks |
| Mobile audit | PASS, 99 checks |
| Security Jest subset | PASS, 183/183 tests |
| Full Jest CI | PASS, 85 suites / 1142 tests |
| Secrets exposed to flows | No |
| Production signing used | No |
| AAB generated | No |

The workflow must not become a required `main` check until remote stability is demonstrated.
