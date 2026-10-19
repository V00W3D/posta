# Ola 0 — Línea base y tablero de evidencia Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use subagent-driven-development (recommended) or executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Obtener una línea base reproducible de calidad del repositorio y un backlog priorizado que permita iniciar el max-out con evidencia.

**Architecture:** La auditoría no modifica comportamiento del producto. Un script pequeño reúne métricas estáticas y artefactos ya disponibles; un informe versionado conserva resultados, limitaciones y comandos. Las verificaciones que dependan de PostgreSQL, navegador o credenciales quedan explícitamente separadas de las que corren desde una clonación limpia.

**Tech Stack:** Bun, TypeScript, scripts POSIX existentes, SvelteKit/Vite, Hono/Drizzle/PostgreSQL, documentación Markdown.

---

## Estructura de archivos

- Crear: `scripts/baseline.ts` — recolecta métricas estáticas sin red ni base de datos y emite JSON legible.
- Crear: `docs/audits/2026-10-19-ola-0-baseline.md` — tablero de resultados, método, limitaciones y backlog consolidado.
- Modificar: `package.json` — expone `quality:baseline`.
- Modificar: `README.md` y `backend/README.md` — corrige solo contradicciones que impidan repetir la auditoría (CI y E2E inexistente).

### Task 1: Definir recolector reproducible de métricas estáticas

**Files:**
- Create: `scripts/baseline.ts`
- Modify: `package.json`
- Test: ejecución manual de `bun run quality:baseline`

- [ ] **Step 1: Escribir el test de aceptación del script**

Ejecutar `bun scripts/baseline.ts` y guardar la salida. Debe fallar porque el archivo aún no existe.

Expected: error `ModuleNotFound` o equivalente y salida no cero.

- [ ] **Step 2: Crear el esqueleto de `scripts/baseline.ts`**

Crear un módulo TypeScript con imports de `node:fs` y `node:path`, y estas funciones flecha: `walkFiles`, `countLines`, `countMatches`, `readJson`, `main`. `main` debe imprimir un único JSON con `generatedAt`, `sourceFiles`, `sourceLines`, `backendTests`, `frontendFiles`, `routes`, `migrations` y `dependencies`.

- [ ] **Step 3: Implementar métricas deterministas**

`walkFiles` debe excluir `node_modules`, `.svelte-kit`, `dist`, `build`, `coverage` y `.git`. Contar archivos fuente con extensiones `.ts` y `.svelte`; líneas no vacías; archivos `backend/tests/**/*.test.ts`; rutas con el patrón `app.(get|post|patch|delete|put)(`; migraciones `backend/drizzle/*.sql`; y claves de `dependencies` + `devDependencies` de los tres `package.json`.

- [ ] **Step 4: Ejecutar el recolector y validar su contrato**

Run: `bun scripts/baseline.ts | bunx --bun jq -e '.sourceFiles > 0 and .sourceLines > 0 and .migrations > 0'`

Expected: exit 0 y JSON con todas las claves definidas.

- [ ] **Step 5: Exponer el comando y versionar**

Agregar a `package.json`:

```json
"quality:baseline": "bun scripts/baseline.ts"
```

Run: `bun run quality:baseline`

Expected: JSON válido, sin archivos generados ni cambios fuera de los dos archivos indicados.

Commit: `git add scripts/baseline.ts package.json && git commit -m "chore: agregar linea base de calidad"`

### Task 2: Ejecutar la auditoría y publicar el tablero de evidencia

**Files:**
- Create: `docs/audits/2026-10-19-ola-0-baseline.md`
- Test: comandos citados en el propio informe

- [ ] **Step 1: Ejecutar las verificaciones sin infraestructura externa**

Run, capturando fecha, código de salida y resumen:

```sh
bun run quality:baseline
bun run typecheck
bun --filter frontend lint
PUBLIC_ORIGIN=https://posta.ejemplo.com SECURITY_CONTACT=mailto:seguridad@ejemplo.com PUBLIC_TUTOR='Nombre Apellido' bun --filter frontend build
bun run quality:duplication
bun run quality:unused
bun run quality:imports
bun run docs:code
```

Expected: cada resultado se registra como `PASS`, `FAIL` o `NO VERIFICADO`; no se oculta ningún fallo.

- [ ] **Step 2: Ejecutar verificaciones que requieren servicios solo si están disponibles**

Comprobar primero `pg_isready -h 127.0.0.1 -p 5432`. Si responde, correr `bun --filter posta-backend db:migrate`, `bun --filter posta-backend db:drift` y `bun --filter posta-backend test`; si no responde, registrar la ausencia de PostgreSQL y los comandos exactos pendientes. No crear ni borrar bases fuera de las variables actuales del entorno.

- [ ] **Step 3: Escribir el tablero**

