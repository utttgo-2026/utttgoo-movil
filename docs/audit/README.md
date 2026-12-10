# Índice de Auditoría — UTTT-Go Móvil

Este directorio contiene la evidencia de auditoría del repositorio `mx.edu.utt.uttgo`. El corte vigente es la versión 1.2.3 / VC11; el documento del 2026-12-08 se conserva como corte histórico.

## Documentos disponibles

| Documento | Descripción | Estado |
|-----------|-------------|--------|
| [AUDITORIA_MOVIL_FINAL_2026-12-08.md](./AUDITORIA_MOVIL_FINAL_2026-12-08.md) | Auditoría final móvil con tabla de preguntas, respuestas, evidencias y comandos | CUMPLE |
| [AUDITORIA_MOVIL_FINAL_2026-12-09.md](./AUDITORIA_MOVIL_FINAL_2026-12-09.md) | Auditoría post-integración y respuestas académicas | VIGENTE / PRE-BUILD |
| [AUDITORIA_MOVIL_FINAL_2026-12-09_HARDENED.md](./AUDITORIA_MOVIL_FINAL_2026-12-09_HARDENED.md) | Auditoría endurecida de evidencias sin cambios funcionales | VIGENTE / 81.7% ampliado |
| [EVIDENCE_HARDENING_2026-12-09.md](./EVIDENCE_HARDENING_2026-12-09.md) | Índice de evidencias DAST, física, governance y supply chain | CUMPLE PARCIALMENTE |
| [EVIDENCE_MATRIX_FINAL.md](./EVIDENCE_MATRIX_FINAL.md) | Matriz de control y evidencia final | CUMPLE PARCIALMENTE |
| [RELEASE_CHECKLIST_1.2.3.md](./RELEASE_CHECKLIST_1.2.3.md) | Checklist de release VC11 | CUMPLE PARCIALMENTE |
| [OWASP_MASVS_MATRIX.md](./OWASP_MASVS_MATRIX.md) | Matriz de controles MASVS por grupo, incluyendo AI/MEDIA | CUMPLE PARCIALMENTE |
| [THREAT_MODEL.md](./THREAT_MODEL.md) | Modelo de amenazas con activos, amenazas, controles y riesgo residual | CUMPLE PARCIALMENTE |
| [ANDROID_PERMISSIONS.md](./ANDROID_PERMISSIONS.md) | Auditoría de permisos del merged Release manifest | CUMPLE |
| [RELEASE_1.2.1.md](./RELEASE_1.2.1.md) | Evidencia de release: versión, versionCode, firma, upload key | CUMPLE |
| [TEST_EVIDENCE.md](./TEST_EVIDENCE.md) | Evidencia de pruebas: suites, tests, tipos, cobertura | CUMPLE |
| [TRACEABILITY_MATRIX.md](./TRACEABILITY_MATRIX.md) | Matriz de trazabilidad feature → componente → servicio → test → seguridad | CUMPLE PARCIALMENTE |
| [GOOD_PRACTICES.md](./GOOD_PRACTICES.md) | Buenas prácticas de código y seguridad implementadas | CUMPLE |
| [AI_TOOLING.md](./AI_TOOLING.md) | Agentes, Skills, memoria, MCP configurados | CUMPLE |
| [ARCHITECTURE.md](../ARCHITECTURE.md) | Documentación de arquitectura real del proyecto | CUMPLE |
| [SECURITY.md](../SECURITY.md) | Política de seguridad del repositorio | CUMPLE |

## Comandos de verificación reproducible

Desde la raíz del repositorio (`C:\utttgo-entrega`):

```powershell
# TypeScript strict check
npm.cmd run typecheck

# Semgrep SAST bloqueante (versión 1.188.0)
semgrep --config p/javascript --config p/typescript --config p/react --error --metrics off src scripts

# Lint (0 errores esperados, solo warnings de estilo)
npm.cmd run lint

# Auditoría de dependencias (solo moderate permitidos)
npm.cmd audit --audit-level=high

# Tests completos (conteo real del corte vigente)
npm.cmd run test:ci -- --runInBand

# Expo Doctor
npx.cmd expo-doctor@latest

# Expo install check
npx.cmd expo install --check

# Script de auditoría móvil reproducible
npm.cmd run audit:mobile

# Comando único de auditoría final
npm.cmd run audit:final

# Git: verificar que no hay secretos trackeados
git status --short
git ls-files

# Git: verificar que no hay espacios en blanco al final de línea
git diff --check
```

## Estado de evidencias

| Tipo de evidencia | Local | Depende de backend/dispositivo |
|-------------------|-------|-------------------------------|
| Código fuente | ✅ Sí | — |
| Workflows CI | ✅ Sí | — |
| Workflow Semgrep (SAST) | ✅ Configurado | 0 hallazgos bloqueantes local; GitHub pendiente |
| Workflow CodeQL (referencia manual) | ⚠️ Limitado | NOT AVAILABLE — GitHub Code Security no habilitado |
| Workflow Gitleaks (secret scanning) | ✅ Configurado | 0 leaks local; GitHub pendiente para nuevo SHA |
| Tests Jest | ✅ Sí | — |
| Tests de seguridad (test:security) | ✅ Configurado | Ejecutado localmente |
| Documentación | ✅ Sí | — |
| AAB firmado | ⚠️ Artefacto local | Google Play Console |
| Upload key SHA-256 | ⚠️ Verificada localmente | Google Play Console |
| Pruebas en dispositivo físico | ❌ No | Dispositivo Android físico |
| DAST móvil | ❌ No implementado | Herramientas externas |
| Dependency Review | ❌ NO AVAILABLE | Requiere GitHub Code Security |

## Convenciones de estado

- **CUMPLE**: Implementado y verificable con código/comandos del repositorio.
- **CUMPLE PARCIALMENTE**: Implementado parcialmente; gaps documentados.
- **CONFIGURED**: Workflow/script presente y válido localmente; ejecución en GitHub aún no verificada.
- **EXECUTION VERIFIED**: Workflow ejecutado en GitHub Actions con resultado exitoso (evidencia requerida).
- **NO CUMPLE**: No implementado.
- **NO VERIFICADO**: No se pudo verificar con evidencia del repositorio.
- **NO APLICA**: No aplica a este proyecto.
- **NO AVAILABLE**: No disponible por límites del plan de GitHub (ej. Dependency Review).

## Advertencias importantes

- No se afirma "100% seguro", "nivel bancario" ni porcentajes de seguridad sin metodología explícita.
- No se inventan pentests, DAST, ML, IA o controles que no existan en el código.
- CodeQL + Gitleaks + Jest + npm audit != DAST móvil.
- Los secretos (keystore, google-services.json, .env) no están trackeados en Git.
- El despliegue a Google Play Closed Testing es manual; no existe CD automático.
- Semgrep es el gate SAST bloqueante y no depende de Code Security.
- CodeQL no se cuenta como PASS: queda manual/referencia por limitación de GitHub Code Security.
- Gitleaks está CONFIGURED; su ejecución en GitHub para el nuevo SHA queda pendiente.
