# AGENTS.md — backend

API REST de Posta: Rust (edición 2024), actix-web 4, tokio-postgres, PostgreSQL. Reglas generales en el `AGENTS.md` de la raíz; acá solo lo propio del backend.

## Arquitectura: `modules/<dominio>/{contracts,services,controllers}.rs` (un rol por archivo) + `config/` + `utils/`

```
modules/auth/contracts.rs     Input+Output (+ ToSchema, validación)
modules/auth/services.rs      execute + helpers del service
modules/auth/controllers.rs   struct Register + impl Endpoint (declaración)
modules/auth/users.rs         puerta de persistencia compartida del dominio
modules/health.rs               contrato+service+ruta de GET / (liveness, objeto plano), HEAD / y GET /lista (readiness con base)
config/mod.rs         Config (database_url, bind_addr, pool, cors_origins)
config/pgsql.rs       POOL OnceLock + init() con SELECT 1 + pool() (consume utils::config)
config/http.rs        serve(): banner [TOKIO-PG], tabla de rutas reales, run() (consume utils/*)
utils/{db,error,crypto,sql}   query/query_one/query_opt/execute, AppError+Froms, Argon2/tokens, SQL consts
utils/{res,routes,server,logfmt,config}
```

- Cada endpoint reparte su caso en tres archivos de un rol: `contracts.rs` (Input+Output, ToSchema y validación), `services.rs` (execute) y `controllers.rs` (struct + `impl Endpoint` que delega al service). El `routes()` del módulo lo registra con `endpoint_of::<...>()`. `utils::routes::all_routes()` concatena todos.
- Cada endpoint es su trío contrato+service+controlador y la ruta es el service pelado: `impl Endpoint` (automático: 400/500, código de éxito por método) registrado con `endpoint_of::<...>()` en el `routes()` del módulo. Nada de `handlers/` por endpoint.
- Cada Entry declara su doc OpenAPI (body + respuestas por código) en el mismo llamado: la spec de `utils/routes.rs::openapi()` sale del registro, no de anotaciones sueltas. `/openapi.json` y `/docs` se montan con `mount_docs` (infra, fuera del banner).
- El `ACCESS` del contrato **tiene que coincidir** con el extractor del handler: `Session` con `AuthUser`, `Admin` con `AdminUser`, `Public` sin ninguno. Hay 3 endpoints `Admin` bajo `/admin` (exigen `AdminUser`: sin token 401, sin rol 403).
- Rutas con parámetros: sintaxis de actix-web 4, `/postas/{id}`.
- Sin macros. Código en inglés, comentarios en español rioplatense. Los contratos públicos llevan rustdoc de intención (`///`, veraz y corto): qué representa la entrada, qué decide el service y qué falla si. Sin cabeceras `TYPE/ROLE` en Rust: el módulo ya dice la responsabilidad.
- Docs OpenAPI con `utoipa` + `utoipa-scalar` (excepción justificada a la regla 6 de la raíz: escribir la spec a mano duplicaría los contratos y se pudriría; los derives `ToSchema` + `schema_from` la generan de los tipos reales y los tests `spec_cubre_todo_el_registro` y `schemas_referenciados_existen` la verifican).

## Regla única de params (una sola manera)

Los params siempre se pasan **directo, sin `let` intermedio y sin un solo `as`**:

```rust
db::query_one("SELECT ... WHERE x = $1", &[&a, &b]).await?
```

El argumento de la función es sitio de coerción: el compilador unifica solo. Si necesitás reusar el array, una sola anotación en el `let`, jamás casts por elemento. Prohibido `as &(dyn` en `src/` — se verifica con `grep -rn "as &(dyn" src`.

## Contrato de respuestas

- Éxito: objeto Rust directo (`res::status(200).json(out)`). Sin `json!`.
- Cada endpoint es el service pelado registrado en el `routes()` de su módulo: `impl Endpoint` (automático: 400/500, código de éxito por método) + `endpoint_of::<...>()`. Nada de `handlers/` por endpoint: valida, ejecuta, responde 201.
- Error: `{ "error": { "code", "message" } }`, siempre vía `AppError` (`utils/error.rs`), que mapea `tokio_postgres::Error` una sola vez (unique → 409, check/FK → 400, resto → 500 con la causa completa en el log y mensaje genérico al cliente). Todo error viaja por `?` hasta ese `From` único: prohibido `.map_err(|e| AppError::Internal(e.to_string()))` sobre errores de Postgres. No armes respuestas de error a mano.
- No reveles la existencia de recursos ajenos: 404 sin oráculo.

## Base de datos

- Migraciones versionadas reversibles en `sql/migraciones/` (`NNNN_nombre.up.sql` + `.down.sql`; baseline `0001_base`). `schema.sql` es solo referencia (destructivo, prohibido para crear). Al arrancar, `serve()` aplica lo pendiente en orden (una transacción por archivo) y aborta si falla; `down` solo manual (`cargo run --bin migrar -- down N`). `seed.sql` es idempotente (`ON CONFLICT DO NOTHING`), sin DDL, y corre después de migrar solo con `POSTA_SEED=1`. Un cambio de estructura es una migración nueva + registro en `utils/migraciones.rs`, y se documenta.
- Consultas con `db::query/query_one/query_opt/execute` (`db::query_one("SELECT ...", &[&a, &b]).await?`). Sin builders ni macros.
- Las postas se dan de baja de forma lógica (`deleted`) y vencen (`expires_at`): las consultas activas filtran `deleted = FALSE AND expires_at > now()`. La autoría se comprueba dentro del mismo `UPDATE`/`DELETE` (una sola sentencia atómica).
- Transacciones en el mismo String con `BEGIN`/`COMMIT` vía `db::execute` (sin `Tx`). Todo lo que va entre ambos usa **una sola conexión** (`let c = db::conn().await?` + métodos nativos `c.query_*`): `BEGIN`/`COMMIT` en conexiones distintas del pool son decorativos y envenenan el pool.
- Tablas, vistas y triggers están documentados en la carpeta TFI. Si cambian, corré la skill `sincronizar-docs-con-codigo`.

## Seguridad

- `crypto.rs`: Argon2 (en `spawn_blocking`), tokens de sesión y huellas de dispositivo. Los tokens se guardan con hash; el cliente manda `Authorization: Bearer <token>` (access de 15 min). El refresh vive en cookie httpOnly `posta_rt` (30d, familia con rotación; ver `users.rs::RefreshTokens` y ADR-0002/0003).
- El header `X-Dev-User` no existe: el backend lo ignora y el frontend no lo manda. Nunca lo habilites en un entorno real.
- Validación de entrada con `validator` en el contrato; los límites del frontend (`frontend/src/lib/domain/posta.ts`) deben coincidir.

## Configuración (`backend/.env`)

`DATABASE_URL` (obligatoria), `BIND_ADDR` (default `127.0.0.1:8080`), `POOL_MAX`, `POOL_TIMEOUT_SECS`, `CORS_ORIGINS` (default los orígenes locales del puerto 1420), `COOKIE_SECURE` (default false en dev: `Secure` solo con origen https), `CARGO_MODE` (`dev` activa la traza por request). Detalle y defaults en `.env.example` y `src/config/mod.rs`.

## Pruebas

Tests de integración en `tests/test_sql.rs` contra base real (`TEST_DATABASE_URL`). El SQL va inline en cada call-site, sin consts. Comando: `cargo test`.
