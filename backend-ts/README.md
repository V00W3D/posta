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
src/crypto.ts                Argon2 + tokens opacos (espejo de utils/crypto.rs del Rust)
src/logs.ts                  consola JSON propia (la usa el hub vivo)
src/tablero.ts               hub WS /tablero/vivo + difundir (lo usan los servicios de postas)
src/db.ts                    puerta única al pool Postgres + helpers + log (la usan todos los módulos)
src/utils/                   (eliminado: errores → HTTPException nativo, validación → vValidator, auth → guard middleware, límites → auth/services/limites.ts)
src/modules/health/          GET / (liveness) + HEAD / + GET /lista (readiness)
src/modules/auth/            9 rutas (controllers/ por endpoint, services/ y contracts/ por endpoint)
src/modules/postas/          15 rutas + vivo (controllers/services/contracts por endpoint, store.ts SQL)
src/modules/admin/           3 rutas (último resguardo con 409)
src/modules/borradores/      4 rutas del motor conversacional determinista
src/modules/voz/             POST /voz/transcribir (413/400/503, parser WAV propio)
src/schema.ts                Drizzle espejo de migraciones 0001–0003 (sin DDL ni db:push)
tests/auth.test.ts           rate-limit, cookies, CSRF (sin DB)
tests/health.test.ts         liveness, 404, register 400 (sin DB) + /lista con DB
tests/nucleo.test.ts         Argon2/tokens, logs y handshake WS (sin DB)
tests/dominio.test.ts        lector, zona, estilo, idempotencia, borradores, wav (sin DB)
tests/contrato-db.test.ts    harness contra DB real (TEST_DATABASE_URL; skip si ausente)
```

## Equivalencias con el Rust

| Rust (`backend/src/`) | backend-ts (`src/`) |
|---|---|
| `config/mod.rs` | `config/index.ts` |
| `utils/error.rs` | `HTTPException` nativo + `app.onError` (mismos códigos y HTTP) |
| `utils/db.rs` + `config/pgsql.rs` | `db.ts` top-level (pool `postgres` único) |
| `modules/health.rs` | `modules/health.ts` (misma semántica `/` y `/lista`) |
| `modules/auth/contracts.rs` | `modules/auth/contracts.ts` (zod) |
| `utils/routes.rs::openapi()` | `/openapi.json` manual mínimo (solo lo implementado) |

Middlewares: `X-Request-Id` (propaga/genera/devuelve), CORS configurable + credentials, `Cache-Control: no-store` en salud, timeout 30s (voz 120s), logs JSON estructurados.

## Pendiente

- Voz con modelo real: el TS valida el WAV y responde 503 honesto (sin motor Whisper; el Rust usa Candle local).
- `POST /voz/transcribir` con `VOZ_MODEL` configurado responde 503 (sin motor en TS): documentado en el código.
