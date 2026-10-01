// TYPE: Functional
// ROLE: Puerta de auth del backend: sesión por cookie posta_sid contra tokens.
// RESPONSIBILITY: Exigir sesión/rol/dueño/origen como middlewares Hono únicos y armar/limpiar la cookie posta_sid.
// MAIN OPERATION: requerirSesion/requerirRol/requerirDueño/exigirOrigen validan cookie, rol, autoría y Origin (401/403/404).

import type { Context, Next } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { and, eq } from 'drizzle-orm';
import { orm } from '../../config/pgsql.ts';
import { roles, users } from '../../schema.ts';
import { loadConfig, origenPermitido } from '../../config/index.ts';
import { env } from '../../config/env.ts';
import { buscarSesionCruda, marcarVisto, vigenteDeFamilia, rotarSesion, revocarFamilia, ahoraMs, ROTACION_SEGS, GRACIA_SEGS } from './services/tokens.ts';

export interface AuthUser {
	userId: string;
	sessionId: string;
	familyId: string | null;
}

// Resuelve la sesión de la cookie (token session vigente, dueño no borrado ni
// suspendido). Sin cookie, sesión caída, cuenta borrada o suspendida es 401,
// sin decir cuál (AUTH-05: la suspensión también cierra la sesión viva).
// Sin cookie o sesión caída es 401, sin decir cuál.
// AUTH-05: rotación transparente tras 15 min (misma familia, viejo con used_at,
// cookie nueva), gracia de 30 s para el viejo (pestañas en paralelo) y robo:
// reuso fuera de gracia revoca la familia entera. MOD-02: cuenta borrada o
// suspendida con plazo vigente es 401, igual que inexistente.
// El Set-Cookie de rotación/limpieza viaja en c.get("rotacionCookie") y lo
// aplica el middleware después de next(); el robo responde 401 directo con
// la cookie borrada (un throw perdería el header en el borde de errores).
// Si falla, sesión válida que no rota o robo sin revocar: 401 igual, sin oráculo.
async function sesionDeCookie(c: Context, opts?: { rotar?: boolean }): Promise<AuthUser> {
	const crudo = sesionDeCookieCruda(c);
	if (!crudo) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	let row;
	try {
		row = await buscarSesionCruda(crudo);
	} catch {
		throw new HTTPException(401, { message: 'Credenciales inválidas' });
	}
	if (row.kind !== 'session') throw new HTTPException(401, { message: 'Credenciales inválidas' });
	// Token ya rotado: dentro de la gracia se resuelve al reemplazo vigente;
	// fuera de ella es robo: se revoca la familia y 401 con cookie borrada.
	if (row.usedAt != null) {
		const edadUso = ahoraMs() - new Date(row.usedAt).getTime();
		if (edadUso <= GRACIA_SEGS * 1000) {
			const reemplazo = row.familyId ? await vigenteDeFamilia(row.familyId) : null;
			if (!reemplazo || reemplazo.kind !== 'session')
				throw new HTTPException(401, { message: 'Credenciales inválidas' });
			row = reemplazo;
		} else {
			if (row.familyId) await revocarFamilia(row.familyId);
			c.header('Set-Cookie', clearSessionCookie());
			throw new RoboSesion();
		}
	}
	if (row.revokedAt != null || new Date(row.expiresAt).getTime() <= ahoraMs())
		throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const filas = await orm()
		.select({ userId: users.id, suspendidoHasta: users.suspendidoHasta })
		.from(users)
		.where(and(eq(users.id, row.userId), eq(users.deleted, false)))
		.limit(1);
	if (!filas[0]) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	// MOD-02: suspendido con plazo vigente pierde la sesión viva (401 genérico,
	// igual que borrado; el motivo solo se muestra al intentar entrar con clave).
	const hasta = filas[0].suspendidoHasta ? new Date(filas[0].suspendidoHasta).getTime() : NaN;
	if (!Number.isNaN(hasta) && hasta > Date.now())
		throw new HTTPException(401, { message: 'Credenciales inválidas' });
	// Rotación transparente: solo si el token tiene más de 15 min (tokens
	// frescos de los tests no rotan y las 88+ suites no se enteran).
	const edad = ahoraMs() - new Date(row.createdAt!).getTime();
	if (edad > ROTACION_SEGS * 1000 && row.familyId && opts?.rotar !== false) {
		const ttlSecs = Math.max(
			60,
			Math.floor((new Date(row.expiresAt).getTime() - ahoraMs()) / 1000)
		);
		const nuevo = await rotarSesion(row, ttlSecs);
		c.set('rotacionCookie', setSessionCookie(nuevo.crudo, row.persistente ?? false));
		const viva = await vigenteDeFamilia(row.familyId);
		if (viva) {
			await marcarVisto(viva.id, viva.lastSeenAt);
			return { userId: viva.userId, sessionId: viva.id, familyId: viva.familyId };
		}
	}
	await marcarVisto(row.id, row.lastSeenAt);
	return { userId: row.userId, sessionId: row.id, familyId: row.familyId };
}

