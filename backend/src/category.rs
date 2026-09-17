// TYPE: Functional
// ROLE: Catálogo de categorías: expone GET /categorias con las filas activas.
// RESPONSIBILITY: Servir el catálogo (única fuente de verdad del dominio) ordenado por sort_order.
// MAIN OPERATION: routes() — monta GET /categorias; list_categories() lee el catálogo activo.

use axum::Json;
use serde::Serialize;
use sqlx::FromRow;
use uuid::Uuid;

use crate::utils::types::{Data, Response};

#[derive(Debug, Clone, Serialize, FromRow)]
pub struct CategoryOut {
    pub id: Uuid,
    pub slug: String,
    pub label_es: String,
    pub label_en: String,
    pub accent_hex: String,
    pub icon: String,
    pub sort_order: i16,
}

async fn list_categories() -> Response<Json<Data<Vec<CategoryOut>>>> {
    let data = q_as!(
        CategoryOut,
        "SELECT id, slug, label_es, label_en, accent_hex, icon, sort_order FROM categorias WHERE active = TRUE ORDER BY sort_order",
        []
    )?;
    Ok(Json(Data::new(data)))
}

pub fn routes() -> axum::Router {
    r!(("GET", "/categorias", list_categories))
}
