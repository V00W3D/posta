# ADR 0001 — Trío contracts/services/controllers por módulo

> **Estado: HISTÓRICA (era Rust).** El trío `contracts/services/controllers.rs` y `endpoint_of` ya no existen. La organización actual es `backend/src/api/modules/<dominio>/*.ts` con registro de `Contract` en `backend/src/api/index.ts`; la OpenAPI sale de `backend/src/api/openapi.ts`. Se conserva por trazabilidad.

## Contexto

El backend organiza cada dominio en `modules/<dominio>/{contracts,services,controllers}.rs`
(ver `backend/AGENTS.md`). Cada endpoint reparte su caso en esos tres archivos de un rol
y se registra con `endpoint_of::<...>()` en el `routes()` del módulo.

## Decisión

Un rol por archivo en vez de slices verticales por endpoint: `contracts.rs` (Input+Output,
`ToSchema`, validación), `services.rs` (`execute`), `controllers.rs` (`struct` + `impl Endpoint`).

## Alternativas

- Un archivo por endpoint (contrato+service+controller juntos): más archivos, difumina el rol.
- `handlers/` por endpoint: rechazado explícitamente en `backend/AGENTS.md`.

## Consecuencias

- Positivo: la spec OpenAPI sale del registro (`utils/routes.rs::openapi()`), verificada por tests.
- Costo: archivos largos por rol; el `routes()` del módulo es el índice a leer.
