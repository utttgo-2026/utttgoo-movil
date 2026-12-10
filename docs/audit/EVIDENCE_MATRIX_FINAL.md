# Matriz final de evidencias — 2026-12-09

| ID | Área | Control | Estado anterior | Evidencia nueva | Estado final | Gap |
|---|---|---|---|---|---|---|
| E01 | Functional | Release funcional consolidado | CUMPLE | main `4cdcd11`, PR #3 según corte | CUMPLE | E2E físico |
| E02 | Quality | Jest/coverage | CUMPLE | 83 suites, 1119 tests, 87.68% | CUMPLE | — |
| E03 | Security | SecureStore/permisos/firma | CUMPLE | AAB/hash/manifest previos | CUMPLE | DAST |
| E04 | DevSecOps | SAST/secrets/dependencies | CUMPLE PARCIALMENTE | 8/8 checks según corte, SBOM nuevo | CUMPLE | Gitleaks/Actions no SHA |
| E05 | CI/CD | PR, merge y Play | CUMPLE PARCIALMENTE | PR #3, 8/8, Alpha en revisión según corte | CUMPLE PARCIALMENTE | Play review |
| E06 | Documentation | Matrices y checklist | CUMPLE | índice, matrices, release checklist | CUMPLE | — |
| E07 | AI/ML | Bedrock/Guardrails/Media | CUMPLE PARCIALMENTE | evidencia previa y matriz nueva | CUMPLE PARCIALMENTE | Rekognition trace |
| E08 | Physical/E2E | dispositivo/FCM | NO CUMPLE | matriz preparada, 33 no ejecutados | NO VERIFICADO | dispositivo autorizado |
| E09 | Observability | Vitals/Crashlytics | NO CUMPLE | Android Vitals NO DATA YET | NO CUMPLE | telemetry |
| E10 | Governance | branch protection | NO VERIFICADO | consulta no autorizada | NO VERIFICADO | owner evidence |
| E11 | Supply chain | lock/npm audit/SBOM | CUMPLE PARCIALMENTE | SBOM 69 runtime components | CUMPLE PARCIALMENTE | pinning |
