// flex_price + disponible en postas (contratos con DB real, skip sin TEST_PG_DB).
// TYPE: Functional — tests de defaults, toggle por autor, 403 ajena y coerción.
import { describe, test, expect, beforeAll } from 'bun:test';
import { createApp } from '../src/config/http.ts';
import { coerceBool } from '../src/modules/postas/services/store.ts';

const HAS_DB = Boolean(process.env.TEST_PG_DB);
const gate = HAS_DB ? test : test.skip;
const app = createApp();
const suf = Math.random().toString(36).slice(2, 8);

async function req(path: string, init: RequestInit = {}) {
	const res = await app.request(path, {
		...init,
		headers: { origin: 'http://localhost:1420', ...((init.headers as Record<string, string>) ?? {}) }
	});
	let body: unknown = null;
	try {
		body = await res.json();
	} catch {
		body = null;
	}
	return { status: res.status, body, headers: res.headers };
}

function cookieOf(r: { headers: Headers }): string {
	return r.headers.get("set-cookie")?.split(";")[0] ?? "";
}

describe('coerceBool (pura, sin DB)', () => {
	test('acepta true/false, "true"/"1" y 1', () => {
		expect(coerceBool('flex_price', true)).toBe(true);
		expect(coerceBool('flex_price', false)).toBe(false);
		expect(coerceBool('flex_price', 'true')).toBe(true);
		expect(coerceBool('flex_price', '1')).toBe(true);
		expect(coerceBool('flex_price', 1)).toBe(true);
	});
	test('resto es 400', () => {
		for (const v of ['false', '0', 'sí', 0, 2, null, {}, []]) {
			let code = 0;
			try {
				coerceBool('flex_price', v);
			} catch (err) {
				code = (err as { status: number }).status;
			}
			expect(code).toBe(400);
		}
	});
});

describe('flex_price + disponible (db)', () => {
	let cookie = '';
	let cookie2 = '';
	const U = `flex_${suf}`;
	const U2 = `flex2_${suf}`;
	const P = 'Clave1234!';
	let postaId = '';
	gate('register ×2', async () => {
		for (const u of [U, U2]) {
			const r = await req('/register', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ username: u, email: `${u}@ejemplo.com`, password: P, first_name: 'Flex', last_names: ['Test'] })
			});
			expect(r.status).toBe(201);
		}
		const l = await req('/login', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ identity: U, password: P })
		});
		cookie = cookieOf(l);
		const l2 = await req('/login', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ identity: U2, password: P })
		});
		cookie2 = cookieOf(l2);
	});
	gate('crear sin campos trae defaults false/true', async () => {
		const p = await req('/postas', {
			method: 'POST',
			headers: { 'content-type': 'application/json', cookie, 'Idempotency-Key': crypto.randomUUID() },
			body: JSON.stringify({ categoria: 'propuesta', titulo: `Flex ${suf}`, zone: `Zona ${suf}` })
		});
		expect(p.status).toBe(201);
		postaId = (p.body as { id: string }).id;
		expect((p.body as { flex_price: boolean }).flex_price).toBe(false);
		expect((p.body as { disponible: boolean }).disponible).toBe(true);
	});
	gate('crear acepta flex_price y coercea strings', async () => {
		const p = await req('/postas', {
			method: 'POST',
			headers: { 'content-type': 'application/json', cookie, 'Idempotency-Key': crypto.randomUUID() },
			body: JSON.stringify({ categoria: 'propuesta', titulo: `FlexB ${suf}`, zone: `Zona ${suf}`, flex_price: 'true', disponible: '1' })
		});
		expect(p.status).toBe(201);
		expect((p.body as { flex_price: boolean }).flex_price).toBe(true);
		expect((p.body as { disponible: boolean }).disponible).toBe(true);
	});
	gate('crear con coerce inválida es 400', async () => {
		const p = await req('/postas', {
			method: 'POST',
			headers: { 'content-type': 'application/json', cookie, 'Idempotency-Key': crypto.randomUUID() },
			body: JSON.stringify({ categoria: 'propuesta', titulo: `FlexC ${suf}`, zone: `Zona ${suf}`, flex_price: 'sí' })
		});
		expect(p.status).toBe(400);
	});
	gate('autor alterna ambos y ajena es 403 (guard único)', async () => {
		const auth = { 'content-type': 'application/json', cookie };
		const e = await req(`/postas/${postaId}`, {
			method: 'PATCH',
			headers: auth,
			body: JSON.stringify({ flex_price: true, disponible: false })
		});
		expect(e.status).toBe(200);
		expect((e.body as { flex_price: boolean }).flex_price).toBe(true);
		expect((e.body as { disponible: boolean }).disponible).toBe(false);
		const d = await req(`/postas/${postaId}`, { headers: { cookie } });
		expect(d.status).toBe(200);
		expect((d.body as { flex_price: boolean }).flex_price).toBe(true);
		expect((d.body as { disponible: boolean }).disponible).toBe(false);
		const ajena = await req(`/postas/${postaId}`, {
			method: 'PATCH',
			headers: { 'content-type': 'application/json', cookie: cookie2 },
			body: JSON.stringify({ flex_price: false })
		});
		expect(ajena.status).toBe(403);
	});
	gate('editar con coerce inválida es 400', async () => {
		const e = await req(`/postas/${postaId}`, {
			method: 'PATCH',
			headers: { 'content-type': 'application/json', cookie },
			body: JSON.stringify({ disponible: 'quizás' })
		});
		expect(e.status).toBe(400);
	});
});

beforeAll(() => {
	if (!HAS_DB) console.log('skip db: falta TEST_PG_DB');
});
