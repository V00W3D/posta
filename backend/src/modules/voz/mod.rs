//! Voz: transcribe un audio WAV a texto con Whisper local (CPU).
//! Un solo endpoint (`POST /voz/transcribir`); el modelo se carga perezoso
//! desde `VOZ_MODEL` y sin él responde 503 honesto.

pub mod contracts;
pub mod controllers;
pub mod services;

use crate::modules::voz::controllers::route as transcribir_route;
use crate::utils::routes::Entry;

/// Nombre del módulo para agrupar sus rutas en el banner.
pub const MODULE: &str = "voz";

/// Registra la ruta de transcripción en el registro único.
pub fn routes() -> Vec<Entry> {
    vec![transcribir_route()]
}
