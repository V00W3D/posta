# AGENTS.md — backend

API REST de Posta: Rust (edición 2024), Axum 0.8, SQLx 0.9, PostgreSQL. Reglas generales en el `AGENTS.md` de la raíz; acá solo lo propio del backend.

## Arquitectura: un caso de uso = un contrato + un handler

```
contracts/<caso>.rs   qué es el endpoint: METHOD, PATH, ACCESS (+ tipos de entrada/salida con validator)
handlers/<caso>.rs    el negocio, sin HTTP; errores con AppError
repositories/         consultas reutilizables por dominio (postas, zones, session)
http/                 maquinaria: Endpoint/Contract/AuthContract, montaje de rutas, traza, extractores AuthUser/AdminUser
server.rs             app() arma el Router y monta cada caso; serve() escucha
```

- Tres formas de montar un caso en `server.rs::app()`: `mount_contract::<X>()` (público con body JSON, trait `Contract`), `mount_auth_contract::<X>()` (con sesión y body, trait `AuthContract`) y `mount_plain(METHOD, PATH, Show, handler)` (sin body: Path o Query).
- El `ACCESS` del contrato **tiene que coincidir** con el extractor del handler: `Session` con `AuthUser`, `Admin` con `AdminUser`, `Public` sin ninguno. Hoy no hay ningún endpoint `Admin`.
- Rutas con parámetros: sintaxis de Axum 0.8, `/postas/{id}` (no `:id`).
- Para agregar o cambiar un endpoint seguí la skill `nuevo-caso-de-uso-backend`.

## Contrato de respuestas

- Éxito: `{ "data": ... }` (`http::ok`, `Out<T>`).
- Error: `{ "error": { "code", "message" } }`, siempre vía `AppError` (`error.rs`), que mapea `sqlx::Error` una sola vez (unique → 409, check o FK → 400, pool agotado → 503, resto → 500 con la causa completa en el log y mensaje genérico al cliente). No armes respuestas de error a mano.
- No reveles la existencia de recursos ajenos: 404 sin oráculo, como en `handlers/resolve_posta.rs`.

## Base de datos

- Sin migraciones. `backend/sql/schema.sql` **borra y recrea todo** (`DROP ... CASCADE`); `seed.sql` es idempotente (`ON CONFLICT DO NOTHING`) y no lleva DDL. Un cambio de estructura se hace en `schema.sql` y se documenta.
- Consultas con los builders `Db` y `Tx` (`Db::sql(..).bind(..).exec()`, `Db::col(..).one()`, `require_affected`). No usar `query!`.
- Las postas se dan de baja de forma lógica (`deleted`) y vencen (`expires_at`): las consultas activas filtran `deleted = FALSE AND expires_at > now()`. La autoría se comprueba dentro del mismo `UPDATE`/`DELETE` (una sola sentencia atómica).
- Tablas, vistas y triggers están documentados en la carpeta TFI. Si cambian, corré la skill `sincronizar-docs-con-codigo`.

## Seguridad

- `crypto.rs`: Argon2 (en `spawn_blocking`), tokens de sesión y huellas de dispositivo. Los tokens se guardan con hash; el cliente manda `Authorization: Bearer <token>`.
- El header `X-Dev-User` solo vale con `CARGO_MODE=dev`. Nunca lo habilites en un entorno real.
- Validación de entrada con `validator` en el contrato; los límites del frontend (`frontend/src/lib/domain/posta.ts`) deben coincidir.

## Configuración (`backend/.env`)

`DATABASE_URL` (obligatoria), `BIND_ADDR` (default `127.0.0.1:8080`), `POOL_MAX`, `POOL_TIMEOUT_SECS`, `CORS_ORIGINS` (default los orígenes locales del puerto 1420), `CARGO_MODE` (`dev` activa la traza por request). Detalle y defaults en `.env.example` y `src/config.rs`.

## Pruebas

Tests unitarios en `#[cfg(test)] mod tests` junto al código (por ejemplo, la geometría de zonas en `repositories/zones.rs`). `app()` se puede construir sin abrir un puerto, pero todavía no hay tests de integración: si agregás uno, apoyate en eso. Comando: `cargo test`.
