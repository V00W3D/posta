//! Service de alta: valida la coherencia del input y publica la posta.
//! Recibe el contrato ya validado por campo; acá decide la regla, la
//! categoría, que lat/lng vayan juntos y que los items cumplan la plantilla.

use uuid::Uuid;

use crate::modules::postas::contracts::{CrearInput, Posta};
use crate::modules::postas::services::vivo;
use crate::modules::postas::services::zona;
use crate::modules::postas::store::{Plantillas, Postas, Zonas};
use crate::utils::db::{self, UserId};
use crate::utils::error::AppError;

/// Publica una posta del usuario y la devuelve en formato de feed.
/// Falla con 400 si la categoría no existe, la regla es desconocida,
/// lat/lng vienen a medias o faltan kinds exigidos por la plantilla;
/// con 404 si la fila no quedó activa.
/// Zona: si el vecino escribió una se respeta; si viene vacía y hay
/// lat+lng se resuelve contra `zones.boundary` (NULL si cae fuera).
/// `fija` no expira (expires_at NULL); el resto vence en 30 días.
pub async fn execute(author: UserId, input: CrearInput) -> Result<Posta, AppError> {
    let regla = input.regla_resolucion.as_deref().unwrap_or("expira");
    if !matches!(regla, "consenso" | "claim" | "expira" | "fija") {
        return Err(AppError::Validation(
            "regla_resolucion: vale consenso, claim, expira o fija".to_string(),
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
    validar_items(&input.categoria, &input).await?;
    let cuerpo = input.cuerpo.as_deref().unwrap_or("");
    let estilo = crate::modules::postas::contracts::estilo::normalizar(input.estilo.as_ref())?;
    let estilo_txt = estilo.to_string();
    let zone = if input.zone.is_none() && input.lat.is_some() {
        let boundaries = Zonas::boundaries().await?;
        zona::decidir_zona(&input.zone, &input.lat, &input.lng, &boundaries)
    } else {
        input.zone.clone()
    };
    // La venta pide zona verificada o escrita: si el auto-resolve no cayó
    // dentro de ningún polígono y el vecino no la escribió, se rechaza.
    if input.categoria == "venta_oferta" {
        if input.foto.is_none() {
            return Err(AppError::Validation("la venta pide foto".to_string()));
        }
        if zone.is_none() {
            return Err(AppError::Validation(
                "la venta pide zona verificada o escrita".to_string(),
            ));
        }
    }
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
        &estilo_txt,
    )
    .await?;
    if let Some(items) = input.items.as_deref() {
        Plantillas::insertar_items(&id, items).await?;
    }
    tracing::info!(%id, "posta creada");
    let actor = vivo::actor_de(&author.into_uuid()).await;
    vivo::creada(&id, actor);
    db::req(Postas::activa_por_id(&id).await?, || AppError::NotFound)
}

/// Exige los kinds requeridos por la plantilla: cada renglón required pide
/// un item del mismo kind en el payload, con data mínima según el kind
/// (attribute trae key+value, location trae lat+lng, date trae start,
/// url/image traen url). Sin plantilla o esquema vacío no exige nada.
async fn validar_items(categoria: &str, input: &CrearInput) -> Result<(), AppError> {
    let items = input.items.as_deref().unwrap_or(&[]);
    for it in items {
        if !matches!(
            it.kind.as_str(),
            "location" | "date" | "url" | "image" | "attribute"
        ) {
            return Err(AppError::Validation(format!(
                "item kind desconocido: {}",
                it.kind
            )));
        }
        // Data mínima por kind: evita guardar payloads vacíos que la UI no puede mostrar.
        let ok = match it.kind.as_str() {
            "attribute" => {
                it.data
                    .get("key")
                    .and_then(|v| v.as_str())
                    .is_some_and(|s| !s.is_empty())
                    && it.data.get("value").is_some()
            }
            "location" => {
                it.data.get("lat").and_then(|v| v.as_f64()).is_some()
                    && it.data.get("lng").and_then(|v| v.as_f64()).is_some()
            }
            "date" => it
                .data
                .get("start")
                .and_then(|v| v.as_str())
                .is_some_and(|s| !s.is_empty()),
            "url" | "image" => it
                .data
                .get("url")
                .and_then(|v| v.as_str())
                .is_some_and(|s| !s.is_empty()),
            _ => false,
        };
        if !ok {
            return Err(AppError::Validation(format!(
                "item {} trae data incompleta",
                it.kind
            )));
        }
    }
    // La plantilla exige kinds: cada renglón required pide un item igual.
    if let Some(pl) = Plantillas::por_categoria(categoria).await? {
        validar_requeridos(&pl.esquema, items)?;
    }
    Ok(())
}

/// Valida los kinds requeridos contra el esquema ya cargado.
pub fn validar_requeridos(
    esquema: &[crate::modules::postas::contracts::PlantillaItem],
    items: &[crate::modules::postas::contracts::crear::PostaItemInput],
) -> Result<(), AppError> {
    for req in esquema.iter().filter(|r| r.required) {
        if !items.iter().any(|it| it.kind == req.kind) {
            return Err(AppError::Validation(format!(
                "falta item {} ({})",
                req.kind, req.key
            )));
        }
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::modules::postas::contracts::PlantillaItem;
    use crate::modules::postas::contracts::crear::PostaItemInput;

    fn renglon(kind: &str, required: bool) -> PlantillaItem {
        PlantillaItem {
            kind: kind.to_string(),
            key: format!("{kind}_k"),
            label_es: kind.to_string(),
            required,
            hint: None,
        }
    }

    fn item(kind: &str) -> PostaItemInput {
        PostaItemInput {
            kind: kind.to_string(),
            label: None,
            data: serde_json::Value::Null,
        }
    }

    #[test]
    fn deberia_aceptar_cuando_estan_todos_los_requeridos() {
        let esquema = vec![renglon("image", true), renglon("attribute", true)];
        let items = vec![item("image"), item("attribute")];
        assert!(validar_requeridos(&esquema, &items).is_ok());
    }

    #[test]
    fn deberia_rechazar_cuando_falta_un_requerido() {
        let esquema = vec![renglon("image", true), renglon("attribute", false)];
        let items = vec![item("attribute")];
        let err = validar_requeridos(&esquema, &items).unwrap_err();
        assert!(matches!(err, AppError::Validation(_)));
    }

    #[test]
    fn deberia_aceptar_esquema_vacio_sin_items() {
        assert!(validar_requeridos(&[], &[]).is_ok());
    }
}
