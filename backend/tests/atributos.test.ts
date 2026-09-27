// Atributos de perfil: validación pura + contratos con DB (skip sin TEST_PG_DB).
// TYPE: Functional — tests de user_atributos (validarSet puro + endpoints con DB real).
import { describe, test, expect, beforeAll } from 'bun:test';
import { validarSet, normalizarClave } from '../src/modules/world/atributos.ts';
import { createApp } from '../src/config/http.ts';

describe('atributos (puro)', () => {
	test('normaliza clave: trim + minúsculas', () => {
		expect(normalizarClave('  Guiso ')).toBe('guiso');
	});
	test('valida largo y duplicadas', () => {
		expect(() => validarSet([{ clave: 'x', valor: 'y' }])).not.toThrow();
		expect(() => validarSet([{ clave: '', valor: 'y' }])).toThrow();
		expect(() => validarSet([{ clave: 'a', valor: 'b' }, { clave: ' A ', valor: 'c' }])).toThrow();
		expect(() => validarSet(Array.from({ length: 21 }, (_, i) => ({ clave: `c${i}`, valor: 'v' })))).toThrow();
	});
});

const HAS_DB = Boolean(process.env.TEST_PG_DB);
const gate = HAS_DB ? test : test.skip;
const app = createApp();
const suf = Math.random().toString(36).slice(2, 8);

async function req(path: string, init: RequestInit = {}) {
	const res = await app.request(path, init);
	let body: unknown = null;
	try {
		body = await res.json();
	} catch {
		body = null;
	}
	return { status: res.status, body };
}

describe('atributos (db)', () => {
	let token = '';
	const U = `atr_${suf}`;
	const P = 'Clave1234!';
	gate('PUT reemplaza set; GET propio ve privados; público solo visibles', async () => {
		await req('/register', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username: U, email: `${U}@ejemplo.com`, password: P, first_name: 'A', last_names: ['B'] }) });
		const l = await req('/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ identity: U, password: P }) });
		token = (l.body as { token: string }).token;
		const auth = { 'content-type': 'application/json', authorization: `Bearer ${token}` };
		const put = await req('/cuenta/atributos', { method: 'PUT', headers: auth, body: JSON.stringify({ atributos: [{ clave: 'Guiso', valor: 'Lentejas', visible: true }, { clave: 'Secreto', valor: 'X', visible: false }] }) });
		expect(put.status).toBe(200);
		expect((put.body as Array<{ clave: string }>)?.[0]?.clave).toBe('guiso');
		const propio = await req('/cuenta/atributos', { headers: auth });
		expect((propio.body as Array<unknown>).length).toBe(2);
		const pub = await req(`/usuarios/${U}/atributos`);
		expect((pub.body as Array<{ clave: string }>).map((a) => a.clave)).toEqual(['guiso']);
		const malo = await req('/cuenta/atributos', { method: 'PUT', headers: auth, body: JSON.stringify({ atributos: Array.from({ length: 21 }, (_, i) => ({ clave: `c${i}`, valor: 'v' })) }) });
		expect(malo.status).toBe(400);
		const sin = await req('/cuenta/atributos', { headers: { 'content-type': 'application/json' } });
		expect(sin.status).toBe(401);
	});
	gate('mapa claves/valores + plots con atributos', async () => {
		const claves = await req('/mapa/claves');
		expect(claves.status).toBe(200);
		expect((claves.body as Array<{ clave: string; terrenos: number }>).some((c) => c.clave === 'guiso' && c.terrenos >= 1)).toBe(true);
		const valores = await req('/mapa/valores?clave=Guiso');
		expect(valores.status).toBe(200);
		expect((valores.body as Array<{ valor: string }>).some((v) => v.valor === 'Lentejas')).toBe(true);
		expect((await req('/mapa/valores')).status).toBe(400);
		const plots = await req('/world/plots');
		const mio = (plots.body as Array<{ username: string; atributos: Array<{ clave: string }> }>).find((p) => p.username === U);
		expect(mio?.atributos.map((a) => a.clave)).toEqual(['guiso']);
	});
});

beforeAll(() => {
	if (!HAS_DB) console.log('skip db: falta TEST_PG_DB');
});
