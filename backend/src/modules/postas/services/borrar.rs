//! Service de baja: el autor archiva su posta (baja lógica).
//! Ajena o inexistente es 404 sin oráculo; ya borrada también es 404.

use uuid::Uuid;

use crate::modules::postas::services::vivo;
use crate::modules::postas::store::Postas;
use crate::utils::db::UserId;
use crate::utils::error::AppError;

/// Da de baja lógica la posta propia. Falla con 404 si no es del autor.
pub async fn execute(id: Uuid, author: UserId) -> Result<(), AppError> {
    let tocadas = Postas::borrar(&id, &author).await?;
    if tocadas == 0 {
        return Err(AppError::NotFound);
    }
    tracing::info!(%id, "posta borrada");
    let actor = vivo::actor_de(&author.into_uuid()).await;
    vivo::borrada(&id, actor);
    Ok(())
}
