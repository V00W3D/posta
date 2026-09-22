# AGENTS.md — backend

API REST de Posta: Rust (edición 2024), actix-web 4, tokio-postgres + deadpool-postgres, PostgreSQL. Reglas generales en el `AGENTS.md` de la raíz; acá solo lo propio del backend.

## Arquitectura: `modules/<dominio>/{contracts,handlers,services}` + `config/` + `utils/`

```
modules/auth/{contracts,handlers,services}   register (login, logout cuando se migren)
modules/health/{contracts,handlers}          GET + HEAD / (salud, objeto plano)
config/mod.rs         Config (database_url, bind_addr, pool, cors_origins)
config/pgsql.rs       POOL OnceLock + init() con SELECT 1 + pool() (consume utils::config)
config/http.rs        serve(): banner [TOKIO-PG], tabla de rutas reales, run() (consume utils/*)
utils/{db,error,crypto,sql}   query/query_one/query_opt/execute, AppError+Froms, Argon2/tokens, SQL consts
utils/{res,req,routes,server,logfmt,handler,config}
```

- Cada módulo expone `pub fn routes() -> Vec<Entry>`; `utils::routes::all_routes()` concatena todos. La tabla del banner y el montaje salen del mismo registro: prohibido `cfg.route(...)` fuera de `utils/routes.rs`.
- El `ACCESS` del contrato **tiene que coincidir** con el extractor del handler: `Session` con `AuthUser`, `Admin` con `AdminUser`, `Public` sin ninguno. Hoy no hay ningún endpoint `Admin`.
- Rutas con parámetros: sintaxis de actix-web 4, `/postas/{id}`.
- Sin macros. Código en inglés, comentarios en español rioplatense.

- Cada módulo expone `pub fn routes() -> Vec<Entry>`; `server.rs` concatena todos vía `utils::routes`.
- El `ACCESS` del contrato **tiene que coincidir** con el extractor del handler: `Session` con `AuthUser`, `Admin` con `AdminUser`, `Public` sin ninguno. Hoy no hay ningún endpoint `Admin`.
- Rutas con parámetros: sintaxis de actix-web 4, `/postas/{id}`.
- Sin macros. Código en inglés, comentarios en español rioplatense.

## Regla única de params (una sola manera)

Los params siempre se pasan **directo, sin `let` intermedio y sin un solo `as`**:

```rust
db::query_one("SELECT ... WHERE x = $1", &[&a, &b]).await?
```

El argumento de la función es sitio de coerción: el compilador unifica solo. Si necesitás reusar el array, una sola anotación en el `let`, jamás casts por elemento. Prohibido `as &(dyn` en `src/` — se verifica con `grep -rn "as &(dyn" src`.

## Contrato de respuestas

- Éxito: objeto Rust directo (`res::status(200).json(out)`). Sin `json!`.
- Cada endpoint es 1 línea funcional en `mod.rs` del módulo: `post("/register", Access::Public, "...", |b: req::Body<Input>| handler::created(b, execute))`. Nada de `handlers/` por endpoint: valida, ejecuta, responde.
- Request estilo Express: `req::Body<T>`, `req::Params<T>`, `req::Query<T>` (alias de actix).
- Error: `{ "error": { "code", "message" } }`, siempre vía `AppError` (`error.rs`), que mapea `tokio_postgres::Error` una sola vez (unique → 409, check/FK → 400, resto → 500 con la causa completa en el log y mensaje genérico al cliente). Todo error viaja por `?` hasta ese `From` único: prohibido `.map_err(|e| AppError::Internal(e.to_string()))` sobre errores de Postgres. No armes respuestas de error a mano.
- No reveles la existencia de recursos ajenos: 404 sin oráculo, como en `handlers/resolve_posta.rs`.

## Base de datos

- Sin migraciones. `backend/sql/schema.sql` **borra y recrea todo** (`DROP ... CASCADE`); `seed.sql` es idempotente (`ON CONFLICT DO NOTHING`) y no lleva DDL. Un cambio de estructura se hace en `schema.sql` y se documenta.
- Consultas con `db::query/query_one/query_opt/execute` (`db::query_one("SELECT ...", &[&a, &b]).await?`). Sin builders ni macros.
- Las postas se dan de baja de forma lógica (`deleted`) y vencen (`expires_at`): las consultas activas filtran `deleted = FALSE AND expires_at > now()`. La autoría se comprueba dentro del mismo `UPDATE`/`DELETE` (una sola sentencia atómica).
- Transacciones en el mismo String con `BEGIN`/`COMMIT` vía `db::execute` (sin `Tx`). Todo lo que va entre ambos usa **una sola conexión** (`let c = db::conn().await?` + métodos nativos `c.query_*`): `BEGIN`/`COMMIT` en conexiones distintas del pool son decorativos y envenenan el pool.
- Tablas, vistas y triggers están documentados en la carpeta TFI. Si cambian, corré la skill `sincronizar-docs-con-codigo`.

## Seguridad

- `crypto.rs`: Argon2 (en `spawn_blocking`), tokens de sesión y huellas de dispositivo. Los tokens se guardan con hash; el cliente manda `Authorization: Bearer <token>`.
- El header `X-Dev-User` solo vale con `CARGO_MODE=dev`. Nunca lo habilites en un entorno real.
- Validación de entrada con `validator` en el contrato; los límites del frontend (`frontend/src/lib/domain/posta.ts`) deben coincidir.

## Configuración (`backend/.env`)

`DATABASE_URL` (obligatoria), `BIND_ADDR` (default `127.0.0.1:8080`), `POOL_MAX`, `POOL_TIMEOUT_SECS`, `CORS_ORIGINS` (default los orígenes locales del puerto 1420), `CARGO_MODE` (`dev` activa la traza por request). Detalle y defaults en `.env.example` y `src/config.rs`.

## Pruebas

Tests unitarios en `#[cfg(test)] mod tests` junto al código (por ejemplo, la geometría de zonas en `repositories/zones.rs`). `app()` se puede construir sin abrir un puerto, pero todavía no hay tests de integración: si agregás uno, apoyate en eso. Comando: `cargo test`.
