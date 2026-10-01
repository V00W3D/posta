// TYPE: Functional
// ROLE: Tests de aceptación POST-09 (vencimiento 30d, fija exenta, purga 90d).
// RESPONSIBILITY: Verificar los dos CA de la card contra la app real.
// MAIN OPERATION: suite contra TEST_PG_DB que vence postas y pide feed/mapa/búsqueda.

import { describe, test, expect } from 'bun:test';
import { sql } from 'drizzle-orm';
import { orm } from '../src/config/pgsql.ts';
import { postas } from '../src/schema.ts';
import { HAS_DB, loguear, postaDe, registrar, req, sufijo } from './helpers.ts';
import { purgarPostasVencidas } from '../src/modules/jobs/tareas.ts';

const db = HAS_DB ? describe : describe.skip;

function idsDeFeed(b: unknown): string[] {
	const l = (b as { items?: Array<{ id: string }>; data?: Array<{ id: string }> }) ?? {};
	const arr = l.items ?? l.data ?? (Array.isArray(b) ? b : []);
	return (arr as Array<{ id: string }>).map((p) => p.id);
}

db('POST-09 vencimiento', () => {
	test('CA-POST-09-01: vencida no aparece en feed, mapa ni búsqueda; purga solo tras 90d', async () => {
		const s = sufijo();
		const u = await registrar(`p09a${s}`);
		const c = await loguear(u.username);
		const titulo = `Vencida ${s}`;
		const id = await postaDe(c, { titulo });
		// Vencida hace 1h: sale de feed y búsqueda aunque la purga aún no la toque.
		await orm().execute(sql`UPDATE postas SET expires_at = now() - INTERVAL '1 hour' WHERE id = ${id}::uuid`);
		const feed = await req('/feed?limit=50');
		expect(feed.status).toBe(200);
		expect(idsDeFeed(feed.body)).not.toContain(id);
		const det = await req(`/postas/${id}`);
		expect(det.status).toBe(404);
		const bus = await req(`/mapa/buscar?q=${encodeURIComponent(titulo)}`);
		expect(bus.status).toBe(200);
		expect(JSON.stringify(bus.body)).not.toContain(id);
		// Mapa: la parcela del autor cuenta 0 vigentes.
		const fb = await orm().execute(sql`SELECT x, y FROM parcelas WHERE ocupante_id = ${c.user_id}::uuid`);
		const p = (fb as unknown as Array<{ x: number; y: number }>)[0]!;
		const mapa = await req(`/world/plots?x0=${p.x}&y0=${p.y}&x1=${p.x}&y1=${p.y}`);
		expect(mapa.status).toBe(200);
		expect((mapa.body as Array<{ n_postas: number }>)[0]!.n_postas).toBe(0);
		// Purga: vencida reciente (<90d) se conserva; vencida hace 91d se marca deleted.
		const id2 = await postaDe(c, { titulo: `Vieja ${s}` });
		await orm().execute(sql`UPDATE postas SET expires_at = now() - INTERVAL '91 days' WHERE id = ${id2}::uuid`);
		const n = await purgarPostasVencidas();
		expect(n).toBeGreaterThanOrEqual(1);
		const filas = await orm().select().from(postas);
		expect(filas.find((r) => r.id === id)?.deleted).toBe(false);
		expect(filas.find((r) => r.id === id2)?.deleted).toBe(true);
	});

	test('CA-POST-09-02: fija sigue visible pasados 30 días y la purga no la toca', async () => {
		const s = sufijo();
		const u = await registrar(`p09b${s}`);
		const c = await loguear(u.username);
		const titulo = `Fija ${s}`;
		const id = await postaDe(c, { titulo, extra: { regla_resolucion: 'fija' } });
		// Simula 31 días de creada sin vencimiento.
		await orm().execute(sql`UPDATE postas SET created_at = now() - INTERVAL '31 days' WHERE id = ${id}::uuid`);
		const fila = (await orm().select().from(postas)).find((r) => r.id === id)!;
		expect(fila.expiresAt).toBeNull();
		const feed = await req('/feed?limit=50');
		expect(feed.status).toBe(200);
		const det = await req(`/postas/${id}`);
		expect(det.status).toBe(200);
		const bus = await req(`/mapa/buscar?q=${encodeURIComponent(titulo)}`);
		expect(JSON.stringify(bus.body)).toContain(id);
		await purgarPostasVencidas();
		const tras = (await orm().select().from(postas)).find((r) => r.id === id)!;
		expect(tras.deleted).toBe(false);
	});
});
