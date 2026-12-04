# Creador de documentos (pieza 1) — plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: executing-plans. Pasos con
> checkbox (`- [ ]`). Verificación: gates estáticos + browser-agent
> (prohibidas las suites de tests por AGENTS.md global).

**Goal:** Las postas se crean, guardan y muestran como documentos por bloques.

**Architecture:** Columna `doc` JSONB + `doc_version` en posts. Contrato
valibot `DocBlock` (12 tipos + 2 reservados). Editor in-situ con iconos mudos.
Render de bloques en feed. Laya lee texto plano extraído. Sin legacy: se
resetea el seed, mueren title/body/photos y el formulario viejo.

**Tech Stack:** Postgres + Drizzle, Hono + valibot, Svelte 5 runes.

---

## Mapa de archivos

- Crear: `backend/src/db/migrations/0042_doc_posts.sql`
- Crear: `backend/src/contracts/doc.ts` (DocBlock, extracción a texto)
- Modificar: `backend/src/schema.ts` (posts: doc + doc_version, fuera legacy)
- Modificar: `backend/src/api/modules/posts/post-write.ts` (crear/editar doc)
- Modificar: `backend/src/api/modules/posts/inicio-query.ts` (leer doc)
- Modificar: `backend/src/api/modules/posts/juicio.ts` (texto desde doc)
- Crear: `frontend/src/lib/domain/doc.ts` (tipos + extracción)
- Crear: `frontend/src/lib/features/posts/DocEditor.svelte` (editor)
- Crear: `frontend/src/lib/features/posts/DocRender.svelte` (render feed)
- Modificar: `frontend/src/lib/features/posts/PostNote.svelte` (usa DocRender)
- Borrar: `PostForm*.svelte`, `PostEditorPage.svelte`, validación vieja
- Modificar: `reglas/reglas-api-rest.md:230` (gana el global: sin ventana legacy)

## Tareas

### Task 1: DB + seed reset
- [ ] Migration 0042: posts con `doc` JSONB + `doc_version`; fuera
      title/body/photos y columnas del formulario viejo.
- [ ] Seed reseteado. `db:migrate` verde.

### Task 2: backend doc
- [ ] `contracts/doc.ts`: DocBlock valibot + `extractText(doc)`.
- [ ] post-write: crear/editar validan doc, exigen ≥1 bloque con contenido.
- [ ] feed-query: devuelve doc. juicio.ts extrae texto del doc.
- [ ] `bunx tsc --noEmit` exit 0.

### Task 3: editor + render
- [ ] `domain/doc.ts`: tipos espejo del contrato.
- [ ] `DocEditor.svelte`: bloques en su lugar, toolbar en selección,
      tira de iconos mudos, vista previa, borrador.
- [ ] `DocRender.svelte`: 12 tipos en feed. PostNote lo usa.
- [ ] Borrar formulario viejo. `svelte-check` 0 errores.

### Task 4: cierre
- [ ] regla 230 corregida. `ci-paralelo.sh` VERDE.
- [ ] Browser-agent: crear doc con 6 bloques, verlo en feed, votar,
      DM sin ubicación. Capturas leídas.
- [ ] Commit + push (CI verde).
