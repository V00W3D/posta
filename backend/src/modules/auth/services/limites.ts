// TYPE: Functional
// ROLE: Tabla única de políticas de rate-limit y middleware limitar().
// RESPONSIBILITY: Declarar las 10 políticas y contar por IP/usuario/identificador con 429 uniforme.
// MAIN OPERATION: limitar aplica ventana y cupo en el almacén Contadores (429 con Retry-After; auth falla cerrado, resto sigue).

import type { Context, Next } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { ipDe, usuarioDe } from '../guard.ts';
import { contadores, memAnotar, memLimpiar, memReset } from '../../../utils/contadores.ts';

// Clave de conteo según política: ip, usuario (con fallback a ip) o identificador.
export type PoliticaPor = 'ip' | 'usuario' | 'identificador';

export interface Politica {
	ventanaSecs: number;
	max: number;
	por: PoliticaPor;
}

// Ventanas razonables para no trabar el uso normal en dev; el abuso
// sostenido (fuerza bruta, spam) sí queda cortado. El conteo vive en el
// almacén Contadores (memoria por defecto, PG compartida con CONTADORES=pg).
export const POLITICAS = {
	login: { ventanaSecs: 15 * 60, max: 10, por: 'identificador' },
	register: { ventanaSecs: 60 * 60, max: 20, por: 'ip' },
	verify: { ventanaSecs: 15 * 60, max: 10, por: 'usuario' },
	recovery: { ventanaSecs: 15 * 60, max: 5, por: 'ip' },
	posta_crear: { ventanaSecs: 60 * 60, max: 30, por: 'usuario' },
	mapa_buscar: { ventanaSecs: 60, max: 120, por: 'ip' },
	reportar: { ventanaSecs: 60 * 60, max: 10, por: 'usuario' },
	mensaje: { ventanaSecs: 60, max: 30, por: 'usuario' },
	seguir: { ventanaSecs: 60, max: 60, por: 'usuario' },
	subir: { ventanaSecs: 60 * 60, max: 20, por: 'usuario' }
} as const satisfies Record<string, Politica>;

export type NombrePolitica = keyof typeof POLITICAS;

// Compat: los tests viejos usan estos nombres contra anotar().
export const VENTANA_SEGS = 15 * 60;
export const MAX_INTENTOS = 5;

const DEFAULT_POLITICA: Politica = { ventanaSecs: VENTANA_SEGS, max: MAX_INTENTOS, por: 'ip' };

function politicaDe(nombre: string): Politica {
	return (POLITICAS as Record<string, Politica>)[nombre] ?? DEFAULT_POLITICA;
}

// Políticas de autenticación: ante una caída del almacén fallan cerradas (429).
const AUTH_CERRADAS = new Set(['login', 'register', 'verify', 'recovery']);

/** ¿La política falla cerrada (429) si el almacén compartido cae? */
export function fallaCerrada(nombre: string): boolean {
	return AUTH_CERRADAS.has(nombre);
}

// Anota un evento para la clave; al agotar el cupo devuelve los segundos de espera.
// Compat sync (tests viejos): cuenta en la memoria del proceso.
export function anotar(nombre: string, clave: string, ahoraMs = Date.now()): number | null {
	const pol = politicaDe(nombre);
	return memAnotar(nombre, clave, pol.ventanaSecs, pol.max, ahoraMs);
}

// Vía real (multi-instancia): cuenta en el almacén activo. Si el almacén cae,
// auth tira 429 (falla cerrada) y el resto devuelve null (sigue, fail-open).
export async function anotarAsync(nombre: string, clave: string): Promise<number | null> {
	const pol = politicaDe(nombre);
	try {
		return await contadores().anotar(nombre, clave, pol.ventanaSecs, pol.max);
	} catch {
		if (fallaCerrada(nombre)) throw new HTTPException(429, { message: 'Demasiados intentos' });
		return null;
	}
}

/** Limpia el cupo de la clave (el acierto perdona los fallos previos). */
export function limpiar(nombre: string, clave: string): void {
	memLimpiar(nombre, clave);
}

/** Vía real: limpia en el almacén activo (caída = sigue, salvo auth que tira 429). */
export async function limpiarAsync(nombre: string, clave: string): Promise<void> {
	try {
		await contadores().limpiar(nombre, clave);
	} catch {
		if (fallaCerrada(nombre)) throw new HTTPException(429, { message: 'Demasiados intentos' });
	}
}

/** Solo para tests: vacía todos los contadores. */
export function _resetRateLimits(): void {
	memReset();
}

// Resuelve la clave de conteo según la política: ip del proxy o user_id de
// sesión (con fallback a ip si aún no hay sesión). 'identificador' (login)
// cuenta por ip en el middleware; el identificador fino vive en el servicio.
async function claveDe(nombre: NombrePolitica, c: Context): Promise<string> {
	const por = POLITICAS[nombre].por;
	const ip = ipDe(c);
	if (por === 'usuario') {
		try {
			return `${nombre}:u:${usuarioDe(c).userId}`;
		} catch {
			return `${nombre}:ip:${ip}`;
		}
	}
	return `${nombre}:ip:${ip}`;
}

// Middleware único: ninguna ruta define límites propios, solo limitar('politica').
// 429 con Retry-After y cuerpo uniforme (el borde de http.ts lo arma).
/** Middleware fábrica: aplica la política dada y falla con 429 al agotarla. */
export function limitar(nombre: NombrePolitica): (c: Context, next: Next) => Promise<Response | void> {
	return async function limitarMiddleware(c: Context, next: Next): Promise<Response | void> {
		const espera = await anotarAsync(nombre, await claveDe(nombre, c));
		if (espera != null) {
			throw new HTTPException(429, {
				message: 'Demasiados intentos',
				cause: { retryAfterSecs: espera }
			})
		}
		await next();
	};
}
