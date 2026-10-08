// TYPE: Functional
// ROLE: Estado de salud del backend: liveness sin DB y readiness con SELECT 1.
// RESPONSIBILITY: Calcular el estado de las sondas sin nada de HTTP.
// MAIN OPERATION: estadoLiveness y estadoReadiness devuelven el cuerpo y el status de cada sonda.

import { pool } from '../../../db.ts';
import { nowMs } from '../../../time.ts';

/**
 * Nombre del servicio en las sondas de salud.
 */
export const SERVICE = 'posta-backend';
/**
 * Versión del servicio en las sondas de salud.
 */
export const VERSION = '0.1.0';
const START = nowMs();

const uptime = (): number => {
	return Math.floor((nowMs() - START) / 1000);
}

/** Liveness puro: proceso vivo, siempre 200 sin tocar la base. */
export const livenessState = (): { status: number; body: Record<string, unknown> } => {
	return {
		status: 200,
		body: { status: 'ok', service: SERVICE, version: VERSION, uptime_s: uptime() } // WIRE: claves JSON de la sonda, no renombrar.
	};
}

// Readiness: 200 ok o 503 degraded, mismo objeto para diagnosticar.
/**
 * Readiness con chequeo de DB (SELECT 1 con timeout): 200 ok o 503 degraded.
 * @returns Status HTTP y cuerpo de diagnóstico (db con latencia o error).
 */
export const readinessState = async (): Promise<{
	status: number;
	body: Record<string, unknown>;
}> => {
	const start = nowMs();
	let dbStatus: { status: string; latency_ms: number | null; error: string | null };
	try {
		const res = await Promise.race([
			pool().unsafe('SELECT 1', []),
			new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 2000))
		]);
		void res;
		dbStatus = { status: 'ok', latency_ms: nowMs() - start, error: null };
	} catch (e) {
		const msg = String((e as Error)?.message ?? '');
		dbStatus = {
			status: 'error',
			latency_ms: null,
			error: msg.includes('timeout') ? 'timeout' : 'error'
		};
	}
	const ok = dbStatus.status === 'ok';
	return {
		status: ok ? 200 : 503,
		body: {
			status: ok ? 'ok' : 'degraded',
			service: SERVICE,
			version: VERSION,
			uptime_s: uptime(),
			db: dbStatus
		}
	};
}
