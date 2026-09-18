// TYPE: Functional
// ROLE: Guardianes de acceso — extractores de sesión para axum.
// RESPONSIBILITY: Validar el token Bearer, cargar sesión + usuario
//                  (AuthUser) y exigir rol admin (AdminUser). Cumplen el
//                  ACCESS de cada contrato por construcción.
// MAIN OPERATION: AuthUser y AdminUser como extractores de handler.

use axum::extract::FromRequestParts;
use axum::http::request::Parts;

use crate::crypto::hash_token;
use crate::db::Db;
use crate::error::AppError;

#[derive(Debug, Clone)]
pub struct AuthUser {
    pub user_id: uuid::Uuid,
    pub username: String,
    pub role: String,
    pub session_id: uuid::Uuid,
}

#[derive(sqlx::FromRow)]
struct SessionRow {
    session_id: uuid::Uuid,
    user_id: uuid::Uuid,
    username: String,
    role: String,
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
        let hash = hash_token(&token);

        let row: SessionRow = Db::sql(
            "SELECT s.id AS session_id, u.id AS user_id, u.username, r.name AS role
             FROM sessions s
             JOIN users u ON u.id = s.user_id
             JOIN roles r ON r.id = u.role_id
             WHERE s.token_hash = $1 AND s.revoked_at IS NULL AND s.expires_at > now() AND u.deleted = FALSE",
        )
        .bind(&hash)
        .one()
        .await
        .map_err(|e| match e {
            AppError::NotFound => AppError::Unauthorized,
            other => other,
        })?;

        let SessionRow { session_id, user_id, username, role } = row;

        tokio::spawn(async move {
            let _ = Db::sql("UPDATE sessions SET last_seen_at = now() WHERE id = $1")
                .bind(session_id)
                .exec()
                .await;
        });

        Ok(AuthUser { user_id, username, role, session_id })
    }
}

/// Sesión con rol admin. Para endpoints con ACCESS::Admin.
/// Rechaza con 403 si la sesión existe pero el rol no es admin.
pub struct AdminUser(pub AuthUser);

impl<S> FromRequestParts<S> for AdminUser
where
    S: Send + Sync,
{
    type Rejection = AppError;

    async fn from_request_parts(parts: &mut Parts, state: &S) -> Result<Self, Self::Rejection> {
        let auth = AuthUser::from_request_parts(parts, state).await?;
        if auth.role != "admin" {
            return Err(AppError::Forbidden);
        }
        Ok(Self(auth))
    }
}