// Señal interna de robo: el middleware la convierte en 401 con cookie borrada.
class RoboSesion extends Error {}

/** Aplica el Set-Cookie pendiente de rotación tras el handler. */
async function conCookieRotada(c: Context, next: Next): Promise<void> {
	await next();
	const cookie = c.get('rotacionCookie') as string | undefined;
	if (cookie) c.header('Set-Cookie', cookie);
}

/** 401 uniforme con la cookie de sesión borrada (robo detectado). */
function robo401(c: Context) {
	return c.json(
		{ error: { code: 'UNAUTHORIZED', message: 'Credenciales inválidas' } },
		401,
		{ 'Set-Cookie': clearSessionCookie() }
	);
}

/** Middleware: exige sesión por cookie y deja el usuario en c.get("user"). */
export async function requerirSesion(c: Context, next: Next): Promise<Response | void> {
	try {
		c.set('user', await sesionDeCookie(c));
	} catch (e) {
		if (e instanceof RoboSesion) return robo401(c);
		throw e;
	}
	await conCookieRotada(c, next);
}

// Exige además el rol dado (sesión válida sin rol es 403). Único guard de rol.
/** Middleware fábrica: exige sesión + rol dado y deja el usuario en c.get("user"). */
export function requerirRol(rol: string): (c: Context, next: Next) => Promise<Response | void> {
	return async function requerirRolMiddleware(
		c: Context,
		next: Next
	): Promise<Response | void> {
		let me: AuthUser;
		try {
			me = await sesionDeCookie(c);
		} catch (e) {
			if (e instanceof RoboSesion) return robo401(c);
			throw e;
		}
		const filas = await orm()			.select({ rol: roles.name })
			.from(users)
			.innerJoin(roles, eq(roles.id, users.roleId))
			.where(and(eq(users.id, me.userId), eq(users.deleted, false)))
			.limit(1);
		const row = filas[0];
		if (!row || row.rol !== rol) throw new HTTPException(403, { message: 'Prohibido' });
		c.set('user', me);
		await conCookieRotada(c, next);
	};
}

/** Middleware: exige sesión + rol admin (atajo del guard único de rol). */
export const requerirAdmin = requerirRol('admin');

// Propósito: decir si un usuario es admin (para permisos dentro de servicios,
// donde no hay middleware). false si no existe o está borrado.
export async function usuarioEsAdmin(userId: string): Promise<boolean> {
	const filas = await orm()
		.select({ rol: roles.name })
		.from(users)
		.innerJoin(roles, eq(roles.id, users.roleId))
		.where(and(eq(users.id, userId), eq(users.deleted, false)))
		.limit(1);
	return filas[0]?.rol === 'admin';
}

/** Resuelve el dueño de un recurso: el user_id dueño, o null si no existe.
 * Recibe el contexto (para leer :id u otro param) y el user_id de la sesión. */
