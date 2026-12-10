# Evidence Hardening — UTTT-Go Móvil

**Fecha:** 2026-12-09  
**Rama:** `audit/evidence-hardening-20261209`  
**Main SHA:** `4cdcd11`  
**Release:** `1.2.3 / VC11`  
**Package:** `mx.edu.utt.uttgo`

## Baseline congelado

- Cobertura global anterior: **85.9%**
- Auditor interno: **98/98 PASS**
- PR #3: mergeado a `main` según evidencia del corte entregada por el mantenedor.
- Checks GitHub: 8/8 PASS según evidencia del corte.
- Google Play Closed Testing Alpha: en revisión según evidencia del corte.

## Resultado de esta iteración

No se modificó código funcional. Se generaron evidencias documentales y un SBOM temporal desde `package-lock.json`.

| Área | Resultado |
|---|---|
| AAB/hash VC11 | VERIFICADO |
| MobSF/DAST | NO EJECUTADO — Docker y CLI no disponibles; no existe APK compatible adicional |
| Pruebas físicas | NO EJECUTADAS — sin dispositivo/cuenta autorizada en este corte |
| FCM físico | NO VERIFICADO |
| Media Approved | VERIFICADO por evidencia previa |
| Traza específica Rekognition | NO VERIFICADA |
| Android Vitals | NO DATA YET |
| Protección de ramas GitHub | NO VERIFICADA por permisos/API |
| OpenCode usado para auditoría | VERIFICADO en esta sesión |
| SBOM | GENERADO, CycloneDX 1.5, 69 componentes runtime |

## Decisión de cobertura

La cobertura comparable mejora solo por evidencia de release, merge/checks y documentación. Al ampliar el perímetro con DAST, evidencia física, observabilidad, governance y supply chain, el porcentaje global expandido no alcanza 92–94%; no se infla.
