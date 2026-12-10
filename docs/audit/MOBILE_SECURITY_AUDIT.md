# UTTT-GO — Mobile Security Audit

## Results

| Control | State | Evidence |
|---|---|---|
| JWT in SecureStore | PASS | `src/services/sessionStorage.ts` |
| Password persistence | PASS | Auth/session tests |
| HTTPS validation | PASS partial | `src/services/api/config.ts` |
| Recovery link validation | PASS code | `src/services/passwordRecovery.ts` |
| Android restricted permissions | PASS static | `app.config.ts`, Release manifest |
| Secret files tracked | PASS | Git audit |
| Semgrep | PASS partial | 0 findings; local rule timeout on `authSession.ts` |
| Gitleaks | PENDING local / PASS CI history | CLI unavailable locally |
| CodeQL | NOT EXECUTED | Manual-only workflow/platform limitation |
| Dependency audit | WARN | 31 moderate, 0 high, 0 critical |
| DAST/MobSF | NOT EXECUTED | Not configured |
| Physical security flows | NOT EXECUTED | No authorized QA device/session |

## Findings

- **Medium:** dependency audit has 31 moderate advisories; remediation requires dependency review and is outside this change.
- **Medium:** backend token expiry, reuse prevention and session invalidation require authorized evidence.
- **Medium:** deep-link cold-start behavior is covered by unit tests but not by a Release/device execution.
- **Low:** 21 historical ESLint warnings remain.

No complete OWASP MASVS compliance claim is made.
