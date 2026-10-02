// TYPE: Functional
// ROLE: Sonda GET /metricas de red interna (snapshot + pool + alertas).
// RESPONSIBILITY: Exponer snapshot() solo a loopback o con X-Metrics-Token válido.
// MAIN OPERATION: metricasHandler responde el snapshot; falla si (403 sin credencial).

// Restricción de red interna (decisión mínima documentada): se acepta si
// la petición viene de loopback (127.0.0.1/::1/localhost) o trae
// `X-Metrics-Token` igual a METRICS_TOKEN. Si METRICS_TOKEN no está
// configurado, solo entra loopback. Sin credencial: 403, sin oráculo.
// METRICS_TOKEN va por entorno (ver .env.example); jamás en logs.

import { HTTPException } from 'hono/http-exception';
import { env } from '../../../config/env.ts';
import { loadConfig } from '../../../config/index.ts';
import { metricsSnapshot } from '../../../config/logger.ts';
import { handler } from '../../../api/legacy.ts';

function esLoopback(ip: string): boolean {
	const v = (ip ?? '').trim();
	return v === '127.0.0.1' || v === '::1' || v === '::ffff:127.0.0.1' || v === 'localhost';
}

function ipDe(c: { req: { header: (n: string) => string | undefined } }): string {
	const fwd = c.req.header('x-forwarded-for');
	if (fwd) return fwd.split(',')[0]!.trim();
	return c.req.header('x-real-ip')?.trim() ?? '127.0.0.1';
}

// Propósito: exponer métricas solo a red interna; el cuerpo de error lleva request_id.
// Qué falla si: 403 ante origen externo sin token válido.
export const metricasHandler = handler({
	handler: async (c) => {
		c.header('Cache-Control', 'no-store');
		const cfg = loadConfig();
		const token = (c.req.header('x-metrics-token') ?? '').trim();
		const secreto = (env.METRICS_TOKEN ?? '').trim();
		const okToken = secreto.length > 0 && token.length > 0 && token === secreto;
		if (!esLoopback(ipDe(c)) && !okToken) {
			throw new HTTPException(403, { message: 'Prohibido' });
		}
		return c.json(metricsSnapshot(cfg.poolMax));
	}
});
