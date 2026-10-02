// TYPE: Functional
// ROLE: App Hono del backend: middlewares, rutas y borde de errores.
// RESPONSIBILITY: Armar la app con request-id, logger único, métricas y envelope.
// MAIN OPERATION: createApp compone middlewares + salud + dominios + OpenAPI.

import { log } from './logger.ts';
import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { timeout } from 'hono/timeout';
// Borde único de errores (onError + notFound de Hono): vive en api/errors.
import { handleError, handleNotFound } from '../api/errors/on-error.ts';
import { apiOpenApi } from '../api/openapi.ts';
import { mountApi } from '../api/index.ts';
import { apiReference } from '@scalar/hono-api-reference';
import { loadConfig, isCorsOpen } from './index.ts';
import { registrar } from './metricas.ts';
import { healthRoutes } from '../modules/health/routes.ts';
import { openApiDoc } from '../modules/health/contracts/openapi.ts';
import { authRoutes } from '../modules/auth/routes.ts';
import { postasRoutes } from '../modules/postas/routes.ts';
import { worldRoutes } from '../modules/world/routes.ts';
import { adminRoutes } from '../modules/admin/routes.ts';
import { gruposRoutes } from '../modules/grupos/routes.ts';
import { socialRoutes } from '../modules/social/routes.ts';
import { legalesRoutes } from '../modules/legales/routes.ts';
import { mediosRoutes } from '../modules/medios/routes.ts';
import { eventosRoutes } from '../modules/eventos/routes.ts';


export function createApp(): Hono<{ Variables: { requestId: string } }> {
	const cfg = loadConfig();
	const app = new Hono<{ Variables: { requestId: string } }>();

	// X-Request-Id: propaga el entrante o genera uno; siempre se devuelve.
	app.use('*', async (c, next) => {
		const incoming = c.req.header('X-Request-Id');
		const id = incoming?.trim() || crypto.randomUUID();
		c.set('requestId', id);
		await next();
		c.header('X-Request-Id', id);
	});

	app.use(
		'*',
		cors({
			origin: (o) => (isCorsOpen(cfg.corsOrigins) ? '*' : cfg.corsOrigins.includes(o) ? o : null),
			credentials: true
		})
	);

	// Timeouts: 30s general.
	app.use('*', timeout(30_000));

	// Log único + métricas por request (sin PII: solo método, ruta, status y ms).
	app.use('*', async (c, next) => {
		const t0 = Date.now();
		await next();
		const ms = Date.now() - t0;
		const rid = c.get('requestId') as string | undefined;
		let userId: unknown;
		try {
			userId = (c.get as (k: string) => unknown)('user') as { userId?: unknown; id?: unknown } | undefined;
			if (userId && typeof userId === 'object')
				userId = (userId as { userId?: unknown; id?: unknown }).userId ?? (userId as { id?: unknown }).id;
			else if (typeof userId !== 'string') userId = undefined;
		} catch {
			userId = undefined;
		}
		log.info('request', {
			method: c.req.method,
			path: c.req.path,
			status: c.res.status,
			duracion_ms: ms,
			request_id: rid,
			user_id: userId ?? null
		});
		registrar(c.req.path, c.req.method, c.res.status, ms);
	});

	app.use('*', async (c, next) => {
		await next();
		if (!c.res.headers.get('Cache-Control')) c.header('Cache-Control', 'no-store');
		c.header('X-Content-Type-Options', 'nosniff');
		c.header('X-Frame-Options', 'DENY');
		c.header('Referrer-Policy', 'no-referrer');
	});

	app.route('/', healthRoutes());
	app.route('/', authRoutes());
	app.route('/', postasRoutes());
	app.route('/', worldRoutes());
	app.route('/', adminRoutes());
	app.route('/', gruposRoutes());
	app.route('/', socialRoutes());
	app.route('/', mediosRoutes());
	app.route('/', legalesRoutes());
	app.route('/', eventosRoutes());
	app.get('/openapi.json', (c) => {
		c.header('Cache-Control', 'no-store');
		return c.json(openApiDoc());
	});
	// Docs vivas del patrón nuevo: se generan de los contratos (api/*) y se
	// ven en Scalar. Cuando migren todas las rutas, reemplazan a /openapi.json.
	mountApi(app);
	app.get('/api-openapi.json', (c) => {
		c.header('Cache-Control', 'no-store');
		return c.json(apiOpenApi());
	});
	app.get('/docs', apiReference({ spec: { url: '/api-openapi.json' } }));

	app.notFound(handleNotFound);

	// Borde único de errores: vive en api/errors (onError + notFound de Hono).
	app.onError(handleError);

	return app;
}
