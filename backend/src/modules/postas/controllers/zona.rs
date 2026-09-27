//! Controlador de verificación de zona: declara `GET /zona/verificar`.
//! Solo declara; el punto viaja en query (`?lat&lng`) y responde 200.

use actix_web::web;

use crate::modules::postas::contracts::ZonaQuery;
use crate::modules::postas::services::zona;
use crate::utils::error::AppError;
use crate::utils::res;
use crate::utils::routes::{Access, DocResponse, Entry, Method, RouteSpec};

/// Verifica si el punto cae en una zona y responde 200.
async fn handler(q: web::Query<ZonaQuery>) -> Result<actix_web::HttpResponse, AppError> {
    let input = q.into_inner();
    <ZonaQuery as validator::Validate>::validate(&input)?;
    Ok(res::status(200).json(zona::execute(input.lat, input.lng).await?))
}

const RESPONSES: &[DocResponse] = &[DocResponse {
    code: 200,
    schema: "VerificarZona",
    about: "Si el punto cae dentro de una zona publicada y cuál.",
    example: Some(r#"{"dentro":true,"zona":"San Miguel de Tucumán","code":"SMT","country":"AR"}"#),
}];

/// Arma la entrada de `GET /zona/verificar`: pública, verifica y responde 200.
pub fn route() -> Entry {
    (
        RouteSpec {
            method: Method::Get,
            path: "/zona/verificar",
            module: None,
            access: Access::Public,
            about: "Verifica si un punto cae dentro de una zona",
            tag: "Postas",
            docs: Some(
                "Evalúa cada `boundary` (`[[lat, lng], ...]`) con ray-casting en Rust, sin PostGIS. Pública: no pide sesión.",
            ),
            request: None,
            request_example: None,
            responses: RESPONSES,
        },
        web::get().to(handler),
    )
}
