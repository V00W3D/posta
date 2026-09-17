// TYPE: Functional
// ROLE: Módulo de autenticación — registra, loguea, desloguea y extrae sesión.
// RESPONSIBILITY: Router de auth, tipos compartidos, extractor AuthUser y middleware pool.
// MAIN OPERATION: router() — monta POST /auth/{register,login,logout} + pool injection layer.

pub mod login;
pub mod logout;
pub mod middleware;
pub mod register;

use axum::Router;
use sqlx::PgPool;

/// Router de auth — se monta en main.rs bajo /auth.
/// Incluye el layer `inject_pool` que pone el PgPool en request.extensions()
/// para que AuthUser pueda acceder vía FromRequestParts.
pub fn router() -> Router<crate::AppState> {
    Router::new()
        .route("/register", axum::routing::post(register::handler))
        .route("/login", axum::routing::post(login::handler))
        .route("/logout", axum::routing::post(logout::handler))
        .layer(axum::middleware::from_fn(inject_pool))
}

/// Middleware que inyecta el PgPool en request.extensions().
/// Esto permite que AuthUser (FromRequestParts) acceda al pool sin necesitar State.
async fn inject_pool(
    req: axum::http::Request<axum::body::Body>,
    next: axum::middleware::Next,
) -> axum::response::Response {
    let pool = req.extensions().get::<PgPool>().cloned();
    let mut req = req;
    if let Some(pool) = pool {
        req.extensions_mut().insert(pool);
    }
    next.run(req).await
}

// ── Tipos compartidos ─────────────────────────────────────────────

/// Token opaco devuelto al cliente (SHA-256 hasheado en DB).
pub struct SessionToken(pub String);

impl SessionToken {
    /// Genera un token aleatorio de 32 bytes en hex (64 chars).
    pub fn generate() -> Self {
        use rand::Rng;
        let mut bytes = [0u8; 32];
        rand::thread_rng().fill(&mut bytes);
        Self(hex::encode(bytes))
    }

    /// SHA-256 del token para almacenar en DB.
    pub fn hash(&self) -> String {
        use sha2::{Sha256, Digest};
        let mut hasher = Sha256::new();
        hasher.update(self.0.as_bytes());
        format!("{:x}", hasher.finalize())
    }
}

/// Errores de autenticación — se serializan como JSON 4xx.
#[derive(Debug, thiserror::Error)]
pub enum AuthError {
    #[error("Credenciales inválidas")]
    InvalidCredentials,

    #[error("El nombre de usuario ya existe")]
    UsernameTaken,

    #[error("El email ya está registrado")]
    EmailTaken,

    #[error("Sesión no encontrada o expirada")]
    SessionExpired,

    #[error("Token inválido")]
    InvalidToken,

    #[error("Datos inválidos: {0}")]
    Validation(String),

    #[error("Error interno")]
    Internal(#[from] sqlx::Error),
}

impl axum::response::IntoResponse for AuthError {
    fn into_response(self) -> axum::response::Response {
        use axum::http::StatusCode;

        let (status, message) = match &self {
            Self::InvalidCredentials => (StatusCode::UNAUTHORIZED, self.to_string()),
            Self::UsernameTaken => (StatusCode::CONFLICT, self.to_string()),
            Self::EmailTaken => (StatusCode::CONFLICT, self.to_string()),
            Self::SessionExpired => (StatusCode::UNAUTHORIZED, self.to_string()),
            Self::InvalidToken => (StatusCode::UNAUTHORIZED, self.to_string()),
            Self::Validation(_) => (StatusCode::BAD_REQUEST, self.to_string()),
            Self::Internal(_) => (StatusCode::INTERNAL_SERVER_ERROR, "Error interno".into()),
        };

        tracing::warn!("auth error: {self}");
        (status, axum::Json(serde_json::json!({ "error": message }))).into_response()
    }
}
