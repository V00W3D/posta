// TYPE: Functional
// ROLE: Puerta de auth del backend: sesión por cookie posta_sid contra tokens.
// RESPONSIBILITY: Exigir sesión/rol como middleware Hono y armar/limpiar la cookie posta_sid.
// MAIN OPERATION: requerirSesion/requerirAdmin validan la cookie y dejan el usuario en c.get("user") (401/403).

import type { Context, Next } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { and, eq } from 'drizzle-orm';
import { orm } from '../../config/pgsql.ts';
import { roles, users } from '../../schema.ts';
import { loadConfig, origenPermitido } from '../../config/index.ts';
import { env } from '../../config/env.ts';
import { buscarLargo, marcarVisto } from './services/tokens.ts';

export interface AuthUser {
	userId: string;
	sessionId: string;
	familyId: string | null;
}

// Resuelve la sesión de la cookie (token session vigente, dueño no borrado).
// Sin cookie o sesión caída es 401, sin decir cuál.
async function sesionDeCookie(c: Context): Promise<AuthUser> {
	const crudo = sesionDeCookieCruda(c);
	if (!crudo) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	let row;
	try {
		row = await buscarLargo(crudo);
	} catch {
		throw new HTTPException(401, { message: 'Credenciales inválidas' });
	}
	if (row.kind !== 'session') throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const filas = await orm()
		.select({ userId: users.id })
		.from(users)
		.where(and(eq(users.id, row.userId), eq(users.deleted, false)))
		.limit(1);
	if (!filas[0]) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	await marcarVisto(row.id, row.lastSeenAt);
	return { userId: row.userId, sessionId: row.id, familyId: row.familyId };
}

/** Middleware: exige sesión por cookie y deja el usuario en c.get("user"). */
export async function requerirSesion(c: Context, next: Next): Promise<Response | void> {
	c.set('user', await sesionDeCookie(c));
	await next();
}

// Exige además rol admin (sesión válida sin rol es 403).
/** Middleware: exige sesión + rol admin y deja el usuario en c.get("user"). */
export async function requerirAdmin(c: Context, next: Next): Promise<Response | void> {
	const me = await sesionDeCookie(c);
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
	try {
		return await sesionDeCookie(c);
	} catch {
		return null;
	}
}

export const SESSION_COOKIE = 'posta_sid';

/** Set-Cookie de sesión: HttpOnly + SameSite=Lax + Path=/ (+Secure solo con COOKIE_SECURE).
 * Con persistente lleva Max-Age de 30 días; sin él es cookie de sesión (muere al cerrar). */
export function setSessionCookie(valor: string, persistente: boolean): string {
	const secure = env.COOKIE_SECURE;
	const maxAge = persistente ? `; Max-Age=${30 * 24 * 60 * 60}` : '';
	return `${SESSION_COOKIE}=${valor}; HttpOnly; SameSite=Lax; Path=/${maxAge}${secure ? '; Secure' : ''}`;
}

/** Limpia la cookie de sesión (logout). */
export function clearSessionCookie(): string {
	return `${SESSION_COOKIE}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0`;
}

/** Lee la cookie posta_sid del header Cookie (sin dependencias nuevas). */
export function sesionDeCookieCruda(c: Context): string | null {
	const raw = c.req.header('cookie') ?? '';
	for (const p of raw.split(';')) {
		const i = p.indexOf('=');
		if (i < 0) continue;
		if (p.slice(0, i).trim() === SESSION_COOKIE) {
			const v = p.slice(i + 1).trim();
			return v || null;
		}
	}
	return null;
}

// Alias compat: la cookie vieja posta_rt ya no existe (FUND-01 eliminó el par access/refresh).
export const REFRESH_COOKIE = SESSION_COOKIE;
export const REFRESH_MAX_AGE = 30 * 24 * 60 * 60;
export const setRefreshCookie = (valor: string): string => setSessionCookie(valor, true);
export const clearRefreshCookie = (): string => clearSessionCookie();
export const refreshDeCookie = (c: Context): string | null => sesionDeCookieCruda(c);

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
