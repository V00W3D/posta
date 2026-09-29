// Parcelas + feed + ciudad: plot determinista (puro) y contratos con DB (skip sin TEST_PG_DB).
// TYPE: Functional — tests del modelo de parcelas (plotDe puro + endpoints con DB real).
import { describe, test, expect, beforeAll } from 'bun:test';
import { plotDe, COLUMNAS_CIUDAD } from '../src/modules/world/service.ts';
import { createApp } from '../src/config/http.ts';

describe('plotDe (puro)', () => {
	test('primeros slots en fila 0', () => {
		expect(plotDe(0)).toEqual({ x: 0, y: 0 });
		expect(plotDe(1)).toEqual({ x: 1, y: 0 });
		expect(plotDe(COLUMNAS_CIUDAD)).toEqual({ x: 0, y: 1 });
	});
	test('sin colisiones en 2000 slots', () => {
		const vistos = new Set<string>();
		for (let i = 0; i < 2000; i++) {
			const p = plotDe(i);
			vistos.add(`${p.x},${p.y}`);
		}
		expect(vistos.size).toBe(2000);
	});
});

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

describe('parcelas + feed + ciudad (db)', () => {
	let cookie = '';
	const U = `terr_${suf}`;
	const P = 'Clave1234!';
	gate('register deja la parcela sin nombre (solo username)', async () => {
		const r = await req('/register', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({
				username: U,
				email: `${U}@ejemplo.com`,
				password: P,
				first_name: 'Terr',
				last_names: ['Eno']
			})
		});
		expect(r.status).toBe(201);
		const l = await req('/login', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ identity: U, password: P })
		});
		cookie = cookieOf(l);
		const plots = await req('/world/plots');
		expect(plots.status).toBe(200);
		const mio = (plots.body as Array<{ username: string; plot: { x: number; y: number }; n_postas: number }>).find(
			(p) => p.username === U
		);
		expect(mio?.plot).toEqual(plotDe((plots.body as Array<unknown>).findIndex((p) => (p as { username: string }).username === U)));
	});
	gate('PATCH /cuenta/terreno ya no existe (404)', async () => {
		const r404 = await req('/cuenta/terreno', { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ terreno_nombre: 'X' }) });
		expect(r404.status).toBe(404);
	});
	gate('feed ordenado desc + paginado con X-Total-Count', async () => {
		const auth = { 'content-type': 'application/json', cookie };
		for (const t of ['Feed uno', 'Feed dos', 'Feed tres']) {
			await req('/postas', { method: 'POST', headers: { ...auth, 'Idempotency-Key': crypto.randomUUID() }, body: JSON.stringify({ categoria: 'propuesta', titulo: t }) });
		}
		const f = await req('/feed?limit=2&offset=0');
		expect(f.status).toBe(200);
		expect(f.headers.get('x-total-count')).not.toBeNull();
		const items = f.body as Array<{ created_at: string; resolved: boolean }>;
		expect(items.length).toBe(2);
		expect(items.every((i) => typeof i.created_at === 'string' && 'resolved' in i)).toBe(true);
		expect(new Date(items[0]!.created_at).getTime()).toBeGreaterThanOrEqual(new Date(items[1]!.created_at).getTime());
		const f2 = await req('/feed?limit=2&offset=2');
		expect((f2.body as Array<unknown>).length).toBeGreaterThanOrEqual(1);
	});
});

beforeAll(() => {
	if (!HAS_DB) console.log('skip db: falta TEST_PG_DB');
});
