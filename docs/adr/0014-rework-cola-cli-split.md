# ADR 0014 — Rework estratégico (cola durable, CLI/MCP, split frontend)

> **Estado: VIGENTE.** Rework aplicado en 2026-10-13 sobre Posta (~55K LOC, 129 rutas).

## Contexto

Auditoría de código completo: contratos explícitos con drift check,
cero N+1 y sin dependencias externas en runtime como fortalezas;
fire-and-forget sin reintento (etiquetado), sin vía programática de
acceso (agentes externos) y SRP roto en `PostForm`/`logic.ts` como deudas.

## Decisión

1. **R1 — cola durable `jobs`**: el etiquetado va a tabla con
   `SKIP LOCKED`, backoff exponencial (30s→10min) y muerte al 5to fallo;
   la atiende `procesarCola` cada 15s con el scheduler INFRA-05
   (advisory lock entre instancias). Misma base, sin proceso aparte.
2. **R2' — CLI + MCP de primera parte** (`cli/posta.ts`, `cli/mcp.ts`):
   agentes externos usan la API pública (sesión `posta_sid` + `Origin`
   obligatorio en mutaciones); sin agente propio (solo existe el
   categorizador).
3. **R3 — rechazado**: paquete compartido de contratos revertiría
   INFRA-23 (workspace compartido eliminado a propósito); sigue
   `gen.ts` + drift check.
4. **R4 — split frontend**: `logic.ts` en 15 módulos + `AlcanceForm`;
   `PostForm` 1266→1131 líneas.
5. **R5 — higiene ADR**: renumerado el 0011 duplicado a 0013 + Estado
   en los 13 ADR.

## Alternativas

- Worker en proceso aparte: descartado (una sola instancia real;
  el scheduler con lock ya excluye).
- Tokens de API de larga vida para CLI/MCP: descartado (reutiliza
  sesión opaca de 30 días; sin nuevo secreto que rotar).
