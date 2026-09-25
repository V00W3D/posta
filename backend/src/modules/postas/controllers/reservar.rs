//! Controlador de reserva: declara `PATCH /postas/{id}/reservar`.
//! Solo declara; un vecino (no el autor) reclama la reserva y responde 200.
//! El id viaja en el path y el reclamante en el extractor `AuthUser`.

use actix_web::web;
use uuid::Uuid;

use crate::modules::postas::services::reservar;
use crate::utils::auth::AuthUser;
use crate::utils::db::Id;
use crate::utils::error::AppError;
use crate::utils::res;
use crate::utils::routes::{Access, DocResponse, Entry, Method, RouteSpec};

/// Reclama la reserva de una posta claim y responde 200.
async fn handler(
    me: AuthUser,
    id: web::Path<Uuid>,
) -> Result<actix_web::HttpResponse, AppError> {
    Ok(res::status(200).json(reservar::execute(id.into_inner(), Id::new(me.user_id)).await?))
}

const RESPONSES: &[DocResponse] = &[
    DocResponse {
        code: 200,
        schema: "Posta",
        about: "Posta reservada (reservada: true). Vence en 24 h.",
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
        about: "No existe o ya no está visible (no se dice cuál).",
        example: Some(r#"{"error":{"code":"NOT_FOUND","message":"No encontrado"}}"#),
    },
    DocResponse {
        code: 409,
        schema: "ErrorEnvelope",
        about: "Otro vecino la tiene reservada y vigente.",
        example: Some(r#"{"error":{"code":"CONFLICT","message":"Conflicto: la posta ya está reservada"}}"#),
    },
];

/// Arma la entrada de `PATCH /postas/{id}/reservar`: vecino autenticado, 200.
pub fn route() -> Entry {
    (
        RouteSpec {
            method: Method::Patch,
            path: "/postas/{id}/reservar",
            module: None,
            access: Access::Session,
            about: "Reserva una posta claim (una activa, vence en 24 h)",
            tag: "Postas",
            docs: Some("El claim crea la reserva (quién + cuándo), no resuelve directo. Solo una activa: segundo claim vigente es 409. Vencida se ignora y se puede reclamar. El autor confirma con resolver."),
            request: None,
            request_example: None,
            responses: RESPONSES,
        },
        web::patch().to(handler),
    )
}
