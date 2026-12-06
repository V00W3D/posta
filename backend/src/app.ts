// TYPE: Functional
// ROLE: App Hono del backend: middlewares, rutas y borde de errores.
// RESPONSIBILITY: Armar la app con request-id, logger único, métricas y envelope.
// MAIN OPERATION: createApp compone middlewares + salud + dominios + OpenAPI.

import { log, withRequestId } from './api/telemetry.ts';
import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { timeout } from 'hono/timeout';
// Borde único de errores (onError + notFound de Hono): vive en api/errors.
import { handleError, handleNotFound } from './api/errors.ts';
import { apiOpenApi } from './api/openapi.ts';
import { mountApi } from './api/index.ts';
import { mountWeb } from './api/web.ts';
import { env, loadConfig, isCorsOpen } from './env.ts';
import { apiOpenApi as openApiDoc } from './api/openapi.ts';
import { nowMs } from './time.ts';


/** Arma la app Hono con middlewares, rutas y borde de errores. */
export const createApp = (): Hono<{ Variables: { requestId: string } }> => {
	const cfg = loadConfig();
	const app = new Hono<{ Variables: { requestId: string } }>();

	// X-Request-Id: propaga el entrante o genera uno; siempre se devuelve.
	app.use('*', async (c, next) => {
		const incoming = c.req.header('X-Request-Id');
		const id = incoming?.trim() || crypto.randomUUID();
		c.set('requestId', id);
		await withRequestId(id, () => next());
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
		const t0 = nowMs();
		await next();
		const ms = nowMs() - t0;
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
			user_id: userId ?? null
		});
	});

	app.use('*', async (c, next) => {
		await next();
		if (!c.res.headers.get('Cache-Control')) c.header('Cache-Control', 'no-store');
		// Sin origen permitido no hay credenciales que ofrecer: el header sólo
		// tiene sentido junto a Allow-Origin.
		if (!c.res.headers.get('Access-Control-Allow-Origin')) {
			c.res.headers.delete('Access-Control-Allow-Credentials');
		}
		c.header('X-Content-Type-Options', 'nosniff');
		c.header('X-Frame-Options', 'DENY');
		c.header('Referrer-Policy', 'no-referrer');
		// Nada de cámara, micrófono, ubicación ni pagos: no se usan.
		c.header(
			'Permissions-Policy',
			'camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()'
		);
		// HSTS sólo sobre https: en http el navegador lo ignora y molesta.
		const proto = c.req.header('x-forwarded-proto');
		if (proto === 'https' || c.req.url.startsWith('https://')) {
			c.header('Strict-Transport-Security', 'max-age=15552000; includeSubDomains');
		}
		// CSP en modo informe: no bloquea nada todavía (el editor arma estilos en
		// línea) pero deja ver qué rompería al endurecerla.
		c.header(
			'Content-Security-Policy-Report-Only',
			"default-src 'self'; img-src 'self' data: blob:; media-src 'self' blob:; " +
				"style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; " +
				"frame-ancestors 'none'; base-uri 'self'; form-action 'self'"
		);
	});

	// Migrated endpoints mount from the single registry (one mount only).
	mountApi(app);
	// La spec pública enumera todas las rutas: en producción se cierra.
	const specAbierta = env.BUN_MODE !== 'prod';
	app.get('/openapi.json', (c) => {
		if (!specAbierta) return c.notFound();
		c.header('Cache-Control', 'no-store');
		return c.json(openApiDoc() as object);
	});
	// Spec JSON generada de los contratos (sin UI).
	app.get('/api-openapi.json', (c) => {
		if (!specAbierta) return c.notFound();
		c.header('Cache-Control', 'no-store');
		return c.json(apiOpenApi() as object);
	});
	// Un solo servicio en producción: si hay build del frontend, se sirve acá
	// mismo. Un dominio, sin CORS y con la cookie del mismo sitio.
	if (env.WEB_DIR) mountWeb(app);
	app.notFound(handleNotFound);

	// Borde único de errores: vive en api/errors (onError + notFound de Hono).
	app.onError(handleError);

	return app;
}
