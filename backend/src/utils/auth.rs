//! Identidad de sesión: extractor mínimo que lee `Authorization: Bearer`.
//! Busca el hash del token en sesiones activas (no revocadas y vigentes) e
//! inyecta usuario y sesión. Sin token válido responde `Unauthorized`.

use actix_web::{FromRequest, HttpRequest, dev::Payload};
use uuid::Uuid;

use crate::utils::crypto::hash_token;
use crate::utils::db;
use crate::utils::error::AppError;

/// Usuario autenticado por token portador, con su sesión activa.
pub struct AuthUser {
    /// Id del usuario dueño de la sesión.
    pub user_id: Uuid,
    /// Id de la sesión activa que porta el token.
    pub session_id: Uuid,
}

impl FromRequest for AuthUser {
    type Error = AppError;
    type Future = std::pin::Pin<Box<dyn Future<Output = Result<Self, Self::Error>>>>;

    fn from_request(req: &HttpRequest, _payload: &mut Payload) -> Self::Future {
        let header = req
            .headers()
            .get("authorization")
            .and_then(|v| v.to_str().ok())
            .map(|s| s.to_string());
        Box::pin(async move {
            let me = por_token(header.as_deref()).await?;
            Ok(me)
        })
    }
}

/// Resuelve el portador a su usuario y sesión; falla con 401 sin token válido.
/// Un token vencido o revocado ya es inútil (la vista solo trae activas):
/// no hay nada que revocar, el cliente limpia local sin llamar a /logout.
async fn por_token(header: Option<&str>) -> Result<AuthUser, AppError> {
    // Formato exigido: `Bearer <token>`; cualquier otra cosa es 401.
    let raw = header
        .and_then(|h| h.strip_prefix("Bearer "))
        .map(|t| t.trim())
        .filter(|t| !t.is_empty())
        .ok_or(AppError::Unauthorized)?;
    let hash = hash_token(raw);
    let row = db::query_opt(
        "SELECT user_id, id FROM v_sessions_active WHERE id IN (SELECT id FROM sessions WHERE token_hash = $1)",
        &[&hash],
    )
    .await?;
    let row = db::req(row, || AppError::Unauthorized)?;
    let user_id: Uuid = row
        .try_get("user_id")
        .map_err(|e| AppError::internal(e.to_string()))?;
    let session_id: Uuid = row
        .try_get("id")
        .map_err(|e| AppError::internal(e.to_string()))?;
    Ok(AuthUser {
        user_id,
        session_id,
    })
}

/// Usuario con rol `admin`: exige sesión válida y rol admin en la base.
/// Sin token es 401; con sesión de no-admin es 403.
pub struct AdminUser {
    /// Id del usuario administrador.
    pub user_id: Uuid,
    /// Id de la sesión activa que porta el token.
    pub session_id: Uuid,
}

impl FromRequest for AdminUser {
    type Error = AppError;
    type Future = std::pin::Pin<Box<dyn Future<Output = Result<Self, Self::Error>>>>;

    fn from_request(req: &HttpRequest, _payload: &mut Payload) -> Self::Future {
        let header = req
            .headers()
            .get("authorization")
            .and_then(|v| v.to_str().ok())
            .map(|s| s.to_string());
        Box::pin(async move {
            let me = por_token(header.as_deref()).await?;
            let fila = db::query_opt(
                "SELECT r.name AS rol FROM users u JOIN roles r ON r.id = u.role_id WHERE u.id = $1 AND u.deleted = FALSE",
                &[&me.user_id],
            )
            .await?;
            let fila = db::req(fila, || AppError::Unauthorized)?;
            let rol: String = fila
                .try_get("rol")
                .map_err(|e| AppError::internal(e.to_string()))?;
            if rol != "admin" {
                return Err(AppError::Forbidden);
            }
            Ok(Self {
                user_id: me.user_id,
                session_id: me.session_id,
            })
        })
    }
}
