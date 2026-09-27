//! Controlador de detalle: declara `GET /postas/{id}` en el registro único.
//! Solo declara; lee el detalle público y responde 200.
//! El id viaja en el path; no pide sesión.

use actix_web::web;
use uuid::Uuid;

use crate::modules::postas::services::detalle;
use crate::utils::error::AppError;
use crate::utils::res;
use crate::utils::routes::{Access, DocResponse, Entry, Method, RouteSpec};

/// Lee el detalle público de la posta con sus items y responde 200.
async fn handler(id: web::Path<Uuid>) -> Result<actix_web::HttpResponse, AppError> {
    Ok(res::status(200).json(detalle::execute(id.into_inner()).await?))
}

const RESPONSES: &[DocResponse] = &[
    DocResponse {
        code: 200,
        schema: "Posta",
        about: "Detalle público con items (incluye resueltas, que el frontend muestra atenuadas).",
        example: Some(
            r#"{"id":"123e4567-e89b-12d3-a456-426614174000","author_id":"123e4567-e89b-12d3-a456-426614174001","author_username":"juan_perez","categoria":"venta_oferta","titulo":"Vendo bici","cuerpo":"Rodado 29","tag":null,"lat":-26.83,"lng":-65.2,"zone":null,"regla_resolucion":"claim","resolved":false,"created_at":"2026-09-24T12:00:00Z","expires_at":"2026-10-24T12:00:00Z","items":[{"kind":"attribute","label":"Precio","data":{"key":"precio","value":"1500"},"position":1}]}"#,
        ),
    },
    DocResponse {
        code: 404,
        schema: "ErrorEnvelope",
        about: "No existe, está borrada o expiró (no se dice cuál).",
        example: Some(r#"{"error":{"code":"NOT_FOUND","message":"No encontrado"}}"#),
    },
];

/// Arma la entrada de `GET /postas/{id}`: pública, lee y responde 200.
pub fn route() -> Entry {
    (
        RouteSpec {
            method: Method::Get,
            path: "/postas/{id}",
            module: None,
            access: Access::Public,
            about: "Lee el detalle público de una posta",
            tag: "Postas",
            docs: Some(
                "No borrada y vigente; devuelve la fila aunque esté resuelta. Incluye `items` ordenados por position (vacío si no tiene). Borrada o expirada es 404 sin oráculo.",
            ),
            request: None,
            request_example: None,
            responses: RESPONSES,
        },
        web::get().to(handler),
    )
}
