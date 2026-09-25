//! Service de posición: mueve el papelito en el tablero común.
//! Decide que cualquiera logueado mueve cualquiera; falla 404 si no visible.

use uuid::Uuid;

use crate::modules::postas::contracts::Posta;
use crate::modules::postas::contracts::posicion::Input;
use crate::modules::postas::store::Postas;
use crate::utils::db;
use crate::utils::error::AppError;

/// Mueve el papelito a (x, y). Falla 404 si no existe o no está visible.
pub async fn execute(id: Uuid, input: Input) -> Result<Posta, AppError> {
    let tocadas = Postas::mover(&id, input.x, input.y).await?;
    if tocadas == 0 {
        return Err(AppError::NotFound);
    }
    tracing::info!(%id, x = input.x, y = input.y, "papelito movido");
    db::req(Postas::por_id(&id).await?, || AppError::NotFound)
}
