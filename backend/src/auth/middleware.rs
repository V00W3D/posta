// TYPE: Functional
// ROLE: Middleware de sesión — extrae usuario autenticado del token Bearer.
// RESPONSIBILITY: Validar token, cargar sesión + usuario, inyectar AuthUser.
// MAIN OPERATION: AuthUser — extractor de Axum que reemplaza x-dev-user.

use axum::extract::FromRequestParts;
use axum::http::request::Parts;
use sqlx::PgPool;

use super::AuthError;

/// Datos del usuario autenticado, disponible en handlers que requieren sesión.
#[derive(Debug, Clone)]
pub struct AuthUser {
    pub user_id: uuid::Uuid,
    pub username: String,
    pub role: String,
    pub session_id: uuid::Uuid,
}

impl AuthUser {
    /// Hash SHA-256 de un token para comparar con el stored hash.
    fn hash_token(token: &str) -> String {
        use sha2::{Sha256, Digest};
        let mut hasher = Sha256::new();
        hasher.update(token.as_bytes());
        format!("{:x}", hasher.finalize())
    }
}

/// Extraer `Authorization: Bearer <token>` del header.
fn extract_bearer_token(parts: &mut Parts) -> Result<String, AuthError> {
    let auth_header = parts
        .headers
        .get("authorization")
        .and_then(|v| v.to_str().ok())
        .ok_or(AuthError::InvalidToken)?;

    let token = auth_header
        .strip_prefix("Bearer ")
        .ok_or(AuthError::InvalidToken)?;

    if token.is_empty() {
        return Err(AuthError::InvalidToken);
    }

    Ok(token.to_string())
}

/// Implementación de FromRequestParts para usar como extractor en handlers.
///
/// Requiere que el `PgPool` esté en `request.extensions()`.
/// El middleware `inject_pool` (en mod.rs) se encarga de ponerlo ahí.
///
/// Uso:
/// ```ignore
/// async fn my_handler(auth: AuthUser) -> ... {
///     // auth.user_id, auth.username, auth.role disponibles
/// }
/// ```
impl<S> FromRequestParts<S> for AuthUser
where
    S: Send + Sync,
{
    type Rejection = AuthError;

    async fn from_request_parts(parts: &mut Parts, _state: &S) -> Result<Self, Self::Rejection> {
        let token = extract_bearer_token(parts)?;
        let token_hash = Self::hash_token(&token);

        // Obtener pool de extensions (inyectado por el middleware)
        let pool = parts
            .extensions
            .get::<PgPool>()
            .cloned()
            .ok_or_else(|| {
                tracing::error!("PgPool no encontrado en request extensions");
                AuthError::Internal(sqlx::Error::PoolClosed)
            })?;

        // Buscar sesión activa + usuario
        let row: (uuid::Uuid, uuid::Uuid, String, String) = sqlx::query_as(
            r#"
            SELECT s.id AS session_id, u.id AS user_id, u.username, r.name AS role
            FROM sessions s
            JOIN users u ON u.id = s.user_id
            JOIN roles r ON r.id = u.role_id
            WHERE s.token_hash = $1
              AND s.revoked_at IS NULL
              AND s.expires_at > now()
              AND u.deleted = FALSE
            "#,
        )
        .bind(&token_hash)
        .fetch_optional(&pool)
        .await
        .map_err(|e| {
            tracing::error!("auth middleware db error: {e}");
            AuthError::Internal(e)
        })?
        .ok_or(AuthError::SessionExpired)?;

        let (session_id, user_id, username, role) = row;

        // Actualizar last_seen (fire and forget)
        let session_id_for_bg = session_id;
        tokio::spawn(async move {
            let _ = sqlx::query("UPDATE sessions SET last_seen_at = now() WHERE id = $1")
                .bind(session_id_for_bg)
                .execute(&pool)
                .await;
        });

        Ok(AuthUser {
            user_id,
            username,
            role,
            session_id,
        })
    }
}
