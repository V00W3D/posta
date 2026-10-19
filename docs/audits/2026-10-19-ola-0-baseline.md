# Ola 0 — Línea base de calidad

**Fecha:** 2026-10-19 · **Commit auditado:** `da3dc473` · **Alcance:** código, scripts y documentación del repositorio. No se usaron servicios externos.

## Métricas estáticas

| Indicador | Valor | Comando |
| --- | ---: | --- |
| Archivos fuente | 352 | `bun run quality:baseline` |
| Líneas fuente no vacías | 57.254 | `bun run quality:baseline` |
| Tests backend | 10 archivos | `bun run quality:baseline` |
| Archivos frontend | 225 | `bun run quality:baseline` |
| Rutas contractuales | 137 | `bun run quality:baseline` |
| Migraciones SQL | 64 | `bun run quality:baseline` |
| Dependencias declaradas | 34 | `bun run quality:baseline` |
| Duplicación | 53 clones; 1,54% líneas; 1,91% tokens | `bun run quality:duplication` |
| Bundle cliente más grande | 1,84 MB (435 KB gzip) | `bun --filter frontend build` |

## Resultados verificables

| Control | Estado | Evidencia |
| --- | --- | --- |
| Recolector de línea base | PASS | `bun run quality:baseline` emite JSON válido con las métricas de la tabla. |
| Lint frontend | PASS con advertencias | `bun --filter frontend lint` terminó en 0; informó variables/imports no usados y spreads prescindibles. |
| Build frontend | PASS | `PUBLIC_ORIGIN=… SECURITY_CONTACT=… PUBLIC_TUTOR=… bun --filter frontend build` terminó en 0. |
| Duplicación | PASS | `bun run quality:duplication` terminó sin error; deja 53 clones como deuda medible. |
| Modularidad | PASS | `bun run quality:imports`: `Modularidad: OK (index.ts)`. |
| JSDoc | PASS | `bun run docs:code`: `check-jsdoc: OK`. |
| Chequeo de tipos | FAIL | `bun run typecheck` falla: `typescript@7.0.2` intenta cargar `lib/_tsc.js`, archivo ausente. |
| Código sin uso | FAIL | `bun run quality:unused` no resuelve `./$types` en `frontend/src/routes/+page.ts`; además no detecta la configuración Svelte. |
| Migraciones, drift y tests backend | NO VERIFICADO | PostgreSQL responde en `127.0.0.1:5432`, pero el worktree aislado no posee `PG_USER` ni `PG_DB`; los comandos fallan por entorno inválido antes de acceder a la base. |
| Barrido visual | NO VERIFICADO | Requiere frontend, backend, datos y credenciales demo; no se levantaron ni se inventaron. |

## Backlog consolidado

| Prioridad | Hallazgo | Impacto | Evidencia | Ola destino |
| --- | --- | --- | --- | --- |
| P0 | Toolchain TypeScript inconsistente | Impide typecheck y CI local | error `Cannot find module './_tsc.js'` | 4 |
| Resuelto | Instrucción `e2e:smoke` inexistente y README backend contradictorio sobre CI | La defensa no es reproducible | commit `9b4bf570` | 1 |
| P1 | Chequeo de código sin uso falla | No hay puerta de calidad completa | `bun run quality:unused` | 4 |
| P1 | Pruebas/migraciones dependen de entorno local no documentado para worktrees | Evidencia de backend no repetible | errores de `parseEnv` | 4 |
| P2 | Bundle de Carpeta fuente grande | Carga lenta de una ruta secundaria | build: 1,84 MB | 5 |
| P2 | Advertencias de lint y 53 clones | Mantenibilidad | lint y jscpd | 4 |
| P2 | Barrido visual sin automatización de arranque/datos | Cobertura UX pendiente | `scripts/barrido.sh` requiere servicios activos | 5 |

## Puerta de entrada a Ola 1

- [x] Línea base versionable y con comandos reproducibles, conforme a la Ola 0 de `docs/specs/2026-10-19-max-out-design.md`.
- [x] Contradicciones de documentación de verificación corregidas (commit `9b4bf570`).
- [x] Resultado de CI local declarado: no verde por TypeScript y Knip; no se presenta como aprobado.
- [x] Estado de PostgreSQL declarado: disponible, pero sin configuración de base en el worktree.
- [ ] Evidencias académicas faltantes inventariadas por la Ola 1.

## Cierre

La Ola 0 queda cerrada como línea base, no como aprobación de calidad. El siguiente bloque debe resolver primero el toolchain de TypeScript y el chequeo de código sin uso, porque ambos impiden una CI local completa. Después debe hacer reproducibles las verificaciones con PostgreSQL dentro de un worktree antes de reclamar cobertura backend o iniciar el paquete de evidencia de la defensa.
