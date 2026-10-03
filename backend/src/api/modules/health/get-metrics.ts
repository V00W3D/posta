// TYPE: Functional
// ROLE: Endpoint GET /metricas (internal snapshot, loopback or token, no-store).
// RESPONSIBILITY: Declaring its own contract and answering the metrics snapshot.
// MAIN OPERATION: getMetrics is a ready Hono app answering the contract.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { env } from '../../../env.ts';
import { loadConfig } from '../../../env.ts';
import { metricsSnapshot } from '../../../api/telemetry.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Context } from 'hono';
import type { Contract } from '../../contract.ts';

/**
 * Client IP exactly as the legacy probe read it: first forwarded hop,
 * then the real-ip header, then loopback (tests call without headers).
 */
const ipOf = (c: Context): string => {
	const fwd = c.req.header('x-forwarded-for');
	if (fwd) return fwd.split(',')[0]!.trim();
	return c.req.header('x-real-ip')?.trim() ?? '127.0.0.1';
};

/**
 * Loopback only: 127.0.0.1, ::1, ::ffff:127.0.0.1 or localhost.
 * Cualquier otro origen necesita el token de métricas.
 */
const isLoopback = (ip: string): boolean => {
	const clean = (ip ?? '').trim();
	return clean === '127.0.0.1' || clean === '::1' || clean === '::ffff:127.0.0.1' || clean === 'localhost';
};

/**
 * The contract removes all doubt: internal only (loopback or X-Metrics-Token
 * matching METRICS_TOKEN; without a configured token only loopback enters),
 * 403 without oracle otherwise, no-store always.
 */
/** Símbolo exportado `GetMetricsContract`. */
export const GetMetricsContract = {
	path: '/metricas',
	method: 'GET',
	summary: 'Internal metrics snapshot (loopback or token).',
	tags: ['health'],
	guards: [],
	I: [],
	O: v.unknown(),
	cache: 'no-store',
	outcomes: {
		200: 'OK',
		403: 'Prohibido'
	},
	examples: [{ title: 'métricas', answers: { total: 1 }, code: 200 }]
} satisfies Contract;

/**
 * Ready Hono app answering GET /metricas.
 * Mount it with `app.route('/', getMetrics)`.
 */
export const getMetrics = defineEndpoint(GetMetricsContract, async (_ctx, c) => {
	// Red interna mínima: loopback pasa, el resto solo con el token exacto.
	// Sin METRICS_TOKEN configurado, solo entra loopback. Sin credencial: 403.
	const cfg = loadConfig();
	const token = (c.req.header('x-metrics-token') ?? '').trim();
	const secret = (env.METRICS_TOKEN ?? '').trim();
	const okToken = secret.length > 0 && token.length > 0 && token === secret;
	if (!isLoopback(ipOf(c)) && !okToken) throw new HTTPException(403, { message: 'Prohibido' });
	return metricsSnapshot(cfg.poolMax);
});
