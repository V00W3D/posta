// TYPE: Functional
// ROLE: Backend probes: liveness, readiness and metrics.
// RESPONSIBILITY: Shared probe state, root, readiness and metrics.
// DEFINES: ver marcadores por bloque.
import { pool } from '../../../db.ts';
import { nowMs } from '../../../time.ts';
import { Contract } from '../../contract.ts';
import { defineEndpoint } from '../../mount.ts';
import * as v from 'valibot';

// ── common.ts:  Estado de salud del backend: liveness sin DB y readiness con SELECT 1. ──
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

// ── get-root.ts:  Endpoint GET /health (liveness probe, plain object, no-store). ──
/**
 * The contract removes all doubt: public liveness, no DB touch, no-store.
 */
export const GetRootContract = {
	path: '/health',
	method: 'GET',
	summary: 'Liveness probe (process alive).',
	tags: ['health'],
	guards: [],
	I: [],
	O: v.unknown(),
	cache: 'no-store',
	outcomes: { 200: 'OK' },
	examples: [{ title: 'vivo', answers: { status: 'ok' } }]
} satisfies Contract;

/**
 * Ready Hono app answering GET /.
 * Mount it with `app.route('/', getRoot)`.
 */
export const getRoot = defineEndpoint(GetRootContract, async () => {
	// Liveness puro: el servicio nunca toca la base, siempre 200.
	// Forma explícita a propósito: el cuerpo trae clave `status` ('ok') y el
	// mount la confundiría con su forma {status, body} si se devuelve plano.
	const { body } = livenessState();
	return { status: 200, body };
});

// ── head-root.ts:  Endpoint HEAD /health (liveness probe, empty body, no-store). ──
/**
 * The contract removes all doubt: public HEAD liveness, empty 200, no-store.
 */
export const HeadRootContract = {
	path: '/health',
	method: 'HEAD',
	summary: 'Liveness probe (empty answer).',
	tags: ['health'],
	guards: [],
	I: [],
	O: v.unknown(),
	cache: 'no-store',
	outcomes: { 200: 'OK' },
	examples: [{ title: 'vivo', answers: null }]
} satisfies Contract;

/**
 * Ready Hono app answering HEAD /.
 * Mount it with `app.route('/', headRoot)`.
 */
export const headRoot = defineEndpoint(HeadRootContract, async () => {
	// Sin cuerpo por definición de HEAD: solo el 200 vacío con no-store.
	return { status: 200 };
});

// ── get-readiness.ts:  Endpoint GET /health/ready (readiness probe with DB check, no-store). ──
/**
 * The contract removes all doubt: public readiness, 200 ok or 503 degraded
 * with the same diagnostic object, no-store so no probe is ever cached.
 */
export const GetReadinessContract = {
	path: '/health/ready',
	method: 'GET',
	summary: 'Readiness probe (checks the database).',
	tags: ['health'],
	guards: [],
	I: [],
	O: v.unknown(),
	cache: 'no-store',
	outcomes: {
		200: 'OK',
		503: 'Degradado'
	},
	examples: [{ title: 'lista', answers: { status: 'ok' } }]
} satisfies Contract;

/**
 * Ready Hono app answering GET /lista.
 * Mount it with `app.route('/', getReadiness)`.
 */
export const getReadiness = defineEndpoint(GetReadinessContract, async () => {
	// El servicio decide el código: ok → 200, caída → 503 con el mismo objeto.
	const { status, body } = await readinessState();
	return { status, body };
});

