// TYPE: Contract
// ROLE: Error unificado — del fallo al HTTP en un solo lugar.
// RESPONSIBILITY: Mapear tokio_postgres::Error a HTTP y serializar {error:{code,message}}.
// DEFINES: AppError.

use actix_web::{HttpResponse, ResponseError, http::StatusCode};

#[derive(Debug, thiserror::Error)]
pub enum AppError {
    #[error("No encontrado")]
    NotFound,
    #[error("Credenciales inválidas")]
    Unauthorized,
    #[error("Prohibido")]
    Forbidden,
    #[error("Conflicto: {0}")]
    Conflict(String),
    #[error("Datos inválidos: {0}")]
    Validation(String),
    #[error("Servicio no disponible")]
    Unavailable,
    #[error("Error interno")]
    Internal(String),
}

impl AppError {
    pub fn internal(msg: impl Into<String>) -> Self {
        Self::Internal(msg.into())
    }
    fn code(&self) -> &'static str {
        match self {
            Self::NotFound => "NOT_FOUND",
            Self::Unauthorized => "UNAUTHORIZED",
            Self::Forbidden => "FORBIDDEN",
            Self::Conflict(_) => "CONFLICT",
            Self::Validation(_) => "VALIDATION",
            Self::Unavailable => "UNAVAILABLE",
            Self::Internal(_) => "INTERNAL",
        }
    }
    fn status(&self) -> StatusCode {
        match self {
            Self::NotFound => StatusCode::NOT_FOUND,
            Self::Unauthorized => StatusCode::UNAUTHORIZED,
            Self::Forbidden => StatusCode::FORBIDDEN,
            Self::Conflict(_) => StatusCode::CONFLICT,
            Self::Validation(_) => StatusCode::BAD_REQUEST,
            Self::Unavailable => StatusCode::SERVICE_UNAVAILABLE,
            Self::Internal(_) => StatusCode::INTERNAL_SERVER_ERROR,
        }
    }
    fn public_message(&self) -> String {
        match self {
            Self::Internal(_) | Self::Unavailable => "Error interno del servidor".to_string(),
            _ => self.to_string(),
        }
    }
}

impl From<tokio_postgres::Error> for AppError {
    fn from(e: tokio_postgres::Error) -> Self {
        Self::Internal(e.to_string())
    }
}
impl From<deadpool_postgres::PoolError> for AppError {
    fn from(e: deadpool_postgres::PoolError) -> Self {
        Self::Internal(e.to_string())
    }
}

impl ResponseError for AppError {
    fn error_response(&self) -> HttpResponse {
        match self {
            Self::Internal(e) => tracing::error!("app error 5xx: {e}"),
            Self::Unavailable => tracing::error!("app error 5xx: pool"),
            _ => tracing::warn!("app error 4xx: {}", self.code()),
        }
        let body = serde_json::json!({
            "error": { "code": self.code(), "message": self.public_message() }
        });
        HttpResponse::build(self.status()).json(body)
    }
}
