//! Service de reserva: un vecino reclama una venta y el autor la confirma.
//! El claim crea la reserva (quién + cuándo), no resuelve directo; solo hay
//! una activa (segundo claim vigente es 409) y vence en 24 h de forma
//! perezosa (vencida se ignora como si no existiera y se puede reclamar).

use uuid::Uuid;

use crate::modules::postas::contracts::Posta;
use crate::modules::postas::store::Postas;
use crate::utils::db::{self, UserId};
use crate::utils::error::AppError;

/// Reserva una posta para coordinar la entrega. Falla con 404 si no existe
/// o no está visible, con 400 si es propia, ya está resuelta o la regla no
/// es `claim`, y con 409 si otro la tiene reservada y vigente.
pub async fn execute(id: Uuid, quien: UserId) -> Result<Posta, AppError> {
    let (author, por, cuando, resolved, regla) =
        db::req(Postas::estado_reserva(&id).await?, || AppError::NotFound)?;
    if author == quien.0 {
        return Err(AppError::Validation(
            "el autor no reserva, confirma con resolver".to_string(),
        ));
    }
    if resolved {
        return Err(AppError::Validation("la posta ya está resuelta".to_string()));
    }
    if regla != "claim" {
        return Err(AppError::Validation(
            "solo las postas claim se reservan".to_string(),
        ));
    }
    if por.is_some() && cuando.is_some_and(|ts| (chrono::Utc::now() - ts).num_hours() < 24) {
        return Err(AppError::Conflict("la posta ya está reservada".to_string()));
    }
    let tocadas = Postas::reservar(&id, &quien).await?;
    if tocadas == 0 {
        return Err(AppError::Conflict("la posta ya está reservada".to_string()));
    }
    tracing::info!(%id, "posta reservada");
    db::req(Postas::por_id(&id).await?, || AppError::NotFound)
}
