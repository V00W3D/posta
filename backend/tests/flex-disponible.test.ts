// flex_price + disponible en postas (contratos con DB real, skip sin TEST_PG_DB).
// TYPE: Functional — tests de defaults, toggle por autor, 403 ajena y coerción.
import { describe, test, expect, beforeAll } from 'bun:test';
import { req, cookieDe as cookieOf, HAS_DB, sufijo } from './helpers.ts';
import { coerceBool } from '../src/modules/postas/services/store.ts';

const gate = HAS_DB ? test : test.skip;
const suf = sufijo();


describe('coerceBool (pura, sin DB)', () => {
	test('acepta true/false, "true"/"1" y 1', () => {
		expect(coerceBool('flex_price', true)).toBe(true);
		expect(coerceBool('flex_price', false)).toBe(false);
		expect(coerceBool('flex_price', 'true')).toBe(true);
		expect(coerceBool('flex_price', '1')).toBe(true);
		expect(coerceBool('flex_price', 1)).toBe(true);
	});
	test('resto es 400', () => {
		// Falsos explícitos válidos (sirven para apagar el flag).
		for (const v of [false, 'false', '0', 0]) {
			expect(coerceBool('flex_price', v)).toBe(false);
		}
		for (const v of ['sí', 2, null, {}, []]) {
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
				body: JSON.stringify({ username: u, email: `${u}@ejemplo.com`, password: P, first_name: 'Flex', last_names: ['Test'] , acepta_terminos: true, mayor_13: true})
			});
			expect(r.status).toBe(201);
		}
		const l = await req('/login', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ identifier: U, password: P })
		});
		cookie = cookieOf(l);
		const l2 = await req('/login', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ identifier: U2, password: P })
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
