// Vistas, guardados y extras del feed (contratos con DB real, skip sin TEST_PG_DB).
// TYPE: Functional — tests de vistas/guardados/feed con endpoints reales.
import { describe, test, expect, beforeAll } from 'bun:test';
import { createApp } from '../src/config/http.ts';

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

describe('vistas + guardados + feed (db)', () => {
	let cookie = '';
	const U = `feed_${suf}`;
	const P = 'Clave1234!';
	let postaId = '';
	gate('register + publica una posta', async () => {
		const r = await req('/register', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ username: U, email: `${U}@ejemplo.com`, password: P, first_name: 'Feed', last_names: ['Extra'] })
		});
		expect(r.status).toBe(201);
		const l = await req('/login', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ identity: U, password: P })
		});
		cookie = cookieOf(l);
		expect(cookie).toBeTruthy();
		const p = await req('/postas', {
			method: 'POST',
			headers: { 'content-type': 'application/json', cookie, 'Idempotency-Key': crypto.randomUUID() },
			body: JSON.stringify({ categoria: 'propuesta', titulo: `Vista ${suf}`, zone: `Zona ${suf}` })
		});
		expect(p.status).toBe(201);
		postaId = (p.body as { id: string }).id;
		expect(postaId).toBeTruthy();
	});
	gate('detalle expone vistas y suma +1 por lectura', async () => {
		const d1 = await req(`/postas/${postaId}`);
		expect(d1.status).toBe(200);
		expect(typeof (d1.body as { vistas: number }).vistas).toBe('number');
		const d2 = await req(`/postas/${postaId}`);
		expect((d2.body as { vistas: number }).vistas).toBe((d1.body as { vistas: number }).vistas + 1);
	});
	gate('guardar idempotente 201/200, lista propia y quitar 204', async () => {
		const auth = { 'content-type': 'application/json', cookie };
		const g1 = await req(`/postas/${postaId}/guardar`, { method: 'POST', headers: auth });
		expect(g1.status).toBe(201);
		const g2 = await req(`/postas/${postaId}/guardar`, { method: 'POST', headers: auth });
		expect(g2.status).toBe(200);
		const lista = await req('/cuenta/guardados', { headers: auth });
		expect(lista.status).toBe(200);
		expect((lista.body as Array<{ id: string }>).some((i) => i.id === postaId)).toBe(true);
		const q = await req(`/postas/${postaId}/guardar`, { method: 'DELETE', headers: auth });
		expect(q.status).toBe(204);
		const q2 = await req(`/postas/${postaId}/guardar`, { method: 'DELETE', headers: auth });
		expect(q2.status).toBe(204);
	});
	gate('feed trae extras y filtra por ?zona=', async () => {
		const f = await req('/feed?limit=5&offset=0');
		expect(f.status).toBe(200);
		const items = f.body as Array<{ n_mensajes: number; ultimos_mensajes: unknown[]; n_guardados: number; vistas: number }>;
		expect(items.length).toBeGreaterThan(0);
		for (const i of items) {
			expect(typeof i.n_mensajes).toBe('number');
			expect(Array.isArray(i.ultimos_mensajes)).toBe(true);
			expect((i.ultimos_mensajes as unknown[]).length).toBeLessThanOrEqual(2);
			expect(typeof i.n_guardados).toBe('number');
			expect(typeof i.vistas).toBe('number');
		}
		const z = await req(`/feed?zona=${encodeURIComponent(`Zona ${suf}`)}`);
		expect(z.status).toBe(200);
		expect((z.body as Array<{ zone: string | null }>).every((i) => i.zone === `Zona ${suf}`)).toBe(true);
	});
	gate('guardar posta inexistente es 404', async () => {
		const auth = { 'content-type': 'application/json', cookie };
		const r = await req(`/postas/${crypto.randomUUID()}/guardar`, { method: 'POST', headers: auth });
		expect(r.status).toBe(404);
	});
});

beforeAll(() => {
	if (!HAS_DB) console.log('skip db: falta TEST_PG_DB');
});
