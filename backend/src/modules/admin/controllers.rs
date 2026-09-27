//! Controladores de administración: declaran las tres rutas bajo `/admin`.
//! Solo declaran; exigen `AdminUser` (sin token 401, sin rol 403).

use actix_web::{HttpRequest, web};
use uuid::Uuid;

use crate::modules::admin::{contracts, services};
use crate::utils::auth::AdminUser;
use crate::utils::error::AppError;
use crate::utils::res;
use crate::utils::routes::{Access, DocResponse, Entry, Method, RouteSpec};

/// Lista usuarios con rol, paginado simple.
async fn listar(
    _admin: AdminUser,
    q: web::Query<contracts::ListaQuery>,
) -> Result<actix_web::HttpResponse, AppError> {
    let query = q.into_inner();
    <contracts::ListaQuery as validator::Validate>::validate(&query)?;
    let limit = query.limit.unwrap_or(20);
    let offset = query.offset.unwrap_or(0);
    Ok(res::status(200).json(services::listar(limit, offset).await?))
}

/// Cambia el rol de un usuario y lo devuelve con su rol nuevo.
async fn cambiar_rol(
    req: HttpRequest,
    admin: AdminUser,
    id: web::Path<Uuid>,
    b: web::Json<contracts::CambiarRolInput>,
) -> Result<actix_web::HttpResponse, AppError> {
    let input = b.into_inner();
    <contracts::CambiarRolInput as validator::Validate>::validate(&input)?;
    let ip = crate::modules::auth::services::login::ip_de(&req);
    Ok(res::status(200)
        .json(services::cambiar_rol(id.into_inner(), input.role.trim(), admin.user_id, &ip).await?))
}

/// Da de baja lógica un usuario y responde 204 sin cuerpo.
async fn borrar(
    req: HttpRequest,
    admin: AdminUser,
    id: web::Path<Uuid>,
) -> Result<actix_web::HttpResponse, AppError> {
    let ip = crate::modules::auth::services::login::ip_de(&req);
    services::borrar(id.into_inner(), admin.user_id, &ip).await?;
    Ok(actix_web::HttpResponse::NoContent().finish())
}

const RESP_401: DocResponse = DocResponse {
    code: 401,
    schema: "ErrorEnvelope",
    about: "Falta el header `Authorization: Bearer <token>` o la sesión no está activa.",
    example: Some(r#"{"error":{"code":"UNAUTHORIZED","message":"Credenciales inválidas"}}"#),
};
const RESP_403: DocResponse = DocResponse {
    code: 403,
    schema: "ErrorEnvelope",
    about: "La sesión es válida pero el usuario no es admin.",
    example: Some(r#"{"error":{"code":"FORBIDDEN","message":"Prohibido"}}"#),
};
const RESP_404: DocResponse = DocResponse {
    code: 404,
    schema: "ErrorEnvelope",
    about: "No existe o ya está borrado.",
    example: Some(r#"{"error":{"code":"NOT_FOUND","message":"No encontrado"}}"#),
};

const RESP_LISTAR: &[DocResponse] = &[
    DocResponse {
        code: 200,
        schema: "AdminUserRow",
        about: "Lista de usuarios no borrados con su rol.",
        example: Some(
            r#"[{"id":"123e4567-e89b-12d3-a456-426614174001","username":"juan_perez","email":"juan@example.com","role":"user","created_at":"2026-09-24T12:00:00Z"}]"#,
        ),
    },
    RESP_401,
    RESP_403,
];

const RESP_409_ULTIMO: DocResponse = DocResponse {
    code: 409,
    schema: "ErrorEnvelope",
    about: "La operación dejaría al sistema sin ningún admin.",
    example: Some(
        r#"{"error":{"code":"CONFLICT","message":"no podés sacarle el rol al último admin, pasale primero el rol a otro"}}"#,
    ),
};

const RESP_ROL: &[DocResponse] = &[
    DocResponse {
        code: 200,
        schema: "AdminUserRow",
        about: "Usuario con su rol nuevo.",
        example: Some(
            r#"{"id":"123e4567-e89b-12d3-a456-426614174001","username":"juan_perez","email":"juan@example.com","role":"admin","created_at":"2026-09-24T12:00:00Z"}"#,
        ),
    },
    RESP_401,
    RESP_403,
    RESP_404,
    RESP_409_ULTIMO,
];

const RESP_BORRAR: &[DocResponse] = &[
    DocResponse {
        code: 204,
        schema: "",
        about: "Usuario dado de baja (baja lógica); sin cuerpo.",
        example: None,
    },
    RESP_401,
    RESP_403,
    RESP_404,
    RESP_409_ULTIMO,
];

/// Arma las tres entradas de `/admin/users`: lista, cambio de rol y baja.
pub fn routes() -> Vec<Entry> {
    vec![
        (
            RouteSpec {
                method: Method::Get,
                path: "/admin/users",
                module: None,
                access: Access::Admin,
                about: "Lista usuarios con rol",
                tag: "Admin",
                docs: Some(
                    "Paginado simple con `limit` (1–100, default 20) y `offset` (default 0).",
                ),
                request: None,
                request_example: None,
                responses: RESP_LISTAR,
            },
            web::get().to(listar),
        ),
        (
            RouteSpec {
                method: Method::Patch,
                path: "/admin/users/{id}/rol",
                module: None,
                access: Access::Admin,
                about: "Cambia el rol de un usuario",
                tag: "Admin",
                docs: Some("El rol vale `admin` o `user`; otro valor es 400."),
                request: Some("CambiarRolInput"),
                request_example: Some(r#"{"role":"admin"}"#),
                responses: RESP_ROL,
            },
            web::patch().to(cambiar_rol),
        ),
        (
            RouteSpec {
                method: Method::Delete,
                path: "/admin/users/{id}",
                module: None,
                access: Access::Admin,
                about: "Da de baja un usuario",
                tag: "Admin",
                docs: Some("Baja lógica (`deleted_at = now()`); responde 204."),
                request: None,
                request_example: None,
                responses: RESP_BORRAR,
            },
            web::delete().to(borrar),
        ),
    ]
}
