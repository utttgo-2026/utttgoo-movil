# Supply Chain Review — 2026-12-09

| Control | Resultado |
|---|---|
| `package-lock.json` versionado | PASS |
| Instalación `npm ci` | PASS |
| npm audit Critical | 0 |
| npm audit High | 0 |
| npm audit Moderate | 31 |
| SBOM | PASS — CycloneDX 1.5, 69 componentes runtime |
| SBOM artifact | `docs/audit/artifacts/uttgo-vc11-sbom-20261209.json` |
| Semgrep pin | PASS — workflow `1.188.0` |
| Gitleaks pin | PARTIAL — workflow usa `latest` |
| GitHub Actions pin | PARTIAL — tags mayores, no SHA inmutable |

## Recomendaciones P2

- Fijar Gitleaks a versión concreta.
- Fijar actions a SHA inmutable.
- Mantener SBOM por release.
- Añadir provenance/attestation cuando esté disponible.

No se modificaron workflows ni dependencias.
