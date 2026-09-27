# posta-backend-ts

Scaffold espejo del backend Rust (`backend/`), en Bun + Hono + zod. Puerto **8081** (el Rust sigue en 8080 hasta el swap).

## Cómo correr

```sh
cd backend-ts
cp .env.example .env   # nunca se commitea
bun install
bun run dev            # 127.0.0.1:8081
bun test               # harness contra DB real (TEST_DATABASE_URL; skip si ausente)
bun run typecheck      # tsc --noEmit
```

## Estructura

```text
src/index.ts                 arranque (puerto 8081)
src/app.ts                   middlewares + borde de errores + montaje
src/config/                  env con defaults espejo del Rust
src/utils/error.ts           AppError + envelope {error:{code,message}}
src/utils/db.ts              pool postgres (porsager) + query helpers + log JSON
src/modules/health.ts        GET / (liveness) + HEAD / + GET /lista (readiness)
src/modules/auth/contracts.ts zod espejo de validación (mensajes rioplatenses)
src/modules/{postas,admin,voz,borradores}/  placeholder: stub 501 hasta migrar
tests/health.test.ts         salud + contrato de error
```

## Equivalencias con el Rust

| Rust (`backend/src/`) | backend-ts (`src/`) |
|---|---|
| `config/mod.rs` | `config/index.ts` |
| `utils/error.rs` | `utils/error.ts` (mismos códigos y HTTP) |
| `utils/db.rs` + `config/pgsql.rs` | `utils/db.ts` (pool `postgres`) |
| `modules/health.rs` | `modules/health.ts` (misma semántica `/` y `/lista`) |
| `modules/auth/contracts.rs` | `modules/auth/contracts.ts` (zod) |
| `utils/routes.rs::openapi()` | `/openapi.json` manual mínimo (solo lo implementado) |

Middlewares: `X-Request-Id` (propaga/genera/devuelve), CORS configurable + credentials, `Cache-Control: no-store` en salud, timeout 30s (voz 120s), logs JSON estructurados.

## Pendiente

Migrar auth, postas, admin, voz y borradores (hoy 501 honesto). Ver `src/modules/stubs.ts`.
