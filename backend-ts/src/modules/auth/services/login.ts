// TYPE: Functional
// ROLE: Apertura de sesión espejo de services/login.rs (access 15 min + refresh 30d).
// RESPONSIBILITY: Verificar clave y emitir el par de tokens, sin nada de HTTP.
// MAIN OPERATION: abrirSesion — devuelve access, refresh crudo y datos; falla si (401 clave/usuario).

import { verifyPassword, verifyDummy, generateToken, hashToken } from "../../../crypto.ts";
import { queryOpt, log } from "../../../db.ts";
import { tx } from "../../../db.ts";
import { HTTPException } from "hono/http-exception";
import { anotar, limpiar } from "./limites.ts";
import { ACCESS_MINUTOS, REFRESH_DIAS } from "./sesion.ts";

// Abre sesión access 15 min + refresh 30d; devuelve access, refresh crudo y datos del usuario.
export async function abrirSesion(identity: string, password: string, userAgent: string, ip: string): Promise<{ token: string; refreshRaw: string; userId: string; username: string }> {
  const lookup = identity.includes("@") ? identity.trim().toLowerCase() : identity.trim();
  const ua = (userAgent ?? "").trim() || "unknown";
  const found = await queryOpt<{ id: string; pass_hash: string; username: string }>(
    `SELECT id, pass_hash, username FROM users WHERE (username = $1 OR email = $1) AND deleted = FALSE`, [lookup],
  );
  if (!found) {
    await verifyDummy(password);
    const espera = anotar("login:id", lookup) ?? anotar("login:ip", ip);
    if (espera != null) throw new HTTPException(429, { message: "Demasiados intentos", cause: { retryAfterSecs: espera } });
    log("info", "login fallido", { ip });
    throw new HTTPException(401, { message: "Credenciales inválidas" });
  }
  if (!(await verifyPassword(password, found.pass_hash))) {
    const espera = anotar("login:id", lookup) ?? anotar("login:ip", ip);
    if (espera != null) throw new HTTPException(429, { message: "Demasiados intentos", cause: { retryAfterSecs: espera } });
    log("info", "login fallido", { userId: found.id, ip });
    throw new HTTPException(401, { message: "Credenciales inválidas" });
  }
  limpiar("login:id", lookup);
  limpiar("login:ip", ip);
  const { token, tokenHash } = generateToken();
  const { token: refreshRaw, tokenHash: refreshHash } = generateToken();
  await tx(async (t) => {
    const fp = hashToken(`web-${found.id}-${ua}`);
    let dev = await t.queryOpt<{ id: string }>(`SELECT id FROM devices WHERE fingerprint_hash = $1`, [fp]);
    if (dev) {
      await t.execute(`UPDATE devices SET last_seen_at = now(), last_user_agent = $2 WHERE id = $1`, [dev.id, ua]);
    } else {
      const tipo = await t.queryOne<{ id: string }>(`SELECT id FROM device_types WHERE name = 'web'`, []);
      const ins = await t.query<{ id: string }>(
        `INSERT INTO devices (device_type_id, fingerprint_hash, last_user_agent) VALUES ($1,$2,$3) RETURNING id`,
        [tipo.id, fp, ua],
      );
      dev = { id: ins[0]!.id };
    }
    await t.execute(
      `INSERT INTO sessions (user_id, device_id, token_hash, expires_at) VALUES ($1,$2,$3, NOW() + ($4::INTEGER * INTERVAL '1 minute'))`,
      [found.id, dev.id, tokenHash, ACCESS_MINUTOS],
    );
    const fam = crypto.randomUUID();
    await t.execute(
      `INSERT INTO refresh_tokens (user_id, token_hash, familia, expira_at) VALUES ($1,$2,$3, NOW() + ($4::INTEGER * INTERVAL '1 day'))`,
      [found.id, refreshHash, fam, REFRESH_DIAS],
    );
  });
  log("info", "sesión abierta", { userId: found.id, ip });
  return { token, refreshRaw, userId: found.id, username: found.username };
}
