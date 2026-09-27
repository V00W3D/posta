use std::error::Error as StdError;

use actix_web::{HttpResponse, ResponseError, http::StatusCode};
use serde::Serialize;
use tokio_postgres::error::SqlState;
use utoipa::ToSchema;

/// Error único de todo el backend: del fallo al HTTP en un solo lugar.
#[derive(Debug, thiserror::Error)]
pub enum AppError {
    /// El recurso no existe o no es visible. Responde 404.
    #[error("No encontrado")]
    NotFound,
    /// La credencial es inválida o falta. Responde 401.
    #[error("Credenciales inválidas")]
    Unauthorized,
    /// La identidad no alcanza para esta operación. Responde 403.
    #[error("Prohibido")]
    Forbidden,
    /// Algo único ya existe; lleva el valor en conflicto. Responde 409.
    #[error("Conflicto: {0}")]
    Conflict(String),
    /// El cliente mandó datos inválidos; lleva el motivo. Responde 400.
    #[error("Datos inválidos: {0}")]
    Validation(String),
    /// El cliente excedió un límite de intentos; lleva segundos de espera. Responde 429.
    #[error("Demasiados intentos")]
    RateLimited(u64),
    /// La base o un recurso limitado no responde. Lleva el detalle interno
    /// (se loguea, al cliente va mensaje genérico). Responde 503.
    #[error("Servicio no disponible")]
    Unavailable(String),
    /// Capacidad apagada por configuración (ej. modelo de voz ausente).
    /// Responde 503 con el mensaje propio, no el genérico.
    #[error("{0}")]
    NoDisponible(String),
    /// El cuerpo supera el límite del endpoint. Responde 413.
    #[error("Cuerpo demasiado grande")]
    CuerpoMuyGrande,
    /// Fallo interno: se loguea completo, al cliente va mensaje genérico. Responde 500.
    #[error("Error interno")]
    Internal(String),
}

impl AppError {
    /// Atajo para un interno con causa en texto (se loguea, no se expone).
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
            Self::RateLimited(_) => "TOO_MANY_REQUESTS",
            Self::Unavailable(_) => "UNAVAILABLE",
            Self::NoDisponible(_) => "UNAVAILABLE",
            Self::CuerpoMuyGrande => "PAYLOAD_TOO_LARGE",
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
            Self::RateLimited(_) => StatusCode::TOO_MANY_REQUESTS,
            Self::Unavailable(_) => StatusCode::SERVICE_UNAVAILABLE,
            Self::NoDisponible(_) => StatusCode::SERVICE_UNAVAILABLE,
            Self::CuerpoMuyGrande => StatusCode::PAYLOAD_TOO_LARGE,
            Self::Internal(_) => StatusCode::INTERNAL_SERVER_ERROR,
        }
    }
    fn public_message(&self) -> String {
        match self {
            Self::Internal(_) | Self::Unavailable(_) => "Error interno del servidor".to_string(),
            Self::NoDisponible(msg) => msg.clone(),
            _ => self.to_string(),
        }
    }
}

fn chain(e: &dyn StdError) -> String {
    crate::utils::diag::causas(e).join(" <- ")
}

/// Mensaje amable según la constraint única violada; genérico si es otra.
fn friendly_constraint(constraint: &str) -> String {
    match constraint {
        "users_username_key" => "El username ya existe".into(),
        "users_email_key" => "El email ya existe".into(),
        _ => "El recurso ya existe".into(),
    }
}

impl From<tokio_postgres::Error> for AppError {
    fn from(e: tokio_postgres::Error) -> Self {
        if let Some(db) = e.as_db_error() {
            let code = db.code();
            let constraint = db.constraint().unwrap_or("");
            if *code == SqlState::UNIQUE_VIOLATION {
                return Self::Conflict(friendly_constraint(constraint));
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
        // Timeouts/agotamiento/cierre → 503 con la causa adentro (se loguea,
        // al cliente va genérico); el resto conserva la causa en 500.
        match &e {
            deadpool_postgres::PoolError::Timeout(_) => {
                Self::Unavailable(format!("pool timeout: {}", chain(&e)))
            }
            deadpool_postgres::PoolError::Closed => {
                Self::Unavailable(format!("pool cerrado: {}", chain(&e)))
            }
            deadpool_postgres::PoolError::NoRuntimeSpecified => {
                Self::Unavailable(format!("pool sin runtime: {}", chain(&e)))
            }
            other => {
                // Sin mirar texto: solo un timeout de E/S real es 503, el resto es 500.
                let es_timeout_io = crate::utils::diag::buscar::<std::io::Error>(other)
                    .is_some_and(|io| io.kind() == std::io::ErrorKind::TimedOut);
                if es_timeout_io {
                    Self::Unavailable(format!("io timeout: {}", chain(&e)))
                } else {
                    Self::Internal(chain(&e))
                }
            }
        }
    }
}

impl ResponseError for AppError {
    fn error_response(&self) -> HttpResponse {
        // El request-id viaja en el span del middleware: el log central lo
        // incluye sin tocar el envelope `{error:{code,message}}`.
        // Una sola vez, en el borde: el nivel refleja la naturaleza del error
        // (errores-21, logging-4). Tráfico esperado (4xx de negocio) en info,
        // rate-limit en warn (síntoma visible), fallos reales (5xx) en error.
        // Campos estructurados + request_id del span: sin PII ni secretos.
        match self {
            Self::Internal(e) => tracing::error!(code = self.code(), causa = %e, "app error 5xx"),
            Self::Unavailable(detalle) => {
                tracing::error!(code = self.code(), causa = %detalle, "app error 5xx")
            }
            Self::RateLimited(_) => {
                tracing::warn!(code = self.code(), "app error 429")
            }
            _ => {
                tracing::info!(code = self.code(), mensaje = %self.public_message(), "app error 4xx")
            }
        }
        let body = serde_json::json!({
            "error": { "code": self.code(), "message": self.public_message() }
        });
        let mut builder = HttpResponse::build(self.status());
        if let Self::RateLimited(secs) = self {
            builder.insert_header(("Retry-After", secs.to_string()));
        }
        builder.json(body)
    }
}

/// Error de la API: código máquina más mensaje para humanos.
#[derive(Serialize, ToSchema)]
pub struct ErrorEnvelope {
    /// Detalle del error.
    pub error: ErrorDetail,
}

/// Detalle de un error: qué pasó y cómo mostrarlo.
#[derive(Serialize, ToSchema)]
pub struct ErrorDetail {
    /// Código máquina (`NOT_FOUND`, `CONFLICT`, `VALIDATION`, ...).
    pub code: String,
    /// Mensaje para mostrar al usuario.
    pub message: String,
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
            std::io::ErrorKind::ConnectionRefused => {
                AppError::Unavailable(format!("conexión rehusada: {}", chain(&e)))
            }
            std::io::ErrorKind::TimedOut => {
                AppError::Unavailable(format!("timeout io: {}", chain(&e)))
            }
            _ => AppError::Internal(e.to_string()),
        }
    }
}

// Para que el handler nunca haga `if let Err(e) = validate(...)`
// El handler genérico ya hace `input.validate()?` y este From lo convierte a 400
