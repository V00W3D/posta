//! Service de recovery: emite un token de 60 minutos al email registrado
//! (siempre 200, sin oráculo) y resetea la clave con Argon2 marcando el
//! token como usado. El canal es de mentira al log, como verify.

use uuid::Uuid;

use crate::modules::auth::contracts::recovery::{
    RequestInput, RequestOutput, ResetInput, ResetOutput,
};
use crate::modules::auth::users::Users;
use crate::utils::crypto::{generate_token, hash_password, hash_token};
use crate::utils::db;
use crate::utils::error::AppError;

/// `kind` en `user_tokens` para recovery.
const KIND: &str = "password_reset";
/// Minutos de vigencia del token (ventana de una hora, no input del cliente).
pub const EXPIRY_MINUTES: i32 = 60;
/// Segundos de vigencia, para la salida (`60 * 60`).
pub const EXPIRY_SECS: i64 = 3600;

/// Pide un token de recovery: si la cuenta existe, lo guarda hasheado y lo
/// manda al email registrado (log, sin SMTP real). Siempre éxito, exista o
/// no (no revela si el email está registrado).
pub async fn request(input: RequestInput) -> Result<RequestOutput, AppError> {
    if let Some(user_id) = Users::find_by_email(&input.email).await? {
        let (token, token_hash) = generate_token();
        let uid = user_id.into_uuid();
        db::execute(
            "DELETE FROM user_tokens WHERE user_id = $1 AND kind = $2 AND used_at IS NULL",
            &[&uid, &KIND],
        )
        .await?;
        db::execute(
            "INSERT INTO user_tokens (user_id, kind, token_hash, payload, expires_at) VALUES ($1, $2, $3, $4, NOW() + ($5::INTEGER * INTERVAL '1 minute'))",
            &[&uid, &KIND, &token_hash, &input.email, &EXPIRY_MINUTES],
        )
        .await?;
        tracing::info!(canal = "email", destino = %input.email, token = %token, "token de recovery (sin SMTP real)");
    }
    Ok(RequestOutput {
        expires_in_secs: EXPIRY_SECS,
    })
}

/// Resetea la clave con el token: lo compara por hash, marca el token usado
/// y actualiza el hash Argon2. Falla con 401 si el token no coincide o venció.
pub async fn reset(input: ResetInput) -> Result<ResetOutput, AppError> {
    let hash = hash_token(input.token.trim());
    let row = db::query_opt(
        "SELECT id, user_id FROM user_tokens WHERE kind = $1 AND token_hash = $2 AND used_at IS NULL AND expires_at > now()",
        &[&KIND, &hash],
    )
    .await?;
    let row = db::req(row, || AppError::Unauthorized)?;
    let token_id: Uuid = row
        .try_get("id")
        .map_err(|e| AppError::internal(e.to_string()))?;
    let user_id: Uuid = row
        .try_get("user_id")
        .map_err(|e| AppError::internal(e.to_string()))?;
    let pass_hash = hash_password(&input.new_password).await?;
    db::tx(async |c| {
        use crate::utils::db::DbConn;
        c.exec("UPDATE users SET pass_hash = $2 WHERE id = $1", &[&user_id, &pass_hash])
            .await?;
        c.exec(
            "UPDATE user_tokens SET used_at = now() WHERE id = $1",
            &[&token_id],
        )
        .await?;
        tracing::info!(%user_id, "clave reseteada por recovery");
        Ok(ResetOutput { reset: true })
    })
    .await
}
