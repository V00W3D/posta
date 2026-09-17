// TYPE: Contract
// ROLE: Tipo global de respuesta — un solo type para todos los handlers.
// RESPONSIBILITY: Establecer que todo handler devuelve Response<T>.
// DEFINES: Response<T> = Result<T, AppError>.

use crate::utils::error::AppError;
use serde::Serialize;

/// Tipo de respuesta universal. Todos los handlers devuelven esto.
pub type Response<T> = Result<T, AppError>;

/// Wrapper genérico estándar para respuestas con payload `{ "data": ... }`.
#[derive(Debug, Clone, Serialize)]
pub struct Data<T> {
    pub data: T,
}

impl<T> Data<T> {
    pub fn new(data: T) -> Self {
        Self { data }
    }
}
