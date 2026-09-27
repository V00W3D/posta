//! Controlador de baja: declara `DELETE /postas/{id}`.
//! Solo declara; el autor archiva su posta (baja lógica) y responde 204.

use actix_web::web;
use uuid::Uuid;

use crate::modules::postas::services::borrar;
use crate::utils::auth::AuthUser;
use crate::utils::db::Id;
use crate::utils::error::AppError;
use crate::utils::routes::{Access, DocResponse, Entry, Method, RouteSpec};

/// Archiva la posta propia y responde 204 sin cuerpo.
async fn handler(me: AuthUser, id: web::Path<Uuid>) -> Result<actix_web::HttpResponse, AppError> {
    borrar::execute(id.into_inner(), Id::new(me.user_id)).await?;
    Ok(actix_web::HttpResponse::NoContent().finish())
}

const RESPONSES: &[DocResponse] = &[
    DocResponse {
        code: 204,
        schema: "",
        about: "Posta archivada (baja lógica); sin cuerpo.",
        example: None,
    },
    DocResponse {
        code: 401,
        schema: "ErrorEnvelope",
        about: "Falta el header `Authorization: Bearer <token>` o la sesión no está activa.",
        example: Some(r#"{"error":{"code":"UNAUTHORIZED","message":"Credenciales inválidas"}}"#),
    },
    DocResponse {
        code: 404,
        schema: "ErrorEnvelope",
        about: "No existe, no es del autor o ya está borrada (no se dice cuál).",
        example: Some(r#"{"error":{"code":"NOT_FOUND","message":"No encontrado"}}"#),
    },
];

/// Arma la entrada de `DELETE /postas/{id}`: solo el autor, 204.
pub fn route() -> Entry {
    (
        RouteSpec {
            method: Method::Delete,
            path: "/postas/{id}",
            module: None,
            access: Access::Session,
            about: "Archiva la posta propia",
            tag: "Postas",
            docs: Some(
                "Baja lógica (`deleted = TRUE`); la autoría va en el mismo `UPDATE`, ajena es 404 sin oráculo.",
            ),
            request: None,
            request_example: None,
            responses: RESPONSES,
        },
        web::delete().to(handler),
    )
}
