// TYPE: Functional
// ROLE: Endpoints de auth espejo del Rust: register/login/logout/refresh/verify×4/recovery×2.
// RESPONSIBILITY: Validar contratos, abrir/rotar/revocar sesiones y emitir códigos de mentira al log.
// MAIN OPERATION: authRoutes monta las 9 rutas con mismos métodos, status, cuerpos y códigos.

import { Hono, type Context } from "hono";
import { hashPassword, verifyPassword, verifyDummy, generateToken, hashToken, ctEq } from "../../auth.ts";
import { queryOpt, queryOne, execute, tx, log } from "../../utils/db.ts";
import { AppError } from "../../utils/error.ts";
import { authUser, setRefreshCookie, clearRefreshCookie, refreshDeCookie, exigirOrigen, ipDe } from "../../utils/auth.ts";
import { anotar, limpiar } from "../../utils/ratelimit.ts";
import {
  RegisterInput, LoginInput, VerifyRequestInput, VerifyConfirmInput,
  RecoveryRequestInput, RecoveryResetInput, parseBody, normalizarRegister,
} from "./contracts.ts";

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

export function authRoutes(): Hono {
  const app = new Hono();

  // Crea la cuenta (sin sesión); 201 {user_id} + Location: /admin/users/{id}.
  app.post("/register", async (c) => {
    const input = normalizarRegister(await parseBody(RegisterInput, c));
    if (input.last_names.length === 0) throw AppError.validation("last_names: de 1 a 10 apellidos");
    const passHash = await hashPassword(input.password);
    const userId = await tx(async (t) => {
      const rol = await t.queryOne<{ id: string }>(`SELECT id FROM roles WHERE name = 'user'`, []);
      if (!rol?.id) throw AppError.internal("falta seed roles");
      let sexId: string | null = null;
      if (input.sex ?? "otro") {
        const s = await t.queryOpt<{ id: string }>(`SELECT id FROM sexes WHERE name = $1`, [input.sex ?? "otro"]);
        if (!s) {
          const ins = await t.query<{ id: string }>(`INSERT INTO sexes (name) VALUES ($1) ON CONFLICT (name) DO UPDATE SET name = EXCLUDED.name RETURNING id`, [input.sex ?? "otro"]);
          sexId = ins[0]?.id ?? null;
        } else sexId = s.id;
      }
      const u = await t.queryOne<{ id: string }>(
        `INSERT INTO users (username, pass_hash, email, role_id, phone, sex_id) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id`,
        [input.username, passHash, input.email, rol.id, input.phone ?? null, sexId],
      );
      const nombres: Array<[string, string, number]> = [
        ["first", input.first_name, 1],
        ...(input.middle_names ?? []).map((n, i): [string, string, number] => ["additional", n, i + 1]),
        ...input.last_names.map((n, i): [string, string, number] => ["last", n, i + 1]),
      ];
      for (const [k, n, p] of nombres) {
        await t.execute(`INSERT INTO user_names (user_id, kind, name, position) VALUES ($1,$2,$3,$4)`, [u.id, k, n, p]);
      }
      return u.id as string;
    });
    log("info", "usuario registrado", { userId });
    c.header("Location", `/admin/users/${userId}`);
    return c.json({ user_id: userId }, 201);
  });

  // Abre sesión access 15 min + refresh 30d en cookie; 201 {token,user_id,username}.
  app.post("/login", async (c) => {
    const input = await parseBody(LoginInput, c);
    const ip = ipDe(c);
    const lookup = input.identity.includes("@") ? input.identity.trim().toLowerCase() : input.identity.trim();
    const ua = (c.req.header("user-agent") ?? "").trim() || "unknown";
    const found = await queryOpt<{ id: string; pass_hash: string; username: string }>(
      `SELECT id, pass_hash, username FROM users WHERE (username = $1 OR email = $1) AND deleted = FALSE`, [lookup],
    );
    if (!found) {
      await verifyDummy(input.password);
      const espera = anotar("login:id", lookup) ?? anotar("login:ip", ip);
      if (espera != null) throw AppError.rateLimited(espera);
      log("info", "login fallido", { ip });
      throw AppError.unauthorized();
    }
    if (!(await verifyPassword(input.password, found.pass_hash))) {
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
    c.header("Set-Cookie", setRefreshCookie(refreshRaw));
    return c.json({ token, user_id: found.id, username: found.username }, 201);
  });

  // Cierra la sesión del portador + familia del refresh; 200 {revoked:true}, limpia cookie.
  app.post("/logout", async (c) => {
    exigirOrigen(c);
    const me = await authUser(c);
    await execute(`UPDATE sessions SET revoked_at = now() WHERE id = $1 AND revoked_at IS NULL`, [me.sessionId]);
    const crudo = refreshDeCookie(c);
    if (crudo) {
      await execute(
        `UPDATE refresh_tokens SET revocado_at = now() WHERE familia IN (SELECT familia FROM refresh_tokens WHERE token_hash = $1) AND revocado_at IS NULL`,
        [hashToken(crudo.trim())],
      );
    }
    log("info", "sesión cerrada", { userId: me.userId, ip: ipDe(c) });
    c.header("Set-Cookie", clearRefreshCookie());
    return c.json({ revoked: true }, 200);
  });

  // Rota el refresh de la cookie: access nuevo + Set-Cookie nuevo; reuso revoca la familia (401).
  app.post("/auth/refresh", async (c) => {
    exigirOrigen(c);
    const crudo = refreshDeCookie(c);
    if (!crudo) throw AppError.unauthorized();
    const ua = (c.req.header("user-agent") ?? "").trim() || "unknown";
    const fila = await queryOpt<{ id: string; user_id: string; familia: string; usado_at: string | null }>(
      `SELECT id, user_id, familia, usado_at FROM refresh_tokens WHERE token_hash = $1 AND revocado_at IS NULL AND expira_at > now()`,
      [hashToken(crudo.trim())],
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
    c.header("Set-Cookie", setRefreshCookie(refreshRaw));
    return c.json({ token: accessRaw }, 200);
  });

  // Verificación por canal (email/teléfono de mentira al log): request 201 {expires_in_secs:900}.
  const verifyRequest = (kind: "email_verification" | "phone_verification") => async (c: Context) => {
    const me = await authUser(c);
    const input = await parseBody(VerifyRequestInput, c);
    const dest = kind === "email_verification" ? input.value.trim().toLowerCase() : input.value.trim();
    if (kind === "email_verification" && (!dest.includes("@") || !dest.includes("."))) {
      throw AppError.validation("dirección inválida");
    }
    if (kind === "phone_verification" && dest.length < 6) {
      throw AppError.validation("el teléfono es muy corto");
    }
    const code = codigo6();
    await execute(`DELETE FROM user_tokens WHERE user_id = $1 AND kind = $2 AND used_at IS NULL`, [me.userId, kind]);
    await execute(
      `INSERT INTO user_tokens (user_id, kind, token_hash, payload, expires_at) VALUES ($1,$2,$3,$4, NOW() + ($5::INTEGER * INTERVAL '1 minute'))`,
      [me.userId, kind, hashToken(code), dest, 15],
    );
    log("info", "código de verificación enviado (sin SMTP/SMS real)", { destino: enmascarar(dest) });
    return c.json({ expires_in_secs: VERIFY_SECS }, 201);
  };
  app.post("/verify/email/request", verifyRequest("email_verification"));
  app.post("/verify/phone/request", verifyRequest("phone_verification"));

  // Confirm: compara por hash en tiempo constante; 200 {verified:true}, 401 si no coincide, 429 al 5to fallo (invalida el código).
  const verifyConfirm = (kind: "email_verification" | "phone_verification", columna: "vemail" | "vphone") => async (c: Context) => {
    const me = await authUser(c);
    const input = await parseBody(VerifyConfirmInput, c);
    const row = await queryOpt<{ id: string; token_hash: string; payload: string | null }>(
      `SELECT id, token_hash, payload FROM user_tokens WHERE user_id = $1 AND kind = $2 AND used_at IS NULL AND expires_at > now()`,
      [me.userId, kind],
    );
    if (!row) throw AppError.unauthorized();
    if (!ctEq(row.token_hash, hashToken(input.code.trim()))) {
      const espera = anotar(`verify:${kind}`, `${me.userId}:${kind}`);
      if (espera != null) {
        await execute(`UPDATE user_tokens SET used_at = now() WHERE id = $1`, [row.id]);
        throw AppError.rateLimited(espera);
      }
      throw AppError.unauthorized();
    }
    limpiar(`verify:${kind}`, `${me.userId}:${kind}`);
    await execute(`UPDATE user_tokens SET used_at = now() WHERE id = $1`, [row.id]);
    await execute(`UPDATE users SET ${columna} = $2 WHERE id = $1`, [me.userId, row.payload ?? ""]);
    return c.json({ verified: true }, 200);
  };
  app.post("/verify/email/confirm", verifyConfirm("email_verification", "vemail"));
  app.post("/verify/phone/confirm", verifyConfirm("phone_verification", "vphone"));

  // Recovery: siempre 200 sin oráculo (429 con 5 pedidos/email/15min); reset revoca todo.
  app.post("/recovery/request", async (c) => {
    const input = await parseBody(RecoveryRequestInput, c);
    const email = input.email.trim().toLowerCase();
    const espera = anotar("recovery", email);
    if (espera != null) throw AppError.rateLimited(espera);
    const found = await queryOpt<{ id: string }>(`SELECT id FROM users WHERE email = $1 AND deleted = FALSE`, [email]);
    if (found) {
      const { token, tokenHash } = generateToken();
      await execute(`DELETE FROM user_tokens WHERE user_id = $1 AND kind = 'password_reset' AND used_at IS NULL`, [found.id]);
      await execute(
        `INSERT INTO user_tokens (user_id, kind, token_hash, payload, expires_at) VALUES ($1,'password_reset',$2,$3, NOW() + (60 * INTERVAL '1 minute'))`,
        [found.id, tokenHash, email],
      );
      log("info", "token de recovery (sin SMTP real)", { destino: enmascarar(email) });
    }
    log("info", "pedido de recovery", { ip: ipDe(c) });
    return c.json({ expires_in_secs: RECOVERY_SECS }, 200);
  });
  app.post("/recovery/reset", async (c) => {
    const input = await parseBody(RecoveryResetInput, c);
    const hash = hashToken(input.token.trim());
    const row = await queryOpt<{ id: string; user_id: string; token_hash: string }>(
      `SELECT id, user_id, token_hash FROM user_tokens WHERE kind = 'password_reset' AND token_hash = $1 AND used_at IS NULL AND expires_at > now()`,
      [hash],
    );
    if (!row || !ctEq(row.token_hash, hash)) throw AppError.unauthorized();
    const passHash = await hashPassword(input.new_password);
    await tx(async (t) => {
      await t.execute(`UPDATE users SET pass_hash = $2 WHERE id = $1`, [row.user_id, passHash]);
      await t.execute(`UPDATE user_tokens SET used_at = now() WHERE id = $1`, [row.id]);
      await t.execute(`UPDATE sessions SET revoked_at = now() WHERE user_id = $1 AND revoked_at IS NULL`, [row.user_id]);
      await t.execute(`UPDATE refresh_tokens SET revocado_at = now() WHERE user_id = $1 AND revocado_at IS NULL`, [row.user_id]);
    });
    log("info", "clave reseteada por recovery", { userId: row.user_id });
    return c.json({ reset: true }, 200);
  });

  return app;
}
