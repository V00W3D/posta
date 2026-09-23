// TYPE: Contract
// ROLE: Error unificado — del fallo al HTTP con causa completa.
// RESPONSIBILITY: Mapear tokio_postgres a HTTP, loguear cadena completa.
// DEFINES: AppError.

use std::error::Error as StdError;

use actix_web::{HttpResponse, ResponseError, http::StatusCode};
use serde::Serialize;
use tokio_postgres::error::SqlState;
use utoipa::ToSchema;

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

fn chain(e: &dyn StdError) -> String {
    let mut out = e.to_string();
    let mut cur = e.source();
    while let Some(s) = cur {
        out.push_str(" <- ");
        out.push_str(&s.to_string());
        cur = s.source();
    }
    out
}

impl From<tokio_postgres::Error> for AppError {
    fn from(e: tokio_postgres::Error) -> Self {
        if let Some(db) = e.as_db_error() {
            let code = db.code();
            let constraint = db.constraint().unwrap_or("");
            if *code == SqlState::UNIQUE_VIOLATION {
                return Self::Conflict(match constraint {
                    "users_username_key" => "El username ya existe".into(),
                    "users_email_key" => "El email ya existe".into(),
                    _ => "El recurso ya existe".into(),
                });
            }
            if *code == SqlState::FOREIGN_KEY_VIOLATION
                || *code == SqlState::CHECK_VIOLATION
                || *code == SqlState::NOT_NULL_VIOLATION
            {
                return Self::Validation(format!("dato inválido ({constraint})"));
            }
            return Self::Internal(format!(
                "db {}: {} | tabla={:?} columna={:?} constraint={:?} detalle={:?}",
                code.code(),
                db.message(),
                db.table(),
                db.column(),
                db.constraint(),
                db.detail()
            ));
        }
        Self::Internal(chain(&e))
    }
}

impl From<deadpool_postgres::PoolError> for AppError {
    fn from(e: deadpool_postgres::PoolError) -> Self {
        Self::Internal(chain(&e))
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

/// Detalle de un error de la API: código máquina más mensaje para humanos.
/// Solo vive para la spec OpenAPI; el cuerpo real se arma en `error_response`.
#[derive(Serialize, ToSchema)]
pub struct ErrorDetail {
    pub code: String,
    pub message: String,
}

/// Sobre de error `{ "error": { "code", "message" } }`.
/// Solo vive para la spec OpenAPI; el cuerpo real se arma en `error_response`.
#[derive(Serialize, ToSchema)]
pub struct ErrorEnvelope {
    pub error: ErrorDetail,
}

// Este archivo mapea TODOS los errores de Cargo.toml.
// tokio-postgres está arriba con chain() y as_db_error().

impl From<argon2::password_hash::Error> for AppError {
    fn from(e: argon2::password_hash::Error) -> Self {
        AppError::Internal(format!("argon2: {}", e))
    }
}

impl From<validator::ValidationErrors> for AppError {
    fn from(e: validator::ValidationErrors) -> Self {
        AppError::Validation(e.to_string())
    }
}

impl From<serde_json::Error> for AppError {
    fn from(e: serde_json::Error) -> Self {
        AppError::Validation(format!("json inválido: {}", e))
    }
}

impl From<uuid::Error> for AppError {
    fn from(e: uuid::Error) -> Self {
        AppError::Validation(format!("uuid inválido: {}", e))
    }
}

impl From<std::io::Error> for AppError {
    fn from(e: std::io::Error) -> Self {
        match e.kind() {
            std::io::ErrorKind::ConnectionRefused => AppError::Unavailable,
            std::io::ErrorKind::TimedOut => AppError::Unavailable,
            _ => AppError::Internal(e.to_string()),
        }
    }
}

// Para que el handler nunca haga `if let Err(e) = validate(...)`
// El handler genérico ya hace `input.validate()?` y este From lo convierte a 400
