// TYPE: Functional
// ROLE: CRUD mínimo de postas (la cosa real y citable, sin categoría propia).
// RESPONSIBILITY: Alta manual y búsqueda por título — SIN lógica de IA/agente.
// MAIN OPERATION: routes() — monta GET /postas (búsqueda) y POST /postas (alta).

use axum::http::StatusCode;
use axum::{extract::Query, Json};
use serde::{Deserialize, Serialize};
use sqlx::FromRow;
use uuid::Uuid;
use validator::Validate;

use crate::auth::middleware::AuthUser;
use crate::utils::types::{Data, Response};
use crate::utils::validate::validate;

#[derive(Debug, Deserialize)]
struct SearchQuery {
    q: Option<String>,
}

#[derive(Debug, Serialize, FromRow)]
pub struct PostOut {
    pub id: Uuid,
    pub titulo: String,
    pub descripcion: String,
}

#[derive(Debug, Deserialize, Validate)]
struct CreatePostRequest {
    #[validate(length(min = 3, message = "titulo must have at least 3 characters"))]
    titulo: String,
    #[serde(default)]
    descripcion: String,
}

#[derive(Serialize)]
pub struct CreatePostResponse {
    pub id: Uuid,
}

async fn list_posts(Query(params): Query<SearchQuery>) -> Response<Json<Data<Vec<PostOut>>>> {
    let pattern = format!("%{}%", params.q.unwrap_or_default());
    let data = q_as!(
        PostOut,
        "SELECT id, titulo, descripcion FROM postas WHERE deleted = FALSE AND titulo ILIKE $1 ORDER BY created_at DESC LIMIT 20",
        [&pattern]
    )?;
    Ok(Json(Data::new(data)))
}

async fn create_post(
    auth: AuthUser,
    Json(payload): Json<CreatePostRequest>,
) -> Response<(StatusCode, Json<Data<CreatePostResponse>>)> {
    validate(&payload)?;

    let id: Uuid = scalar!(
        "INSERT INTO postas (autor_id, titulo, descripcion) VALUES ($1, $2, $3) RETURNING id",
        [auth.user_id, payload.titulo, payload.descripcion]
    )?;

    Ok((
        StatusCode::CREATED,
        Json(Data::new(CreatePostResponse { id })),
    ))
}

pub fn routes() -> axum::Router {
    r!(
        ("GET",  "/postas", list_posts),
        ("POST", "/postas", create_post)
    )
}
