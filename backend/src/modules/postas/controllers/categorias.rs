//! Controlador de catálogo: declara `GET /categorias`.
//! Solo declara; lista el catálogo activo y responde 200.

use crate::modules::postas::contracts::Categoria;
use crate::modules::postas::services::categorias;
use crate::utils::error::AppError;
use crate::utils::res;
use crate::utils::routes::{Access, DocResponse, Entry, Method, RouteSpec};

/// Lista el catálogo activo y responde 200.
async fn handler() -> Result<actix_web::HttpResponse, AppError> {
    let out: Vec<Categoria> = categorias::execute().await?;
    Ok(res::status(200).json(out))
}

const RESPONSES: &[DocResponse] = &[
    DocResponse {
        code: 200,
        schema: "Categoria",
        about: "Catálogo activo en orden de UI; el `slug` es la clave de negocio.",
        example: Some(
            r##"[{"slug":"venta_oferta","label_es":"Venta/Oferta","accent_hex":"#B7791F"}]"##,
        ),
    },
];

/// Arma la entrada de `GET /categorias`: pública, lista y responde 200.
pub fn route() -> Entry {
    (
        RouteSpec {
            method: Method::Get,
            path: "/categorias",
            module: None,
            access: Access::Public,
            about: "Lista el catálogo de categorías",
            tag: "Postas",
            docs: Some("Fuente de verdad del frontend: el `slug` viaja en `Posta.categoria` y `PostaInput.categoria`."),
            request: None,
            request_example: None,
            responses: RESPONSES,
        },
        actix_web::web::get().to(handler),
    )
}
