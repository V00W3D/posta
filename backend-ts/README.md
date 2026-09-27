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
src/modules/auth/contracts.ts valibot espejo de validación (mensajes rioplatenses)
src/modules/auth/routes.ts   9 rutas de auth (register/login/logout/refresh/verify×4/recovery×2)
src/modules/postas/          15 rutas (routes.ts + store.ts SQL + dominio.ts lector/zona/estilo/idempotencia)
src/modules/admin.ts         3 rutas de admin (último resguardo con 409)
src/modules/borradores.ts    4 rutas del motor conversacional determinista
src/modules/voz.ts           POST /voz/transcribir (413/400/503, parser WAV propio)
src/schema.ts                Drizzle espejo de migraciones 0001–0003 (sin DDL ni db:push)
tests/auth.test.ts           rate-limit, cookies, CSRF (sin DB)
tests/dominio.test.ts        lector, zona, estilo, idempotencia, borradores, wav (sin DB)
tests/contrato-db.test.ts    harness contra DB real (TEST_DATABASE_URL; skip si ausente)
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

- `src/salud.ts`, `src/db.ts` y `src/logs.ts` viejos (el entry y la app ya usan `modules/health`, `utils/db` y `logs` nuevos): unificar o borrar en una pasada de Reformador.
- Voz con modelo real: el TS valida el WAV y responde 503 honesto (sin motor Whisper; el Rust usa Candle local).
- `POST /voz/transcribir` con `VOZ_MODEL` configurado responde 503 (sin motor en TS): documentado en el código.
