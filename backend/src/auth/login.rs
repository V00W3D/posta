// TYPE: Functional
// ROLE: Login de usuario — valida credenciales, crea device + sesión.
// RESPONSIBILITY: Verificar password, resolver/crear device, emitir token.
// MAIN OPERATION: handler() — POST /auth/login con JSON body.

use axum::extract::State;
use axum::Json;

use super::AuthError;
use super::helpers::{fetch_device_type_id, generate_token, verify_password};
use crate::AppState;

#[derive(serde::Deserialize)]
pub struct LoginInput {
    pub email: String,
    pub password: String,
    /// SHA-256 hex del fingerprint del dispositivo (64 chars).
    #[serde(default)]
    pub device_fingerprint: Option<String>,
    /// User-Agent del navegador.
    #[serde(default)]
    pub user_agent: Option<String>,
    /// "Recordarme": sesión de 90 días en vez de 7.
    #[serde(default)]
    pub remember_me: bool,
}

#[derive(serde::Serialize)]
pub struct LoginOutput {
    pub token: String,
    pub user_id: uuid::Uuid,
    pub username: String,
}

/// POST /auth/login — valida credenciales y crea sesión.
pub async fn handler(
    State(state): State<AppState>,
    Json(input): Json<LoginInput>,
) -> Result<Json<LoginOutput>, AuthError> {
    // ── Buscar usuario ──────────────────────────────────────────
    let (user_id, username, pass_hash): (uuid::Uuid, String, String) = sqlx::query_as(
        r#"
        SELECT id, username, pass_hash
        FROM users
        WHERE email = $1 AND deleted = FALSE
        "#,
    )
    .bind(&input.email)
    .fetch_optional(&state.pool)
    .await?
    .ok_or(AuthError::InvalidCredentials)?;

    // ── Verificar password ──────────────────────────────────────
    verify_password(&input.password, &pass_hash)?;

    // ── Resolver o crear dispositivo ────────────────────────────
    let device_type_id = fetch_device_type_id(&state.pool, "web").await?;
    let fingerprint = input.device_fingerprint.unwrap_or_else(|| format!("anon-{}", user_id));

    let device_id: uuid::Uuid = sqlx::query_scalar(
        "SELECT id FROM devices WHERE fingerprint_hash = $1",
    )
    .bind(&fingerprint)
    .fetch_optional(&state.pool)
    .await?
    .unwrap_or_else(|| uuid::Uuid::nil());

    let device_id = if device_id == uuid::Uuid::nil() {
        sqlx::query_scalar(
            r#"
            INSERT INTO devices (device_type_id, fingerprint_hash, last_user_agent)
            VALUES ($1, $2, $3)
            RETURNING id
            "#,
        )
        .bind(device_type_id)
        .bind(&fingerprint)
        .bind(&input.user_agent)
        .fetch_one(&state.pool)
        .await?
    } else {
        sqlx::query("UPDATE devices SET last_seen_at = now(), last_user_agent = $2 WHERE id = $1")
            .bind(device_id)
            .bind(&input.user_agent)
            .execute(&state.pool)
            .await?;
        device_id
    };

    // ── Crear sesión ────────────────────────────────────────────
    let (token, token_hash) = generate_token();

    if input.remember_me {
        sqlx::query(
            "INSERT INTO sessions (user_id, device_id, token_hash, expires_at) VALUES ($1, $2, $3, now() + interval '90 days')",
        )
        .bind(user_id)
        .bind(device_id)
        .bind(&token_hash)
        .fetch_one(&state.pool)
        .await?;
    } else {
        sqlx::query(
            "INSERT INTO sessions (user_id, device_id, token_hash, expires_at) VALUES ($1, $2, $3, now() + interval '7 days')",
        )
        .bind(user_id)
        .bind(device_id)
        .bind(&token_hash)
        .fetch_one(&state.pool)
        .await?;
    }

    tracing::info!("login exitoso: {} ({})", username, user_id);

    Ok(Json(LoginOutput { token, user_id, username }))
}
