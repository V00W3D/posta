// TYPE: Functional
// ROLE: Verificación de email/teléfono espejo de services/verify.rs (código de 6 dígitos).
// RESPONSIBILITY: Emitir y confirmar códigos por canal al log, sin nada de HTTP.
// MAIN OPERATION: pedir/confirmarVerificacion — emite y valida; falla si (400 destino, 401 código, 429 reintentos).

import { hashToken, ctEq } from "../../../crypto.ts";
import { queryOpt, execute, log } from "../../../db.ts";
import { HTTPException } from "hono/http-exception";
import { anotar, limpiar } from "./limites.ts";
import { codigo6, enmascarar } from "./codigos.ts";

const VERIFY_SECS = 900;

export type VerifyKind = "email_verification" | "phone_verification";

// Verificación por canal (de mentira al log): pide un código.
export async function pedirVerificacion(userId: string, kind: VerifyKind, value: string): Promise<number> {
  const dest = kind === "email_verification" ? value.trim().toLowerCase() : value.trim();
  if (kind === "email_verification" && (!dest.includes("@") || !dest.includes("."))) {
    throw new HTTPException(400, { message: "Datos inválidos: " + ("dirección inválida") });
  }
  if (kind === "phone_verification" && dest.length < 6) {
    throw new HTTPException(400, { message: "Datos inválidos: " + ("el teléfono es muy corto") });
  }
  const code = codigo6();
  await execute(`DELETE FROM user_tokens WHERE user_id = $1 AND kind = $2 AND used_at IS NULL`, [userId, kind]);
  await execute(
    `INSERT INTO user_tokens (user_id, kind, token_hash, payload, expires_at) VALUES ($1,$2,$3,$4, NOW() + ($5::INTEGER * INTERVAL '1 minute'))`,
    [userId, kind, hashToken(code), dest, 15],
  );
  log("info", "código de verificación enviado (sin SMTP/SMS real)", { destino: enmascarar(dest) });
  return VERIFY_SECS;
}

// Confirma el código; al 5to fallo lo invalida (429).
export async function confirmarVerificacion(userId: string, kind: VerifyKind, columna: "vemail" | "vphone", code: string): Promise<void> {
  const row = await queryOpt<{ id: string; token_hash: string; payload: string | null }>(
    `SELECT id, token_hash, payload FROM user_tokens WHERE user_id = $1 AND kind = $2 AND used_at IS NULL AND expires_at > now()`,
    [userId, kind],
  );
  if (!row) throw new HTTPException(401, { message: "Credenciales inválidas" });
  if (!ctEq(row.token_hash, hashToken(code.trim()))) {
    const espera = anotar(`verify:${kind}`, `${userId}:${kind}`);
    if (espera != null) {
      await execute(`UPDATE user_tokens SET used_at = now() WHERE id = $1`, [row.id]);
      throw new HTTPException(429, { message: "Demasiados intentos", cause: { retryAfterSecs: espera } });
    }
    throw new HTTPException(401, { message: "Credenciales inválidas" });
  }
  limpiar(`verify:${kind}`, `${userId}:${kind}`);
  await execute(`UPDATE user_tokens SET used_at = now() WHERE id = $1`, [row.id]);
  await execute(`UPDATE users SET ${columna} = $2 WHERE id = $1`, [userId, row.payload ?? ""]);
}
