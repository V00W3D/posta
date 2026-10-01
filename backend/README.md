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
bun run db:generate    # regenerar drizzle/ desde src/schema.ts
bun run db:migrate     # aplicar drizzle/ (dev nuevo, CI, prod)
```

## Migraciones (Drizzle versionado)

`src/schema.ts` es la fuente de verdad (17 tablas). El SQL versionado vive
en `drizzle/` (generado con `drizzle-kit generate`, nunca editado a mano
salvo tipos). Cuándo correr `bun run db:migrate` (usa `PG_URL` de `.env`):

- **Dev nuevo:** crear DB vacía → `bun run db:migrate` → `bun run dev`.
- **CI:** paso manual (no hay workflow: se borró `.github/`): levantar
  Postgres limpia → `bun run db:migrate` → `bun test` con `TEST_PG_DB`.
- **Tests con DB (local):** usar `TEST_PG_DB=posta_test` (nunca `posta`:
  los tests crean usuarios `ts_/terr_/adh_/feed_/e2e_` y ensucian la DB
  de desarrollo). `posta_test` se crea con todas las migraciones en orden
  + catálogo (`roles, categorias, plantillas, device_types, sexes, zones`
  por pg_dump desde desarrollo).
- **Prod:** aplicar `drizzle/` antes de desplegar el nuevo backend.

Cambios de schema: editar `src/schema.ts` → `bun run db:generate` →
revisar el SQL → commitear `drizzle/` + `src/schema.ts` juntos.

## Estructura

```text
src/index.ts                 arranque (puerto 8081)
src/config/                  env Valibot + app Hono + pool postgres
src/modules/health/          GET / (liveness) + GET /lista (readiness) + /openapi.json
src/modules/auth/            registro, login, logout, me, verify×4, recovery×2, sesiones, cuenta (/me/*), baja (sin refresh: sesión única en cookie, FUND-01)
src/modules/postas/          23 rutas + catálogos (controllers/services por endpoint)
src/modules/admin/           13 rutas (users, reportes, moderación, categorías, auditoría)
src/schema.ts                fuente de verdad Drizzle (30 tablas; DDL vía drizzle/ + db:migrate)
tests/auth.test.ts           rate-limit, cookies, CSRF (sin DB)
tests/health.test.ts         liveness, 404, register 400 (sin DB) + /lista con DB
tests/dominio.test.ts        lector, zona, estilo, idempotencia (sin DB)
tests/contrato-db.test.ts    harness contra DB real (TEST_PG_*; skip si ausente)
```

## Observabilidad (INFRA-06)

- Logger único `src/config/logger.ts` (`nivel`, `evento`, `request_id`, `user_id`,
  `duracion_ms`): todo `src` lo usa; `console.*` fuera de él hace fallar
  `tests/infra06-logging.test.ts`. Jamás registra contraseña, token, código,
  cookie ni `Authorization` (los sanea a `[oculto]`).
- Cada respuesta lleva `X-Request-Id` (propaga el entrante o genera uno) y todo
  cuerpo de error incluye `request_id`.
- `GET /metricas` (red interna: loopback siempre; no loopback solo con
  `X-Metrics-Token` = `METRICS_TOKEN`): peticiones por ruta×status, latencia
  media/máxima, 5xx totales y tasa, y `pool.max`. Alertas documentadas sin
  servicio externo: `tasa5xxAlta` si 5xx/total ≥ 0,05 con ≥ 20 peticiones;
  base no disponible la señala `GET /lista` (readiness).

## Notas

- Tiempo real por SSE: `GET /eventos` (requiere sesión; ver INFRA-04).
- Sin voz ni borradores: sin endpoints de voz ni de borradores
  (el frontend `/agente` se dio de baja; las tablas `posta_borradores` y
  `posta_borrador_mensajes` se eliminaron en FUND-07).
