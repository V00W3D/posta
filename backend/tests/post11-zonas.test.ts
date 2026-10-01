// TYPE: Functional
// ROLE: Suite de aceptación POST-11 (zonas y verificación de un punto).
// RESPONSIBILITY: Verificar dentro/fuera/borde y polígono malformado sin excepción.
// MAIN OPERATION: suite bun:test contra TEST_PG_DB=posta_test con helpers req.

import { describe, expect, test } from 'bun:test';
import { isNotNull, sql } from 'drizzle-orm';
import { orm } from '../src/config/pgsql.ts';
import { zones } from '../src/schema.ts';
import { contiene } from '../src/modules/postas/services/zona.ts';
import { HAS_DB, req, _resetRateLimits } from './helpers.ts';

const gate = HAS_DB ? test : test.skip;

describe('POST-11 zonas y verificación de un punto', () => {
	gate('CA-POST-11-01 · dentro, fuera, borde y malformado sin excepción', async () => {
		_resetRateLimits();
		// GET /zonas: catálogo con SMT.
		const zs = await req('/zonas');
		expect(zs.status).toBe(200);
		expect(Array.isArray(zs.body)).toBe(true);
		expect((zs.body as Array<{ code: string }>).some((z: { code: string }) => z.code === 'SMT')).toBe(true);

		// Punto dentro: primer vértice del polígono SMT desplazado al interior
		// (se busca un punto que contiene() confirme, sin suponer el centroide).
		const bounds = await orm()
			.select({ boundary: zones.boundary })
			.from(zones)
			.where(isNotNull(zones.boundary));
		expect(bounds.length).toBeGreaterThan(0);
		const poly = bounds[0].boundary as unknown as Array<[number, number]>;
		const lats = poly.map((p) => p[0]);
		const lngs = poly.map((p) => p[1]);
		const minLa = Math.min(...lats);
		const maxLa = Math.max(...lats);
		const minLn = Math.min(...lngs);
		const maxLn = Math.max(...lngs);
		let dentro: [number, number] | null = null;
		for (let i = 1; i < 20 && !dentro; i++) {
			for (let j = 1; j < 20 && !dentro; j++) {
				const c: [number, number] = [minLa + ((maxLa - minLa) * i) / 20, minLn + ((maxLn - minLn) * j) / 20];
				if (contiene(poly, c[0], c[1])) dentro = c;
			}
		}
		expect(dentro).not.toBeNull();
		const rDentro = await req(`/zona/verificar?lat=${dentro![0]}&lng=${dentro![1]}`);
		expect(rDentro.status).toBe(200);
		expect(rDentro.body).toMatchObject({ dentro: true, code: 'SMT' });

		// Fuera de toda zona: dentro false sin error.
		const rFuera = await req('/zona/verificar?lat=0&lng=0');
		expect(rFuera.status).toBe(200);
		expect(rFuera.body).toMatchObject({ dentro: false, zona: null, code: null, country: null });

		// Borde: vértice exacto no lanza excepción (puro y HTTP).
		const [bla, bln] = poly[0];
		expect(() => contiene(poly, bla, bln)).not.toThrow();
		const rBorde = await req(`/zona/verificar?lat=${bla}&lng=${bln}`);
		expect(rBorde.status).toBe(200);
		expect(typeof (rBorde.body as { dentro: unknown }).dentro).toBe('boolean');

		// Polígono malformado: contiene puro devuelve false sin excepción.
		expect(contiene('no-es-array' as never, -26.8, -65.2)).toBe(false);
		expect(contiene([[1, 2]] as never, -26.8, -65.2)).toBe(false);
		expect(contiene(null, -26.8, -65.2)).toBe(false);

		// Query malformada: 400 con campo, sin excepción (no 500).
		for (const q of ['/zona/verificar?lat=abc&lng=-65.2', '/zona/verificar?lat=999&lng=-65.2', '/zona/verificar?lat=-26.8']) {
			const r = await req(q);
			expect(r.status).toBe(400);
			expect(r.status).not.toBe(500);
		}
	});
});
