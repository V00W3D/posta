// MAPA-01: parcelas persistentes (concurrencia, baja no mueve, backfill idempotente).
// TYPE: Functional — tests de aceptación de parcelas contra DB real (skip sin TEST_PG_DB).
import { describe, test, expect, beforeAll } from 'bun:test';
import { eq, sql } from 'drizzle-orm';
import { orm } from '../src/config/pgsql.ts';
import { parcelas, users } from '../src/schema.ts';
import { liberarParcela } from '../src/api/modules/world/common.ts';
import { req, HAS_DB, sufijo, _resetRateLimits } from './helpers.ts';

const gate = HAS_DB ? test : test.skip;
const suf = sufijo();

interface Plot {
	username: string;
	plot: { x: number; y: number };
}

async function plots(): Promise<Plot[]> {
	const r = await req('/world/plots');
	if (r.status !== 200) throw new Error(`plots → ${r.status}`);
	return r.body as Plot[];
}

async function alta(u: string): Promise<string> {
	_resetRateLimits();
	const r = await req('/register', {
		method: 'POST',
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify({
			username: u,
			email: `${u}@ejemplo.com`,
			password: 'Clave1234!',
			first_name: 'Parc',
			last_names: ['Ela'],
			acepta_terminos: true,
			mayor_13: true
		})
	});
	if (r.status !== 201) throw new Error(`alta ${u} → ${r.status}: ${JSON.stringify(r.body)}`);
	return (r.body as { user_id: string }).user_id;
}

describe('MAPA-01 parcelas', () => {
	gate('dos altas concurrentes reciben celdas distintas', async () => {
		const a = `pk1_${suf}`;
		const b = `pk2_${suf}`;
		const [ida, idb] = await Promise.all([alta(a), alta(b)]);
		expect(ida).not.toBe(idb);
		const ps = await plots();
		const pa = ps.find((p) => p.username === a);
		const pb = ps.find((p) => p.username === b);
		expect(pa).toBeDefined();
		expect(pb).toBeDefined();
		expect(`${pa!.plot.x},${pa!.plot.y}`).not.toBe(`${pb!.plot.x},${pb!.plot.y}`);
	}, 30000);

	gate('la baja no cambia la parcela de nadie más', async () => {
		const v = `pv_${suf}`;
		const w = `pw_${suf}`;
		await alta(v);
		await alta(w);
		const antes = await plots();
		const plotW = antes.find((p) => p.username === w)?.plot;
		// Baja como haría darDeBaja (sin admin a mano): borrado + parcela reservada.
		const db = orm();
		await db.transaction(async (t) => {
			await t.update(users).set({ deleted: true }).where(eq(users.username, v));
			const filas = await t.select({ id: users.id }).from(users).where(eq(users.username, v)).limit(1);
			await liberarParcela(t, filas[0]!.id);
		});
		const despues = await plots();
		expect(despues.find((p) => p.username === v)).toBeUndefined();
		expect(despues.find((p) => p.username === w)?.plot).toEqual(plotW);
		const lib = await db.select().from(parcelas).where(eq(parcelas.estado, 'reservada'));
		expect(lib.length).toBeGreaterThanOrEqual(1);
	}, 30000);

	gate('el backfill es idempotente y conserva los plots actuales', async () => {
		const antes = await plots();
		const rebackfill = () =>
			orm().execute(sql`INSERT INTO parcelas (x, y, ocupante_tipo, ocupante_id, estado) SELECT (rn % 32), ((rn / 32)::int), 'usuario', id, 'ocupada' FROM (SELECT id, (ROW_NUMBER() OVER (ORDER BY created_at ASC, username ASC) - 1) AS rn FROM users WHERE deleted = false) s WHERE NOT EXISTS (SELECT 1 FROM parcelas p WHERE p.ocupante_tipo = 'usuario' AND p.ocupante_id = s.id) ON CONFLICT (x, y) DO NOTHING`);
		await rebackfill();
		const una = await plots();
		await rebackfill();
		const dos = await plots();
		// Idempotente: dos corridas seguidas no cambian nada.
		expect(dos).toEqual(una);
		// Conserva: ningún plot existente se movió (solo puede sumar rezagados sin parcela).
		const coords = new Map(una.map((p) => [p.username, `${p.plot.x},${p.plot.y}`]));
		for (const p of antes) expect(coords.get(p.username)).toBe(`${p.plot.x},${p.plot.y}`);
	}, 30000);
});

beforeAll(() => {
	if (!HAS_DB) console.log('skip db: falta TEST_PG_DB');
});
