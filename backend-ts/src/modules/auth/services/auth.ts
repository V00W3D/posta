// TYPE: Functional
// ROLE: Lógica de auth espejo del Rust: register/login/logout/refresh/verify×4/recovery×2.
// RESPONSIBILITY: Abrir/rotar/revocar sesiones y emitir códigos al log sin nada de HTTP.
// MAIN OPERATION: registrar, abrirSesion, cerrarSesion, rotarRefresh, pedir/confirmarVerificacion, pedirRecovery y resetearRecovery.

import { hashPassword, verifyPassword, verifyDummy, generateToken, hashToken, ctEq } from "../../../auth.ts";
import { queryOpt, queryOne, execute, tx, log } from "../../../utils/db.ts";
import { AppError } from "../../../utils/error.ts";
import { anotar, limpiar } from "../../../utils/ratelimit.ts";
import { normalizarRegister, type RegisterInput } from "../contracts/contracts.ts";

const VERIFY_SECS = 900;
const RECOVERY_SECS = 3600;
const ACCESS_MINUTOS = 15;
const REFRESH_DIAS = 30;

function codigo6(): string {
  return String(100000 + Math.floor(Math.random() * 900000));
}

function enmascarar(dest: string): string {
  const at = dest.indexOf("@");
  if (at >= 0) return `${dest[0] ?? ""}***@${dest.slice(at + 1)}`;
  return dest.length <= 4 ? "***" : `***${dest.slice(-4)}`;
}

