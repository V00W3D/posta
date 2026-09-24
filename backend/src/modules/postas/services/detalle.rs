//! Service de detalle: devuelve una posta pública por id con sus items.
//! Muestra resueltas (el frontend las lista atenuadas); 404 si no existe,
//! está borrada o expiró (sin oráculo).

use uuid::Uuid;

use crate::modules::postas::contracts::Posta;
use crate::modules::postas::store::Postas;
use crate::utils::db;
use crate::utils::error::AppError;

/// Lee el detalle público de la posta con sus items ordenados por position.
/// Falla con 404 si no existe, está borrada o expiró.
pub async fn execute(id: Uuid) -> Result<Posta, AppError> {
    let mut posta = db::req(Postas::detalle_por_id(&id).await?, || AppError::NotFound)?;
    posta.items = Postas::items_por_posta(&id).await?;
    Ok(posta)
}
