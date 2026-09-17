// TYPE: Functional
// ROLE: Login de usuario — valida credenciales, crea device + sesión.
// RESPONSIBILITY: Verificar password, resolver/crear device, emitir token.
// MAIN OPERATION: handler() — POST /login con JSON body.

use axum::Json;
use serde::Deserialize;
use validator::Validate;

use crate::utils::error::AppError;
use crate::utils::types::Response;
use crate::utils::validar::validar;

use super::helpers::*;

// ── I/O ───────────────────────────────────────────────────────────

#[derive(Deserialize, Validate)]
pub struct Input {
    #[validate(email)]
    email: String,
    #[validate(length(min = 1))]
    password: String,
    #[serde(default)]
    device_fingerprint: Option<String>,
    #[serde(default)]
    user_agent: Option<String>,
    #[serde(default)]
    remember_me: bool,
}

#[derive(serde::Serialize)]
pub struct Output {
    pub token: String,
    pub user_id: uuid::Uuid,
    pub username: String,
}

// ── Handler ───────────────────────────────────────────────────────

pub async fn handler(Json(input): Json<Input>) -> Response<Json<Output>> {
    validar(&input)?;

    use sqlx::Row;
    let row = q1!("SELECT id, username, pass_hash FROM users WHERE email = $1 AND deleted = FALSE", [input.email])
        .map_err(|e| match e {
            AppError::NotFound => AppError::Unauthorized,
            other => other,
        })?;
    let user_id: uuid::Uuid = row.get("id");
    let username: String = row.get("username");
    let pass_hash: String = row.get("pass_hash");

    verify_password(&input.password, &pass_hash)?;

    let device_type_id = fetch_device_type_id("web").await?;
    let fingerprint = input.device_fingerprint.unwrap_or_else(|| format!("anon-{}", user_id));
    let device_id = upsert_device(&fingerprint, device_type_id, &input.user_agent).await?;

    let dias = if input.remember_me { 90 } else { 7 };
    let token = crear_sesion(user_id, device_id, dias).await?;

    tracing::info!("login exitoso: {} ({})", username, user_id);
    Ok(Json(Output { token, user_id, username }))
}
