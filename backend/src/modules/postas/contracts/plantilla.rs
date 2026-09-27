//! Plantilla de una categoría: qué items estructurados pide el alta.
//! Sale de `plantillas.esquema`: lista de {kind, key, label_es, required,
//! hint}; lista vacía = texto libre.

use serde::{Deserialize, Serialize};
use utoipa::ToSchema;

use crate::utils::error::AppError;

/// Un renglón exigido u opcional de la plantilla.
#[derive(Serialize, Deserialize, Debug, ToSchema)]
#[schema(as = PlantillaItem)]
pub struct PlantillaItem {
    /// Kind exigido: location, date, url, image o attribute.
    pub kind: String,
    /// Clave de negocio del renglón (ej. `precio`, `direccion`).
    pub key: String,
    /// Etiqueta en español para la UI.
    pub label_es: String,
    /// Si el alta debe traer un item de este kind.
    pub required: bool,
    /// Pista corta para el vecino, o null.
    pub hint: Option<String>,
}

/// Esquema de una categoría (`GET /plantillas/:categoria`).
#[derive(Serialize, Debug, ToSchema)]
#[schema(as = Plantilla)]
pub struct Plantilla {
    /// Slug de la categoría dueña.
    pub categoria: String,
    /// Renglones del esquema (vacío = texto libre).
    pub esquema: Vec<PlantillaItem>,
}

impl crate::utils::db::FromRow for Plantilla {
    fn from_row(row: &tokio_postgres::Row) -> Result<Self, AppError> {
        let mala = |c: &str| AppError::internal(format!("plantilla con columna rota: {c}"));
        let categoria: String = row.try_get("categoria").map_err(|_| mala("categoria"))?;
        let esquema_text: String = row.try_get("esquema").map_err(|_| mala("esquema"))?;
        let esquema_raw: serde_json::Value = serde_json::from_str(&esquema_text)
            .map_err(|e| AppError::internal(format!("esquema roto: {e}")))?;
        let esquema: Vec<PlantillaItem> = serde_json::from_value(esquema_raw)
            .map_err(|e| AppError::internal(format!("esquema roto: {e}")))?;
        Ok(Self { categoria, esquema })
    }
}
