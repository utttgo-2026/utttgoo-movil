# UTTT-GO — Full Mobile Audit

## Audit scope

- Worktree: `C:\UTTTGO-qa-maestro`
- Branch: `feature/qa-maestro-e2e`
- Baseline: `21ddd64660b8bd3459af731ef166c85751c4c5b3`
- VersionName: `1.2.4`
- Package: `mx.edu.utt.uttgo`
- Audit date: 2026-12-10

Only the frontend mobile repository was reviewed. Existing worktrees were not modified.

## Architecture

```mermaid
flowchart TD
  App[Expo Router app] --> Screens[src/app screens]
  Screens --> UI[Reusable UI components]
  Screens --> Context[AuthContext / CartContext / BuyerInboxContext]
  Context --> Session[authSession]
  Session --> SecureStore[expo-secure-store]
  Session --> Services[src/services/api]
  Services --> Backend[ENVER backend over configured origin]
  Screens --> Mock[data/mock and demo services]
  Screens --> Push[expo-notifications and push services]
  Screens --> DeepLink[expo-linking recovery handler]
  Android[Android native / Gradle] --> App
  EAS[EAS profiles] --> Android
```

## Architecture findings

| Area | State | Evidence |
|---|---|---|
| Expo/React Native | PASS | `package.json`, `app.json` |
| TypeScript strict | PASS | `tsconfig.json` |
| File-based navigation | PASS | `src/app` |
| Shared UI | PASS | `src/components/ui` |
| Global state | PASS | `src/context` |
| API boundary | PASS | `src/services/api` |
| Secure session storage | PASS | `src/services/sessionStorage.ts` |
| Offline-first | WARN | No complete offline-first strategy; local journals cover selected operations |
| Production backend E2E | PENDING | Requires authorized environment |
| Native distribution | PENDING | Signing/Firebase Release unavailable |

## Screen inventory

The repository contains 41 `.tsx` route files under `src/app`: 36 user-visible route screens and 5 layout files. The inventory includes auth, buyer, private buyer, seller, privacy and not-found routes; route groups are not counted as user-visible screens.

## Conclusion

The architecture is modular and strongly typed. Main risks are environment-dependent backend behavior, incomplete physical-device validation, and partial mock/demo paths.
