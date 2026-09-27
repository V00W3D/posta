//! Controlador de plantilla: declara `GET /plantillas/{categoria}`.
//! Solo declara; devuelve el esquema público y responde 200.

use actix_web::web;

use crate::modules::postas::contracts::Plantilla;
use crate::modules::postas::services::plantilla;
use crate::utils::error::AppError;
use crate::utils::res;
use crate::utils::routes::{Access, DocResponse, Entry, Method, RouteSpec};

/// Devuelve el esquema de la categoría y responde 200.
async fn handler(path: web::Path<String>) -> Result<actix_web::HttpResponse, AppError> {
    let out: Plantilla = plantilla::execute(path.into_inner()).await?;
    Ok(res::status(200).json(out))
}

const RESPONSES: &[DocResponse] = &[
    DocResponse {
        code: 200,
        schema: "Plantilla",
        about: "Esquema de items de la categoría (vacío = texto libre).",
        example: Some(
            r#"{"categoria":"lugares","esquema":[{"kind":"attribute","key":"rubro","label_es":"Rubro","required":true,"hint":null}]}"#,
        ),
    },
    DocResponse {
        code: 404,
        schema: "ErrorEnvelope",
        about: "La categoría no tiene plantilla.",
        example: Some(r#"{"error":{"code":"NOT_FOUND","message":"No encontrado"}}"#),
    },
];

/// Arma la entrada de `GET /plantillas/{categoria}`: pública y responde 200.
pub fn route() -> Entry {
    (
        RouteSpec {
            method: Method::Get,
            path: "/plantillas/{categoria}",
            module: None,
            access: Access::Public,
            about: "Esquema de items de una categoría",
            tag: "Postas",
            docs: Some(
                "Lista de {kind, key, label_es, required, hint} que el alta exige; lista vacía = texto libre. Pública: no pide sesión.",
            ),
            request: None,
            request_example: None,
            responses: RESPONSES,
        },
        web::get().to(handler),
    )
}
