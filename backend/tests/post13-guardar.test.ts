// TYPE: Functional
// ROLE: Suite CA de POST-13 (guardar y quitar una posta).
// RESPONSIBILITY: Verificar idempotencia, 404 sin oráculo, sin aviso y conteo solo autor.
// MAIN OPERATION: CA-POST-13-01 cubre guardar×2, quitar×2, feed y notificaciones.
import { describe, test, expect } from 'bun:test';
import { sql } from 'drizzle-orm';
import { orm } from '../src/config/pgsql.ts';
import { notificaciones } from '../src/schema.ts';
import { HAS_DB, sufijo, registrar, loguear, postaDe } from './helpers.ts';

const gate = HAS_DB ? test : test.skip;
const suf = sufijo();

// CA-POST-13-01: idempotencia y conteo visible solo al autor (CU-POST-13-01).
gate('CA-POST-13-01 · guardar idempotente, 404 no visible, sin aviso, conteo solo autor', async () => {
	const A = `p13a_${suf}`;
	const B = `p13b_${suf}`;
	await registrar(A);
	await registrar(B);
	const a = await loguear(A);
	const b = await loguear(B);
	const postaId = await postaDe(a, { titulo: `P13 ${suf}` });

	// Idempotencia: 201 nuevo, 200 ya guardada.
	const g1 = await b.llamar(`/postas/${postaId}/guardar`, { method: 'POST' });
	expect(g1.status).toBe(201);
	const g2 = await b.llamar(`/postas/${postaId}/guardar`, { method: 'POST' });
	expect(g2.status).toBe(200);
	expect(g2.body).toEqual({ guardada: true });

	// Quitar idempotente: 204 siempre.
	expect((await b.llamar(`/postas/${postaId}/guardar`, { method: 'DELETE' })).status).toBe(204);
	expect((await b.llamar(`/postas/${postaId}/guardar`, { method: 'DELETE' })).status).toBe(204);

	// Re-guardar para el conteo; figura en mis guardados.
	expect((await b.llamar(`/postas/${postaId}/guardar`, { method: 'POST' })).status).toBe(201);
	const mios = await b.llamar('/cuenta/guardados?limit=50');
	expect(mios.status).toBe(200);
	expect((mios.body as unknown[]).map((p) => (p as { id: string }).id)).toContain(postaId);

	// Conteo solo autor: el autor ve n_guardados=1, el resto 0.
	const feedA = await a.llamar('/feed?limit=50');
	const itemA = (feedA.body as Array<Record<string, unknown>>).find((p) => p.id === postaId);
	expect(Number(itemA?.n_guardados)).toBe(1);
	const feedB = await b.llamar('/feed?limit=50');
	const itemB = (feedB.body as Array<Record<string, unknown>>).find((p) => p.id === postaId);
	expect(Number(itemB?.n_guardados)).toBe(0);

	// Sin aviso: guardar no crea notificación al autor.
	const avisos = await orm()
		.select({ id: notificaciones.id })
		.from(notificaciones)
		.where(sql`${notificaciones.objetoId} = ${postaId}`);
	expect(avisos).toHaveLength(0);

	// No visible: solo_yo del autor → tercero recibe el mismo 404 que inexistente.
	const privada = await postaDe(a, { titulo: `P13 priv ${suf}`, extra: { visibilidad: 'solo_yo' } });
	const nb = await b.llamar(`/postas/${privada}/guardar`, { method: 'POST' });
	const fantasma = await b.llamar('/postas/00000000-0000-0000-0000-000000000000/guardar', { method: 'POST' });
	expect(nb.status).toBe(404);
	expect(fantasma.status).toBe(404);
	const sinId = (b: unknown) => ({ ...(b as Record<string, unknown>), error: { ...((b as Record<string, { request_id?: string }>).error as object), request_id: 'X' } });
	expect(sinId(nb.body)).toEqual(sinId(fantasma.body));
	// El autor sí puede guardar la suya privada.
	expect((await a.llamar(`/postas/${privada}/guardar`, { method: 'POST' })).status).toBe(201);
});
