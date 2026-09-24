//! Service de catálogo: devuelve las categorías activas para la UI.

use crate::modules::postas::contracts::Categoria;
use crate::modules::postas::store::Categorias;
use crate::utils::error::AppError;

/// Lista el catálogo activo en orden de UI.
pub async fn execute() -> Result<Vec<Categoria>, AppError> {
    Categorias::listar().await
}
