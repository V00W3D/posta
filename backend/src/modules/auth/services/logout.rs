//! Service de logout: revoca la sesión que porta el token.
//! Es idempotente: revocar dos veces sigue siendo éxito.

use uuid::Uuid;

use crate::modules::auth::contracts::logout::Output;
use crate::modules::auth::users::Sessions;
use crate::utils::error::AppError;

/// Revoca la sesión dada (el extractor ya validó que está activa).
/// Nunca falla por sesión inexistente: revocar es idempotente.
pub async fn execute(session_id: Uuid) -> Result<Output, AppError> {
    Sessions::revoke(&session_id).await?;
    Ok(Output { revoked: true })
}
