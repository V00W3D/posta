# Consolidación (contrato de ingeniería)

> Rama `consolidacion-contrato`. Línea base: CI estático VERDE (2026-10-08).
> Estado: 1=cliente tipado ☑ · 2=enums+reacciones ☑ · 3=alias ☑ · 4=barriles ☑
> 5=schema ☑ · 6=reloj ☑ · 7=vocabulario ☑ · 8=logs ☑ · 9=emojis lazy ☑ · 10=este registro ☑

## Decisiones

- D1: Sin suites de tests (regla del proyecto). Sustituto verificable:
  `gen-contracts --check` + `db:drift` + greps + typecheck + browser-agent.
- D2: Alias → redirect 308 al canónico, no `paths[]`: el contrato declara
  UN path (su forma no admite varios) y el redirect conserva compatibilidad.
- D3: Cliente frontend generado solo con path+method+query; los schemas de
  validación ya viajan por gen-contracts. No se duplica `O` (el backend
  mismo solo la "documenta hoy, valida mañana").
- D4: Schema por dominio con imports directos entre archivos (sin barril
  `schema.ts` que re-exporte todo: sería residuo §2.11). Los imports se
  reescriben por codemod.
- D5: `nowMs()/nowDate()` viven en `backend/src/time.ts`; la DB sigue poniendo sus
  propios `defaultNow()` (el reloj inyectable es para lógica, no para DDL).
- D6: Log estructurado mínimo: `log(evento, campos)` a stdout en JSON;
  nunca cuerpos, tokens ni PII. Atado a request-id cuando exista.

## Ronda 2 (auditoría agnóstica, 10 ítems)

- I1 idempotencia default-on ☑ (mount envuelve escrituras; login/logout opt-out; http auto-key).
- I2 settings+currencies codegen ☑ (`contracts/settings.ts`, `contracts/currencies.ts`).
- I3 visibilidad única ☑ (`POST_VISIBILITY_LEVELS` en `contracts/post.ts`; 9 niveles, fix silencioso a publica).
- I4 suite invariantes ☑ (`backend/tests/`, 12 tests, `bun test` en CI; cita fantasma corregida).
- I5 X-Request-Id ponta a ponta ☑ (http genera uno por pedido, retries comparten).
- I6 precio único ☑ (`priceIssue` en esquemas + espejo; validarVenta deriva).
- I7 DX ☑ (`dev:reset-password`, CORS dev acepta vite 5173 sin override).
- I8 baseline vocabulario: freeze exacto verificado ☑ (1742 entradas = violaciones vivas,
  vía `--write-baseline`; poda ingenua revertida: el matcher es insensible a caso y
  parte identificadores). Política de triage: NO se renombra vocabulario wire
  (columnas DB, campos API, ej. `titulo`, `foto`, `destinatario`, `cerrar_sesiones`),
  ni copia visible al mortal, ni comentarios (la doctrina los pide en español).
  Solo identificadores internos puros (`cargarFeed` → `loadFeed`) en pasadas puntuales.
- I9 COUNT-antes-de-cursor ☑ medido, NO se migra (ver nota).
- I10 residuos raíz + knip ☑ (`AGENTS.md.deprecated` ×2 eliminados: sin referencias
  y sin AGENTS.md vivo; `scripts/nombres-prohibidos.md` es el diccionario de check-language;
  `split-tasks.ts`/`tasks-evidencia.jsonl` son subsistema de auditoría referenciado
  por `dump.sh`; knip verde con entrada `tests/*.test.ts`).

### Nota I9 (medición 2026-10-08, 5000 postas locales, /inicio limit=20)

offset=0: 98ms · offset=1000: 34ms · offset=4900: 45ms. El costo
estructural no es el OFFSET sino el `COUNT(*)` que `feed-search` corre en
cada página para el total (líneas 133-149). Con estos números no hay caso
para cursor: se pierde el total y el salto a página N por ~10ms. Puerta:
si el p95 en prod con offset alto supera 500ms, reabrir (cursor + total
estimado). Postas de prueba eliminadas (38 reales intactas).
