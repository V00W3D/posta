// TYPE: Functional
// ROLE: Puerta de auth del backend: middlewares Bearer + rol admin y cookies de refresh.
// RESPONSIBILITY: Exigir sesión/rol como middleware Hono y armar/limpiar la cookie posta_rt.
// MAIN OPERATION: requerirSesion/requerirAdmin validan el portador y dejan el usuario en c.get("user") (401/403).

import type { Context, Next } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { and, eq, gt, isNull } from 'drizzle-orm';
import { sql } from 'drizzle-orm';
import { createHash } from 'node:crypto';
import { orm } from '../../config/pgsql.ts';
import { roles, sessions, users } from '../../schema.ts';
import { loadConfig, origenPermitido } from '../../config/index.ts';
import { env } from '../../config/env.ts';

export interface AuthUser {
	userId: string;
	sessionId: string;
}

// Huella SHA-256 para guardar tokens sin guardar el crudo.
function hashToken(token: string): string {
	return createHash('sha256').update(token, 'utf8').digest('hex');
}

function bearerToken(c: Context): string {
	const h = c.req.header('authorization') ?? '';
	const raw = h.startsWith('Bearer ') ? h.slice(7).trim() : '';
	if (!raw) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	return raw;
}

// Resuelve la sesión activa del portador (no revocada, vigente, dueño no borrado).
// Sin header o sesión caída es 401, sin decir cuál.
async function sesionDePortador(c: Context): Promise<AuthUser> {
	const hash = hashToken(bearerToken(c));
	const filas = await orm()
		.select({ userId: sessions.userId, id: sessions.id })
		.from(sessions)
		.innerJoin(users, eq(users.id, sessions.userId))
		.where(
			and(
				eq(sessions.tokenHash, hash),
				isNull(sessions.revokedAt),
				gt(sessions.expiresAt, sql`now()`),
				eq(users.deleted, false)
			)
		)
		.limit(1);
	const row = filas[0];
	if (!row) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	return { userId: row.userId, sessionId: row.id };
}

/** Middleware: exige sesión Bearer y deja el usuario en c.get("user"). */
export async function requerirSesion(c: Context, next: Next): Promise<Response | void> {
	c.set('user', await sesionDePortador(c));
	await next();
}

// Exige además rol admin (sesión válida sin rol es 403).
/** Middleware: exige sesión + rol admin y deja el usuario en c.get("user"). */
export async function requerirAdmin(c: Context, next: Next): Promise<Response | void> {
	const me = await sesionDePortador(c);
	const filas = await orm()
		.select({ rol: roles.name })
		.from(users)
		.innerJoin(roles, eq(roles.id, users.roleId))
		.where(and(eq(users.id, me.userId), eq(users.deleted, false)))
		.limit(1);
	const row = filas[0];
	if (!row || row.rol !== 'admin') throw new HTTPException(403, { message: 'Prohibido' });
	c.set('user', me);
	await next();
}

/** Lee el usuario que dejó el middleware de sesión/admin. */
export function usuarioDe(c: Context): AuthUser {
	return c.get('user') as AuthUser;
}

// Sesión opcional para enriquecer feed/detalle (sin sesión devuelve null, sin 401).
export async function usuarioOpcional(c: Context): Promise<AuthUser | null> {
	const h = c.req.header('authorization') ?? '';
	const raw = h.startsWith('Bearer ') ? h.slice(7).trim() : '';
	if (!raw) return null;
	try {
		const hash = hashToken(raw);
		const filas = await orm()
			.select({ userId: sessions.userId, id: sessions.id })
			.from(sessions)
			.innerJoin(users, eq(users.id, sessions.userId))
			.where(
				and(
					eq(sessions.tokenHash, hash),
					isNull(sessions.revokedAt),
					gt(sessions.expiresAt, sql`now()`),
					eq(users.deleted, false)
				)
			)
			.limit(1);
		const row = filas[0];
		if (!row) return null;
		return { userId: row.userId, sessionId: row.id };
	} catch {
		return null;
	}
}

export const REFRESH_COOKIE = 'posta_rt';
export const REFRESH_MAX_AGE = 30 * 24 * 60 * 60;

/** Set-Cookie del refresh: HttpOnly + SameSite=Lax + Path=/ (+Secure solo con COOKIE_SECURE). */
export function setRefreshCookie(valor: string): string {
	const secure = env.COOKIE_SECURE;
	return `${REFRESH_COOKIE}=${valor}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${REFRESH_MAX_AGE}${secure ? '; Secure' : ''}`;
}

/** Limpia la cookie del refresh (logout). */
export function clearRefreshCookie(): string {
	return `${REFRESH_COOKIE}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0`;
}

/** Lee la cookie posta_rt del header Cookie (sin dependencias nuevas). */export function refreshDeCookie(c: Context): string | null {
	const raw = c.req.header('cookie') ?? '';
	for (const p of raw.split(';')) {
		const i = p.indexOf('=');
		if (i < 0) continue;
		if (p.slice(0, i).trim() === REFRESH_COOKIE) {
			const v = p.slice(i + 1).trim();
			return v || null;
		}
	}
	return null;
}

// CSRF: sin Origin (no-navegador) pasa; con Origin ajeno es 403. Usa la
// misma lista que el CORS (FRONTEND_URL + gemelo loopback), una sola fuente.
export function exigirOrigen(c: Context): void {
	if (!origenPermitido(loadConfig().corsOrigins, c.req.header('origin'))) {
		throw new HTTPException(403, { message: 'Prohibido' });
	}
}

/** IP remota vista por el proxy (para rate-limit y auditoría). */
export function ipDe(c: Context): string {
	return c.req.header('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
}
