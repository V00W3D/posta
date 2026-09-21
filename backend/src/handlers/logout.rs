// TYPE: Functional
// ROLE: Handler stub — se migra a actix+tokio-postgres caso por caso.
// RESPONSIBILITY: Placeholder para que compile el spike de /health.
use actix_web::{HttpResponse, web};
use crate::error::AppError;

pub async fn handler() -> Result<HttpResponse, AppError> {
    Ok(HttpResponse::Ok().json(serde_json::json!({"status":"stub"})))
}
