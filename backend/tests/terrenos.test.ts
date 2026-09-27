// Terrenos + feed + ciudad: plot determinista (puro) y contratos con DB (skip sin TEST_PG_DB).
// TYPE: Functional — tests del modelo de terrenos (plotDe puro + endpoints con DB real).
import { describe, test, expect, beforeAll } from 'bun:test';
import { plotDe, COLUMNAS_CIUDAD, validarTerreno } from '../src/modules/world/service.ts';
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
	test('renombre valida 3–30', () => {
		expect(validarTerreno('  Mi Terreno  ')).toBe('Mi Terreno');
		for (const malo of ['ab', 'x'.repeat(31), '   ']) {
			let code = 0;
			try {
				validarTerreno(malo);
			} catch (err) {
				code = (err as { status: number }).status;
			}
			expect(code).toBe(400);
		}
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
	return { status: res.status, body, headers: res.headers };
}

describe('terrenos + feed + ciudad (db)', () => {
	let token = '';
	const U = `terr_${suf}`;
	const P = 'Clave1234!';
	gate('register deja terreno_nombre = username', async () => {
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
		token = (l.body as { token: string }).token;
		const plots = await req('/world/plots');
		expect(plots.status).toBe(200);
		const mio = (plots.body as Array<{ username: string; terreno_nombre: string; plot: { x: number; y: number }; n_postas: number }>).find(
			(p) => p.username === U
		);
		expect(mio?.terreno_nombre).toBe(U);
		expect(mio?.plot).toEqual(plotDe((plots.body as Array<unknown>).findIndex((p) => (p as { username: string }).username === U)));
	});
	gate('renombre 200 y validación 400; sin token 401', async () => {
		const auth = { 'content-type': 'application/json', authorization: `Bearer ${token}` };
		expect((await req('/cuenta/terreno', { method: 'PATCH', headers: auth, body: JSON.stringify({ terreno_nombre: 'ab' }) })).status).toBe(400);
		expect((await req('/cuenta/terreno', { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ terreno_nombre: 'Lindo Terreno' }) })).status).toBe(401);
		const ok = await req('/cuenta/terreno', { method: 'PATCH', headers: auth, body: JSON.stringify({ terreno_nombre: 'Lindo Terreno' }) });
		expect(ok.status).toBe(200);
		expect((ok.body as { terreno_nombre: string }).terreno_nombre).toBe('Lindo Terreno');
	});
	gate('feed ordenado desc + paginado con X-Total-Count', async () => {
		const auth = { 'content-type': 'application/json', authorization: `Bearer ${token}` };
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
