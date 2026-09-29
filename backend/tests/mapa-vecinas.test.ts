// TYPE: Functional
// ROLE: Tests de aceptación MAPA-07 (vecinas + sugerencias).
// RESPONSIBILITY: Verificar las 8 celdas vecinas y que las sugerencias excluyan bloqueados/fuera-búsqueda.
// MAIN OPERATION: suite contra TEST_PG_DB que crea usuarios con vive_en y pide vecinas/sugerencias.

import { describe, test, expect, beforeAll } from 'bun:test';
import { orm } from '../src/config/pgsql.ts';
import { parcelas } from '../src/schema.ts';
import { eq } from 'drizzle-orm';
import { req, registrar, loguear, HAS_DB, sufijo, _resetRateLimits } from './helpers.ts';

const gate = HAS_DB ? test : test.skip;
const suf = sufijo();

describe('MAPA-07 vecinas y sugerencias (db)', () => {
	gate('vecinas: 8 celdas como máximo, sin la central; sugerencias excluyen bloqueados', async () => {
		_resetRateLimits();
		const a = `veca_${suf}`;
		const b = `vecb_${suf}`;
		await registrar(a);
		await registrar(b);
		const ca = await loguear(a);
		const cb = await loguear(b);
		for (const [c, v] of [[ca, `Rosario ${suf}`], [cb, `Rosario ${suf}`]] as const) {
			await c.llamar('/cuenta/atributos', {
				method: 'PUT',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ atributos: [{ clave: 'vive_en', valor: v, visible: true }] })
			});
		}
		const filas = await orm()
			.select({ ocupanteId: parcelas.ocupanteId, x: parcelas.x, y: parcelas.y })
			.from(parcelas)
			.where(eq(parcelas.estado, 'ocupada'));
		const mia = filas.find((f) => f.ocupanteId === ca.user_id)!;
		expect(mia).toBeDefined();
		// Vecinas: sin x/y → 400; con x/y → 200, como mucho 8, sin la central.
		const mala = await req('/world/plots/vecinas');
		expect(mala.status).toBe(400);
		const r = await req(`/world/plots/vecinas?x=${mia.x}&y=${mia.y}`);
		expect(r.status).toBe(200);
		const lista = r.body as Array<{ username: string; plot: { x: number; y: number } }>;
		expect(lista.length).toBeLessThanOrEqual(8);
		expect(lista.some((p) => p.plot.x === mia.x && p.plot.y === mia.y)).toBe(false);
		for (const p of lista) {
			expect(Math.abs(p.plot.x - mia.x)).toBeLessThanOrEqual(1);
			expect(Math.abs(p.plot.y - mia.y)).toBeLessThanOrEqual(1);
		}
		// Sugerencias sin sesión → [].
		const sin = await req('/mapa/sugerencias');
		expect(sin.status).toBe(200);
		expect(sin.body).toEqual([]);
		// Sugerencias con sesión → incluye a b por misma vive_en.
		const sug = await ca.llamar('/mapa/sugerencias');
		expect(sug.status).toBe(200);
		const nombres = (sug.body as Array<{ username: string }>).map((p) => p.username);
		expect(nombres).toContain(b);
		expect(nombres).not.toContain(a);
		// Bloqueado → deja de sugerirse.
		await ca.llamar(`/usuarios/${b}/bloquear`, { method: 'POST' });
		const sug2 = await ca.llamar('/mapa/sugerencias');
		const nombres2 = (sug2.body as Array<{ username: string }>).map((p) => p.username);
		expect(nombres2).not.toContain(b);
	});
});

beforeAll(() => {
	if (!HAS_DB) console.log('skip db: falta TEST_PG_DB');
});
