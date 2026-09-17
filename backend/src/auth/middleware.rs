// TYPE: Functional
// ROLE: Middleware de sesión — extrae usuario autenticado del token Bearer.
// RESPONSIBILITY: Validar token, cargar sesión + usuario, inyectar AuthUser.
// MAIN OPERATION: AuthUser — extractor de Axum que reemplaza x-dev-user.

use axum::extract::FromRequestParts;
use axum::http::request::Parts;
use sqlx::PgPool;

use crate::error::AppError;

#[derive(Debug, Clone)]
pub struct AuthUser {
    pub user_id: uuid::Uuid,
    pub username: String,
    pub role: String,
    pub session_id: uuid::Uuid,
}

impl AuthUser {
    fn hash_token(token: &str) -> String {
        use sha2::{Sha256, Digest};
        hex::encode(Sha256::digest(token.as_bytes()))
    }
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
        let hash = Self::hash_token(&token);

        let pool = parts.extensions.get::<PgPool>().cloned()
            .ok_or_else(|| {
                tracing::error!("PgPool no encontrado en extensions");
                AppError::Internal(sqlx::Error::PoolClosed)
            })?;

        let rows = sqlx::query_as::<_, (uuid::Uuid, uuid::Uuid, String, String)>(
            "SELECT s.id, u.id, u.username, r.name
             FROM sessions s
             JOIN users u ON u.id = s.user_id
             JOIN roles r ON r.id = u.role_id
             WHERE s.token_hash = $1 AND s.revoked_at IS NULL AND s.expires_at > now() AND u.deleted = FALSE",
        )
        .bind(&hash)
        .fetch_optional(&pool)
        .await?
        .ok_or(AppError::Unauthorized)?;

        let (session_id, user_id, username, role) = rows;

        let pool_bg = pool.clone();
        let sid = session_id;
        tokio::spawn(async move {
            let _ = sqlx::query("UPDATE sessions SET last_seen_at = now() WHERE id = $1")
                .bind(sid).execute(&pool_bg).await;
        });

        Ok(AuthUser { user_id, username, role, session_id })
    }
}
