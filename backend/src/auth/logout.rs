// TYPE: Functional
// ROLE: Logout — revoca la sesión actual del usuario.
// RESPONSIBILITY: Recibir token, verificar sesión, marcar como revocada.
// MAIN OPERATION: handler() — POST /auth/logout con Authorization header.

use axum::extract::State;
use axum::Json;

use super::AuthError;
use super::middleware::AuthUser;
use crate::AppState;

#[derive(serde::Serialize)]
pub struct LogoutOutput {
    pub success: bool,
}

/// POST /auth/logout — revoca la sesión actual.
/// Requiere Authorization: Bearer <token>.
pub async fn handler(
    State(state): State<AppState>,
    auth: AuthUser,
) -> Result<Json<LogoutOutput>, AuthError> {
    // Revocar la sesión actual
    let result = sqlx::query(
        "UPDATE sessions SET revoked_at = now() WHERE id = $1 AND revoked_at IS NULL",
    )
    .bind(auth.session_id)
    .execute(&state.pool)
    .await?;

    if result.rows_affected() == 0 {
        return Err(AuthError::SessionExpired);
    }

    tracing::info!("logout: usuario {} revocó sesión {}", auth.user_id, auth.session_id);

    Ok(Json(LogoutOutput { success: true }))
}
