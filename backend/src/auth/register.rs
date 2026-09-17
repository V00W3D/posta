// TYPE: Functional
// ROLE: Registro de usuario nuevo — crea user + names + sesión.
// RESPONSIBILITY: Validar input, hashear password, insertar en DB con transacción, retornar token.
// MAIN OPERATION: handler() — POST /register con JSON body.

use axum::Json;
use serde::Deserialize;
use validator::Validate;

use crate::config::pgsql as db;
use crate::utils::error::AppError;
use crate::utils::types::Response;
use crate::utils::validate::validate;

use super::helpers::*;

// ── I/O ───────────────────────────────────────────────────────────

#[derive(Deserialize, Validate)]
pub struct Input {
    #[validate(length(min = 3, max = 30))]
    username: String,
    #[validate(email)]
    email: String,
    #[validate(length(min = 8))]
    password: String,
    #[validate(length(min = 1))]
    first_name: String,
    #[serde(default)]
    middle_names: Vec<String>,
    #[validate(length(min = 1))]
    last_names: Vec<String>,
    #[validate(length(min = 2, max = 2))]
    nationality_iso2: String,
}

#[derive(serde::Serialize)]
pub struct Output {
    pub token: String,
    pub user_id: uuid::Uuid,
}

// ── Handler ───────────────────────────────────────────────────────

pub async fn handler(Json(input): Json<Input>) -> Response<Json<Output>> {
    validate(&input)?;

    let pass_hash = hash_password(&input.password)?;
    let role_id = fetch_role_id("user").await?;
    let nationality_id = fetch_nationality_id(&input.nationality_iso2).await?;
    let device_type_id = fetch_device_type_id("web").await?;
    let (token, token_hash) = generate_token();

    let mut tx = db::POOL.begin().await?;

    let user_id: uuid::Uuid = tx_scalar!(
        &mut tx,
        "INSERT INTO users (username, pass_hash, email, role_id, nationality_id) VALUES ($1, $2, $3, $4, $5) RETURNING id",
        [&input.username, &pass_hash, &input.email, role_id, nationality_id]
    )
    .map_err(|e| {
        AppError::from_unique(e, &[
            ("users_username_key", "username"),
            ("users_email_key", "email"),
        ])
    })?;

    // Primer nombre
    tx!(&mut tx, "INSERT INTO user_names (user_id, kind, name, position) VALUES ($1, 'first', $2, 1)", [user_id, input.first_name])?;

    // Nombres adicionales
    for (i, name) in input.middle_names.iter().enumerate() {
        if !name.is_empty() {
            tx!(&mut tx, "INSERT INTO user_names (user_id, kind, name, position) VALUES ($1, 'additional', $2, $3)", [user_id, name, (i + 1) as i16])?;
        }
    }

    // Apellidos
    for (i, last_name) in input.last_names.iter().enumerate() {
        if !last_name.is_empty() {
            tx!(&mut tx, "INSERT INTO user_names (user_id, kind, name, position) VALUES ($1, 'last', $2, $3)", [user_id, last_name, (i + 1) as i16])?;
        }
    }

    let fingerprint = format!("register-{}", user_id);
    let device_id: uuid::Uuid = tx_scalar!(
        &mut tx,
        "INSERT INTO devices (device_type_id, fingerprint_hash, last_user_agent) VALUES ($1, $2, 'posta-register') RETURNING id",
        [device_type_id, fingerprint]
    )?;

    tx!(
        &mut tx,
        "INSERT INTO sessions (user_id, device_id, token_hash, expires_at) VALUES ($1, $2, $3, now() + interval '30 days')",
        [user_id, device_id, token_hash]
    )?;

    tx.commit().await?;
    tracing::info!("Registered user: {} ({})", input.username, user_id);

    Ok(Json(Output { token, user_id }))
}
