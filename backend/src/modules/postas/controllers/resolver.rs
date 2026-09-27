//! Controlador de resolución: declara `PATCH /postas/{id}/resolver`.
//! Solo declara; el autor marca su posta como resuelta y responde 200.
//! El id viaja en el path y el autor en el extractor `AuthUser`.

use actix_web::web;
use uuid::Uuid;

use crate::modules::postas::services::resolver;
use crate::utils::auth::AuthUser;
use crate::utils::db::Id;
use crate::utils::error::AppError;
use crate::utils::res;
use crate::utils::routes::{Access, DocResponse, Entry, Method, RouteSpec};

/// Marca la posta propia como resuelta y responde 200.
async fn handler(me: AuthUser, id: web::Path<Uuid>) -> Result<actix_web::HttpResponse, AppError> {
    Ok(res::status(200).json(resolver::execute(id.into_inner(), Id::new(me.user_id)).await?))
}

const RESPONSES: &[DocResponse] = &[
    DocResponse {
        code: 200,
        schema: "Posta",
        about: "Posta marcada como resuelta (idempotente: ya resuelta devuelve lo mismo).",
        example: Some(
            r#"{"id":"123e4567-e89b-12d3-a456-426614174000","author_id":"123e4567-e89b-12d3-a456-426614174001","author_username":"juan_perez","categoria":"venta_oferta","titulo":"Vendo bici","cuerpo":"","tag":null,"lat":null,"lng":null,"zone":null,"regla_resolucion":"claim","resolved":true,"created_at":"2026-09-24T12:00:00Z","expires_at":"2026-10-24T12:00:00Z","items":[]}"#,
        ),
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
        about: "No existe, no es del autor o ya no está visible (no se dice cuál).",
        example: Some(r#"{"error":{"code":"NOT_FOUND","message":"No encontrado"}}"#),
    },
];

/// Arma la entrada de `PATCH /postas/{id}/resolver`: solo el autor, 200.
pub fn route() -> Entry {
    (
        RouteSpec {
            method: Method::Patch,
            path: "/postas/{id}/resolver",
            module: None,
            access: Access::Session,
            about: "Marca la posta propia como resuelta",
            tag: "Postas",
            docs: Some(
                "Solo el autor (`author_id` en el mismo `UPDATE`). `claim` y `consenso` aceptan marca; `expira` se cierra sola (400).",
            ),
            request: None,
            request_example: None,
            responses: RESPONSES,
        },
        web::patch().to(handler),
    )
}
