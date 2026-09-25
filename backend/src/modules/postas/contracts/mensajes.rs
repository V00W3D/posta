//! Chat por posta: mensaje, detecciones del lector y encuentro.
//! Lo consume el feed de mensajes (`GET/POST /postas/{id}/mensajes`) y el
//! encuentro (`POST /postas/{id}/encuentro`); el lector solo propone acciones.

use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use utoipa::ToSchema;
use validator::Validate;

use crate::utils::db::FromRow;
use crate::utils::error::AppError;

/// Mensaje del chat tal como lo ve el vecino (orden cronológico).
#[derive(Serialize, Debug, ToSchema)]
#[schema(as = PostaMensaje)]
pub struct PostaMensaje {
    /// Id del mensaje.
    #[schema(value_type = String)]
    pub id: uuid::Uuid,
    /// Id del autor del mensaje.
    #[schema(value_type = String)]
    pub author_id: uuid::Uuid,
    /// Cuerpo (1 a 1000 caracteres).
    pub cuerpo: String,
    /// Cuándo se escribió.
    #[schema(value_type = String)]
    pub created_at: DateTime<Utc>,
}

impl FromRow for PostaMensaje {
    fn from_row(row: &tokio_postgres::Row) -> Result<Self, AppError> {
        let mala = |c: &str| AppError::internal(format!("mensaje con columna rota: {c}"));
        Ok(Self {
            id: row.try_get("id").map_err(|_| mala("id"))?,
            author_id: row.try_get("author_id").map_err(|_| mala("author_id"))?,
            cuerpo: row.try_get("cuerpo").map_err(|_| mala("cuerpo"))?,
            created_at: row.try_get("created_at").map_err(|_| mala("created_at"))?,
        })
    }
}

/// Cuerpo del mensaje nuevo que manda el vecino.
#[derive(Deserialize, Validate, Debug, ToSchema)]
#[schema(as = CrearMensajeInput)]
pub struct CrearMensajeInput {
    /// Texto del mensaje (1 a 1000 caracteres).
    #[validate(length(min = 1, max = 1000))]
    pub cuerpo: String,
}

/// Detección del lector: qué tipo vio, resumen corto y acción propuesta
/// (solo propuesta: el cliente decide si la ejecuta).
#[derive(Serialize, Debug, Clone, PartialEq, ToSchema)]
#[schema(as = Deteccion)]
pub struct Deteccion {
    /// Tipo: `acuerdo`, `entrega` o `cancelacion`.
    #[schema(example = "acuerdo")]
    pub tipo: String,
    /// Resumen corto en rioplatense (ej. lugar/hora crudos si hay).
    pub resumen: String,
    /// Acción propuesta: `fijar_encuentro`, `proponer_cierre` o `registrar_cancelacion`.
    #[schema(example = "fijar_encuentro")]
    pub accion: String,
}

/// Respuesta del alta: el mensaje guardado más las detecciones del lector.
#[derive(Serialize, Debug, ToSchema)]
#[schema(as = CrearMensajeOutput)]
pub struct CrearMensajeOutput {
    /// Mensaje recién guardado.
    pub mensaje: PostaMensaje,
    /// Detecciones del lector (vacío si no vio nada).
    pub detecciones: Vec<Deteccion>,
}

/// Encuentro propuesto: lugar y cuándo en texto libre (se guarda como items).
#[derive(Deserialize, Validate, Debug, ToSchema)]
#[schema(as = EncuentroInput)]
pub struct EncuentroInput {
    /// Lugar del encuentro (1 a 200 caracteres).
    #[validate(length(min = 1, max = 200))]
    pub lugar: String,
    /// Cuándo (texto libre, 1 a 200 caracteres).
    #[validate(length(min = 1, max = 200))]
    pub cuando: String,
}
