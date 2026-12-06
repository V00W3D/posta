// TYPE: Functional
// ROLE: Puerta de auth del backend: sesión por cookie posta_sid contra tokens.
// RESPONSIBILITY: Exigir sesión/rol/dueño/origen como middlewares Hono únicos y armar/limpiar la cookie posta_sid.
// MAIN OPERATION: requerirSesion/requerirRol/requerirDueño/exigirOrigen validan cookie, rol, autoría y Origin (401/403/404).

import type { Context, Next } from 'hono';
import { HTTPException } from 'hono/http-exception';
// Cookies oficiales de Hono (misma librería, sin dependencia nueva): leer,
// firmar la sesión y borrarla con atributos correctos.
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import { and, eq } from 'drizzle-orm';
import { orm } from '../../db.ts';
import { roles, users } from '../../schema/auth.ts';
import { loadConfig, allowedOrigin } from '../../env.ts';
import { env } from '../../env.ts';
import { searchRawSession, markSeen, validInFamily, rotateSession, revokeFamily, ROTATION_SECS, GRACE_SECS } from '../modules/auth/session.ts';
import { nowMs, msOf } from '../../time.ts';

/** Usuario autenticado de la sesión (ids de usuario, sesión y familia). */
export type AuthUser = {
	userId: string;
	sessionId: string;
	familyId: string | null;
};

// Resuelve la sesión de la cookie (token session vigente, dueño no borrado ni
// suspendido). Sin cookie, sesión caída, cuenta borrada o suspendida es 401,
// sin decir cuál (AUTH-05: la suspensión también cierra la sesión viva).
// Sin cookie o sesión caída es 401, sin decir cuál.
// AUTH-05: rotación transparente tras 15 min (misma familia, viejo con used_at,
// cookie nueva), gracia de 30 s para el viejo (pestañas en paralelo) y robo:
// reuso fuera de gracia revoca la familia entera. MOD-02: cuenta borrada o
// suspendida con plazo vigente es 401, igual que inexistente.
// El Set-Cookie de rotación se escribe al rotar; el robo responde 401
// directo con la cookie borrada (un throw perdería el header en el borde).
// Si falla, sesión válida que no rota o robo sin revocar: 401 igual, sin oráculo.
const sessionOfCookie = async (c: Context, opts?: { rotate?: boolean }): Promise<AuthUser> => {
	const raw = rawSessionCookie(c);
	if (!raw) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	let row;
	try {
		row = await searchRawSession(raw);
	} catch {
		throw new HTTPException(401, { message: 'Credenciales inválidas' });
	}
	if (row.kind !== 'session') throw new HTTPException(401, { message: 'Credenciales inválidas' });
	// Token ya rotado: dentro de la gracia se resuelve al reemplazo vigente;
	// fuera de ella es robo: se revoca la familia y 401 con cookie borrada.
	if (row.usedAt != null) {
		const usageAge = nowMs() - msOf(row.usedAt);
		if (usageAge <= GRACE_SECS * 1000) {
			const replacement = row.familyId ? await validInFamily(row.familyId) : null;
			if (!replacement || replacement.kind !== 'session')
				throw new HTTPException(401, { message: 'Credenciales inválidas' });
			// El cliente quedó con el token viejo (otra pestaña rotó primero).
			// Se le entrega uno nuevo de la misma familia: si no, su próxima
			// petición cae fuera de la gracia y se interpreta como robo, con lo
			// que la sesión se cerraba sola treinta segundos después.
			const ttlSecs = Math.max(60, Math.floor((msOf(replacement.expiresAt) - nowMs()) / 1000));
			const fresh = await rotateSession(replacement, ttlSecs);
			setSessionCookie(c, fresh.raw, replacement.persistent ?? false);
			row = replacement;
		} else {
			if (row.familyId) await revokeFamily(row.familyId);
			clearSessionCookie(c);
			throw markTheft(new Error('robo'));
		}
	}
	if (row.revokedAt != null || msOf(row.expiresAt) <= nowMs())
		throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const rows = await orm()
		.select({ userId: users.id, suspendidoHasta: users.suspendidoHasta })
		.from(users)
		.where(and(eq(users.id, row.userId), eq(users.deleted, false)))
		.limit(1);
	if (!rows[0]) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	// MOD-02: suspendido con plazo vigente pierde la sesión viva (401 genérico,
	// igual que borrado; el motivo solo se muestra al intentar entrar con clave).
	const until = rows[0].suspendidoHasta ? msOf(rows[0].suspendidoHasta) : NaN;
	if (!Number.isNaN(until) && until > nowMs())
		throw new HTTPException(401, { message: 'Credenciales inválidas' });
	// Rotación transparente: solo si el token tiene más de 15 min (tokens
	// frescos de los tests no rotan y las 88+ suites no se enteran).
	const age = nowMs() - msOf(row.createdAt!);
	if (age > ROTATION_SECS * 1000 && row.familyId && opts?.rotate !== false) {
		const ttlSecs = Math.max(
			60,
			Math.floor((msOf(row.expiresAt) - nowMs()) / 1000)
		);
		const fresh = await rotateSession(row, ttlSecs);
		// La rotación escribe el Set-Cookie ya: el header viaja en la respuesta
		// aunque el handler falle después (antes esperaba en una variable).
		setSessionCookie(c, fresh.raw, row.persistent ?? false);
		const live = await validInFamily(row.familyId);
		if (live) {
			await markSeen(live.id, live.lastSeenAt);
			return { userId: live.userId, sessionId: live.id, familyId: live.familyId };
		}
	}
	await markSeen(row.id, row.lastSeenAt);
	return { userId: row.userId, sessionId: row.id, familyId: row.familyId };
};

