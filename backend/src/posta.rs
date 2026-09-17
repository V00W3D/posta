// TYPE: Functional
// ROLE: CRUD mínimo de postas (la cosa real y citable, sin categoría propia).
// RESPONSIBILITY: Alta manual y búsqueda por título — SIN lógica de IA/agente,
//                 eso pertenece a una fase futura no cubierta por este módulo.
// MAIN OPERATION: router() — monta GET /postas (búsqueda) y POST /postas (alta).

use axum::{
    extract::{Query, State},
    http::{HeaderMap, StatusCode},
    Json, Router,
    routing::get,
};
use serde::Deserialize;
use serde_json::json;
use sqlx::Row;
use uuid::Uuid;

use crate::AppState;
use crate::cartel::ApiError;

/// Query params de GET /postas.
#[derive(Debug, Deserialize)]
struct BuscarQuery {
    q: Option<String>,
}

/// GET /postas?q=texto — búsqueda simple por título (ILIKE).
/// Existe para habilitar "buscar antes de crear" y evitar postas duplicadas
/// del mismo hecho real.
async fn list_postas(
    State(state): State<AppState>,
    Query(params): Query<BuscarQuery>,
) -> Result<Json<serde_json::Value>, ApiError> {
    let patron = format!("%{}%", params.q.unwrap_or_default());
    let rows = sqlx::query(
        "SELECT id, titulo, descripcion FROM postas
         WHERE deleted = FALSE AND titulo ILIKE $1
         ORDER BY created_at DESC LIMIT 20",
    )
    .bind(&patron)
    .fetch_all(&state.pool)
    .await?;
    let data: Vec<_> = rows
        .into_iter()
        .map(|r| {
            json!({
                "id": r.get::<Uuid, _>("id"),
                "titulo": r.get::<String, _>("titulo"),
                "descripcion": r.get::<String, _>("descripcion"),
            })
        })
        .collect();
    Ok(Json(json!({ "data": data })))
}

/// Cuerpo de POST /postas — alta manual, sin hijas en esta primera versión
/// (fechas/ubicaciones/urls/atributos se agregan en un endpoint posterior
/// cuando el frontend los necesite; no bloquear esta fase por eso).
#[derive(Debug, Deserialize)]
struct CreatePostaRequest {
    titulo: String,
    #[serde(default)]
    descripcion: String,
}

/// POST /postas — alta manual (sin IA). Requiere X-Dev-User como autor,
/// mismo mecanismo temporal que /carteles.
async fn create_posta(
    State(state): State<AppState>,
    headers: HeaderMap,
    Json(payload): Json<CreatePostaRequest>,
) -> Result<(StatusCode, Json<serde_json::Value>), ApiError> {
    let autor_id = crate::cartel::dev_author(&headers)?;
    if payload.titulo.chars().count() < 3 {
        return Err(ApiError::Validation(
            "titulo debe tener al menos 3 caracteres".into(),
        ));
    }
    let id: Uuid = sqlx::query_scalar(
        "INSERT INTO postas (autor_id, titulo, descripcion) VALUES ($1, $2, $3) RETURNING id",
    )
    .bind(autor_id)
    .bind(&payload.titulo)
    .bind(&payload.descripcion)
    .fetch_one(&state.pool)
    .await?;
    Ok((StatusCode::CREATED, Json(json!({ "data": { "id": id } }))))
}

/// Router del módulo: búsqueda y alta manual de postas.
pub fn router() -> Router<AppState> {
    Router::new().route("/postas", get(list_postas).post(create_posta))
}
