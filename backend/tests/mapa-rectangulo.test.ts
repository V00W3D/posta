// TYPE: Functional
// ROLE: Tests de aceptación MAPA-02 (rectángulo visible + resumen + vigencia).
// RESPONSIBILITY: Verificar el rectángulo, el área máxima, el resumen y el conteo vigente.
// MAIN OPERATION: suite contra TEST_PG_DB que crea usuarios/postas y pide /world/plots.

import { describe, test, expect, beforeAll } from 'bun:test';
import { orm } from '../src/config/pgsql.ts';
import { parcelas } from '../src/schema.ts';
import { eq, sql } from 'drizzle-orm';
import { req, registrar, loguear, postaDe, HAS_DB, sufijo, _resetRateLimits } from './helpers.ts';

const gate = HAS_DB ? test : test.skip;
const suf = sufijo();

describe('MAPA-02 rectángulo (db)', () => {
	gate('rectángulo devuelve solo la zona + resumen + 400 por área', async () => {
		_resetRateLimits();
		const a = `recta_${suf}`;
		const b = `rectb_${suf}`;
		await registrar(a);
		await registrar(b);
		const ca = await loguear(a);
		const cb = await loguear(b);
		await postaDe(ca, { titulo: `Vigente ${suf}` });
		// Parcela propia para ubicar el rectángulo.
		const filas = await orm()
			.select({ ocupanteId: parcelas.ocupanteId, x: parcelas.x, y: parcelas.y })
			.from(parcelas)
			.where(eq(parcelas.estado, 'ocupada'));
		const mia = filas.find((f) => f.ocupanteId === ca.user_id)!;
		expect(mia).toBeDefined();
		const q = `x0=${mia.x}&y0=${mia.y}&x1=${mia.x}&y1=${mia.y}`;
		const r = await req(`/world/plots?${q}`);
		expect(r.status).toBe(200);
		const lista = r.body as Array<{ username: string; plot: { x: number; y: number }; n_postas: number; atributos: unknown[]; tipo_cuenta: string }>;
		expect(lista.length).toBe(1);
		expect(lista[0]!.username).toBe(a);
		expect(lista[0]!.n_postas).toBe(1);
		expect(typeof lista[0]!.tipo_cuenta).toBe('string');
		// Rectángulo vacío: 200 con lista vacía.
		const vacio = await req('/world/plots?x0=-1000&y0=-1000&x1=-999&y1=-999');
		expect(vacio.status).toBe(200);
		expect(vacio.body).toEqual([]);
		// Incompleto: 400 con campo. Demasiado grande: 400.
		const inc = await req('/world/plots?x0=0&y0=0');
		expect(inc.status).toBe(400);
		const grande = await req('/world/plots?x0=0&y0=0&x1=100&y1=100');
		expect(grande.status).toBe(400);
		// Basura no numérica: 400.
		const basura = await req('/world/plots?x0=abc&y0=0&x1=1&y1=1');
		expect(basura.status).toBe(400);
		// Sin query = compatibilidad: 200 con todos (incluye a y b).
		const todo = await req('/world/plots');
		expect(todo.status).toBe(200);
		const nombres = (todo.body as Array<{ username: string }>).map((p) => p.username);
		expect(nombres).toContain(a);
		expect(nombres).toContain(b);
		// Resumen: totales y extensión coherentes.
		const res = await req('/world/plots/resumen');
		expect(res.status).toBe(200);
		const s = res.body as { total_parcelas: number; x_min: number; x_max: number; celdas_libres: number };
		expect(s.total_parcelas).toBeGreaterThanOrEqual(2);
		expect(s.celdas_libres).toBeGreaterThanOrEqual(0);
		// Ocultos no viajan: atributo visible=false del dueño no aparece.
		await ca.llamar('/cuenta/atributos', {
			method: 'PUT',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ atributos: [{ clave: 'secreto', valor: 'x', visible: false }] })
		});
		const r2 = await req(`/world/plots?${q}`);
		expect((r2.body as Array<{ atributos: unknown[] }>)[0]!.atributos).toEqual([]);
		// Vencida no cuenta en n_postas (vigencia: no borrada, no resuelta, no vencida).
		const pid = await postaDe(cb, { titulo: `Otra ${suf}` });
		await orm().execute(sql`UPDATE postas SET expires_at = now() - INTERVAL '1 hour' WHERE id = ${pid}::uuid`);
		const fb = await orm().execute(sql`SELECT x, y FROM parcelas WHERE ocupante_id = ${cb.user_id}::uuid`);
		const pb = (fb as unknown as Array<{ x: number; y: number }>)[0]!;
		const rb = await req(`/world/plots?x0=${pb.x}&y0=${pb.y}&x1=${pb.x}&y1=${pb.y}`);
		expect((rb.body as Array<{ n_postas: number }>)[0]!.n_postas).toBe(0);
	}, 30000);
});

beforeAll(() => {
	if (!HAS_DB) console.log('skip db: falta TEST_PG_DB');
});
