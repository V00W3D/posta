//! Entrada y salida del motor conversacional de borradores: el vecino
//! escribe en criollo y el motor junta slots hasta armar la posta.
//! El texto viaja verbatim (nunca se reescribe); la salida muestra la
//! vista previa, lo que falta y si ya está completa para publicar.

use serde::{Deserialize, Serialize};
use utoipa::ToSchema;
use validator::Validate;

/// Un turno de conversación: lo que el vecino escribió tal cual.
#[derive(Deserialize, Debug, Validate, ToSchema)]
#[schema(as = BorradorTurnoInput)]
pub struct TurnoInput {
    /// Texto del vecino (1 a 2000 caracteres, se recorta pero no se corrige).
    #[validate(length(min = 1, max = 2000, message = "el texto mide 1 a 2000 caracteres"))]
    pub texto: String,
}

/// Vista previa del borrador: lo que se publicaría si está completo.
#[derive(Serialize, Debug, ToSchema)]
#[schema(as = BorradorVistaPrevia)]
pub struct VistaPrevia {
    /// Título (verbatim del primer mensaje, cortado a 120).
    pub titulo: String,
    /// Cuerpo (mensajes del vecino pegados, verbatim).
    pub cuerpo: String,
    /// Slug de categoría detectada por keywords.
    pub categoria: String,
    /// Slots ya juntados (clave → valor verbatim).
    pub items: std::collections::BTreeMap<String, String>,
    /// Claves que todavía faltan (slots de la plantilla + título/zona).
    pub faltante: Vec<String>,
}

/// Respuesta de crear y de cada turno: el id, lo que dice el agente y la previa.
#[derive(Serialize, Debug, ToSchema)]
#[schema(as = BorradorOutput)]
pub struct BorradorOutput {
    /// Id del borrador (para los turnos siguientes).
    #[schema(value_type = String)]
    pub borrador_id: uuid::Uuid,
    /// Lo que el agente le contesta al vecino (pregunta o confirmación).
    pub respuesta: String,
    /// Vista previa actual del borrador.
    pub vista_previa: VistaPrevia,
    /// Si ya tiene todo y se puede publicar.
    pub completa: bool,
}

/// Respuesta del descarte: confirma que el borrador quedó descartado.
#[derive(Serialize, Debug, ToSchema)]
#[schema(as = BorradorDescarte)]
pub struct DescarteOutput {
    /// Id del borrador descartado.
    #[schema(value_type = String)]
    pub borrador_id: uuid::Uuid,
    /// Estado final (`descartado`).
    pub estado: String,
}
