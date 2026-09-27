//! Controlador de edición: declara `PATCH /postas/{id}`.
//! Solo declara; el autor edita su posta y responde 200 con la posta.

use actix_web::web;
use uuid::Uuid;

use crate::modules::postas::contracts::EditarInput;
use crate::modules::postas::services::editar;
use crate::utils::auth::AuthUser;
use crate::utils::db::Id;
use crate::utils::error::AppError;
use crate::utils::res;
use crate::utils::routes::{Access, DocResponse, Entry, Method, RouteSpec};

/// Edita la posta propia y responde 200 con la posta actualizada.
async fn handler(
    me: AuthUser,
    id: web::Path<Uuid>,
    b: web::Json<EditarInput>,
) -> Result<actix_web::HttpResponse, AppError> {
    let input = b.into_inner();
    <EditarInput as validator::Validate>::validate(&input)?;
    Ok(res::status(200).json(editar::execute(id.into_inner(), Id::new(me.user_id), input).await?))
}

const RESPONSES: &[DocResponse] = &[
    DocResponse {
        code: 200,
        schema: "Posta",
        about: "Posta editada, en formato de feed.",
        example: Some(
            r#"{"id":"123e4567-e89b-12d3-a456-426614174000","author_id":"123e4567-e89b-12d3-a456-426614174001","author_username":"juan_perez","categoria":"venta_oferta","titulo":"Vendo bici impecable","cuerpo":"","tag":null,"lat":null,"lng":null,"zone":null,"regla_resolucion":"expira","resolved":false,"created_at":"2026-09-24T12:00:00Z","expires_at":"2026-10-24T12:00:00Z","items":[]}"#,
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
        about: "No existe, no es del autor o está borrada (no se dice cuál).",
        example: Some(r#"{"error":{"code":"NOT_FOUND","message":"No encontrado"}}"#),
    },
];

/// Arma la entrada de `PATCH /postas/{id}`: solo el autor, responde 200.
pub fn route() -> Entry {
    (
        RouteSpec {
            method: Method::Patch,
            path: "/postas/{id}",
            module: None,
            access: Access::Session,
            about: "Edita la posta propia",
            tag: "Postas",
            docs: Some(
                "Solo el autor; campos opcionales (título, cuerpo, tag, zona, lat/lng juntos, categoría). `resolved` no se edita por acá; ajena o borrada es 404 sin oráculo.",
            ),
            request: Some("EditarPostaInput"),
            request_example: Some(
                r#"{
  "titulo": "Vendo bici impecable"
}"#,
            ),
            responses: RESPONSES,
        },
        web::patch().to(handler),
    )
}
