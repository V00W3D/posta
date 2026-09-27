import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { requestId } from 'hono/request-id';
import { lista } from './salud.js';

const PORT = Number(process.env.PORT ?? 8081);
const CORS_ORIGINS = (process.env.CORS_ORIGINS ?? 'http://localhost:1420').split(',');

const app = new Hono();

// Request-id: genera/propaga/devuelve (misma semántica que el backend Rust).
app.use('*', requestId());
app.use('*', async (c, next) => {
	await next();
	c.header('X-Request-Id', c.get('requestId') as string);
	c.header('Cache-Control', 'no-store');
});

// CORS explícito por origen + credenciales (como el Rust).
app.use(
	'*',
	cors({
		origin: CORS_ORIGINS,
		allowMethods: ['GET', 'POST', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'],
		allowHeaders: ['Content-Type', 'Authorization'],
		credentials: true
	})
);

// Liveness puro (sin DB).
app.get('/', (c) => c.json({ status: 'ok', service: 'posta-ts', version: '0.1.0' }));

// Readiness: SELECT 1 real (Drizzle + postgres.js contra la misma DB).
app.get('/lista', async (c) => {
	const { ok } = await lista();
	return ok
		? c.json({ status: 'ok', db: { status: 'up' } })
		: c.json({ status: 'degraded', db: { status: 'error' } }, 503);
});

export default { port: PORT, fetch: app.fetch };
