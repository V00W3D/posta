// TYPE: Functional
// ROLE: Puerta de auth del backend-ts: middlewares Bearer + rol admin y cookies de refresh.
// RESPONSIBILITY: Exigir sesión/rol como middleware Hono y armar/limpiar la cookie posta_rt.
// MAIN OPERATION: requerirSesion/requerirAdmin validan el portador y dejan el usuario en c.get("user") (401/403).

import type { Context, Next } from "hono";
import { HTTPException } from "hono/http-exception";
import { queryOpt } from "../../db.ts";
import { hashToken } from "../../crypto.ts";
import { loadConfig, origenPermitido } from "../../config/index.ts";

export interface AuthUser {
  userId: string;
  sessionId: string;
}

function bearerToken(c: Context): string {
  const h = c.req.header("authorization") ?? "";
  const raw = h.startsWith("Bearer ") ? h.slice(7).trim() : "";
  if (!raw) throw new HTTPException(401, { message: "Credenciales inválidas" });
  return raw;
}

// Resuelve la sesión activa del portador (no revocada, vigente, dueño no borrado).
// Sin header o sesión caída es 401, sin decir cuál (espejo de utils/auth.rs).
async function sesionDePortador(c: Context): Promise<AuthUser> {
  const hash = hashToken(bearerToken(c));
  const row = await queryOpt<{ user_id: string; id: string }>(
    `SELECT s.user_id, s.id FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = $1 AND s.revoked_at IS NULL AND s.expires_at > now() AND u.deleted = FALSE`,
    [hash],
  );
  if (!row) throw new HTTPException(401, { message: "Credenciales inválidas" });
  return { userId: row.user_id, sessionId: row.id };
}

/** Middleware: exige sesión Bearer y deja el usuario en c.get("user"). */
export async function requerirSesion(c: Context, next: Next): Promise<Response | void> {
  c.set("user", await sesionDePortador(c));
  await next();
}

// Exige además rol admin (sesión válida sin rol es 403, espejo de AdminUser).
/** Middleware: exige sesión + rol admin y deja el usuario en c.get("user"). */
export async function requerirAdmin(c: Context, next: Next): Promise<Response | void> {
  const me = await sesionDePortador(c);
  const row = await queryOpt<{ rol: string }>(
    `SELECT r.name AS rol FROM users u JOIN roles r ON r.id = u.role_id
     WHERE u.id = $1 AND u.deleted = FALSE`,
    [me.userId],
  );
  if (!row || row.rol !== "admin") throw new HTTPException(403, { message: "Prohibido" });
  c.set("user", me);
  await next();
}

/** Lee el usuario que dejó el middleware de sesión/admin. */
export function usuarioDe(c: Context): AuthUser {
  return c.get("user") as AuthUser;
}

export const REFRESH_COOKIE = "posta_rt";
export const REFRESH_MAX_AGE = 30 * 24 * 60 * 60;

/** Set-Cookie del refresh: HttpOnly + SameSite=Lax + Path=/ (+Secure solo con COOKIE_SECURE). */
export function setRefreshCookie(valor: string): string {
  const secure = (process.env.COOKIE_SECURE ?? "") === "1";
  return `${REFRESH_COOKIE}=${valor}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${REFRESH_MAX_AGE}${secure ? "; Secure" : ""}`;
}

/** Limpia la cookie del refresh (logout). */
export function clearRefreshCookie(): string {
  return `${REFRESH_COOKIE}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0`;
}

/** Lee la cookie posta_rt del header Cookie (sin dependencias nuevas). */
export function refreshDeCookie(c: Context): string | null {
  const raw = c.req.header("cookie") ?? "";
  for (const p of raw.split(";")) {
    const i = p.indexOf("=");
    if (i < 0) continue;
    if (p.slice(0, i).trim() === REFRESH_COOKIE) {
      const v = p.slice(i + 1).trim();
      return v || null;
    }
  }
  return null;
}

// CSRF: sin Origin (no-navegador) pasa; con Origin ajeno a la allowlist es 403.
export function exigirOrigen(c: Context): void {
  const cfg = loadConfig();
  if (!origenPermitido(cfg.corsOrigins, c.req.header("origin"))) {
    throw new HTTPException(403, { message: "Prohibido" });
  }
}

/** IP remota vista por el proxy (para rate-limit y auditoría). */
export function ipDe(c: Context): string {
  return c.req.header("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
}