export type ResolverDueño = (c: Context, userId: string) => Promise<string | null>;

// Exige autoría sobre un recurso (va después de requerirSesion en la cadena):
// inexistente es 404; ajeno es 403 en recursos públicos (postas, grupos: la
// existencia ya es visible) y 404 en privados (sin oráculo).
/** Middleware fábrica: exige ser dueño del recurso (404 inexistente, 403/404 ajeno). */
export function requerirDueño(
	resolver: ResolverDueño,
	opts?: { privado?: boolean }
): (c: Context, next: Next) => Promise<Response | void> {
	return async function requerirDueñoMiddleware(
		c: Context,
		next: Next
	): Promise<Response | void> {
		const me = usuarioDe(c);
		let dueño: string | null;
		try {
			dueño = await resolver(c, me.userId);
		} catch {
			throw new HTTPException(404, { message: 'No encontrado' });
		}
		if (!dueño) throw new HTTPException(404, { message: 'No encontrado' });
		if (dueño !== me.userId)
			throw new HTTPException(opts?.privado ? 404 : 403, {
				message: opts?.privado ? 'No encontrado' : 'Prohibido'
			});
		await next();
	};
}

/** Lee el usuario que dejó el middleware de sesión/admin. */
export function usuarioDe(c: Context): AuthUser {
	return c.get('user') as AuthUser;
}

// Sesión opcional para enriquecer feed/detalle (sin sesión devuelve null, sin 401).
// No rota: sin handler que devuelva la cookie nueva, rotar dejaría al cliente
// con el token viejo y el reuso tardío parecería robo.
export async function usuarioOpcional(c: Context): Promise<AuthUser | null> {
	try {
		return await sesionDeCookie(c, { rotar: false });
	} catch {
		return null;
	}
}

export const SESSION_COOKIE = 'posta_sid';

/** Set-Cookie de sesión: HttpOnly + Path=/; SameSite y Secure según entorno
 * (dev: Lax sin Secure; prod/COOKIE_SECURE: None + Secure para SPA en otro sitio).
 * Con persistente lleva Max-Age de 30 días; sin él es cookie de sesión (muere al cerrar). */
export function setSessionCookie(valor: string, persistente: boolean): string {
	const secure = env.COOKIE_SECURE;
	const sameSite = secure ? 'None' : 'Lax';
	const maxAge = persistente ? `; Max-Age=${30 * 24 * 60 * 60}` : '';
	return `${SESSION_COOKIE}=${valor}; HttpOnly; SameSite=${sameSite}; Path=/${maxAge}${secure ? '; Secure' : ''}`;
}

/** Limpia la cookie de sesión (logout) con los mismos atributos con que se creó. */
export function clearSessionCookie(): string {
	const secure = env.COOKIE_SECURE;
	const sameSite = secure ? 'None' : 'Lax';
	return `${SESSION_COOKIE}=; HttpOnly; SameSite=${sameSite}; Path=/; Max-Age=0${secure ? '; Secure' : ''}`;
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

// CSRF: toda mutación viaja en cookie, así que el Origin es obligatorio y debe
// estar en la lista (FRONTEND_URL + gemelo loopback, una sola fuente con CORS).
// Sin Origin (curl sin header, formulario cruzado) o ajeno es 403.
// Middleware único para toda ruta POST/PUT/PATCH/DELETE; reemplaza los
// chequeos sueltos que solo tenían /logout (y el viejo /auth/refresh).
/** Middleware: exige Origin presente y permitido (403 si falta o no coincide). */
export async function exigirOrigen(c: Context, next: Next): Promise<Response | void> {
	const origin = c.req.header('origin');
	if (!origin || !origenPermitido(loadConfig().corsOrigins, origin)) {
		throw new HTTPException(403, { message: 'Prohibido' });
	}
	await next();
}

/** IP remota vista por el proxy (para rate-limit y auditoría). */
export function ipDe(c: Context): string {
	return c.req.header('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
}
