// TYPE: Functional
// ROLE: Registro de usuario nuevo — crea user + names + last_names + sesión.
// RESPONSIBILITY: Validar input, hashear password, insertar en DB, retornar token.
// MAIN OPERATION: handler() — POST /auth/register con JSON body.

use axum::extract::State;
use axum::Json;
use serde::Deserialize;
use validator::Validate;

use crate::{db, error::AppError, types::Response, validar::validar};

use super::helpers::{fetch_device_type_id, fetch_nationality_id, fetch_role_id, generate_token, hash_password};
use crate::AppState;

#[derive(Deserialize, Validate)]
pub struct Input {
    #[validate(length(min = 3, max = 30, message = "Username: entre 3 y 30 caracteres"))]
    username: String,

    #[validate(email(message = "Email inválido"))]
    email: String,

    #[validate(length(min = 8, message = "Password: mínimo 8 caracteres"))]
    password: String,

    #[validate(length(min = 1, message = "Nombre es obligatorio"))]
    first_name: String,

    #[serde(default)]
    middle_names: Vec<String>,

    #[validate(length(min = 1, message = "Al menos un apellido es obligatorio"))]
    last_names: Vec<String>,

    #[validate(length(min = 2, max = 2, message = "ISO2 debe tener 2 caracteres"))]
    nationality_iso2: String,
}

#[derive(serde::Serialize)]
pub struct Output {
    pub token: String,
    pub user_id: uuid::Uuid,
}

pub async fn handler(
    State(_state): State<AppState>,
    Json(input): Json<Input>,
) -> Response<Json<Output>> {
    validar(&input)?;

    let pass_hash = hash_password(&input.password)?;
    let role_id = fetch_role_id("user").await?;
    let nationality_id = fetch_nationality_id(&input.nationality_iso2).await?;
    let device_type_id = fetch_device_type_id("web").await?;
    let (token, token_hash) = generate_token();

    let mut tx = db::POOL.begin().await?;

    let user_id: uuid::Uuid = sqlx::query_scalar(
        "INSERT INTO users (username, pass_hash, email, role_id, nationality_id) VALUES ($1, $2, $3, $4, $5) RETURNING id",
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
                return AppError::Conflict("El nombre de usuario ya existe".into());
            }
            if db.constraint() == Some("users_email_key") {
                return AppError::Conflict("El email ya está registrado".into());
            }
        }
        AppError::Internal(e)
    })?;

    // Nombres
    sqlx::query("INSERT INTO user_names (user_id, kind, name, position) VALUES ($1, 'first', $2, 1)")
        .bind(user_id).bind(&input.first_name)
        .execute(&mut *tx).await?;

    for (i, name) in input.middle_names.iter().enumerate() {
        if !name.is_empty() {
            sqlx::query("INSERT INTO user_names (user_id, kind, name, position) VALUES ($1, 'middle', $2, $3)")
                .bind(user_id).bind(name).bind((i + 1) as i16)
                .execute(&mut *tx).await?;
        }
    }

    // Apellidos
    for (i, last_name) in input.last_names.iter().enumerate() {
        if !last_name.is_empty() {
            sqlx::query("INSERT INTO user_last_names (user_id, last_name, position) VALUES ($1, $2, $3)")
                .bind(user_id).bind(last_name).bind((i + 1) as i16)
                .execute(&mut *tx).await?;
        }
    }

    // Dispositivo + sesión
    let fingerprint = format!("register-{}", user_id);
    let device_id: uuid::Uuid = sqlx::query_scalar(
        "INSERT INTO devices (device_type_id, fingerprint_hash, last_user_agent) VALUES ($1, $2, 'posta-register') RETURNING id",
    )
    .bind(device_type_id).bind(&fingerprint)
    .fetch_one(&mut *tx).await?;

    sqlx::query("INSERT INTO sessions (user_id, device_id, token_hash, expires_at) VALUES ($1, $2, $3, now() + interval '30 days')")
        .bind(user_id).bind(device_id).bind(&token_hash)
        .execute(&mut *tx).await?;

    tx.commit().await?;
    tracing::info!("usuario registrado: {} ({})", input.username, user_id);

    Ok(Json(Output { token, user_id }))
}
