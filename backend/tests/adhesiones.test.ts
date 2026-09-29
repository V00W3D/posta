// Adhesiones tipificadas + campos sociales (contratos con DB real, skip sin TEST_PG_DB).
// TYPE: Functional — tests de adherir idempotente, conteos en feed y validación de tipo.
import { describe, test, expect, beforeAll } from 'bun:test';
import { req, cookieDe as cookieOf, HAS_DB, sufijo } from './helpers.ts';

const gate = HAS_DB ? test : test.skip;
const suf = sufijo();

describe('adhesiones + sociales (db)', () => {
	let cookie = '';
	let cookie2 = '';
	const U = `adh_${suf}`;
	const U2 = `adh2_${suf}`;
	const P = 'Clave1234!';
	let postaId = '';
	gate('register ×2 + publica con precio/lugar', async () => {
		for (const u of [U, U2]) {
			const r = await req('/register', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ username: u, email: `${u}@ejemplo.com`, password: P, first_name: 'Adh', last_names: ['Test'] , acepta_terminos: true, mayor_13: true})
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
		const p = await req('/postas', {
			method: 'POST',
			headers: { 'content-type': 'application/json', cookie, 'Idempotency-Key': crypto.randomUUID() },
			body: JSON.stringify({ categoria: 'propuesta', titulo: `Adh ${suf}`, zone: `Zona ${suf}`, precio: '$100', lugar: 'Plaza' })
		});
		expect(p.status).toBe(201);
		postaId = (p.body as { id: string }).id;
		expect((p.body as { precio: string }).precio).toBe('$100');
		expect((p.body as { lugar: string }).lugar).toBe('Plaza');
	});
	gate('401 sin sesión', async () => {
		const r = await req(`/postas/${postaId}/adherir`, {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ tipo: 'me_sumo' })
		});
		expect(r.status).toBe(401);
	});
	gate('tipo inválido es 400', async () => {
		const r = await req(`/postas/${postaId}/adherir`, {
			method: 'POST',
			headers: { 'content-type': 'application/json', cookie },
			body: JSON.stringify({ tipo: 'like' })
		});
		expect(r.status).toBe(400);
	});
	gate('adherir idempotente 201/200 y quitar 204', async () => {
		const auth = { 'content-type': 'application/json', cookie };
		const a1 = await req(`/postas/${postaId}/adherir`, { method: 'POST', headers: auth, body: JSON.stringify({ tipo: 'me_sumo' }) });
		expect(a1.status).toBe(201);
		const a2 = await req(`/postas/${postaId}/adherir`, { method: 'POST', headers: auth, body: JSON.stringify({ tipo: 'me_sumo' }) });
		expect(a2.status).toBe(200);
		const q = await req(`/postas/${postaId}/adherir/me_sumo`, { method: 'DELETE', headers: auth });
		expect(q.status).toBe(204);
		const q2 = await req(`/postas/${postaId}/adherir/me_sumo`, { method: 'DELETE', headers: auth });
		expect(q2.status).toBe(204);
		// re-adhiere para los conteos
		await req(`/postas/${postaId}/adherir`, { method: 'POST', headers: auth, body: JSON.stringify({ tipo: 'me_sumo' }) });
		const auth2 = { 'content-type': 'application/json', cookie: cookie2 };
		await req(`/postas/${postaId}/adherir`, { method: 'POST', headers: auth2, body: JSON.stringify({ tipo: 'me_sumo' }) });
	});
	gate('verbo fuera de categoría es 400', async () => {
		const auth = { 'content-type': 'application/json', cookie };
		const r = await req(`/postas/${postaId}/adherir`, { method: 'POST', headers: auth, body: JSON.stringify({ tipo: 'voy' }) });
		expect(r.status).toBe(400);
	});
	gate('monto solo con ofrecer y decimal positivo', async () => {
		const auth = { 'content-type': 'application/json', cookie };
		const conMonto = await req(`/postas/${postaId}/adherir`, { method: 'POST', headers: auth, body: JSON.stringify({ tipo: 'me_sumo', monto: '100' }) });
		expect(conMonto.status).toBe(400);
		const malMonto = await req(`/postas/${postaId}/adherir`, { method: 'POST', headers: auth, body: JSON.stringify({ tipo: 'difundir', monto: '12.345' }) });
		expect(malMonto.status).toBe(400);
	});
	gate('feed y detalle traen sociales', async () => {
		const auth = { cookie };
		const f = await req(`/feed?zona=${encodeURIComponent(`Zona ${suf}`)}`, { headers: auth });
		expect(f.status).toBe(200);
		const item = (f.body as Array<Record<string, unknown>>).find((i) => i['id'] === postaId) as Record<string, unknown>;
		expect(item).toBeTruthy();
		expect((item['adhesiones'] as Record<string, number>)['me_sumo']).toBe(2);
		expect(item['mis_adhesiones']).toContain('me_sumo');
		expect(typeof item['categoria_accent']).toBe('string');
		expect(typeof item['categoria_icon']).toBe('string');
		expect(item['precio']).toBe('$100');
		expect(item['lugar']).toBe('Plaza');
		expect('author_vive_en' in item).toBe(true);
		const d = await req(`/postas/${postaId}`, { headers: auth });
		expect(d.status).toBe(200);
		expect((d.body as Record<string, unknown>)['mis_adhesiones']).toContain('me_sumo');
		const sin = await req(`/postas/${postaId}`);
		expect((sin.body as Record<string, unknown>)['mis_adhesiones']).toEqual([]);
	});
	gate('adherir a inexistente es 404', async () => {
		const auth = { 'content-type': 'application/json', cookie };
		const r = await req(`/postas/${crypto.randomUUID()}/adherir`, { method: 'POST', headers: auth, body: JSON.stringify({ tipo: 'voy' }) });
		expect(r.status).toBe(404);
	});
});

beforeAll(() => {
	if (!HAS_DB) console.log('skip db: falta TEST_PG_DB');
});
