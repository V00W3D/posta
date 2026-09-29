// TYPE: Functional
// ROLE: Tabla única de políticas de rate-limit y middleware limitar().
// RESPONSIBILITY: Declarar las 10 políticas y contar por IP/usuario/identificador con 429 uniforme.
// MAIN OPERATION: limitar aplica ventana y cupo en memoria por instancia (429 con Retry-After; INFRA-03 lo hará compartido).

import type { Context, Next } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { ipDe, usuarioDe } from '../guard.ts';

// Clave de conteo según política: ip, usuario (con fallback a ip) o identificador.
export type PoliticaPor = 'ip' | 'usuario' | 'identificador';

export interface Politica {
	ventanaSecs: number;
	max: number;
	por: PoliticaPor;
}

// Ventanas razonables para no trabar el uso normal en dev; el abuso
// sostenido (fuerza bruta, spam) sí queda cortado. Contadores en memoria
// por instancia (ADR 0004); la versión compartida es INFRA-03.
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

const mapas = new Map<string, Map<string, { n: number; inicio: number }>>();

function mapa(nombre: string): Map<string, { n: number; inicio: number }> {
	let m = mapas.get(nombre);
	if (!m) {
		m = new Map();
		mapas.set(nombre, m);
	}
	return m;
}

// Anota un evento para la clave; al agotar el cupo devuelve los segundos de espera.
// Las entradas vencidas se purgan en cada pasada para acotar el mapa.
export function anotar(nombre: string, clave: string, ahoraMs = Date.now()): number | null {
	const pol = politicaDe(nombre);
	const ventanaMs = pol.ventanaSecs * 1000;
	const m = mapa(nombre);
	for (const [k, v] of m) {
		if (ahoraMs - v.inicio >= ventanaMs) m.delete(k);
	}
	const e = m.get(clave);
	if (!e) {
		m.set(clave, { n: 1, inicio: ahoraMs });
		return null;
	}
	e.n += 1;
	if (e.n > pol.max) {
		return Math.max(1, Math.ceil((ventanaMs - (ahoraMs - e.inicio)) / 1000));
	}
	return null;
}

/** Limpia el cupo de la clave (el acierto perdona los fallos previos). */
export function limpiar(nombre: string, clave: string): void {
	mapa(nombre)?.delete(clave);
}

/** Solo para tests: vacía todos los contadores. */
export function _resetRateLimits(): void {
	mapas.clear();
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
		const espera = anotar(nombre, await claveDe(nombre, c));
		if (espera != null) {
			throw new HTTPException(429, {
				message: 'Demasiados intentos',
				cause: { retryAfterSecs: espera }
			})
		}
		await next();
	};
}
