//! Service de edición: el autor cambia título, cuerpo, tag, zona, lat/lng
//! o categoría de su posta. Ajena, inexistente o borrada es 404 sin oráculo.

use uuid::Uuid;

use crate::modules::postas::contracts::{EditarInput, Posta};
use crate::modules::postas::store::Postas;
use crate::utils::db::{self, UserId};
use crate::utils::error::AppError;

/// Edita la posta propia y la devuelve en formato de feed.
/// Falla con 400 si viene vacía, la categoría es desconocida o lat/lng van
/// a medias; con 404 si no es del autor o no está visible.
pub async fn execute(id: Uuid, author: UserId, input: EditarInput) -> Result<Posta, AppError> {
    if input.vacia() {
        return Err(AppError::Validation("nada para editar".to_string()));
    }
    if input.lat.is_some() != input.lng.is_some() {
        return Err(AppError::Validation(
            "lat y lng van juntos o no van".to_string(),
        ));
    }
    let categoria_id = match input.categoria.as_deref() {
        None => None,
        Some(slug) => Some(db::req(
            Postas::categoria_id_por_slug(slug).await?,
            || AppError::Validation("categoría desconocida".to_string()),
        )?),
    };
    let estilo_txt = match input.estilo.as_ref() {
        None => None,
        Some(v) => Some(
            crate::modules::postas::contracts::estilo::normalizar(Some(v))?.to_string(),
        ),
    };
    let tocadas = Postas::editar(
        &id,
        &author,
        &categoria_id,
        &input.titulo,
        &input.cuerpo,
        &input.tag,
        &input.foto,
        &input.zone,
        &input.lat,
        &input.lng,
        &estilo_txt,
    )
    .await?;
    if tocadas == 0 {
        return Err(AppError::NotFound);
    }
    tracing::info!(%id, "posta editada");
    db::req(Postas::por_id(&id).await?, || AppError::NotFound)
}