// Señal interna de robo: un Error marcado (sin class) que el middleware
// convierte en 401 con cookie borrada.
const THEFT = 'esRoboSesion';
const markTheft = (e: Error): Error => Object.assign(e, { [THEFT]: true });
const isTheft = (e: unknown): boolean =>
	e instanceof Error && (e as unknown as Record<string, unknown>)[THEFT] === true;

/** 401 uniforme con la cookie de sesión borrada (robo detectado). */
const theft401 = (c: Context) => {
	clearSessionCookie(c);
	return c.json({ error: { code: 'UNAUTHORIZED', message: 'Credenciales inválidas' } }, 401);
};

/** Middleware: exige sesión por cookie y deja el usuario en c.get("user"). */
export const requireSession = async (c: Context, next: Next): Promise<Response | void> => {
	try {
		c.set('user', await sessionOfCookie(c));
	} catch (e) {
		if (isTheft(e)) return theft401(c);
		throw e;
	}
	await next();
};

// Exige además el rol dado (sesión válida sin rol es 403). Único guard de rol.
/** Middleware fábrica: exige sesión + rol dado y deja el usuario en c.get("user"). */
export const requireRole = (rol: string): ((c: Context, next: Next) => Promise<Response | void>) => {
	return async (
		c: Context,
		next: Next
	): Promise<Response | void> => {
		let me: AuthUser;
		try {
			me = await sessionOfCookie(c);
		} catch (e) {
			if (isTheft(e)) return theft401(c);
			throw e;
		}
		const rows = await orm()			.select({ rol: roles.name })
			.from(users)
			.innerJoin(roles, eq(roles.id, users.roleId))
			.where(and(eq(users.id, me.userId), eq(users.deleted, false)))
			.limit(1);
		const row = rows[0];
		if (!row || row.rol !== rol) throw new HTTPException(403, { message: 'Prohibido' });
		c.set('user', me);
		await next();
	};
};

/** Middleware: exige sesión + rol admin (atajo del guard único de rol). */
export const requireAdmin = requireRole('admin');

// Propósito: decir si un usuario es admin (para permisos dentro de servicios,
// donde no hay middleware). false si no existe o está borrado.
/** Símbolo exportado `userIsAdmin`. */
export const userIsAdmin = async (userId: string): Promise<boolean> => {
	const rows = await orm()
		.select({ rol: roles.name })
		.from(users)
		.innerJoin(roles, eq(roles.id, users.roleId))
		.where(and(eq(users.id, userId), eq(users.deleted, false)))
		.limit(1);
	return rows[0]?.rol === 'admin';
};

