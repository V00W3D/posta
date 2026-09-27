//! Service de logout: revoca la sesión que porta el token y la familia del refresh.
//! Es idempotente: revocar dos veces sigue siendo éxito.

use uuid::Uuid;

use crate::modules::auth::contracts::logout::Output;
use crate::modules::auth::users::{RefreshTokens, Sessions};
use crate::utils::crypto::hash_token;
use crate::utils::error::AppError;

/// Revoca la sesión dada (el extractor ya validó que está activa) y la
/// familia del refresh crudo si hay cookie. Nunca falla por sesión inexistente.
/// La auditoría va al log estructurado (`auth.logout`, sin secretos).
pub async fn execute(
    session_id: Uuid,
    refresh_crudo: Option<&str>,
    user_id: Uuid,
    ip: &str,
) -> Result<Output, AppError> {
    Sessions::revoke(&session_id).await?;
    if let Some(raw) = refresh_crudo.filter(|v| !v.trim().is_empty()) {
        RefreshTokens::revocar_familia_por_hash(&hash_token(raw.trim())).await?;
    }
    tracing::info!(evento = "auth.logout", user_id = %user_id, ip = %ip, "sesión cerrada");
    Ok(Output { revoked: true })
}
