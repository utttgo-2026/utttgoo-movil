# Legacy vs VC11 Reconciliation Matrix

**Legacy reference:** `legacy/pre-migration-main-20261210` (`c623acf`)  
**VC11 candidate:** `migration/mobile-1.2.3-vc11` (`e1f795a` plus snapshot)  
**Comparison mode:** static tracked-tree comparison; no physical E2E or backend
contract test was performed during this migration.

| Feature | Legacy implementation | VC11 implementation | Equivalent | VC11 newer | Legacy unique behavior | Needs future reconciliation | Decision |
|---|---|---|---|---|---|---|---|
| FCM/device registration | `devicePushRegistration`, `devicePushService`, order push navigation | Same core paths with changed implementation plus inbox events and diagnostics | Partial | Yes | No critical behavior identified statically | Yes — run physical FCM and backend contract checks | Keep VC11 |
| Account management | Account settings, deletion, reauthentication flows | Same account screens/services and security tests | Yes/changed | Yes | No critical behavior identified | No blocker; revalidate after merge | Keep VC11 |
| Notifications/Buyer Inbox | Notification API and tab, older push presentation | Notification API/tab plus `BuyerInboxContext`, read/unread/read-all and inbox presentation | Partial | Yes | Legacy presentation paths differ | Yes — validate ownership and push tap | Keep VC11 |
| Media | Media PR33 client, contracts, diagnostics and simulation | Same media flow with VC11 release hardening and Approved-only association | Partial | Yes | No critical behavior identified | Yes — verify backend moderation trace | Keep VC11 |
| Authentication/session | Auth/session implementation and diagnostics | Session refresh, auth routing and security tests; obsolete legacy Supabase/demo files absent | Partial | Yes | Legacy demo/Supabase client paths are not retained | Confirm backend contract after merge | Keep VC11 |
| Android release | Legacy Expo-oriented release workflows; no versioned native tree in `main` | Versioned Android project, release manifest hardening and VC11 configuration | No | Yes | Legacy build workflow remains in backup | Review EAS identity separately | Keep VC11 |
| Security workflows | `security.yml`, release/backend workflows and SHA-pinned actions | Semgrep, Gitleaks, CodeQL and VC11 CI | Partial | Mixed | Destination has Dependency Review and additional workflows | Separate workflow hardening PR | Keep VC11 base; evaluate legacy backup |

## Legacy-only files

The legacy tree contains demo/Supabase-era files and workflows absent from the
VC11 snapshot. Static review classifies these as obsolete or superseded by the
consolidated source tree, not as a discovered critical unique feature.

The destination-only FCM/account-management history remains preserved in the
legacy branch and tag. No implementation was copied into the VC11 tree during
this migration.

## Blocking assessment

No critical unique legacy behavior was identified by the static comparison.
This is not a substitute for physical FCM, backend contract, or Play-track
validation. Those checks remain required during human review.
