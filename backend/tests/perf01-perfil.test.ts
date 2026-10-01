// PERF-01: perfil público canónico GET /users/:username + alias /usuarios/:username/perfil.
// TYPE: Functional — tests de CA-PERF-01-01 y CA-PERF-01-02 con DB real (skip sin TEST_PG_DB).
import { describe, test, expect } from 'bun:test';
import { req, HAS_DB, sufijo, _resetRateLimits } from './helpers.ts';

const gate = HAS_DB ? test : test.skip;
const suf = sufijo();
const U = `perf01_${suf}`;
const P = 'Clave1234!';

describe('PERF-01 perfil público', () => {
	gate('setup: alta con ocultos', async () => {
		_resetRateLimits();
		const tel = `+5493415${String(Math.floor(100000 + Math.random() * 900000))}`;
		await req('/register', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username: U, email: `${U}@ejemplo.com`, password: P, first_name: 'Ana', last_names: ['Perez'], phone: tel, acepta_terminos: true, mayor_13: true }) });
		_resetRateLimits();
		const l = await req('/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ identifier: U, password: P }) });
		const cookie = (l.headers.get('set-cookie') ?? '').split(';')[0];
		const auth = { 'content-type': 'application/json', cookie };
		await req('/cuenta/atributos', { method: 'PUT', headers: auth, body: JSON.stringify({ atributos: [{ clave: 'vive_en', valor: 'Rosario', visible: true }, { clave: 'secreto', valor: 'X', visible: false }] }) });
		expect(cookie.length).toBeGreaterThan(0);
	});
	gate('CA-PERF-01-01: ocultos y email/teléfono ausentes; públicos presentes; alias idéntico', async () => {
		const r = await req(`/users/${U}`);
		expect(r.status).toBe(200);
		const b = r.body as Record<string, unknown>;
		for (const k of ['email', 'phone', 'telefono', 'pass_hash', 'password', 'token_hash', 'sexo'])
			expect(k in b).toBe(false);
		expect(b['username']).toBe(U);
		expect(b['nombre']).toBe('Ana Perez');
		expect(typeof b['alta']).toBe('string');
		expect(typeof b['n_seguidores']).toBe('number');
		expect(typeof b['n_seguidos']).toBe('number');
		expect((b['atributos'] as Array<{ clave: string }>).map((a) => a.clave)).toEqual(['vive_en']);
		const alias = await req(`/usuarios/${U}/perfil`);
		expect(alias.status).toBe(200);
		expect(alias.body).toEqual(b);
	});
	gate('CA-PERF-01-02: inexistente y baja dan el mismo 404', async () => {
		const a = await req('/users/fantasma-xyz-123');
		const b = await req('/users/fantasma-xyz-456');
		const strip = (x: unknown) => JSON.stringify(x).replace(/"request_id":"[^"]*"/g, '"request_id":"X"');
		expect(a.status).toBe(404);
		expect(b.status).toBe(404);
		expect(strip(a.body)).toEqual(strip(b.body));
		// baja voluntaria → mismo 404
		_resetRateLimits();
		const v = `perf01b_${suf}`;
		await req('/register', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username: v, email: `${v}@ejemplo.com`, password: P, first_name: 'B', last_names: ['C'], acepta_terminos: true, mayor_13: true }) });
		_resetRateLimits();
		const l = await req('/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ identifier: v, password: P }) });
		const cookie = (l.headers.get('set-cookie') ?? '').split(';')[0];
		await req('/me', { method: 'DELETE', headers: { 'content-type': 'application/json', cookie }, body: JSON.stringify({ password: P, confirmacion: 'BAJA' }) });
		const baja = await req(`/users/${v}`);
		expect(baja.status).toBe(404);
		expect(strip(baja.body)).toEqual(strip(a.body));
	});
});
