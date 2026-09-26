//! Service de resolución: el autor marca su posta como resuelta.
//! `expira` se cierra sola (400); `claim` y `consenso` aceptan marca.
//! Ya resuelta es éxito idempotente; ajena o inexistente es 404 sin oráculo.

use uuid::Uuid;

use crate::modules::postas::contracts::Posta;
use crate::modules::postas::services::vivo;
use crate::modules::postas::store::Postas;
use crate::utils::db::{self, UserId};
use crate::utils::error::AppError;

/// Resuelve la posta propia y la devuelve. Falla con 400 si la regla es
/// `expira`, con 404 si no es del autor o ya no está visible.
pub async fn execute(id: Uuid, author: UserId) -> Result<Posta, AppError> {
    let (regla, resolved) =
        db::req(Postas::estado_propio(&id, &author).await?, || {
            AppError::NotFound
        })?;
    if resolved {
        return db::req(Postas::por_id(&id).await?, || AppError::NotFound);
    }
    if regla == "expira" {
        return Err(AppError::Validation(
            "la regla expira se cierra sola, no se marca".to_string(),
        ));
    }
    Postas::resolver(&id, &author).await?;
    let actor = vivo::actor_de(&author.into_uuid()).await;
    vivo::resuelta(&id, actor);
    db::req(Postas::por_id(&id).await?, || AppError::NotFound)
}
