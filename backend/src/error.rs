// TYPE: Contract
// ROLE: Error unificado de la aplicación.
// RESPONSIBILITY: Un solo tipo de error que todos los handlers devuelven.
// DEFINES: AppError — serializa a JSON 4xx/5xx automáticamente.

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

    #[error("Error interno")]
    Internal(#[from] sqlx::Error),
}

impl AppError {
    pub fn from_unique(err: impl Into<Self>, pairs: &[(&str, &str)]) -> Self {
        let app_err = err.into();
        if let AppError::Internal(sqlx::Error::Database(ref db)) = app_err {
            for &(constraint, field) in pairs {
                if db.constraint() == Some(constraint) {
                    return AppError::Conflict(format!("El {field} ya existe"));
                }
            }
        }
        app_err
    }
}

impl IntoResponse for AppError {
    fn into_response(self) -> Response {
        let (status, message) = match &self {
            Self::NotFound => (StatusCode::NOT_FOUND, self.to_string()),
            Self::Unauthorized => (StatusCode::UNAUTHORIZED, self.to_string()),
            Self::Forbidden => (StatusCode::FORBIDDEN, self.to_string()),
            Self::Conflict(_) => (StatusCode::CONFLICT, self.to_string()),
            Self::Validation(_) => (StatusCode::BAD_REQUEST, self.to_string()),
            Self::Internal(_) => (StatusCode::INTERNAL_SERVER_ERROR, "Error interno".into()),
        };

        tracing::warn!("app error: {self}");
        (status, axum::Json(serde_json::json!({ "error": message }))).into_response()
    }
}
