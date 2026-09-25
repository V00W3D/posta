//! Contrato de voz: límites del audio y forma de la transcripción.
//! El cuerpo viaja como bytes WAV crudos (`audio/wav`), no como JSON, por
//! eso acá solo vive la salida más las constantes que el controlador y el
//! service comparten (una sola fuente de verdad del límite).

use serde::Serialize;
use utoipa::ToSchema;

/// Tope del cuerpo aceptado: audios más grandes se rechazan con 413.
pub const MAX_BYTES: usize = 10 * 1024 * 1024;
/// Frecuencia que pide Whisper; el service remuestrea hasta acá.
pub const SAMPLE_RATE: u32 = 16_000;
/// Duración máxima a transcribir, en segundos (4 ventanas de 30 s).
pub const MAX_SECS: f64 = 120.0;
/// Content-Types aceptados para el cuerpo WAV.
pub const WAV_CT: [&str; 3] = ["audio/wav", "audio/wave", "audio/x-wav"];

/// Texto transcripto más la duración del audio que lo originó.
#[derive(Debug, Serialize, ToSchema)]
pub struct TranscribirOutput {
    /// Texto en español detectado por el modelo.
    pub texto: String,
    /// Duración del audio de entrada, en segundos.
    pub duracion_secs: f64,
}
