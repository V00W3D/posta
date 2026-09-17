// TYPE: Functional
// ROLE: Middleware de sesión — extrae usuario autenticado del token Bearer.
// RESPONSIBILITY: Validar token, cargar sesión + usuario, inyectar AuthUser.
// MAIN OPERATION: AuthUser — extractor de Axum que reemplaza x-dev-user.

use axum::extract::FromRequestParts;
use axum::http::request::Parts;

use crate::utils::error::AppError;

#[derive(Debug, Clone)]
pub struct AuthUser {
    pub user_id: uuid::Uuid,
    pub username: String,
    pub role: String,
    pub session_id: uuid::Uuid,
}

fn extract_bearer(parts: &mut Parts) -> Result<String, AppError> {
    let header = parts.headers.get("authorization")
        .and_then(|v| v.to_str().ok())
        .ok_or(AppError::Unauthorized)?;

    header.strip_prefix("Bearer ")
        .filter(|t| !t.is_empty())
        .map(|t| t.to_string())
        .ok_or(AppError::Unauthorized)
}

impl<S> FromRequestParts<S> for AuthUser
where
    S: Send + Sync,
{
    type Rejection = AppError;

    async fn from_request_parts(parts: &mut Parts, _state: &S) -> Result<Self, Self::Rejection> {
        let token = extract_bearer(parts)?;
        let hash = super::helpers::hash_token(&token);

        let (session_id, user_id, username, role) = q1_as!(
            (uuid::Uuid, uuid::Uuid, String, String),
            "SELECT s.id, u.id, u.username, r.name
             FROM sessions s
             JOIN users u ON u.id = s.user_id
             JOIN roles r ON r.id = u.role_id
             WHERE s.token_hash = $1 AND s.revoked_at IS NULL AND s.expires_at > now() AND u.deleted = FALSE",
            [&hash]
        )
        .map_err(|e| match e {
            AppError::NotFound => AppError::Unauthorized,
            other => other,
        })?;

        tokio::spawn(async move {
            let _ = crate::x!("UPDATE sessions SET last_seen_at = now() WHERE id = $1", [session_id]);
        });

        Ok(AuthUser { user_id, username, role, session_id })
    }
}
