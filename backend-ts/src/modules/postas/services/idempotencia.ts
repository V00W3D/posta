// TYPE: Functional
// ROLE: Idempotencia del alta de postas ((usuario,key uuid v4) → 201 reusado en memoria 24h).
// RESPONSIBILITY: Normalizar la Idempotency-Key y el registro en memoria sin DB ni HTTP.
// MAIN OPERATION: claveIdempotente e idemBuscar/idemGuardar — ausente = null, inválida = 400.

import { HTTPException } from "hono/http-exception";

// --- Idempotencia del alta: (usuario,key uuid v4) → (201+body+Location) en memoria 24h ---
const IDEM_TTL_MS = 24 * 60 * 60 * 1000;
const idemReg = new Map<string, { cuerpo: string; location: string; creada: number }>();
const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** Normaliza la Idempotency-Key: ausente = null; inválida (no uuid v4) = 400. */
export function claveIdempotente(raw: string | null | undefined): string | null {
  if (raw == null) return null;
  const v = raw.trim();
  if (!UUID_V4.test(v)) throw new HTTPException(400, { message: "Datos inválidos: " + ("Idempotency-Key inválida: mandá un uuid v4") });
  return v.toLowerCase();
}

export function idemBuscar(userId: string, key: string): { cuerpo: string; location: string } | null {
  const e = idemReg.get(`${userId}:${key}`);
  if (!e) return null;
  if (Date.now() - e.creada >= IDEM_TTL_MS) {
    idemReg.delete(`${userId}:${key}`);
    return null;
  }
  return { cuerpo: e.cuerpo, location: e.location };
}

export function idemGuardar(userId: string, key: string, cuerpo: string, location: string): void {
  for (const [k, v] of idemReg) {
    if (Date.now() - v.creada >= IDEM_TTL_MS) idemReg.delete(k);
  }
  idemReg.set(`${userId}:${key}`, { cuerpo, location, creada: Date.now() });
}

/** Solo para tests. */
export function _resetIdem(): void {
  idemReg.clear();
}
