//! Service de plantilla: devuelve el esquema de items de una categoría.
//! Sin plantilla o categoría desconocida es 404 sin oráculo.

use crate::modules::postas::contracts::Plantilla;
use crate::modules::postas::store::Plantillas;
use crate::utils::db;
use crate::utils::error::AppError;

/// Lee el esquema de la categoría. Falla con 404 si no hay plantilla.
pub async fn execute(categoria: String) -> Result<Plantilla, AppError> {
    db::req(Plantillas::por_categoria(&categoria).await?, || {
        AppError::NotFound
    })
}
