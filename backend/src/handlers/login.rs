// TYPE: Functional
// ROLE: Handler "loguearse" — valida credenciales y crea sesión.
// RESPONSIBILITY: Solo negocio (autenticar + dispositivo + sesión).
//                  Cumple contracts/login.rs.
// MAIN OPERATION: Contract impl (call).

use crate::contracts::login::{Input, Login, Output};
use crate::crypto::verify_password;
use crate::db::Db;
use crate::error::AppError;
use crate::http::Contract;
use crate::repositories::{create_session, fetch_device_type_id, upsert_device};

#[derive(sqlx::FromRow)]
struct LoginRow {
    id: uuid::Uuid,
    username: String,
    pass_hash: String,
}

impl Contract for Login {
    type I = Input;
    type O = Output;

    async fn call(input: Input) -> Result<Output, AppError> {
        let LoginRow { id: user_id, username, pass_hash } = Db::sql(
            "SELECT id, username, pass_hash FROM users WHERE email = $1 AND deleted = FALSE",
        )
        .bind(input.email)
        .one()
        .await
        .map_err(|e| match e {
            AppError::NotFound => AppError::Unauthorized,
            other => other,
        })?;

        verify_password(&input.password, &pass_hash)?;

        let device_type_id = fetch_device_type_id("web").await?;
        let fingerprint = input.device_fingerprint.unwrap_or_else(|| format!("anon-{}", user_id));
        let device_id = upsert_device(&fingerprint, device_type_id, &input.user_agent).await?;

        let days = if input.remember_me { 90 } else { 7 };
        let token = create_session(user_id, device_id, days).await?;

        tracing::info!("login exitoso: {} ({})", username, user_id);
        Ok(Output { token, user_id, username })
    }
}
