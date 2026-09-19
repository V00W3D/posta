// TYPE: Functional
// ROLE: Handler "loguearse" — valida credenciales y crea sesión.
// RESPONSIBILITY: Solo negocio (autenticar + dispositivo + sesión).
//                  Cumple contracts/login.rs.
// MAIN OPERATION: Contract impl (call).

use crate::contracts::login::{Input, Login, Output};
use crate::crypto::{dummy_hash, verify_password};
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
        // Sin dummy hash, la ausencia de email se nota por tiempo (enumera cuentas).
        let row = Db::sql(
            "SELECT id, username, pass_hash FROM users WHERE email = $1 AND deleted = FALSE",
        )
        .bind(input.email)
        .one()
        .await;
        let (user_id, username, pass_hash) = match row {
            Ok(LoginRow { id, username, pass_hash }) => (id, username, pass_hash),
            Err(AppError::NotFound) => {
                let _ = verify_password("dummy".to_string(), dummy_hash()).await;
                return Err(AppError::Unauthorized);
            }
            Err(other) => return Err(other),
        };

        verify_password(input.password, pass_hash).await?;

        let device_type_id = fetch_device_type_id("web").await?;
        // Sin fingerprint del cliente, dispositivo único por login: compartirlo
        // revocaría la sesión anterior por el trigger de rotación.
        let raw_fp = input.device_fingerprint.unwrap_or_else(|| {
            format!("anon-{}-{}", user_id, std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .map(|d| d.as_nanos())
                .unwrap_or(0))
        });
        let device_id =
            upsert_device(&raw_fp, device_type_id, &input.user_agent).await?;

        let days = if input.remember_me { 90 } else { 7 };
        let token = create_session(user_id, device_id, days).await?;

        tracing::info!("login exitoso: {} ({})", username, user_id);
        Ok(Output { token, user_id, username })
    }
}
