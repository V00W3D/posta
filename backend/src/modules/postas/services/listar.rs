//! Service de listado: devuelve la cartelera activa en orden de novedad.

use crate::modules::postas::contracts::Posta;
use crate::modules::postas::store::Postas;
use crate::utils::error::AppError;

/// Lista las postas activas (no borradas, no resueltas, vigentes).
pub async fn execute() -> Result<Vec<Posta>, AppError> {
    Postas::listar().await
}
