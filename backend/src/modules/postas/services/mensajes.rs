//! Service del chat por posta: lista cronológica y alta con lector.
//! Escribe cualquier logueado en posta visible (no borrada, vigente);
//! inexistente o borrada es 404 sin oráculo. El lector solo propone.

use uuid::Uuid;

use crate::modules::postas::contracts::mensajes::{
    CrearMensajeInput, CrearMensajeOutput, PostaMensaje,
};
use crate::modules::postas::services::lector;
use crate::modules::postas::store::Mensajes;
use crate::utils::db::{self, UserId};
use crate::utils::error::AppError;

/// Lista los mensajes de la posta en orden cronológico.
/// Falla con 404 si la posta no existe o está borrada.
pub async fn listar(id: Uuid) -> Result<Vec<PostaMensaje>, AppError> {
    if !Mensajes::posta_visible(&id).await? {
        return Err(AppError::NotFound);
    }
    Mensajes::listar(&id).await
}

/// Guarda el mensaje y corre el lector encima (solo propuestas).
/// Falla con 404 si la posta no existe o está borrada.
pub async fn crear(
    id: Uuid,
    author: UserId,
    input: CrearMensajeInput,
) -> Result<CrearMensajeOutput, AppError> {
    if !Mensajes::posta_visible(&id).await? {
        return Err(AppError::NotFound);
    }
    let cuerpo = input.cuerpo.trim().to_string();
    if cuerpo.is_empty() || cuerpo.chars().count() > 1000 {
        return Err(AppError::Validation(
            "el cuerpo mide 1 a 1000 caracteres".to_string(),
        ));
    }
    let mensaje = Mensajes::insertar(&id, &author, &cuerpo).await?;
    let detecciones = lector::leer(&cuerpo);
    Ok(CrearMensajeOutput {
        mensaje,
        detecciones,
    })
}

/// Confirma el encuentro: guarda lugar y cuándo como items `date` y
/// `attribute` de la posta. Solo participantes (autor de la posta o autor
/// de algún mensaje del chat); otro logueado es 404 sin oráculo.
pub async fn encuentro(
    id: Uuid,
    quien: UserId,
    lugar: String,
    cuando: String,
) -> Result<PostaMensaje, AppError> {
    let author = Mensajes::autor_posta(&id)
        .await?
        .ok_or(AppError::NotFound)?;
    let participa = author == quien.into_uuid() || Mensajes::participo(&id, &quien).await?;
    if !participa {
        return Err(AppError::NotFound);
    }
    // Reusa items: date con el cuándo crudo + attribute con el lugar.
    let filas = db::query(
        "SELECT COALESCE(MAX(position), 0) AS m FROM posta_items WHERE posta_id = $1",
        &[&id],
    )
    .await?;
    let m: i32 = filas.first().map(|r| r.get("m")).unwrap_or(0);
    let pos: i16 = (m + 1) as i16;
    let date_data = serde_json::json!({"start": cuando}).to_string();
    let attr_data = serde_json::json!({"key": "lugar_encuentro", "value": lugar}).to_string();
    let p2 = pos + 1;
    db::execute(
        "INSERT INTO posta_items (posta_id, kind, label, data, position) VALUES ($1, 'date', 'encuentro', ($2::TEXT)::JSONB, $3), ($1, 'attribute', 'lugar', ($4::TEXT)::JSONB, $5)",
        &[&id, &date_data, &pos, &attr_data, &p2],
    )
    .await?;
    // Deja constancia en el chat como mensaje del que confirma.
    Mensajes::insertar(
        &id,
        &quien,
        &format!("encuentro fijado: {lugar} — {cuando}"),
    )
    .await
}
