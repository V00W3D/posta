---
name: nuevo-caso-de-uso-backend
description: Agregar o modificar un endpoint de la API de Posta (backend Rust con Axum) siguiendo el patrón contrato, handler y repositorio. Usar cuando se pida un endpoint nuevo, cambiar método, ruta o nivel de acceso de uno existente, o cuando haya que tocar backend/src/contracts, handlers o server.rs. Incluye tests y la sincronización de la documentación.
---

# Nuevo caso de uso en el backend

En Posta un caso de uso es un **contrato** (qué es el endpoint) más un **handler** (qué hace), montados en `server.rs`. Leé primero un ejemplo completo: `contracts/write_postas.rs` + `handlers/write_postas.rs` (con sesión y body) o `contracts/resolve_posta.rs` + `handlers/resolve_posta.rs` (sin body).

## Pasos

1. **Elegí la forma.**
   - Público con body JSON: trait `Contract`, se monta con `mount_contract::<X>()`.
   - Con sesión y body JSON: trait `AuthContract`, se monta con `mount_auth_contract::<X>()`.
   - Sin body (Path o Query): handler plano `async fn handler(...) -> Out<T>`, se monta con `mount_plain(X::METHOD, X::PATH, Show::Full | Show::Hidden, handler)`.
2. **Contrato** en `backend/src/contracts/<caso>.rs`: cabecera `TYPE: Contract`, struct unitaria, `impl Endpoint` con `METHOD`, `PATH` y `ACCESS`. Si hay body, tipos de entrada con `#[derive(Deserialize, Serialize, Validate)]` y reglas de `validator` con mensaje. Declaralo en `contracts/mod.rs`.
3. **Handler** en `backend/src/handlers/<caso>.rs`: cabecera `TYPE: Functional`, sin lógica HTTP. Para contratos con body, `impl Contract for X` o `impl AuthContract for X` con `type I`, `type O`, `const STATUS` (201 si crea) y `async fn call`. Para planos, `note(METHOD, PATH, "...")` al inicio para la traza de desarrollo. Declaralo en `handlers/mod.rs`.
4. **Acceso coherente.** `Access::Session` exige el extractor `AuthUser` en el handler y `Access::Admin` exige `AdminUser`. Hoy ningún endpoint es `Admin`; si agregás el primero, es una novedad para README y carpeta.
5. **Consultas** con los builders (`Db::sql(..).bind(..).exec()`, `Db::col(..).one()`, `Tx` si hay varias sentencias, `require_affected` para escrituras). Nada de `query!`. Lo reutilizable va en `repositories/`.
6. **Reglas de datos.** Las postas se dan de baja de forma lógica y vencen: filtrá `deleted = FALSE AND expires_at > now()` donde corresponda. La autoría va en el `WHERE` de la misma sentencia y, si no es del usuario, respondé 404 sin revelar que existe.
7. **Errores** solo con `AppError` (sobre `{error:{code,message}}`). Éxito con `ok(...)`.
8. **Montaje** en `server.rs::app()`, dentro del encadenado de `.merge(...)`. Rutas con `{id}` (Axum 0.8), no `:id`.
9. **Si cambia el esquema:** editá `backend/sql/schema.sql` (es destructivo; ver `AGENTS.md`) y, si hace falta, `seed.sql`; revisá vistas y triggers afectados.
10. **Test unitario** de la lógica pura en `#[cfg(test)] mod tests` del mismo archivo (modelo: `repositories/zones.rs`). Corré `cargo test`.
11. **Frontend:** si el cliente lo consume, actualizá `frontend/src/lib/features/postas/api` y los límites de `domain/posta.ts`, y corré `bun run verify` en `frontend/`.
12. **Documentación:** ejecutá la skill `sincronizar-docs-con-codigo` (tabla de estado del README, Anexo de API de la carpeta, cifras, `llms.txt`).

## Errores frecuentes

- Olvidar declarar el módulo en `contracts/mod.rs` o `handlers/mod.rs`.
- `ACCESS` del contrato distinto del extractor del handler.
- Usar `:id` en la ruta.
- Responder 403 en vez de 404 cuando el recurso es de otro usuario.
- Devolver un error armado a mano en lugar de `AppError`.
- Dejar el endpoint sin documentar: el README y la carpeta pasan a mentir.
