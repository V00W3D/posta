// TYPE: Functional
// ROLE: CRUD mínimo de postas (la cosa real y citable, sin categoría propia).
// RESPONSIBILITY: Alta manual y búsqueda por título — SIN lógica de IA/agente.
// MAIN OPERATION: rutas() — monta GET /postas (búsqueda) y POST /postas (alta).

use axum::http::StatusCode;
use axum::{extract::Query, Json};
use serde::{Deserialize, Serialize};
use sqlx::FromRow;
use uuid::Uuid;
use validator::Validate;

use crate::auth::middleware::AuthUser;
use crate::utils::types::{Data, Response};
use crate::utils::validar::validar;

#[derive(Debug, Deserialize)]
struct BuscarQuery {
    q: Option<String>,
}

#[derive(Debug, Serialize, FromRow)]
pub struct PostaOut {
    pub id: Uuid,
    pub titulo: String,
    pub descripcion: String,
}

#[derive(Debug, Deserialize, Validate)]
struct CreatePostaRequest {
    #[validate(length(min = 3, message = "titulo debe tener al menos 3 caracteres"))]
    titulo: String,
    #[serde(default)]
    descripcion: String,
}

#[derive(Serialize)]
pub struct CreatePostaResponse {
    pub id: Uuid,
}

async fn list_postas(Query(params): Query<BuscarQuery>) -> Response<Json<Data<Vec<PostaOut>>>> {
    let patron = format!("%{}%", params.q.unwrap_or_default());
    let data = q_as!(
        PostaOut,
        "SELECT id, titulo, descripcion FROM postas WHERE deleted = FALSE AND titulo ILIKE $1 ORDER BY created_at DESC LIMIT 20",
        [&patron]
    )?;
    Ok(Json(Data::new(data)))
}

async fn create_posta(
    auth: AuthUser,
    Json(payload): Json<CreatePostaRequest>,
) -> Response<(StatusCode, Json<Data<CreatePostaResponse>>)> {
    validar(&payload)?;

    let id: Uuid = scalar!(
        "INSERT INTO postas (autor_id, titulo, descripcion) VALUES ($1, $2, $3) RETURNING id",
        [auth.user_id, payload.titulo, payload.descripcion]
    )?;

    Ok((
        StatusCode::CREATED,
        Json(Data::new(CreatePostaResponse { id })),
    ))
}

pub fn rutas() -> axum::Router {
    r!(
        ("GET",  "/postas", list_postas),
        ("POST", "/postas", create_posta)
    )
}
