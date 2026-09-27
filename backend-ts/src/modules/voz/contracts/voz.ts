// TYPE: Contract
// ROLE: Constantes del contrato de voz espejo del Rust (topes y formato WAV).
// RESPONSIBILITY: Definir topes y tipos de contenido aceptados por /voz/transcribir.
// DEFINED: MAX_BYTES, SAMPLE_RATE, MAX_SECS y WAV_CT.

/** Tope 10 MB espejo del Rust (superarlo es 413). */
export const MAX_BYTES = 10 * 1024 * 1024;
export const SAMPLE_RATE = 16000;
/** Tope 120 segundos de audio. */
export const MAX_SECS = 120;
/** Content-Types WAV aceptados. */
export const WAV_CT = ["audio/wav", "audio/wave", "audio/x-wav"];
