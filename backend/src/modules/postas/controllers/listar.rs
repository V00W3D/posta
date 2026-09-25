//! Controlador de listado: declara `GET /postas` en el registro único.
//! Solo declara; lista la cartelera activa y responde 200.

use crate::modules::postas::contracts::Posta;
use crate::modules::postas::services::listar;
use crate::utils::error::AppError;
use crate::utils::res;
use crate::utils::routes::{Access, DocResponse, Entry, Method, RouteSpec};

/// Lista la cartelera activa y responde 200.
async fn handler() -> Result<actix_web::HttpResponse, AppError> {
    let out: Vec<Posta> = listar::execute().await?;
    Ok(res::status(200).json(out))
}

const RESPONSES: &[DocResponse] = &[
    DocResponse {
        code: 200,
        schema: "Posta",
        about: "Cartelera activa (no borradas, no resueltas, vigentes), de nuevas a viejas.",
        example: Some(
            r#"[{"id":"123e4567-e89b-12d3-a456-426614174000","author_id":"123e4567-e89b-12d3-a456-426614174001","author_username":"juan_perez","categoria":"venta_oferta","titulo":"Vendo bici","cuerpo":"Rodado 29","tag":null,"lat":-26.83,"lng":-65.2,"zone":null,"regla_resolucion":"claim","resolved":false,"reservada":false,"created_at":"2026-09-24T12:00:00Z","expires_at":"2026-10-24T12:00:00Z","items":[]}]"#,
        ),
    },
];

/// Arma la entrada de `GET /postas`: pública, lista y responde 200.
pub fn route() -> Entry {
    (
        RouteSpec {
            method: Method::Get,
            path: "/postas",
            module: None,
            access: Access::Public,
            about: "Lista la cartelera activa",
            tag: "Postas",
            docs: Some("Lee `v_postas_activas`: no borradas, no resueltas y vigentes, de nuevas a viejas."),
            request: None,
            request_example: None,
            responses: RESPONSES,
        },
        actix_web::web::get().to(handler),
    )
}
