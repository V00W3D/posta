// TYPE: Functional
// ROLE: Login de usuario — valida credenciales, crea device + sesión.
// RESPONSIBILITY: Verificar password, resolver/crear device, emitir token.
// MAIN OPERATION: handler() — POST /auth/login con JSON body.

use axum::extract::State;
use axum::Json;
use serde::Deserialize;
use validator::Validate;

use crate::{q_as, x, db, error::AppError, types::Response, validar::validar};

use super::helpers::{fetch_device_type_id, generate_token, verify_password};
use crate::AppState;

#[derive(Deserialize, Validate)]
pub struct Input {
    #[validate(email(message = "Email inválido"))]
    email: String,

    #[validate(length(min = 1, message = "Password es obligatorio"))]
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

pub async fn handler(
    State(_state): State<AppState>,
    Json(input): Json<Input>,
) -> Response<Json<Output>> {
    validar(&input)?;

    let rows = q_as!(
        (uuid::Uuid, String, String),
        "SELECT id, username, pass_hash FROM users WHERE email = $1 AND deleted = FALSE",
        [input.email]
    )?;
    let (user_id, username, pass_hash) = rows.into_iter().next().ok_or(AppError::Unauthorized)?;

    verify_password(&input.password, &pass_hash)?;

    let device_type_id = fetch_device_type_id("web").await?;
    let fingerprint = input.device_fingerprint.unwrap_or_else(|| format!("anon-{}", user_id));

    let existing = q_as!((uuid::Uuid,), "SELECT id FROM devices WHERE fingerprint_hash = $1", [&fingerprint])?;
    let device_id = match existing.into_iter().next().map(|(id,)| id) {
        Some(id) => {
            x!("UPDATE devices SET last_seen_at = now(), last_user_agent = $2 WHERE id = $1", [id, input.user_agent])?;
            id
        }
        None => {
            sqlx::query_scalar("INSERT INTO devices (device_type_id, fingerprint_hash, last_user_agent) VALUES ($1, $2, $3) RETURNING id")
                .bind(device_type_id).bind(&fingerprint).bind(&input.user_agent)
                .fetch_one(&*db::POOL).await?
        }
    };

    let (token, token_hash) = generate_token();
    if input.remember_me {
        x!("INSERT INTO sessions (user_id, device_id, token_hash, expires_at) VALUES ($1, $2, $3, now() + interval '90 days')", [user_id, device_id, token_hash])?;
    } else {
        x!("INSERT INTO sessions (user_id, device_id, token_hash, expires_at) VALUES ($1, $2, $3, now() + interval '7 days')", [user_id, device_id, token_hash])?;
    }

    tracing::info!("login exitoso: {} ({})", username, user_id);
    Ok(Json(Output { token, user_id, username }))
}
