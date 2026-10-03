// TYPE: Functional
// ROLE: Tabla única de políticas de rate-limit y middleware limitar().
// RESPONSIBILITY: Declarar las 10 políticas y contar por IP/usuario/identificador con 429 uniforme.
// MAIN OPERATION: limitar aplica ventana y cupo en el almacén Contadores (429 con Retry-After; auth falla cerrado, resto sigue).

import type { Context, Next } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { ipOf, userOf } from './auth.ts';
import { counters, memCount, memClear, memReset } from '../../api/stores/counters.ts';

// Clave de conteo según política: ip, usuario (con fallback a ip) o identificador.
export type PolicyBy = 'ip' | 'usuario' | 'identificador';

export type Policy = {
	windowSecs: number;
	max: number;
	by: PolicyBy;
};

// Ventanas razonables para no trabar el uso normal en dev; el abuso
// sostenido (fuerza bruta, spam) sí queda cortado. El conteo vive en el
// almacén Contadores (memoria por defecto, PG compartida con CONTADORES=pg).
export const POLICIES = {
	login: { windowSecs: 15 * 60, max: 10, by: 'identificador' },
	register: { windowSecs: 60 * 60, max: 20, by: 'ip' },
	verify: { windowSecs: 15 * 60, max: 10, by: 'usuario' },
	recovery: { windowSecs: 15 * 60, max: 5, by: 'ip' },
	posta_crear: { windowSecs: 60 * 60, max: 30, by: 'usuario' },
	mapa_buscar: { windowSecs: 60, max: 120, by: 'ip' },
	reportar: { windowSecs: 60 * 60, max: 10, by: 'usuario' },
	mensaje: { windowSecs: 60, max: 30, by: 'usuario' },
	seguir: { windowSecs: 60, max: 60, by: 'usuario' },
	subir: { windowSecs: 60 * 60, max: 20, by: 'usuario' }
} as const satisfies Record<string, Policy>;

export type PolicyName = keyof typeof POLICIES;

// Compat: los tests viejos usan estos nombres contra anotar().
export const WINDOW_SECS = 15 * 60;
export const MAX_ATTEMPTS = 5;

const DEFAULT_POLICY: Policy = { windowSecs: WINDOW_SECS, max: MAX_ATTEMPTS, by: 'ip' };

const policyOf = (nombre: string): Policy => {
	return (POLICIES as Record<string, Policy>)[nombre] ?? DEFAULT_POLICY;
};

// Políticas de autenticación: ante una caída del almacén fallan cerradas (429).
const CLOSED_AUTH = new Set(['login', 'register', 'verify', 'recovery']);

/** ¿La política falla cerrada (429) si el almacén compartido cae? */
export const failsClosed = (nombre: string): boolean => {
	return CLOSED_AUTH.has(nombre);
};

// Anota un evento para la clave; al agotar el cupo devuelve los segundos de espera.
// Compat sync (tests viejos): cuenta en la memoria del proceso.
export const record = (nombre: string, clave: string, nowMs = Date.now()): number | null => {
	const pol = policyOf(nombre);
	return memCount(nombre, clave, pol.windowSecs, pol.max, nowMs);
};

// Vía real (multi-instancia): cuenta en el almacén activo. Si el almacén cae,
// auth tira 429 (falla cerrada) y el resto devuelve null (sigue, fail-open).
export const recordAsync = async (nombre: string, clave: string): Promise<number | null> => {
	const pol = policyOf(nombre);
	try {
		return await counters().count(nombre, clave, pol.windowSecs, pol.max);
	} catch {
		if (failsClosed(nombre)) throw new HTTPException(429, { message: 'Demasiados intentos' });
		return null;
	}
};

/** Limpia el cupo de la clave (el acierto perdona los fallos previos). */
export const clear = (nombre: string, clave: string): void => {
	memClear(nombre, clave);
};

/** Vía real: limpia en el almacén activo (caída = sigue, salvo auth que tira 429). */
export const clearAsync = async (nombre: string, clave: string): Promise<void> => {
	try {
		await counters().clear(nombre, clave);
	} catch {
		if (failsClosed(nombre)) throw new HTTPException(429, { message: 'Demasiados intentos' });
	}
};

/** Solo para tests: vacía todos los contadores. */
export const _resetRateLimits = (): void => {
	memReset();
};

// Resuelve la clave de conteo según la política: ip del proxy o user_id de
// sesión (con fallback a ip si aún no hay sesión). 'identificador' (login)
// cuenta por ip en el middleware; el identificador fino vive en el servicio.
const keyOf = async (nombre: PolicyName, c: Context): Promise<string> => {
	const by = POLICIES[nombre].by;
	const ip = ipOf(c);
	if (by === 'usuario') {
		try {
			return `${nombre}:u:${userOf(c).userId}`;
		} catch {
			return `${nombre}:ip:${ip}`;
		}
	}
	return `${nombre}:ip:${ip}`;
};

// Middleware único: ninguna ruta define límites propios, solo limitar('politica').
// 429 con Retry-After y cuerpo uniforme (el borde de http.ts lo arma).
/** Middleware fábrica: aplica la política dada y falla con 429 al agotarla. */
export const limit = (nombre: PolicyName): ((c: Context, next: Next) => Promise<Response | void>) => {
	return async (c: Context, next: Next): Promise<Response | void> => {
		const wait = await recordAsync(nombre, await keyOf(nombre, c));
		if (wait != null) {
			throw new HTTPException(429, {
				message: 'Demasiados intentos',
				cause: { retryAfterSecs: wait }
			})
		}
		await next();
	};
};
