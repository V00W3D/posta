//! Service de posición: mueve el papelito propio en el tablero común.
//! Solo el autor mueve la suya; ajena visible es 403 y sin fila es 404.

use uuid::Uuid;

use crate::modules::postas::contracts::Posta;
use crate::modules::postas::contracts::posicion::Input;
use crate::modules::postas::services::vivo;
use crate::modules::postas::store::Postas;
use crate::utils::db;
use crate::utils::db::UserId;
use crate::utils::error::AppError;

/// Mueve la posta propia a (x, y). Falla 404 si no existe o no está
/// visible, 403 si existe pero no es del autor (sin excepción de admin).
/// Rango de mundo infinito [-100000, 100000] (validado en el contrato y
/// con CHECK en schema.sql; ALTER aditivo:
/// DROP CONSTRAINT + ADD CHECK preserva filas viejas del cuadrante positivo).
pub async fn execute(id: Uuid, me: UserId, input: Input) -> Result<Posta, AppError> {
    let posta = db::req(Postas::por_id(&id).await?, || AppError::NotFound)?;
    if posta.author_id != me.into_uuid() {
        return Err(AppError::Forbidden);
    }
    let tocadas = Postas::mover(&id, &me, input.x, input.y).await?;
    if tocadas == 0 {
        return Err(AppError::NotFound);
    }
    tracing::info!(%id, x = input.x, y = input.y, "papelito movido");
    vivo::movida(&id, input.x, input.y, Some(posta.author_username.clone()));
    db::req(Postas::por_id(&id).await?, || AppError::NotFound)
}
