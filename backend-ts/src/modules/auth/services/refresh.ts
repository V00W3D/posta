// TYPE: Functional
// ROLE: Rotación del refresh espejo de services/refresh.rs (access nuevo + refresh nuevo).
// RESPONSIBILITY: Rotar la familia con detección de reuso, sin nada de HTTP.
// MAIN OPERATION: rotarRefresh — rota; falla si (401 ausente, vencido o reusado con familia revocada).

import { generateToken, hashToken } from "../../../crypto.ts";
import { queryOpt, queryOne, execute } from "../../../db.ts";
import { tx } from "../../../db.ts";
import { HTTPException } from "hono/http-exception";
import { ACCESS_MINUTOS, REFRESH_DIAS } from "./sesion.ts";

// Rota el refresh: access nuevo + refresh nuevo; el reuso revoca la familia (401).
export async function rotarRefresh(refreshCrudo: string, userAgent: string): Promise<{ token: string; refreshRaw: string }> {
  const ua = (userAgent ?? "").trim() || "unknown";
  const fila = await queryOpt<{ id: string; user_id: string; familia: string; usado_at: string | null }>(
    `SELECT id, user_id, familia, usado_at FROM refresh_tokens WHERE token_hash = $1 AND revocado_at IS NULL AND expira_at > now()`,
    [hashToken(refreshCrudo.trim())],
  );
  if (!fila) throw new HTTPException(401, { message: "Credenciales inválidas" });
  if (fila.usado_at) {
    await execute(`UPDATE refresh_tokens SET revocado_at = now() WHERE familia = $1 AND revocado_at IS NULL`, [fila.familia]);
    throw new HTTPException(401, { message: "Credenciales inválidas" });
  }
  const { token: accessRaw, tokenHash: accessHash } = generateToken();
  const { token: refreshRaw, tokenHash: refreshHash } = generateToken();
  await tx(async (t) => {
    await t.execute(`UPDATE refresh_tokens SET usado_at = now() WHERE id = $1`, [fila.id]);
    await t.execute(
      `INSERT INTO refresh_tokens (user_id, token_hash, familia, expira_at) VALUES ($1,$2,$3, NOW() + ($4::INTEGER * INTERVAL '1 day'))`,
      [fila.user_id, refreshHash, fila.familia, REFRESH_DIAS],
    );
    const fp = hashToken(`web-${fila.user_id}-${ua}`);
    let dev = await t.queryOpt<{ id: string }>(`SELECT id FROM devices WHERE fingerprint_hash = $1`, [fp]);
    if (!dev) {
      const tipo = await t.queryOne<{ id: string }>(`SELECT id FROM device_types WHERE name = 'web'`, []);
      const ins = await t.query<{ id: string }>(
        `INSERT INTO devices (device_type_id, fingerprint_hash, last_user_agent) VALUES ($1,$2,$3) RETURNING id`,
        [tipo.id, fp, ua],
      );
      dev = { id: ins[0]!.id };
    }
    await t.execute(
      `INSERT INTO sessions (user_id, device_id, token_hash, expires_at) VALUES ($1,$2,$3, NOW() + ($4::INTEGER * INTERVAL '1 minute'))`,
      [fila.user_id, dev.id, accessHash, ACCESS_MINUTOS],
    );
  });
  return { token: accessRaw, refreshRaw };
}
