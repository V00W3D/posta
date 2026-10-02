// Parcelas + feed + ciudad: plot determinista (puro) y contratos con DB (skip sin TEST_PG_DB).
// TYPE: Functional — tests del modelo de parcelas (plotDe puro + endpoints con DB real).
import { describe, test, expect, beforeAll } from 'bun:test';
import { plotDe, COLUMNAS_CIUDAD } from '../src/api/modules/world/common.ts';
import { req, cookieDe as cookieOf, HAS_DB, sufijo } from './helpers.ts';

const gate = HAS_DB ? test : test.skip;
const suf = sufijo();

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

describe('parcelas + feed + ciudad (db)', () => {
	let cookie = '';
	const U = `terr_${suf}`;
	const P = 'Clave1234!';
	gate('register asigna parcela persistente (ya no plotDe por índice)', async () => {
		const r = await req('/register', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({
				username: U,
				email: `${U}@ejemplo.com`,
				password: P,
				first_name: 'Terr',
				last_names: ['Eno'],
				acepta_terminos: true,
				mayor_13: true
			})
		});
		expect(r.status).toBe(201);
		const l = await req('/login', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ identifier: U, password: P })
		});
		cookie = cookieOf(l);
		const plots = await req('/world/plots');
		expect(plots.status).toBe(200);
		const mio = (plots.body as Array<{ username: string; plot: { x: number; y: number }; n_postas: number }>).find(
			(p) => p.username === U
		);
		// MAPA-01: la parcela es persistente (tabla parcelas), no el índice en la lista.
		expect(typeof mio?.plot.x).toBe('number');
		expect(typeof mio?.plot.y).toBe('number');
		const otra = await req('/world/plots');
		const mio2 = (otra.body as typeof plots.body as Array<{ username: string; plot: { x: number; y: number } }>).find(
			(p) => p.username === U
		);
		expect(mio2?.plot).toEqual(mio?.plot);
	}, 30000);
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
