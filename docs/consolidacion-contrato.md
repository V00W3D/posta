# Consolidación (contrato de ingeniería)

> Rama `consolidacion-contrato`. Línea base: CI estático VERDE (2026-10-08).
> Estado: 1=cliente tipado ☑ · 2=enums+reacciones ☑ · 3=alias ☑ · 4=barriles ☑
> 5=schema ☑ · 6=reloj ☑ · 7=vocabulario ☐ · 8=logs ☐ · 9=emojis lazy ☐ · 10=este registro ☑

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
