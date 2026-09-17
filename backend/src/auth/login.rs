// TYPE: Functional
// ROLE: Login de usuario — valida credenciales, crea device + sesión.
// RESPONSIBILITY: Verificar password con argon2, resolver/crear device, emitir token.
// MAIN OPERATION: handler() — POST /auth/login con JSON body.

use axum::extract::State;
use axum::Json;

use super::{AuthError, SessionToken};
use crate::AppState;

#[derive(serde::Deserialize)]
pub struct LoginInput {
    pub email: String,
    pub password: String,
    /// SHA-256 hex del fingerprint del dispositivo (64 chars).
    /// Si no se provee, se crea un device genérico.
    #[serde(default)]
    pub device_fingerprint: Option<String>,
    /// User-Agent del navegador para auditoría.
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
    // ── Buscar usuario por email ────────────────────────────────
    let row: (uuid::Uuid, String, String) = sqlx::query_as(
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

    let (user_id, username, pass_hash) = row;

    // ── Verificar password ──────────────────────────────────────
    use argon2::password_hash::phc::PasswordHash;
    use argon2::PasswordVerifier;

    let parsed_hash = PasswordHash::new(&pass_hash)
        .map_err(|_| AuthError::InvalidCredentials)?;

    argon2::Argon2::default()
        .verify_password(input.password.as_bytes(), &parsed_hash)
        .map_err(|_| AuthError::InvalidCredentials)?;

    // ── Resolver o crear dispositivo ────────────────────────────
    let device_type_id: uuid::Uuid = sqlx::query_scalar(
        "SELECT id FROM device_types WHERE name = 'web'",
    )
    .fetch_one(&state.pool)
    .await?;

    let fingerprint = input
        .device_fingerprint
        .unwrap_or_else(|| format!("anon-{}", user_id));

    // Buscar device existente o crearlo
    let device_id: uuid::Uuid = sqlx::query_scalar(
        "SELECT id FROM devices WHERE fingerprint_hash = $1",
    )
    .bind(&fingerprint)
    .fetch_optional(&state.pool)
    .await?
    .unwrap_or_else(|| uuid::Uuid::nil());

    let device_id = if device_id == uuid::Uuid::nil() {
        // Crear nuevo device
        sqlx::query_scalar(
            r#"
            INSERT INTO devices (device_type_id, fingerprint_hash, last_ip, last_user_agent)
            VALUES ($1, $2, NULL, $3)
            RETURNING id
            "#,
        )
        .bind(device_type_id)
        .bind(&fingerprint)
        .bind(&input.user_agent)
        .fetch_one(&state.pool)
        .await?
    } else {
        // Actualizar last_seen
        sqlx::query(
            "UPDATE devices SET last_seen_at = now(), last_user_agent = $2 WHERE id = $1",
        )
        .bind(device_id)
        .bind(&input.user_agent)
        .execute(&state.pool)
        .await?;
        device_id
    };

    // ── Crear sesión ────────────────────────────────────────────
    let token = SessionToken::generate();
    let token_hash = token.hash();

    if input.remember_me {
        sqlx::query(
            r#"
            INSERT INTO sessions (user_id, device_id, token_hash, expires_at)
            VALUES ($1, $2, $3, now() + interval '90 days')
            "#,
        )
        .bind(user_id)
        .bind(device_id)
        .bind(&token_hash)
        .fetch_one(&state.pool)
        .await?;
    } else {
        sqlx::query(
            r#"
            INSERT INTO sessions (user_id, device_id, token_hash, expires_at)
            VALUES ($1, $2, $3, now() + interval '7 days')
            "#,
        )
        .bind(user_id)
        .bind(device_id)
        .bind(&token_hash)
        .fetch_one(&state.pool)
        .await?;
    }

    tracing::info!("login exitoso: {} ({})", username, user_id);

    Ok(Json(LoginOutput {
        token: token.0,
        user_id,
        username,
    }))
}
