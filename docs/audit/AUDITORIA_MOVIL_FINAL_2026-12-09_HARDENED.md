# Auditoría móvil final endurecida — UTTT-Go

**Fecha:** 2026-12-09  
**Release:** 1.2.3 / VC11  
**Package:** `mx.edu.utt.uttgo`  
**Main SHA:** `4cdcd11`  
**Baseline global:** 85.9%  
**Auditor interno:** 98/98 PASS

## Resumen de las 34 preguntas

Se conserva la clasificación conceptual del corte académico:

| Estado | Cantidad |
|---|---:|
| CUMPLE | 7 |
| CUMPLE PARCIALMENTE | 9 |
| NO CUMPLE | 1 |
| NO VERIFICADO | 6 |
| NO APLICA | 11 |
| **Total** | **34** |

Las preguntas de EC2, Redis backend, base de datos, índices, Load Balancer, Terraform, JWT Redis server, arquitectura backend y CDN server-side permanecen **NO APLICA — MOBILE CLIENT**.

## Evidencia nueva

- AAB VC11 hash coincide: `96A33CC678ADFCA42EFBE3E17C245F2A26FAFD5EC93F2AA27ECDD410EE20E577`.
- PR #3 mergeado, 8/8 checks y Play Alpha en revisión: evidencia entregada por el mantenedor.
- MobSF/DAST: **NOT EXECUTED**.
- Physical E2E: **NOT EXECUTED**, 33 casos planificados.
- FCM físico: **NOT VERIFIED**.
- Media `Approved`: **VERIFIED** en evidencia previa; traza Rekognition: **NOT VERIFIED**.
- Android Vitals: **NO DATA YET**.
- OpenCode usado para integración/auditoría: **VERIFIED**; Agents/Skills/MCP versionados: no.
- SBOM CycloneDX 1.5: **VERIFIED**, 69 componentes runtime.
- Governance GitHub: **NOT VERIFIED** por falta de autorización API.

## Recalculo ampliado

| Área | Puntos | Denominador | Porcentaje |
|---|---:|---:|---:|
| Funcionalidad móvil | 19.5 | 20 | 97.5% |
| Calidad y pruebas | 13 | 14 | 92.9% |
| Seguridad / DevSecOps | 15 | 18 | 83.3% |
| CI/CD y release | 11 | 12 | 91.7% |
| Documentación / trazabilidad | 13 | 13 | 100.0% |
| IA / ML / moderación | 10.5 | 12 | 87.5% |
| Evidencia física / E2E | 4 | 10 | 40.0% |
| Observabilidad | 1 | 4 | 25.0% |
| Governance Git | 2 | 5 | 40.0% |
| Supply chain | 5 | 7 | 71.4% |
| **GLOBAL ampliado** | **94** | **115** | **81.7%** |

La cobertura comparable con el perímetro anterior es **86.9% (86/99)**; mejora aproximadamente **+1.0 punto** por evidencia de release, merge/checks y documentación. El global ampliado baja a 81.7% porque incorpora DAST, físico, observabilidad, governance y supply-chain como controles explícitos no acreditados completamente. Esto no es una regresión funcional.

Este porcentaje representa cobertura de controles/evidencias auditadas y **NO un porcentaje absoluto de seguridad**.

## P0 / P1 / P2

- **P0:** ninguno.
- **P1:** MobSF/DAST, Physical E2E, FCM físico, traza Rekognition, Android Vitals, reviews E2E, observabilidad.
- **P2:** SBOM continuo, pinning Gitleaks/Actions, 21 warnings lint, 31 Moderate.

## Decisión

**NO SE ACREDITA 92–94%.** La evidencia comparable llega a 86.9%; el perímetro ampliado alcanza 81.7%.