// Crea la cuenta (sin sesión); devuelve el user_id.
export async function registrar(input: RegisterInput): Promise<string> {
  const norm = normalizarRegister(input);
  if (norm.last_names.length === 0) throw AppError.validation("last_names: de 1 a 10 apellidos");
  const passHash = await hashPassword(norm.password);
  const userId = await tx(async (t) => {
    const rol = await t.queryOne<{ id: string }>(`SELECT id FROM roles WHERE name = 'user'`, []);
    if (!rol?.id) throw AppError.internal("falta seed roles");
    let sexId: string | null = null;
    if (norm.sex ?? "otro") {
      const s = await t.queryOpt<{ id: string }>(`SELECT id FROM sexes WHERE name = $1`, [norm.sex ?? "otro"]);
      if (!s) {
        const ins = await t.query<{ id: string }>(`INSERT INTO sexes (name) VALUES ($1) ON CONFLICT (name) DO UPDATE SET name = EXCLUDED.name RETURNING id`, [norm.sex ?? "otro"]);
        sexId = ins[0]?.id ?? null;
      } else sexId = s.id;
    }
    const u = await t.queryOne<{ id: string }>(
      `INSERT INTO users (username, pass_hash, email, role_id, phone, sex_id) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id`,
      [norm.username, passHash, norm.email, rol.id, norm.phone ?? null, sexId],
    );
    const nombres: Array<[string, string, number]> = [
      ["first", norm.first_name, 1],
      ...(norm.middle_names ?? []).map((n, i): [string, string, number] => ["additional", n, i + 1]),
      ...norm.last_names.map((n, i): [string, string, number] => ["last", n, i + 1]),
    ];
    for (const [k, n, p] of nombres) {
      await t.execute(`INSERT INTO user_names (user_id, kind, name, position) VALUES ($1,$2,$3,$4)`, [u.id, k, n, p]);
    }
    return u.id as string;
  });
  log("info", "usuario registrado", { userId });
  return userId;
}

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
    if (espera != null) throw AppError.rateLimited(espera);
    log("info", "login fallido", { ip });
    throw AppError.unauthorized();
  }
  if (!(await verifyPassword(password, found.pass_hash))) {
    const espera = anotar("login:id", lookup) ?? anotar("login:ip", ip);
    if (espera != null) throw AppError.rateLimited(espera);
    log("info", "login fallido", { userId: found.id, ip });
    throw AppError.unauthorized();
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

// Cierra la sesión del portador + familia del refresh.
export async function cerrarSesion(sessionId: string, userId: string, refreshCrudo: string | null, ip: string): Promise<void> {
  await execute(`UPDATE sessions SET revoked_at = now() WHERE id = $1 AND revoked_at IS NULL`, [sessionId]);
  if (refreshCrudo) {
    await execute(
      `UPDATE refresh_tokens SET revocado_at = now() WHERE familia IN (SELECT familia FROM refresh_tokens WHERE token_hash = $1) AND revocado_at IS NULL`,
      [hashToken(refreshCrudo.trim())],
    );
  }
  log("info", "sesión cerrada", { userId, ip });
}

// Rota el refresh: access nuevo + refresh nuevo; el reuso revoca la familia (401).
export async function rotarRefresh(refreshCrudo: string, userAgent: string): Promise<{ token: string; refreshRaw: string }> {
  const ua = (userAgent ?? "").trim() || "unknown";
  const fila = await queryOpt<{ id: string; user_id: string; familia: string; usado_at: string | null }>(
    `SELECT id, user_id, familia, usado_at FROM refresh_tokens WHERE token_hash = $1 AND revocado_at IS NULL AND expira_at > now()`,
    [hashToken(refreshCrudo.trim())],
  );
  if (!fila) throw AppError.unauthorized();
  if (fila.usado_at) {
    await execute(`UPDATE refresh_tokens SET revocado_at = now() WHERE familia = $1 AND revocado_at IS NULL`, [fila.familia]);
    throw AppError.unauthorized();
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

export type VerifyKind = "email_verification" | "phone_verification";

// Verificación por canal (de mentira al log): pide un código.
export async function pedirVerificacion(userId: string, kind: VerifyKind, value: string): Promise<number> {
  const dest = kind === "email_verification" ? value.trim().toLowerCase() : value.trim();
  if (kind === "email_verification" && (!dest.includes("@") || !dest.includes("."))) {
    throw AppError.validation("dirección inválida");
  }
  if (kind === "phone_verification" && dest.length < 6) {
    throw AppError.validation("el teléfono es muy corto");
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
  if (!row) throw AppError.unauthorized();
  if (!ctEq(row.token_hash, hashToken(code.trim()))) {
    const espera = anotar(`verify:${kind}`, `${userId}:${kind}`);
    if (espera != null) {
      await execute(`UPDATE user_tokens SET used_at = now() WHERE id = $1`, [row.id]);
      throw AppError.rateLimited(espera);
    }
    throw AppError.unauthorized();
  }
  limpiar(`verify:${kind}`, `${userId}:${kind}`);
  await execute(`UPDATE user_tokens SET used_at = now() WHERE id = $1`, [row.id]);
  await execute(`UPDATE users SET ${columna} = $2 WHERE id = $1`, [userId, row.payload ?? ""]);
}

// Recovery: siempre 200 sin oráculo (429 con 5 pedidos/email/15min).
export async function pedirRecovery(email: string, ip: string): Promise<number> {
  const mail = email.trim().toLowerCase();
  const espera = anotar("recovery", mail);
  if (espera != null) throw AppError.rateLimited(espera);
  const found = await queryOpt<{ id: string }>(`SELECT id FROM users WHERE email = $1 AND deleted = FALSE`, [mail]);
  if (found) {
    const { token, tokenHash } = generateToken();
    await execute(`DELETE FROM user_tokens WHERE user_id = $1 AND kind = 'password_reset' AND used_at IS NULL`, [found.id]);
    await execute(
      `INSERT INTO user_tokens (user_id, kind, token_hash, payload, expires_at) VALUES ($1,'password_reset',$2,$3, NOW() + (60 * INTERVAL '1 minute'))`,
      [found.id, tokenHash, mail],
    );
    log("info", "token de recovery (sin SMTP real)", { destino: enmascarar(mail) });
  }
  log("info", "pedido de recovery", { ip });
  return RECOVERY_SECS;
}

// Resetea la clave con el token y revoca todas las sesiones.
export async function resetearRecovery(token: string, newPassword: string): Promise<void> {
  const hash = hashToken(token.trim());
  const row = await queryOpt<{ id: string; user_id: string; token_hash: string }>(
    `SELECT id, user_id, token_hash FROM user_tokens WHERE kind = 'password_reset' AND token_hash = $1 AND used_at IS NULL AND expires_at > now()`,
    [hash],
  );
  if (!row || !ctEq(row.token_hash, hash)) throw AppError.unauthorized();
  const passHash = await hashPassword(newPassword);
  await tx(async (t) => {
    await t.execute(`UPDATE users SET pass_hash = $2 WHERE id = $1`, [row.user_id, passHash]);
    await t.execute(`UPDATE user_tokens SET used_at = now() WHERE id = $1`, [row.id]);
    await t.execute(`UPDATE sessions SET revoked_at = now() WHERE user_id = $1 AND revoked_at IS NULL`, [row.user_id]);
    await t.execute(`UPDATE refresh_tokens SET revocado_at = now() WHERE user_id = $1 AND revocado_at IS NULL`, [row.user_id]);
  });
  log("info", "clave reseteada por recovery", { userId: row.user_id });
}
