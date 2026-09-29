// Contratos contra DB real: status+cuerpo+auth del contrato. Skip sin TEST_PG_DB.
// TYPE: Functional — harness de contrato HTTP contra DB real (migraciones drizzle/).
import { describe, test, expect, beforeAll } from 'bun:test';
import { req, HAS_DB, sufijo } from './helpers.ts';

// El preload ya promovió TEST_PG_* a PG_* antes de que env.ts se evaluara.

const suf = sufijo();
const U = `ts_${suf}`;
const E = `${U}@ejemplo.com`;
const P = 'Clave1234!';

let cookie = '';
let userId = '';

const gate = HAS_DB ? test : test.skip;

describe('auth (db)', () => {
	gate('register 201 {user_id} + Location', async () => {
		const { status, body, headers } = await req('/register', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({
				username: U,
				email: E,
				password: P,
				first_name: 'Tese',
				last_names: ['Ese']
			})
		});
		expect(status).toBe(201);
		userId = (body as { user_id: string }).user_id;
		expect(userId).toBeTruthy();
		expect(headers.get('location')).toBe(`/admin/users/${userId}`);
	});
	gate('register duplicado 409', async () => {
		const { status, body } = await req('/register', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({
				username: U,
				email: E,
				password: P,
				first_name: 'Tese',
				last_names: ['Ese']
			})
		});
		expect(status).toBe(409);
		expect((body as { error: { code: string } }).error.code).toBe('CONFLICT');
	});
	gate('register débil 400', async () => {
		const { status } = await req('/register', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({
				username: `${U}x`,
				email: `x${E}`,
				password: 'corta',
				first_name: 'T',
				last_names: ['E']
			})
		});
		expect(status).toBe(400);
	});
	gate('login 200 {user_id,username,tipo_cuenta,rol} + cookie posta_sid (sin token en el body)', async () => {
		const { status, body, headers } = await req('/login', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ identifier: U, password: P })
		});
		expect(status).toBe(200);
		expect((body as { token: string }).token).toBeUndefined();
		expect((body as { username: string }).username).toBe(U);
		expect((body as { tipo_cuenta: string }).tipo_cuenta).toBe('persona');
		expect((body as { rol: string }).rol).toBeTruthy();
		const setCookie = headers.get('set-cookie') ?? '';
		expect(setCookie).toContain('posta_sid=');
		cookie = setCookie.split(';')[0]!;
	});
	gate('login mala clave 401', async () => {
		const { status, body } = await req('/login', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ identifier: U, password: 'Malísima1!' })
		});
		expect(status).toBe(401);
		expect((body as { error: { code: string } }).error.code).toBe('UNAUTHORIZED');
	});
	gate('sin token 401, verify pide código 200', async () => {
		const sin = await req('/verify/email/request', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ value: E })
		});
		expect(sin.status).toBe(401);
		const con = await req('/verify/email/request', {
			method: 'POST',
			headers: { 'content-type': 'application/json', cookie },
			body: JSON.stringify({ value: E })
		});
		expect(con.status).toBe(200);
		expect((con.body as { expires_in_secs: number }).expires_in_secs).toBe(900);
	});
	gate('recovery siempre 200 sin oráculo', async () => {
		const { status, body } = await req('/recovery/request', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ email: 'nadie@ejemplo.com' })
		});
		expect(status).toBe(200);
		expect((body as { expires_in_secs: number }).expires_in_secs).toBe(3600);
	});
});

describe('postas (db)', () => {
	let postaId = '';
	const auth = () => ({ 'content-type': 'application/json', cookie });
	gate('feed público con headers de paginado', async () => {
		const { status, headers, body } = await req('/postas?limit=5&offset=0');
		expect(status).toBe(200);
		expect(Array.isArray(body)).toBe(true);
		expect(headers.get('x-total-count')).not.toBeNull();
		expect(headers.get('x-has-more')).not.toBeNull();
	});
	gate('alta sin token 401; con token 201 + Location', async () => {
		const sin = await req('/postas', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ categoria: 'propuesta', titulo: 'Juntada vecinal' })
		});
		expect(sin.status).toBe(401);
		const { status, body, headers } = await req('/postas', {
			method: 'POST',
			headers: { ...auth(), 'Idempotency-Key': crypto.randomUUID() },
			body: JSON.stringify({ categoria: 'propuesta', titulo: 'Juntada vecinal de prueba' })
		});
		expect(status).toBe(201);
		postaId = (body as { id: string }).id;
		expect(headers.get('location')).toBe(`/postas/${postaId}`);
	});
	gate('detalle, editar, posicion, resolver, mensajes, borrar', async () => {
		expect((await req(`/postas/${postaId}`)).status).toBe(200);
		const ed = await req(`/postas/${postaId}`, {
			method: 'PATCH',
			headers: auth(),
			body: JSON.stringify({ titulo: 'Juntada vecinal editada' })
		});
		expect(ed.status).toBe(200);
		const pos = await req(`/postas/${postaId}/posicion`, {
			method: 'PATCH',
			headers: auth(),
			body: JSON.stringify({ x: 10, y: 20 })
		});
		expect(pos.status).toBe(200);
		const msg = await req(`/postas/${postaId}/mensajes`, {
			method: 'POST',
			headers: auth(),
			body: JSON.stringify({ cuerpo: 'nos vemos mañana' })
		});
		expect(msg.status).toBe(201);
		expect((msg.body as { detecciones: unknown[] }).detecciones.length).toBeGreaterThan(0);
		const chat = await req(`/postas/${postaId}/mensajes`, { headers: auth() });
		expect(chat.status).toBe(200);
		const res = await req(`/postas/${postaId}/resolver`, { method: 'PATCH', headers: auth() });
		expect([200, 400]).toContain(res.status);
		const del = await req(`/postas/${postaId}`, { method: 'DELETE', headers: auth() });
		expect(del.status).toBe(204);
		expect((await req(`/postas/${postaId}`)).status).toBe(404);
	});
	gate('catálogos públicos', async () => {
		expect((await req('/categorias')).status).toBe(200);
		expect((await req('/zonas')).status).toBe(200);
		expect((await req('/zona/verificar?lat=-26.8&lng=-65.2')).status).toBe(200);
	});
});

describe('admin (db)', () => {
	const auth = () => ({ 'content-type': 'application/json', cookie });
	gate('admin sin rol 403; rutas existen', async () => {
		const { status, body } = await req('/admin/users', { headers: auth() });
		expect(status).toBe(403);
		expect((body as { error: { code: string } }).error.code).toBe('FORBIDDEN');
	});
	gate('logout idempotente: 200 siempre; la cookie vieja deja de valer (401 en /auth/me)', async () => {
		const out = await req('/logout', { method: 'POST', headers: auth() });
		expect(out.status).toBe(200);
		expect((out.body as { revoked: boolean }).revoked).toBe(true);
		expect(out.headers.get('set-cookie') ?? '').toMatch(/posta_sid=/);
		// AUTH-07: logout repetido con la misma cookie también da 200.
		const otra = await req('/logout', { method: 'POST', headers: auth() });
		expect(otra.status).toBe(200);
		expect((otra.body as { revoked: boolean }).revoked).toBe(true);
		// El token revocado ya no autentica.
		expect((await req('/auth/me', { headers: auth() })).status).toBe(401);
		// Sin cookie también 200 (borra cookie igual).
		expect((await req('/logout', { method: 'POST' })).status).toBe(200);
	});
});

beforeAll(() => {
	if (!HAS_DB) console.log('skip db: falta TEST_PG_DB');
});
