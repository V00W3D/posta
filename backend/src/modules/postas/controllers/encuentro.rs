//! Controlador del encuentro: `POST /postas/{id}/encuentro`.
//! Solo declara; un participante fija lugar y cuándo (se guardan como
//! items) y deja constancia en el chat. Responde 201.

use actix_web::web;
use uuid::Uuid;

use crate::modules::postas::contracts::mensajes::EncuentroInput;
use crate::modules::postas::services::mensajes as svc;
use crate::utils::auth::AuthUser;
use crate::utils::db::Id;
use crate::utils::error::AppError;
use crate::utils::res;
use crate::utils::routes::{Access, DocResponse, Entry, Method, RouteSpec};

/// Fija el encuentro y responde 201 con el mensaje de constancia.
async fn handler(
    me: AuthUser,
    id: web::Path<Uuid>,
    b: web::Json<EncuentroInput>,
) -> Result<actix_web::HttpResponse, AppError> {
    let input = b.into_inner();
    <EncuentroInput as validator::Validate>::validate(&input)?;
    Ok(res::status(201).json(
        svc::encuentro(
            id.into_inner(),
            Id::new(me.user_id),
            input.lugar,
            input.cuando,
        )
        .await?,
    ))
}

const RESPONSES: &[DocResponse] = &[
    DocResponse {
        code: 201,
        schema: "PostaMensaje",
        about: "Encuentro guardado como items + mensaje de constancia en el chat.",
        example: Some(
            r#"{"id":"123e4567-e89b-12d3-a456-426614174000","author_id":"123e4567-e89b-12d3-a456-426614174001","cuerpo":"encuentro fijado: plaza central — mañana 18h","created_at":"2026-09-24T12:00:00Z"}"#,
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
        about: "La posta no existe, está borrada o no sos participante (no se dice cuál).",
        example: Some(r#"{"error":{"code":"NOT_FOUND","message":"No encontrado"}}"#),
    },
];

/// Arma la entrada de `POST /postas/{id}/encuentro`: participantes, 201.
pub fn route() -> Entry {
    (
        RouteSpec {
            method: Method::Post,
            path: "/postas/{id}/encuentro",
            module: None,
            access: Access::Session,
            about: "Fija el encuentro de la posta (lugar y cuándo)",
            tag: "Postas",
            docs: Some(
                "Solo participantes (autor de la posta o autor de algún mensaje). Guarda un item `date` + un `attribute` y deja constancia en el chat.",
            ),
            request: Some("EncuentroInput"),
            request_example: Some(r#"{"lugar": "plaza central", "cuando": "mañana 18h"}"#),
            responses: RESPONSES,
        },
        web::post().to(handler),
    )
}
