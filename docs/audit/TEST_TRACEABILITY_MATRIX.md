# Test Traceability Matrix

| ID | Module | Functionality | Source | Existing Jest | Maestro | State |
|---|---|---|---|---|---|---|
| M-001 | Startup | Splash to welcome | `src/app/index.tsx` | Yes | `smoke/startup.yaml` | NOT EXECUTED |
| M-002 | Auth | Empty/invalid login | `src/app/(auth)/login.tsx` | Yes | `auth/validation.yaml` | NOT EXECUTED |
| M-003 | Recovery | Invalid and syntactic valid email | `src/app/(auth)/forgot-password.tsx` | Yes | `recovery/validation.yaml` | NOT EXECUTED |
| M-004 | Catalog | Public available products | `src/app/buyer/available-now.tsx` | Yes | `navigation/catalog-filters.yaml` | NOT EXECUTED |
| M-005 | Auth | Real login/session persistence | `src/context/AuthContext.tsx` | Yes | Planned | BLOCKED |
| M-006 | Recovery | Real email/deep-link reset | `src/hooks/usePasswordRecoveryLink.ts` | Yes | Planned | BLOCKED |
| M-007 | Orders | Create/tracking/cancel/rate | `src/services/api/orderService.ts` | Yes | Planned | BLOCKED |
| M-008 | Push | FCM receive/tap/inbox | `src/services/push` | Yes | Planned | BLOCKED |
| M-009 | Seller | Activation/products/QR | `src/app/seller` | Yes | Planned | BLOCKED |
| M-010 | Resilience | Offline/reopen/cold start | `src/services/api/httpClient.ts` | Partial | Planned | BLOCKED |

## Existing automated baseline

- Jest suites: 85
- Jest tests: 1142
- Coverage: 80.92% statements, 78.79% branches, 77.68% functions, 86.23% lines
