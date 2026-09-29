// PERF-01: perfil público único (privados ausentes, borrada 404, capitalización).
// TYPE: Functional — tests de GET /usuarios/:username/perfil con DB real (skip sin TEST_PG_DB).
import { describe, test, expect, beforeAll } from 'bun:test';
import { req, HAS_DB, sufijo, _resetRateLimits } from './helpers.ts';

const gate = HAS_DB ? test : test.skip;
const suf = sufijo();
const U = `perf_${suf}`;
const P = 'Clave1234!';

describe('PERF-01 perfil público', () => {
	gate('setup: registra y deja un oculto', async () => {
		_resetRateLimits();
		const tel = `+5493415${String(Math.floor(100000 + Math.random() * 900000))}`;
		await req('/register', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username: U, email: `${U}@ejemplo.com`, password: P, first_name: 'A', last_names: ['B'], phone: tel, acepta_terminos: true, mayor_13: true }) });
		_resetRateLimits();
		const l = await req('/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ identifier: U, password: P }) });
		const cookie = (l.headers.get('set-cookie') ?? '').split(';')[0];
		const auth = { 'content-type': 'application/json', cookie };
		await req('/cuenta/atributos', { method: 'PUT', headers: auth, body: JSON.stringify({ atributos: [{ clave: 'Guiso', valor: 'Lentejas', visible: true }, { clave: 'Oculto', valor: 'X', visible: false }] }) });
		expect(cookie.length).toBeGreaterThan(0);
	});
	gate('privados ausentes + capitalización resuelve', async () => {
		const r = await req(`/usuarios/${U}/perfil`);
		expect(r.status).toBe(200);
		const b = r.body as Record<string, unknown>;
		for (const k of ['email', 'phone', 'telefono', 'sexo', 'sex_id', 'pass_hash', 'password', 'token_hash'])
			expect(k in b).toBe(false);
		expect(b['username']).toBe(U);
		expect((b['atributos'] as Array<{ clave: string }>).map((a) => a.clave)).toEqual(['guiso']);
		const may = await req(`/usuarios/${U.toUpperCase()}/perfil`);
		expect(may.status).toBe(200);
		expect((may.body as { username: string }).username).toBe(U);
	});
	gate('borrada da 404', async () => {
		expect((await req('/usuarios/fantasma-xyz-123/perfil')).status).toBe(404);
	});
});

beforeAll(() => {
	if (!HAS_DB) console.log('skip db: falta TEST_PG_DB');
});
