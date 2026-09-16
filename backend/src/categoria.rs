// TYPE: Functional
// ROLE: Catálogo de categorías: expone GET /categorias con las filas activas.
// RESPONSIBILITY: Servir el catálogo (única fuente de verdad del dominio)
//                 ordenado por sort_order, para que el frontend arme el
//                 formulario, los filtros y la metadata de presentación sin
//                 hardcodear ninguna lista en código.
// MAIN OPERATION: router() — monta GET /categorias; list_categorias() lee el
//                 catálogo activo y lo devuelve como { "data": [...] }.

use axum::{Json, Router, extract::State, routing::get};
use serde::Serialize;
use serde_json::json;
use sqlx::postgres::PgRow;
use sqlx::{FromRow, Row};
use uuid::Uuid;

use crate::AppState;
use crate::cartel::ApiError;

/// Categoría tal como la expone la API (mismo snake_case del SQL → JSON).
/// `slug` es la clave estable de negocio que consume el frontend; `label_es`
/// y `label_en` resuelven el texto en cada idioma; `accent_hex` e `icon`
/// alimentan la presentación sin duplicar el catálogo en el cliente.
#[derive(Debug, Clone, Serialize)]
pub struct CategoriaOut {
    pub id: Uuid,
    pub slug: String,
    pub label_es: String,
    pub label_en: String,
    pub accent_hex: String,
    pub icon: String,
    pub sort_order: i16,
}

/// FromRow manual (sin macro): mapea las columnas del catálogo activo.
impl<'r> FromRow<'r, PgRow> for CategoriaOut {
    fn from_row(row: &'r PgRow) -> Result<Self, sqlx::Error> {
        Ok(CategoriaOut {
            id: row.try_get("id")?,
            slug: row.try_get("slug")?,
            label_es: row.try_get("label_es")?,
            label_en: row.try_get("label_en")?,
            accent_hex: row.try_get("accent_hex")?,
            icon: row.try_get("icon")?,
            sort_order: row.try_get("sort_order")?,
        })
    }
}

/// GET /categorias — catálogo activo ordenado por sort_order.
/// El frontend lo consume para formularios, filtros y badges; si una
/// categoría se desactiva, deja de aparecer aquí sin tocar código.
async fn list_categorias(
    State(state): State<AppState>,
) -> Result<Json<serde_json::Value>, ApiError> {
    let categorias: Vec<CategoriaOut> = sqlx::query_as::<_, CategoriaOut>(
        "SELECT id, slug, label_es, label_en, accent_hex, icon, sort_order
         FROM categorias WHERE active = TRUE ORDER BY sort_order",
    )
    .fetch_all(&state.pool)
    .await?;
    Ok(Json(json!({ "data": categorias })))
}

/// Router del módulo: expone el catálogo de categorías sobre el estado compartido.
pub fn router() -> Router<AppState> {
    Router::new().route("/categorias", get(list_categorias))
}

// Nota: sin tests unitarios acá — el handler es una lectura directa del
// catálogo sin lógica de decisión; la verificación de contrato se hace por
// integración (curl GET /categorias + POST /carteles con slugs del catálogo).
