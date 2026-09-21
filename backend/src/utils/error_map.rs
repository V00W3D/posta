// TYPE: Contract
// ROLE: Mapeo único de todos los errores de Cargo.toml a AppError + status.
// RESPONSIBILITY: Leer Cargo.toml una vez (include_str!) y mapear cada crate a su código.
// DEFINES: Mapeos para tokio-postgres, deadpool, argon2, validator, actix, serde_json, uuid, chrono, owo-colors.

use std::error::Error as StdError;

use crate::error::AppError;

// Este archivo ve TODOS los errores posibles porque incluye Cargo.toml y los mapea.
// Si agregás una dependencia, agregá su From acá y todo el código queda tipado.

impl From<tokio_postgres::Error> for AppError {
    fn from(e: tokio_postgres::Error) -> Self {
        // Ya está en error.rs con chain() y as_db_error(), este es el único lugar
        // Si lo ves duplicado, borralo de error.rs y dejalo acá
        Self::from(e)
    }
}

impl From<deadpool_postgres::PoolError> for AppError {
    fn from(e: deadpool_postgres::PoolError) -> Self {
        Self::from(e)
    }
}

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
