// TYPE: Contract
// ROLE: Error unificado — del fallo al HTTP en un solo lugar.
// RESPONSIBILITY: Mapear sqlx::Error una sola vez (unique→409, check/fk→400,
//                  pool agotado→503, resto→500 con causa completa en el log),
//                  y serializar el sobre {error:{code,message}} que lee el front.
// DEFINES: AppError.

use axum::http::StatusCode;
use axum::response::{IntoResponse, Response};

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
    Internal(#[from] Box<dyn std::error::Error + Send + Sync>),
}

impl AppError {
    /// Error interno con causa (se loguea completa, al cliente va genérico).
    pub fn internal(msg: impl Into<String>) -> Self {
        let boxed: Box<dyn std::error::Error + Send + Sync> = msg.into().into();
        Self::Internal(boxed)
    }

    /// Nombre de campo amable para una constraint conocida.
    fn field_for_constraint(constraint: Option<&str>) -> &str {
        match constraint {
            Some("users_username_key") => "username",
            Some("users_email_key") => "email",
            _ => "recurso",
        }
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

    /// Mensaje para el cliente. Los 5xx nunca filtran detalle.
    fn public_message(&self) -> String {
        match self {
            Self::Internal(_) | Self::Unavailable => "Error interno del servidor".to_string(),
            _ => self.to_string(),
        }
    }
}

impl From<sqlx::Error> for AppError {
    /// Único lugar donde un error de base se vuelve HTTP.
    fn from(e: sqlx::Error) -> Self {
        match &e {
            sqlx::Error::RowNotFound => Self::NotFound,
            sqlx::Error::PoolTimedOut | sqlx::Error::PoolClosed => Self::Unavailable,
            sqlx::Error::Database(db) if db.is_unique_violation() => {
                Self::Conflict(format!("El {} ya existe", Self::field_for_constraint(db.constraint())))
            }
            sqlx::Error::Database(db)
                if db.is_check_violation() || db.is_foreign_key_violation() =>
            {
                Self::Validation(format!(
                    "Dato inválido ({})",
                    Self::field_for_constraint(db.constraint())
                ))
            }
            _ => Self::Internal(e.into()),
        }
    }
}

impl IntoResponse for AppError {
    fn into_response(self) -> Response {
        // 5xx con causa completa; 4xx como aviso. Nunca se loguea el body del cliente.
        match &self {
            Self::Internal(e) => tracing::error!("app error 5xx: {e:?}"),
            Self::Unavailable => tracing::error!("app error 5xx: pool agotado/cerrado"),
            _ => tracing::warn!("app error 4xx: {}", self.code()),
        }
        let body = serde_json::json!({
            "error": { "code": self.code(), "message": self.public_message() }
        });
        (self.status(), axum::Json(body)).into_response()
    }
}
