// TYPE: Functional
// ROLE: App Hono del backend: middlewares, rutas y borde de errores.
// RESPONSIBILITY: Armar la app con request-id, logger único, métricas y envelope.
// MAIN OPERATION: createApp compone middlewares + salud + dominios + OpenAPI.

import { log } from './api/telemetry.ts';
import { Hono } from 'hono';
import { serveStatic } from 'hono/bun';
import { cors } from 'hono/cors';
import { timeout } from 'hono/timeout';
// Borde único de errores (onError + notFound de Hono): vive en api/errors.
import { handleError, handleNotFound } from './api/errors/on-error.ts';
import { apiOpenApi } from './api/openapi.ts';
import { mountApi } from './api/index.ts';
import { DOCS_CSP, docsHtml, resolveScalarBundle } from './api/docs.ts';
import { loadConfig, isCorsOpen, env } from './env.ts';
import { apiOpenApi as openApiDoc } from './api/openapi.ts';


/** Arma la app Hono con middlewares, rutas y borde de errores. */
export const createApp = (): Hono<{ Variables: { requestId: string } }> => {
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
		log.request(c.req.path, c.req.method, c.res.status, ms, {
			request_id: rid,
			user_id: userId ?? null
		});
	});

	app.use('*', async (c, next) => {
		await next();
		if (!c.res.headers.get('Cache-Control')) c.header('Cache-Control', 'no-store');
		c.header('X-Content-Type-Options', 'nosniff');
		c.header('X-Frame-Options', 'DENY');
		c.header('Referrer-Policy', 'no-referrer');
	});

	// Migrated endpoints mount from the single registry (one mount only).
	mountApi(app);
	app.get('/openapi.json', (c) => {
		c.header('Cache-Control', 'no-store');
		return c.json(openApiDoc() as object);
	});
	// Docs vivas generadas de los contratos (api/*), visibles en Scalar.
	app.get('/api-openapi.json', (c) => {
		c.header('Cache-Control', 'no-store');
		return c.json(apiOpenApi() as object);
	});
	// Referencia Scalar desde el mismo origen (sin CDN): HTML + bundle ESM local.
	const scalarFile = Bun.file(resolveScalarBundle());
	const scalarStaticDir = resolveScalarBundle().replace(/standalone\.esm\.js$/, '');
	app.get('/docs/scalar.js', async (c) => {
		c.header('Content-Type', 'text/javascript; charset=utf-8');
		c.header('Cache-Control', 'public, max-age=31536000, immutable');
		return c.body(await scalarFile.arrayBuffer());
	});
	// Trozos diferidos del bundle (import dinámico de standalone.esm.js).
	app.use('/docs/chunks/*', serveStatic({ root: scalarStaticDir, rewriteRequestPath: (p) => p.replace(/^\/docs\//, '/') }));
	app.get('/docs', (c) => {
		c.header('Content-Type', 'text/html; charset=utf-8');
		c.header('Content-Security-Policy', DOCS_CSP);
		c.header('Cache-Control', 'no-store');
		return c.html(docsHtml(env.BUN_MODE === 'prod'));
	});

	app.notFound(handleNotFound);

	// Borde único de errores: vive en api/errors (onError + notFound de Hono).
	app.onError(handleError);

	return app;
}
