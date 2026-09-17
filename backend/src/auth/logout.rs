// TYPE: Functional
// ROLE: Logout — revoca la sesión actual del usuario.
// RESPONSIBILITY: Recibir token, verificar sesión, marcar como revocada.
// MAIN OPERATION: handler() — POST /logout con Authorization header.

use axum::Json;

use crate::utils::error::AppError;
use crate::utils::types::Response;

use super::middleware::AuthUser;

// ── I/O ───────────────────────────────────────────────────────────

#[derive(serde::Serialize)]
pub struct Output {
    pub success: bool,
}

// ── Handler ───────────────────────────────────────────────────────

pub async fn handler(auth: AuthUser) -> Response<Json<Output>> {
    let affected = x!("UPDATE sessions SET revoked_at = now() WHERE id = $1 AND revoked_at IS NULL", [auth.session_id])?;

    if affected == 0 {
        return Err(AppError::NotFound);
    }

    tracing::info!("logout: usuario {} revocó sesión {}", auth.user_id, auth.session_id);
    Ok(Json(Output { success: true }))
}
