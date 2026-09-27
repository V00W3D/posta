# posta-backend

API de Posta en Bun + Hono + Valibot + Drizzle. Puerto **8081**.

## Cómo correr

```sh
cd backend
cp .env.example .env   # nunca se commitea
bun install
bun run dev            # 127.0.0.1:8081
bun test               # skip DB si falta TEST_PG_DB
bun run typecheck      # tsc --noEmit
```

## Estructura

```text
src/index.ts                 arranque (puerto 8081)
src/config/                  env Valibot + app Hono + pool postgres
src/modules/health/          GET / (liveness) + GET /lista (readiness) + /openapi.json
src/modules/auth/            registro, login, logout, refresh, verify, recovery
src/modules/postas/          14 rutas + catálogos (controllers/services por endpoint)
src/modules/admin/           3 rutas (último resguardo con 409)
src/schema.ts                Drizzle espejo de migraciones 0001–0003 (sin DDL ni db:push)
tests/auth.test.ts           rate-limit, cookies, CSRF (sin DB)
tests/health.test.ts         liveness, 404, register 400 (sin DB) + /lista con DB
tests/dominio.test.ts        lector, zona, estilo, idempotencia (sin DB)
tests/contrato-db.test.ts    harness contra DB real (TEST_PG_*; skip si ausente)
```

## Notas

- Sin realtime: el canal `GET /tablero/vivo` se dio de baja el 2026.09.27.
- Sin voz ni borradores: `POST /voz/transcribir` y `/borradores/*` se eliminaron
  (el frontend `/agente` quedó sin backend; ver PENDIENTE del informe).
- Las tablas `posta_borradores*` siguen en `src/schema.ts` (espejo de la DB real).
