//! Controlador de listado: declara `GET /postas` en el registro único.
//! Solo declara; lista la cartelera activa paginada y responde 200.

use serde::Deserialize;

use crate::modules::postas::contracts::Posta;
use crate::modules::postas::services::listar;
use crate::utils::error::AppError;
use crate::utils::res;
use crate::utils::routes::{Access, DocResponse, Entry, Method, RouteSpec};

/// Paginado de la cartelera: `?limit` (default 100, máx 200) y `?offset`
/// (default 0). Sin params devuelve lo mismo que antes para los volúmenes
/// actuales; el orden no cambia (nuevas a viejas).
#[derive(Deserialize)]
struct Paginado {
    limit: Option<i64>,
    offset: Option<i64>,
}

/// Lista la cartelera activa paginada y responde 200.
async fn handler(q: actix_web::web::Query<Paginado>) -> Result<actix_web::HttpResponse, AppError> {
    let out: Vec<Posta> = listar::execute(q.limit, q.offset).await?;
    Ok(res::status(200).json(out))
}

const RESPONSES: &[DocResponse] = &[
    DocResponse {
        code: 200,
        schema: "Posta",
        about: "Cartelera activa (no borradas, no resueltas, vigentes), de nuevas a viejas. `?limit` default 100 máx 200, `?offset` default 0.",
        example: Some(
            r#"[{"id":"123e4567-e89b-12d3-a456-426614174000","author_id":"123e4567-e89b-12d3-a456-426614174001","author_username":"juan_perez","categoria":"venta_oferta","titulo":"Vendo bici","cuerpo":"Rodado 29","tag":null,"lat":-26.83,"lng":-65.2,"zone":null,"regla_resolucion":"claim","resolved":false,"reservada":false,"created_at":"2026-09-24T12:00:00Z","expires_at":"2026-10-24T12:00:00Z","items":[]}]"#,
        ),
    },
];

/// Arma la entrada de `GET /postas`: pública, lista paginado y responde 200.
pub fn route() -> Entry {
    (
        RouteSpec {
            method: Method::Get,
            path: "/postas",
            module: None,
            access: Access::Public,
            about: "Lista la cartelera activa",
            tag: "Postas",
            docs: Some("Lee `v_postas_activas`: no borradas, no resueltas y vigentes, de nuevas a viejas. Paginado con `?limit` (default 100, máx 200) y `?offset` (default 0)."),
            request: None,
            request_example: None,
            responses: RESPONSES,
        },
        actix_web::web::get().to(handler),
    )
}
