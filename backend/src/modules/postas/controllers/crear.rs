//! Controlador de alta: declara `POST /postas` en el registro único.
//! Solo declara; exige sesión, valida el contrato, publica y responde 201.
//! El autor sale del extractor `AuthUser`, no del body.

use actix_web::web;

use crate::modules::postas::contracts::CrearInput;
use crate::modules::postas::services::crear;
use crate::utils::auth::AuthUser;
use crate::utils::db::Id;
use crate::utils::error::AppError;
use crate::utils::res;
use crate::utils::routes::{Access, DocResponse, Entry, Method, RouteSpec};

/// Publica una posta del portador y responde 201 con `Location: /postas/{id}`.
/// El cuerpo no cambia: el header es aditivo.
async fn handler(me: AuthUser, b: web::Json<CrearInput>) -> Result<actix_web::HttpResponse, AppError> {
    let input = b.into_inner();
    <CrearInput as validator::Validate>::validate(&input)?;
    let out = crear::execute(Id::new(me.user_id), input).await?;
    let location = format!("/postas/{}", out.id);
    let mut res = res::status(201).json(out);
    res.headers_mut().insert(
        actix_web::http::header::LOCATION,
        location.parse().map_err(|e| AppError::internal(format!("location: {e}")))?,
    );
    Ok(res)
}

const RESPONSES: &[DocResponse] = &[
    DocResponse {
        code: 201,
        schema: "Posta",
        about: "Posta publicada, en formato de feed.",
        example: Some(
            r#"{"id":"123e4567-e89b-12d3-a456-426614174000","author_id":"123e4567-e89b-12d3-a456-426614174001","author_username":"juan_perez","categoria":"venta_oferta","titulo":"Vendo bici","cuerpo":"","tag":null,"lat":null,"lng":null,"zone":null,"regla_resolucion":"expira","resolved":false,"reservada":false,"created_at":"2026-09-24T12:00:00Z","expires_at":"2026-10-24T12:00:00Z","items":[]}"#,
        ),
    },
    DocResponse {
        code: 401,
        schema: "ErrorEnvelope",
        about: "Falta el header `Authorization: Bearer <token>` o la sesión no está activa.",
        example: Some(r#"{"error":{"code":"UNAUTHORIZED","message":"Credenciales inválidas"}}"#),
    },
];

/// Arma la entrada de `POST /postas`: exige sesión, publica y responde 201.
pub fn route() -> Entry {
    (
        RouteSpec {
            method: Method::Post,
            path: "/postas",
            module: None,
            access: Access::Session,
            about: "Publica una posta",
            tag: "Postas",
            docs: Some("Valida título 3–120, cuerpo hasta 2000, lat/lng juntos o ausentes y categoría del catálogo; la autoría es la del token portador."),
            request: Some("PostaInput"),
            request_example: Some(
                r#"{
  "categoria": "venta_oferta",
  "titulo": "Vendo bici",
  "cuerpo": "Rodado 29, poco uso",
  "regla_resolucion": "claim"
}"#,
            ),
            responses: RESPONSES,
        },
        web::post().to(handler),
    )
}
