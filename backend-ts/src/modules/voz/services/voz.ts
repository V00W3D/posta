// TYPE: Functional
// ROLE: Lógica de voz espejo del Rust: valida WAV crudo y responde 503 honesto sin motor.
// RESPONSIBILITY: Validar content-type y WAV (canales, formato, duración) sin nada de HTTP.
// MAIN OPERATION: transcribir valida todo y falla 503; parsearWav mide duración.

import { HTTPException } from "hono/http-exception";
import { loadConfig } from "../../../config/index.ts";
import { MAX_BYTES, MAX_SECS, SAMPLE_RATE, WAV_CT } from "../contracts/voz.ts";

export { SAMPLE_RATE };

/** El cuerpo va como audio/wav (400 si no). */
export function chequearContentType(contentType: string): void {
  const ct = (contentType ?? "").split(";")[0]?.trim().toLowerCase() ?? "";
  if (!WAV_CT.includes(ct)) throw new HTTPException(400, { message: "Datos inválidos: " + ("el cuerpo va como audio/wav") });
}

// Parsea WAV (PCM 16 bits o flotante 32, 1-2 canales) y mide duración.
// Sin motor Whisper en TS: valida el audio y responde 503 honesto con modelo configurado ausente.
export function parsearWav(cuerpo: Uint8Array): number {
  const invalido = (m: string): HTTPException => new HTTPException(400, { message: "Datos inválidos: " + m });
  if (cuerpo.length < 44) throw invalido("wav inválido");
  const dv = new DataView(cuerpo.buffer, cuerpo.byteOffset, cuerpo.length);
  const txt = (o: number, n: number): string => String.fromCharCode(...cuerpo.slice(o, o + n));
  if (txt(0, 4) !== "RIFF" || txt(8, 4) !== "WAVE") throw invalido("wav inválido");
  if (txt(12, 4) !== "fmt ") throw invalido("wav inválido");
  const formato = dv.getUint16(20, true);
  const canales = dv.getUint16(22, true);
  const rate = dv.getUint32(24, true);
  const bits = dv.getUint16(34, true);
  if (canales === 0 || canales > 2) throw invalido("el wav trae 1 o 2 canales");
  if (!((formato === 1 && bits === 16) || (formato === 3 && bits === 32))) {
    throw invalido("el wav va en 16 bits o flotante de 32");
  }
  // Busca el chunk "data" (salta chunks extra como LIST).
  let off = 36;
  while (off + 8 <= cuerpo.length) {
    if (txt(off, 4) === "data") break;
    const len = dv.getUint32(off + 4, true);
    off += 8 + len;
  }
  if (off + 8 > cuerpo.length) throw invalido("wav inválido");
  const dataLen = dv.getUint32(off + 4, true);
  const muestras = dataLen / (canales * (bits / 8));
  if (muestras <= 0) throw invalido("el wav viene vacío");
  const dur = muestras / rate;
  if (dur > MAX_SECS) throw invalido("el audio supera el máximo de 120 segundos");
  return dur;
}

// Sesión ya exigida por el controller. Tope 10 MB → 413; WAV roto → 400; sin motor → 503.
export function transcribir(contentType: string, buf: ArrayBuffer): { texto: string; duracion_secs: number } {
  chequearContentType(contentType);
  if (buf.byteLength > MAX_BYTES) throw new HTTPException(413, { message: "Cuerpo demasiado grande" });
  if (buf.byteLength === 0) throw new HTTPException(400, { message: "Datos inválidos: " + ("wav inválido") });
  const duracion = parsearWav(new Uint8Array(buf));
  const cfg = loadConfig();
  if (!cfg.vozModel) throw new HTTPException(503, { message: "voz no configurada" });
  // Divergencia honesta: el TS no trae motor Whisper (el Rust usa Candle local).
  throw new HTTPException(503, { message: "voz no configurada: sin motor en backend-ts" });
}

/** Solo para tests: expone el parser sin HTTP. */
export function _parsearWavParaTest(cuerpo: Uint8Array): number {
  return parsearWav(cuerpo);
}
