// FUND-03: handler único con query validada, paginación común e idempotencia generalizada.
// TYPE: Functional — tests de paginacion()/paginado(), query 400 y idempotente() sin y con DB.
import { describe, test, expect } from 'bun:test';
import { Hono } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { createApp } from '../src/config/http.ts';
import {
	handler,
	PaginacionQuery,
	paginacion,
	paginado
} from '../src/utils/handlers.ts';
import { idempotente, _resetIdem } from '../src/utils/idempotencia.ts';

const HAS_DB = Boolean(process.env.TEST_PG_DB);
const gate = HAS_DB ? test : test.skip;

// paginacion() pura: acota sin DB.
describe('paginacion() acota y falla con campo', () => {
	test('defectos por base: feed 20/50, cartelera 100/200, admin 20/100', () => {
		expect(paginacion({}, 'feed')).toEqual({ limit: 20, offset: 0 });
		expect(paginacion({}, 'cartelera')).toEqual({ limit: 100, offset: 0 });
		expect(paginacion({}, 'admin')).toEqual({ limit: 20, offset: 0 });
	});
	test('limit fuera de rango se acota al máximo, offset negativo a 0', () => {
		expect(paginacion({ limit: '9999' }, 'feed')).toEqual({ limit: 50, offset: 0 });
		expect(paginacion({ limit: '0' }, 'feed').limit).toBe(1);
		expect(paginacion({ offset: '-5' }, 'feed')).toEqual({ limit: 20, offset: 0 });
		expect(paginacion({ limit: '9999' }, 'admin')).toEqual({ limit: 100, offset: 0 });
	});
	test('query con basura no numérica da 400 con campo', () => {
		for (const q of [{ limit: 'basura' }, { offset: '1.5' }, { limit: '10px' }]) {
			let e: unknown = null;
			try {
				paginacion(q, 'feed');
			} catch (err) {
				e = err;
			}
			expect(e).toBeInstanceOf(HTTPException);
			expect((e as HTTPException).status).toBe(400);
			expect((e as HTTPException).message).toContain('Datos inválidos: ');
		}
	});
	test('paginado() setea X-Total-Count y X-Has-More', async () => {
		const app = new Hono();
		app.get(
			'/t',
			...handler({
				query: PaginacionQuery,
				handler: (c, { query }) => {
					const { limit, offset } = paginacion(query, 'feed');
					paginado(c, 100, limit, offset);
					return c.json({ limit, offset });
				}
			})
		);
		const r = await app.request('/t?limit=20&offset=0');
		expect(r.status).toBe(200);
		expect(r.headers.get('X-Total-Count')).toBe('100');
		expect(r.headers.get('X-Has-More')).toBe('true');
		const r2 = await app.request('/t?limit=20&offset=90');
		expect(r2.headers.get('X-Has-More')).toBe('false');
	});
	test('query con basura en limit da 400 con campo vía handler', async () => {
		const app = new Hono();
		app.onError((e, c) => {
			if (e instanceof HTTPException)
				return c.json({ error: { code: 'VALIDATION', message: e.message } }, 400);
			throw e;
		});
		app.get(
			'/t',
			...handler({
				query: PaginacionQuery,
				handler: (c, { query }) => {
					const { limit, offset } = paginacion(query, 'feed');
					return c.json({ limit, offset });
				}
			})
		);
		const r = await app.request('/t?limit=basura');
		expect(r.status).toBe(400);
		const b = (await r.json()) as { error: { code: string; message: string } };
		expect(b.error.code).toBe('VALIDATION');
		expect(b.error.message).toContain('limit');
		// Clave desconocida se ignora: la query no es sobre cerrado.
		const ok = await app.request('/t?utm_source=x&limit=10');
		expect(ok.status).toBe(200);
	});
});

// idempotente(): reintento con la misma key reusa cuerpo+status sin repetir el efecto.
describe('idempotente() generalizado (en memoria por instancia)', () => {
	test('misma key = misma respuesta, fn una sola vez; key inválida = 400', async () => {
		_resetIdem();
		let llamadas = 0;
		const app = new Hono();
		app.post(
			'/t',
			...handler({
				handler: (c) =>
					idempotente(c, 'u1', async () => {
						llamadas++;
						return { cuerpo: JSON.stringify({ n: llamadas }), status: 201 };
					})
			})
		);
		const key = crypto.randomUUID();
		const h = { 'Idempotency-Key': key };
		const r1 = await app.request('/t', { method: 'POST', headers: h });
		const r2 = await app.request('/t', { method: 'POST', headers: h });
		expect(r1.status).toBe(201);
		expect(await r2.text()).toBe(await r1.text());
		expect(llamadas).toBe(1);
		const mala = await app.request('/t', { method: 'POST', headers: { 'Idempotency-Key': 'no-uuid' } });
		expect(mala.status).toBe(400);
		const sin = await app.request('/t', { method: 'POST' });
		expect(sin.status).toBe(201);
		expect(llamadas).toBe(2);
	});
});

// Integración real: la validación corre antes de tocar la DB.
describe('listados reales rechazan query inválida', () => {
	const app = createApp();
	test('GET /feed?limit=basura da 400 VALIDATION con campo', async () => {
		const r = await app.request('/feed?limit=basura');
		expect(r.status).toBe(400);
		const b = (await r.json()) as { error: { code: string; message: string } };
		expect(b.error.code).toBe('VALIDATION');
		expect(b.error.message).toContain('limit');
	});
	test('GET /mapa/valores sin clave da 400', async () => {
		const r = await app.request('/mapa/valores');
		expect(r.status).toBe(400);
	});
	test('GET /zona/verificar?lat=basura da 400 con campo', async () => {
		const r = await app.request('/zona/verificar?lat=basura&lng=0');
		expect(r.status).toBe(400);
		const b = (await r.json()) as { error: { code: string; message: string } };
		expect(b.error.message).toContain('lat');
	});
	gate('GET /feed?limit=9999 se acota y trae headers (db)', async () => {
		const r = await app.request('/feed?limit=9999&offset=-5');
		expect(r.status).toBe(200);
		expect(r.headers.get('X-Total-Count')).not.toBeNull();
		expect(r.headers.get('X-Has-More')).not.toBeNull();
		const filas = (await r.json()) as unknown[];
		expect(filas.length).toBeLessThanOrEqual(50);
	});
	gate('GET /admin/users?limit=9999 se acota a 100 con headers (db, admin)', async () => {
		const au = process.env.SEED_ADMIN_USER ?? 'admin';
		const ap = process.env.SEED_ADMIN_PASS ?? '';
		if (!ap) return;
		const l = await app.request('/login', {
			method: 'POST',
			headers: { 'content-type': 'application/json', origin: 'http://localhost:1420' },
			body: JSON.stringify({ identifier: au, password: ap })
		});
		if (l.status !== 200) return;
		const cookie = l.headers.get('set-cookie')?.split(';')[0] ?? '';
		const r = await app.request('/admin/users?limit=9999&offset=-1', { headers: { cookie } });
		expect(r.status).toBe(200);
		expect(r.headers.get('X-Total-Count')).not.toBeNull();
		expect(r.headers.get('X-Has-More')).not.toBeNull();
		const filas = (await r.json()) as unknown[];
		expect(filas.length).toBeLessThanOrEqual(100);
	});
});
