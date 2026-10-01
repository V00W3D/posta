// TYPE: Functional
// ROLE: Tests de aceptación MAPA-12 (vecinas de una parcela).
// RESPONSIBILITY: Verificar bordes y celdas libres en GET /world/plots/vecinas.
// MAIN OPERATION: suite contra TEST_PG_DB que pide vecinas en una esquina lejana y junto a la propia parcela.
import { describe, test, expect, beforeAll } from 'bun:test';
import { orm } from '../src/config/pgsql.ts';
import { parcelas } from '../src/schema.ts';
import { eq } from 'drizzle-orm';
import { req, registrar, HAS_DB, sufijo, _resetRateLimits } from './helpers.ts';

const gate = HAS_DB ? test : test.skip;
const suf = sufijo();

describe('MAPA-12 vecinas de una parcela (db)', () => {
	gate('CA-MAPA-12-01 respeta bordes y celdas libres', async () => {
		_resetRateLimits();
		const u = `m12_${suf}`;
		const reg = await registrar(u);
		const filas = await orm()
			.select({ ocupanteId: parcelas.ocupanteId, x: parcelas.x, y: parcelas.y })
			.from(parcelas)
			.where(eq(parcelas.estado, 'ocupada'));
		const mia = filas.find((f) => f.ocupanteId === reg.user_id)!;
		expect(mia).toBeDefined();
		// Celdas libres: una esquina muy lejana no tiene ocupantes alrededor.
		const lejos = await req('/world/plots/vecinas?x=-1000&y=-1000');
		expect(lejos.status).toBe(200);
		expect(lejos.body).toEqual([]);
		// Bordes: junto a la propia parcela solo vienen ocupadas adyacentes, sin la central.
		const r = await req(`/world/plots/vecinas?x=${mia.x}&y=${mia.y}`);
		expect(r.status).toBe(200);
		const lista = r.body as Array<{ plot: { x: number; y: number } }>;
		expect(lista.length).toBeLessThanOrEqual(8);
		expect(lista.some((p) => p.plot.x === mia.x && p.plot.y === mia.y)).toBe(false);
		for (const p of lista) {
			expect(Math.abs(p.plot.x - mia.x)).toBeLessThanOrEqual(1);
			expect(Math.abs(p.plot.y - mia.y)).toBeLessThanOrEqual(1);
		}
		// Sin x/y → 400 con el campo.
		const mala = await req('/world/plots/vecinas');
		expect(mala.status).toBe(400);
	});
});

beforeAll(() => {
	if (!HAS_DB) console.log('skip db: falta TEST_PG_DB');
});
