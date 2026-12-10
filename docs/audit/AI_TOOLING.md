# Tooling de IA — UTTT-Go Móvil

**Fecha:** 2026-12-09

## Corte post-integración

- IA generativa móvil: implementada mediante backend Amazon Bedrock/Nova Lite.
- Guardrails textuales: consumidos por contrato; el cliente no incluye SDK ni credenciales AWS.
- Machine Learning local: NOT FOUND.
- OpenCode Agents, Skills y MCP no son componentes del producto móvil.

## SAST y DevSecOps

| Herramienta | Estado | Evidencia |
|-------------|--------|-----------|
| Semgrep | CONFIGURED / local 0 blocking findings | `.github/workflows/semgrep.yml`, versión fija `1.188.0`, reglas `p/javascript`, `p/typescript`, `p/react`, opción `--error` |
| CodeQL | NOT AVAILABLE — PLATFORM / PLAN LIMITATION | `.github/workflows/codeql.yml` manual-only; SARIF histórico rechazado porque GitHub Code Security está deshabilitado |
| Gitleaks | CONFIGURED / local 0 leaks | `.github/workflows/gitleaks.yml` |
| Dependency Review | NOT AVAILABLE | Requiere GitHub Code Security |
| DAST | NOT IMPLEMENTED | No hay MobSF/MASTG/testing dinámico |

---

## Agentes configurados

| Elemento | Configurado | Usado | Evidencia |
|----------|-------------|-------|-----------|
| OpenCode Agents | NO | NO | No existe directorio .opencode/agents/ en el repositorio |
| OpenCode Skills | NO | NO | No existe directorio .opencode/skills/ en el repositorio |

**Nota:** AGENTS.md existe en la raíz del repositorio como guía de instrucciones para desarrolladores humanos que trabajan con agentes de IA (OpenCode). No es un agente configurado ni automatizado.

---

## Skills configuradas

| Skill | Estado | Evidencia |
|-------|--------|-----------|
| OpenCode skill | NO CONFIGURADO | No existe .opencode/skills/ |
| Reporte de bugs skill | NO CONFIGURADO | No existe .opencode/skills/ |

---

## Memoria del proyecto

| Archivo | Estado | Descripción |
|---------|--------|-------------|
| memoria.md | EXISTE | Documenta decisiones arquitectónicas del proyecto |
| SDD_CHANGELOG.md | EXISTE | Historial de cambios SDD (etapas 1-5) |
| AGENTS.md | EXISTE | Guía operativa para agentes/desarrolladores |

---

## MCP (Model Context Protocol)

| Elemento | Estado | Evidencia |
|----------|--------|-----------|
| Servidor MCP | NO CONFIGURADO | No hay configuración de MCP en el repositorio |
| Recursos MCP | NO CONFIGURADO | No hay URIs MCP ni plantillas |
| Templates MCP | NO CONFIGURADO | No hay templates de recursos |

**MCP = NOT CONFIGURED**

---

## CONSTRUIDO vs UTILIZADO

- **AGENTS.md está CONFIGURADO** (existe como archivo de guía).
- **No hay evidencia de que haya sido UTILIZADO** por un agente automatizado en este repositorio.
- No hay registros de ejecución de agentes, ni sesiones de OpenCode persistidas en el repo.

---

## Evidencia para el profesor

```
Comandos de verificación:
ls .opencode/agents/ 2>$null → NO EXISTE
ls .opencode/skills/ 2>$null → NO EXISTE
cat memoria.md → EXISTE (decisiones arquitectónicas)
cat AGENTS.md → EXISTE (guía para desarrolladores humanos)
ls .opencode/ 2>$null → NO EXISTE (directorio)
MCP = NOT CONFIGURED
```
