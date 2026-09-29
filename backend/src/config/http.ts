// TYPE: Functional
// ROLE: App Hono del backend: middlewares, rutas y borde de errores.
// RESPONSIBILITY: Armar la app con request-id, CORS, timeouts y envelope.
// MAIN OPERATION: createApp compone middlewares + salud + dominios + OpenAPI.

import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { timeout } from 'hono/timeout';
import { HTTPException } from 'hono/http-exception';
// Mapea errores de postgres una sola vez: unique → 409, check/FK → 400.
// Desenvuelve Drizzle (el code real vive en cause) hasta 3 niveles.
function fromDbError(e: unknown): HTTPException {
	let cur: unknown = e;
	for (let i = 0; i < 3 && cur; i++) {
		const err = cur as { code?: string; constraint_name?: string; message?: string };
		const code = err?.code ?? '';
		if (code === '23505') {
			const c = err.constraint_name ?? '';
			if (c.includes('username')) return new HTTPException(409, { message: 'El username ya existe' });
			if (c.includes('email')) return new HTTPException(409, { message: 'El email ya existe' });
			return new HTTPException(409, { message: 'El recurso ya existe' });
		}
		if (code === '23503' || code === '23502' || code === '23514') {
			return new HTTPException(400, {
				message: `Datos inválidos: dato inválido (${err.constraint_name ?? code})`
			});
		}
		cur = (cur as { cause?: unknown })?.cause;
	}
	return new HTTPException(500, { message: 'Error interno del servidor' });
}
import { loadConfig, isCorsOpen } from './index.ts';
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


function codigoDe(status: number): string {
	switch (status) {
		case 400:
			return 'VALIDATION';
		case 401:
			return 'UNAUTHORIZED';
		case 403:
			return 'FORBIDDEN';
		case 404:
			return 'NOT_FOUND';
		case 409:
			return 'CONFLICT';
		case 413:
			return 'PAYLOAD_TOO_LARGE';
		case 429:
			return 'TOO_MANY_REQUESTS';
		case 503:
			return 'UNAVAILABLE';
		default:
			return status >= 500 ? 'INTERNAL' : 'VALIDATION';
	}
}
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

	// Log JSON estructurado por request (sin PII).
	app.use('*', async (c, next) => {
		const t0 = Date.now();
		await next();
		console.info(
			JSON.stringify({
				evento: 'request',
				method: c.req.method,
				path: c.req.path,
				status: c.res.status,
				ms: Date.now() - t0,
				requestId: c.get('requestId')
			})
		);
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

	app.notFound((c) => c.json({ error: { code: 'NOT_FOUND', message: 'No encontrado' } }, 404));

	// Mapea cada estado HTTP al código del envelope (mismos códigos que el AppError anterior).

	// Borde único de errores: todo HTTPException va al envelope; lo demás es 500 genérico.
	app.onError((e, c) => {
		const rid = c.get('requestId') as string | undefined;
		if (e instanceof HTTPException) {
			const codigo = codigoDe(e.status);
			if (e.status >= 500) console.error(JSON.stringify({ evento: 'app error 5xx', ...{ code: codigo, requestId: rid } }));
			else if (e.status === 429) console.warn(JSON.stringify({ evento: 'app error 429', ...{ code: codigo, requestId: rid } }));
			else console.info(JSON.stringify({ evento: 'app error 4xx', ...{ code: codigo, requestId: rid } }));
			// El validador nativo habla inglés ante JSON roto: se normaliza al mensaje rioplatense.
			const mensaje =
				e.status === 400 && e.message === 'Malformed JSON in request body'
					? 'Datos inválidos: json inválido'
					: e.message;
			const espera = (e.cause as { retryAfterSecs?: unknown } | undefined)?.retryAfterSecs;
			if (typeof espera === 'number') c.header('Retry-After', String(espera));
			// MOD-02: la causa puede traer campos propios del contrato (p. ej.
			// {code:'suspendida', hasta, motivo} del login suspendido); viajan
			// en el envelope y pisan el code genérico.
			const extra =
				e.cause && typeof e.cause === 'object' && !Array.isArray(e.cause)
					? (e.cause as Record<string, unknown>)
					: {};
			const { retryAfterSecs: _r, ...resto } = extra;
			return c.json({ error: { code: codigo, message: mensaje, ...resto } }, e.status as 400);
		}
		console.error(
			JSON.stringify({
				evento: 'app error 5xx',
				code: 'INTERNAL',
				causa: String((e as Error)?.message ?? e),
				requestId: rid
			})
		);
		// Borde Drizzle: el error crudo de Postgres llega envuelto (cause); si mapea a 4xx se responde eso.
		const mapeado = fromDbError(e);
		if (mapeado.status >= 400 && mapeado.status < 500) throw mapeado;
		return c.json({ error: { code: 'INTERNAL', message: 'Error interno del servidor' } }, 500);
	});

	return app;
}
