// TYPE: Functional
// ROLE: Registro de usuario nuevo — crea user + names + last_names + sesión.
// RESPONSIBILITY: Validar input, hashear password, insertar en DB, retornar token.
// MAIN OPERATION: handler() — POST /auth/register con JSON body.

use axum::extract::State;
use axum::Json;

use super::AuthError;
use super::helpers::{fetch_device_type_id, fetch_nationality_id, fetch_role_id, generate_token, hash_password};
use crate::AppState;

#[derive(serde::Deserialize)]
pub struct RegisterInput {
    pub username: String,
    pub email: String,
    pub password: String,
    pub first_name: String,
    #[serde(default)]
    pub middle_names: Vec<String>,
    #[serde(default)]
    pub last_names: Vec<String>,
    pub nationality_iso2: String,
}

#[derive(serde::Serialize)]
pub struct RegisterOutput {
    pub token: String,
    pub user_id: uuid::Uuid,
}

/// POST /auth/register — crea usuario + sesión en una transacción.
pub async fn handler(
    State(state): State<AppState>,
    Json(input): Json<RegisterInput>,
) -> Result<Json<RegisterOutput>, AuthError> {
    // ── Validación ──────────────────────────────────────────────
    if input.username.len() < 3 || input.username.len() > 30 {
        return Err(AuthError::Validation("Username: entre 3 y 30 caracteres".into()));
    }
    if input.password.len() < 8 {
        return Err(AuthError::Validation("Password: mínimo 8 caracteres".into()));
    }
    if input.first_name.is_empty() {
        return Err(AuthError::Validation("Nombre es obligatorio".into()));
    }
    if input.last_names.is_empty() {
        return Err(AuthError::Validation("Al menos un apellido es obligatorio".into()));
    }

    // ── Preparar datos ──────────────────────────────────────────
    let pass_hash = hash_password(&input.password)?;
    let role_id = fetch_role_id(&state.pool, "user").await?;
    let nationality_id = fetch_nationality_id(&state.pool, &input.nationality_iso2).await?;
    let device_type_id = fetch_device_type_id(&state.pool, "web").await?;
    let (token, token_hash) = generate_token();

    // ── Transacción ─────────────────────────────────────────────
    let mut tx = state.pool.begin().await?;

    // Crear usuario
    let user_id: uuid::Uuid = sqlx::query_scalar(
        r#"
        INSERT INTO users (username, pass_hash, email, role_id, nationality_id)
        VALUES ($1, $2, $3, $4, $5)
        RETURNING id
        "#,
    )
    .bind(&input.username)
    .bind(&pass_hash)
    .bind(&input.email)
    .bind(role_id)
    .bind(nationality_id)
    .fetch_one(&mut *tx)
    .await
    .map_err(|e| {
        if let sqlx::Error::Database(ref db) = e {
            if db.constraint() == Some("users_username_key") {
                return AuthError::UsernameTaken;
            }
            if db.constraint() == Some("users_email_key") {
                return AuthError::EmailTaken;
            }
        }
        AuthError::Internal(e)
    })?;

    // Crear primer nombre
    sqlx::query(
        "INSERT INTO user_names (user_id, kind, name, position) VALUES ($1, 'first', $2, 1)",
    )
    .bind(user_id)
    .bind(&input.first_name)
    .execute(&mut *tx)
    .await?;

    // Crear nombres medios
    for (i, name) in input.middle_names.iter().enumerate() {
        if !name.is_empty() {
            sqlx::query(
                "INSERT INTO user_names (user_id, kind, name, position) VALUES ($1, 'middle', $2, $3)",
            )
            .bind(user_id)
            .bind(name)
            .bind((i + 1) as i16)
            .execute(&mut *tx)
            .await?;
        }
    }

    // Crear apellidos
    for (i, last_name) in input.last_names.iter().enumerate() {
        if !last_name.is_empty() {
            sqlx::query(
                "INSERT INTO user_last_names (user_id, last_name, position) VALUES ($1, $2, $3)",
            )
            .bind(user_id)
            .bind(last_name)
            .bind((i + 1) as i16)
            .execute(&mut *tx)
            .await?;
        }
    }

    // Crear dispositivo
    let fingerprint = format!("register-{}", user_id); // TODO: real fingerprint
    let device_id: uuid::Uuid = sqlx::query_scalar(
        r#"
        INSERT INTO devices (device_type_id, fingerprint_hash, last_user_agent)
        VALUES ($1, $2, 'posta-register')
        RETURNING id
        "#,
    )
    .bind(device_type_id)
    .bind(&fingerprint)
    .fetch_one(&mut *tx)
    .await?;

    // Crear sesión
    sqlx::query(
        r#"
        INSERT INTO sessions (user_id, device_id, token_hash, expires_at)
        VALUES ($1, $2, $3, now() + interval '30 days')
        "#,
    )
    .bind(user_id)
    .bind(device_id)
    .bind(&token_hash)
    .fetch_one(&mut *tx)
    .await?;

    tx.commit().await?;

    tracing::info!("usuario registrado: {} ({})", input.username, user_id);

    Ok(Json(RegisterOutput { token, user_id }))
}
