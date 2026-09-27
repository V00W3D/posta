// TYPE: Functional
// ROLE: Endpoints de voz espejo del Rust: transcribe WAV crudo (mismo 413/400/503).
// RESPONSIBILITY: Validar WAV (canales, formato, duración) y responder 503 honesto sin motor.
// MAIN OPERATION: vozRoutes monta POST /voz/transcribir (200 {texto,duracion_secs}).

import { Hono } from "hono";
import { AppError } from "../utils/error.ts";
import { authUser } from "../utils/auth.ts";
import { loadConfig } from "../config/index.ts";

export const MAX_BYTES = 10 * 1024 * 1024;
const SAMPLE_RATE = 16000;
const MAX_SECS = 120;
const WAV_CT = ["audio/wav", "audio/wave", "audio/x-wav"];

function chequearCt(c: { req: { header: (k: string) => string | undefined } }): void {
  const ct = (c.req.header("content-type") ?? "").split(";")[0]?.trim().toLowerCase() ?? "";
  if (!WAV_CT.includes(ct)) throw AppError.validation("el cuerpo va como audio/wav");
}

// Parsea WAV (PCM 16 bits o flotante 32, 1-2 canales) y mide duración.
// Sin motor Whisper en TS: valida el audio y responde 503 honesto con modelo configurado ausente.
function parsearWav(cuerpo: Uint8Array): number {
  const invalido = (m: string): AppError => AppError.validation(m);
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

export function vozRoutes(): Hono {
  const app = new Hono();

  // Sesión exigida (la inferencia consume CPU). Tope 10 MB → 413; WAV roto → 400; sin VOZ_MODEL → 503.
  app.post("/voz/transcribir", async (c) => {
    await authUser(c);
    chequearCt(c);
    const buf = await c.req.arrayBuffer();
    if (buf.byteLength > MAX_BYTES) throw AppError.tooLarge();
    if (buf.byteLength === 0) throw AppError.validation("wav inválido");
    const duracion = parsearWav(new Uint8Array(buf));
    const cfg = loadConfig();
    if (!cfg.vozModel) throw AppError.unavailable("voz no configurada");
    // Divergencia honesta: el TS no trae motor Whisper (el Rust usa Candle local).
    throw AppError.unavailable("voz no configurada: sin motor en backend-ts");
  });

  return app;
}

/** Solo para tests: expone el parser sin HTTP. */
export function _parsearWavParaTest(cuerpo: Uint8Array): number {
  return parsearWav(cuerpo);
}
