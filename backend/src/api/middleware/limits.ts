// TYPE: Functional
// ROLE: Tabla única de políticas de rate-limit y middleware limitar().
// RESPONSIBILITY: Declarar las 11 políticas y contar por IP/usuario/identificador con 429 uniforme.
// MAIN OPERATION: limitar aplica ventana y cupo en el almacén Contadores (429 con Retry-After; auth falla cerrado, resto sigue).

import type { Context, Next } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { ipOf, userOf } from './auth.ts';
import { counters } from '../../api/stores/counters.ts';

// Clave de conteo según política: ip, usuario (con fallback a ip) o identificador.
/** Símbolo exportado `PolicyBy`. */
export type PolicyBy = 'ip' | 'usuario' | 'identificador';

/** Política de rate-limit: ventana, tope y por qué clave se cuenta. */
export type Policy = {
	windowSecs: number;
	max: number;
	by: PolicyBy;
};

// Ventanas razonables para no trabar el uso normal en dev; el abuso
// sostenido (fuerza bruta, spam) sí queda cortado. El conteo vive en el
// almacén Contadores (memoria por defecto, PG compartida con CONTADORES=pg).
// WIRE: las claves de POLICIES y los valores de PolicyBy son contrato con las
// rutas (guards limit('...')); se mantienen en ES. Solo params internos en EN.
/** Símbolo exportado `POLICIES`. */
export const POLICIES = {
	login: { windowSecs: 15 * 60, max: 10, by: 'identificador' },
	register: { windowSecs: 60 * 60, max: 20, by: 'ip' },
	verify: { windowSecs: 15 * 60, max: 10, by: 'usuario' },
	recovery: { windowSecs: 15 * 60, max: 5, by: 'ip' }, // F2: cupo de pedidos por ip (anti-spam); el anti-adivinanza por token vive en MAX_CODE_ATTEMPTS. Sin clear al éxito a propósito: recovery no perdona antes de la ventana.
	posta_crear: { windowSecs: 60 * 60, max: 30, by: 'usuario' },
	mapa_buscar: { windowSecs: 60, max: 120, by: 'ip' },
	reportar: { windowSecs: 60 * 60, max: 10, by: 'usuario' },
	mensaje: { windowSecs: 60, max: 30, by: 'usuario' },
	seguir: { windowSecs: 60, max: 60, by: 'usuario' },
	// Directorio público: sin sesión, el cupo es por IP.
	buscar: { windowSecs: 60, max: 40, by: 'ip' },
	subir: { windowSecs: 60 * 60, max: 20, by: 'usuario' },
	pdf: { windowSecs: 60 * 60, max: 20, by: 'ip' },
	// El código se renueva solo antes de vencer (~cada 2:40): sin holgura el
	// propio refresco agota el cupo del usuario.
	pareo: { windowSecs: 15 * 60, max: 120, by: 'ip' }
} as const satisfies Record<string, Policy>;

/** Nombre de política válida (clave de POLICIES). */
export type PolicyName = keyof typeof POLICIES;

// Compat: los tests viejos usan estos nombres contra anotar().
/** Símbolo exportado `WINDOW_SECS`. */
export const WINDOW_SECS = 15 * 60;
/** Tope de intentos por ventana (compat con tests viejos). */
export const MAX_ATTEMPTS = 5;

const DEFAULT_POLICY: Policy = { windowSecs: WINDOW_SECS, max: MAX_ATTEMPTS, by: 'ip' };

// Modo test: con base `posta_e2e_*` (efímera de Playwright) los cupos de auth
// se multiplican x100 para que la suite no agote el presupuesto de login.
// En producción el prefijo no existe y los cupos quedan intactos.
/** Tope efectivo de una política (x100 en base de test e2e). */
const effectiveMax = (name: string, max: number): number => {
	const db = process.env['PG_DB'] ?? '';
	if (db.startsWith('posta_e2e_') && CLOSED_AUTH.has(name)) return max * 100;
	return max;
};

const policyOf = (name: string): Policy => {
	const base = (POLICIES as Record<string, Policy>)[name] ?? DEFAULT_POLICY;
	return { ...base, max: effectiveMax(name, base.max) };
};

// Políticas de autenticación: ante una caída del almacén fallan cerradas (429).
const CLOSED_AUTH = new Set(['login', 'register', 'verify', 'recovery']);

/** ¿La política falla cerrada (429) si el almacén compartido cae? */
export const failsClosed = (name: string): boolean => {
	return CLOSED_AUTH.has(name);
};

// Vía real (multi-instancia): cuenta en el almacén activo. Si el almacén cae,
// auth tira 429 (falla cerrada) y el resto devuelve null (sigue, fail-open).
/** Símbolo exportado `recordAsync`. */
export const recordAsync = async (name: string, key: string): Promise<number | null> => {
	const pol = policyOf(name);
	try {
		return await counters().count(name, key, pol.windowSecs, pol.max);
	} catch {
		if (failsClosed(name)) throw new HTTPException(429, { message: 'Demasiados intentos' });
		return null;
	}
};

/** Vía real: limpia en el almacén activo (caída = sigue, salvo auth que tira 429). */
export const clearAsync = async (name: string, key: string): Promise<void> => {
	try {
		await counters().clear(name, key);
	} catch {
		if (failsClosed(name)) throw new HTTPException(429, { message: 'Demasiados intentos' });
	}
};

// Resuelve la clave de conteo según la política: ip del proxy, user_id de
// sesión (con fallback a ip) o el identificador del cuerpo (login).
// El cuerpo se lee acá y queda cacheado para el validador de la ruta.
const keyOf = async (name: PolicyName, c: Context): Promise<string> => {
	const by = POLICIES[name].by;
	const ip = `ip:${ipOf(c)}`;
	if (by === 'usuario') {
		try {
			return `u:${userOf(c).userId}`;
		} catch {
			return ip;
		}
	}
	if (by === 'identificador') {
		// Sin proxy no hay X-Forwarded-For y todas las IP valen "unknown": contar
		// sólo por IP convertía el cupo del login en un balde único compartido,
		// donde diez intentos fallidos dejaban a todo el mundo afuera.
		try {
			const cuerpo = (await c.req.json()) as { identifier?: unknown } | null;
			const quien = typeof cuerpo?.identifier === 'string' ? cuerpo.identifier.trim().toLowerCase() : '';
			if (quien) return `id:${quien}`;
		} catch {
			/* cuerpo ilegible: se cuenta por ip */
		}
	}
	return ip;
};

// Middleware único: ninguna ruta define límites propios, solo limitar('politica').
// 429 con Retry-After y cuerpo uniforme (el borde de http.ts lo arma).
/** Middleware fábrica: aplica la política dada y falla con 429 al agotarla. */
export const limit = (name: PolicyName): ((c: Context, next: Next) => Promise<Response | void>) => {
	return async (c: Context, next: Next): Promise<Response | void> => {
		const wait = await recordAsync(name, await keyOf(name, c));
		if (wait != null) {
			throw new HTTPException(429, {
				message: 'Demasiados intentos',
				cause: { retryAfterSecs: wait }
			})
		}
		await next();
	};
};