/** Lee el usuario que dejó el middleware de sesión/admin. */
export const userOf = (c: Context): AuthUser => {
	return c.get('user') as AuthUser;
};

// Sesión opcional para enriquecer feed/detalle (sin sesión devuelve null, sin 401).
// No rota: sin handler que devuelva la cookie nueva, rotar dejaría al cliente
// con el token viejo y el reuso tardío parecería robo.
/** Símbolo exportado `optionalUser`. */
export const optionalUser = async (c: Context): Promise<AuthUser | null> => {
	try {
		return await sessionOfCookie(c, { rotate: false });
	} catch {
		return null;
	}
};

/** Nombre de la cookie de sesión. */
export const SESSION_COOKIE = 'posta_sid';

/** Set-Cookie de sesión: HttpOnly + Path=/; SameSite y Secure según entorno
 * (dev: Lax sin Secure; prod/COOKIE_SECURE: None + Secure para SPA en otro sitio).
 * Con persistente lleva Max-Age de 30 días; sin él es cookie de sesión (muere al cerrar). */
export const setSessionCookie = (c: Context, valor: string, persistente: boolean): void => {
	// Con `Secure`, el navegador tira la cookie si la página vino por http: en
	// localhost hay una excepción, pero no desde la IP de la red (probar en el
	// teléfono). La marca sólo vale si la conexión es https.
	const porHttps =
		new URL(c.req.url).protocol === 'https:' || c.req.header('x-forwarded-proto') === 'https';
	const secure = env.COOKIE_SECURE && porHttps;
	// `Lax` siempre: la app se sirve del mismo sitio que su API, así que `None`
	// no compraba nada y abría la puerta a que otro origen mandara la sesión.
	setCookie(c, SESSION_COOKIE, valor, {
		httpOnly: true,
		sameSite: 'Lax',
		path: '/',
		...(persistente ? { maxAge: 30 * 24 * 60 * 60 } : {}),
		...(secure ? { secure: true } : {})
	});
};

/** Limpia la cookie de sesión (logout) con los mismos atributos con que se creó. */
export const clearSessionCookie = (c: Context): void => {
	const secure = env.COOKIE_SECURE;
	deleteCookie(c, SESSION_COOKIE, {
		httpOnly: true,
		sameSite: 'Lax',
		path: '/',
		...(secure ? { secure: true } : {})
	});
};

/** Lee la cookie posta_sid con el parser oficial (decodifica y tolera borde). */
export const rawSessionCookie = (c: Context): string | null => getCookie(c, SESSION_COOKIE) || null;

// CSRF: toda mutación viaja en cookie, así que el Origin es obligatorio y debe
// estar en la lista (FRONTEND_URL + gemelo loopback, una sola fuente con CORS).
// Sin Origin (curl sin header, formulario cruzado) o ajeno es 403.
// Middleware único para toda ruta POST/PUT/PATCH/DELETE; reemplaza los
// chequeos sueltos que solo tenían /logout (y el viejo /auth/refresh).
/** Middleware: exige Origin presente y permitido (403 si falta o no coincide). */
export const enforceOrigin = async (c: Context, next: Next): Promise<Response | void> => {
	const origin = c.req.header('origin');
	// Un GET del mismo origen no lleva `Origin` y eso no es un ataque: cambiar
	// estado desde otro sitio exige preflight, y ahí sí viene el header.
	const seguro = c.req.method === 'GET' || c.req.method === 'HEAD' || c.req.method === 'OPTIONS';
	if (!origin) {
		if (seguro) return next();
		throw new HTTPException(403, { message: 'Prohibido' });
	}
	if (!allowedOrigin(loadConfig().corsOrigins, origin)) throw new HTTPException(403, { message: 'Prohibido' });
	await next();
};

/** IP remota vista por el proxy (para rate-limit y auditoría). */
export const ipOf = (c: Context): string => {
	return c.req.header('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
};