El informe debe contener: alcance, versión/commit auditado, tabla de métricas con valor y comando, resultados de calidad, limitaciones, y backlog P0/P1/P2. El backlog debe incorporar como mínimo: contradicción de `backend/README.md` con `.github/workflows/ci.yml`; instrucción `e2e:smoke` inexistente en `frontend/package.json`; verificación visual dependiente de servidores/datos; y cualquier fallo real de la ejecución.

- [ ] **Step 4: Releer y validar el informe**

Run: `rg -n 'TBD|TODO|COMPLETAR|pendiente sin|PASS.*sin evidencia' docs/audits/2026-10-19-ola-0-baseline.md`

Expected: salida vacía. Confirmar que cada `PASS` cite el comando o artefacto que lo demuestra.

- [ ] **Step 5: Versionar el tablero**

Commit: `git add docs/audits/2026-10-19-ola-0-baseline.md && git commit -m "docs: registrar linea base de calidad"`

### Task 3: Corregir documentación que bloquea la reproducción de la auditoría

**Files:**
- Modify: `README.md`
- Modify: `backend/README.md`
- Test: búsqueda de contradicciones

- [ ] **Step 1: Escribir los criterios de verificación antes de editar**

Ejecutar:

```sh
rg -n 'e2e:smoke|no hay workflow|se borró .github' README.md backend/README.md
test -f .github/workflows/ci.yml
test -z "$(node -e \"const p=require('./frontend/package.json'); process.exit(p.scripts['e2e:smoke'] ? 0 : 1)\")"
```

Expected: el último comando devuelve 1 porque el script no existe; las apariciones documentales identifican las afirmaciones a corregir.

- [ ] **Step 2: Aplicar la corrección mínima y honesta**

En `README.md`, sustituir la sección que ordena ejecutar `bun run e2e:smoke` por un recorrido manual que cite `sh scripts/barrido.sh`, sus prerrequisitos reales (backend, frontend, PostgreSQL y credenciales demo) y que no lo llame E2E automatizado. En `backend/README.md`, reemplazar la frase que afirma que `.github/` fue eliminado por la descripción de `.github/workflows/ci.yml` existente, sin prometer que la CI cubra pruebas visuales.

- [ ] **Step 3: Validar que el texto coincide con los archivos reales**

Run:

```sh
rg -n 'e2e:smoke|no hay workflow|se borró .github' README.md backend/README.md
test -f .github/workflows/ci.yml
rg -n 'scripts/barrido\.sh' README.md
```

Expected: la primera búsqueda no devuelve resultados; las dos restantes devuelven éxito.

- [ ] **Step 4: Ejecutar la puerta documental y versionar**

Run: `bun scripts/gen.ts ejemplos && git diff --check`

Expected: salida cero y solo cambios documentales esperados.

Commit: `git add README.md backend/README.md && git commit -m "docs: corregir instrucciones de verificacion"`

### Task 4: Cerrar la Ola 0 con riesgos y siguiente ola lista

**Files:**
- Modify: `docs/audits/2026-10-19-ola-0-baseline.md`
- Test: revisión cruzada contra la especificación

- [ ] **Step 1: Clasificar todos los hallazgos**

Para cada hallazgo, registrar `prioridad`, `impacto`, `evidencia`, `dependencia` y `ola destino`. Usar P0 solo para exposición activa de seguridad, pérdida/corrupción de datos o bloqueo de defensa; P1 para riesgo material o flujo roto; P2 para mejora medible sin urgencia. No inventar métricas ni marcar una capacidad futura como existente.

- [ ] **Step 2: Definir la puerta de entrada a la Ola 1**

Agregar al informe una lista verificable: línea base versionada; contradicciones reproductibles corregidas; resultado de CI local registrado; estado de PostgreSQL declarado; y lista de evidencias académicas faltantes. Esta lista debe vincular cada elemento con `docs/specs/2026-10-19-max-out-design.md`.

- [ ] **Step 3: Validar consistencia final**

Run:

```sh
git diff --check
rg -n 'TODO|TBD|por definir|se verá' docs/audits/2026-10-19-ola-0-baseline.md
bun run quality:baseline > /tmp/posta-baseline-final.json
bunx --bun jq -e 'has("generatedAt") and has("dependencies")' /tmp/posta-baseline-final.json
```

Expected: salida cero; la búsqueda no produce resultados; el JSON contiene las claves requeridas.

- [ ] **Step 4: Versionar y dejar evidencia de cierre**

Commit: `git add docs/audits/2026-10-19-ola-0-baseline.md && git commit -m "docs: cerrar auditoria de linea base"`

## Revisión del plan

- Cobertura de especificación: la Ola 0 queda cubierta por Tasks 1–4; las olas 1–6 se mantienen fuera de este plan para que cada una tenga alcance, pruebas y aprobaciones propias.
- Dependencias: Task 2 depende del comando de Task 1; Task 3 usa el inventario de Task 2; Task 4 consolida sus resultados.
- Límites: no añade dependencias, no llama servicios externos y no altera datos persistidos.
