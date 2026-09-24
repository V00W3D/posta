//! Service de alta: valida la coherencia del input y publica la posta.
//! Recibe el contrato ya validado por campo; acá decide la regla, la
//! categoría y que lat/lng vayan juntos.

use uuid::Uuid;

use crate::modules::postas::contracts::{CrearInput, Posta};
use crate::modules::postas::services::zona;
use crate::modules::postas::store::{Postas, Zonas};
use crate::utils::db::{self, UserId};
use crate::utils::error::AppError;

/// Publica una posta del usuario y la devuelve en formato de feed.
/// Falla con 400 si la categoría no existe, la regla es desconocida o
/// lat/lng vienen a medias; con 404 si la fila no quedó activa.
/// Zona: si el vecino escribió una se respeta; si viene vacía y hay
/// lat+lng se resuelve contra `zones.boundary` (NULL si cae fuera).
pub async fn execute(author: UserId, input: CrearInput) -> Result<Posta, AppError> {
    let regla = input.regla_resolucion.as_deref().unwrap_or("expira");
    if !matches!(regla, "consenso" | "claim" | "expira") {
        return Err(AppError::Validation(
            "regla_resolucion: vale consenso, claim o expira".to_string(),
        ));
    }
    if input.lat.is_some() != input.lng.is_some() {
        return Err(AppError::Validation(
            "lat y lng van juntos o no van".to_string(),
        ));
    }
    let categoria_id = db::req(
        Postas::categoria_id_por_slug(&input.categoria).await?,
        || AppError::Validation("categoría desconocida".to_string()),
    )?;
    let cuerpo = input.cuerpo.as_deref().unwrap_or("");
    let zone = if input.zone.is_none() && input.lat.is_some() {
        let boundaries = Zonas::boundaries().await?;
        zona::decidir_zona(&input.zone, &input.lat, &input.lng, &boundaries)
    } else {
        input.zone.clone()
    };
    let id: Uuid = Postas::insertar(
        &author,
        &categoria_id,
        &input.titulo,
        cuerpo,
        &input.tag,
        &input.foto,
        &zone,
        &input.lat,
        &input.lng,
        regla,
    )
    .await?;
    tracing::info!(%id, "posta creada");
    db::req(Postas::activa_por_id(&id).await?, || AppError::NotFound)
}
