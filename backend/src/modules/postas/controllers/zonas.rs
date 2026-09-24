//! Controlador de catálogo de zonas: declara `GET /zonas`.
//! Solo declara; lista código y nombre, responde 200.

use crate::modules::postas::contracts::Zona;
use crate::modules::postas::store::Zonas;
use crate::utils::error::AppError;
use crate::utils::res;
use crate::utils::routes::{Access, DocResponse, Entry, Method, RouteSpec};

/// Lista el catálogo de zonas y responde 200.
async fn handler() -> Result<actix_web::HttpResponse, AppError> {
    let out: Vec<Zona> = Zonas::catalogo().await?;
    Ok(res::status(200).json(out))
}

const RESPONSES: &[DocResponse] = &[DocResponse {
    code: 200,
    schema: "Zona",
    about: "Catálogo de zonas; el `code` es la clave corta de negocio.",
    example: Some(r#"[{"code":"SMT","name":"San Miguel de Tucumán"}]"#),
}];

/// Arma la entrada de `GET /zonas`: pública, lista y responde 200.
pub fn route() -> Entry {
    (
        RouteSpec {
            method: Method::Get,
            path: "/zonas",
            module: None,
            access: Access::Public,
            about: "Lista el catálogo de zonas",
            tag: "Postas",
            docs: Some("Fuente de verdad del frontend: el `code` viaja en `VerificarZona.code`."),
            request: None,
            request_example: None,
            responses: RESPONSES,
        },
        actix_web::web::get().to(handler),
    )
}
