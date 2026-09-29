// TYPE: Functional
// ROLE: Aceptación POST-03 (editar/borrar propios, ajena 403, sin legado posicion).
// RESPONSIBILITY: Probar editar (campos, 400 sin cambios, editada), borrar (lógica, 200 idempotente) y que /posicion ya no existe.
// MAIN OPERATION: suite POST-03 con DB real (skip sin TEST_PG_DB).
import { describe, test, expect } from 'bun:test';
import { HAS_DB, registrar, loguear, postaDe, sufijo } from './helpers.ts';

const gate = HAS_DB ? test : test.skip;

describe('POST-03 editar y borrar', () => {
	gate('edita cada campo, sin cambios 400, expone editada y updated_at', async () => {
		const u = `post03e_${sufijo()}`;
		await registrar(u);
		const c = await loguear(u);
		const id = await postaDe(c);
		const antes = (await c.llamar(`/postas/${id}`)).body as Record<string, unknown>;
		expect(antes['editada']).toBe(false);
		const cambios = {
			titulo: 'Título nuevo',
			cuerpo: 'Cuerpo nuevo',
			tag: 'aviso',
			precio: '1000',
			lugar: 'La plaza',
			flex_price: true,
			disponible: false
		};
		const r = await c.llamar(`/postas/${id}`, {
			method: 'PATCH',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify(cambios)
		});
		expect(r.status).toBe(200);
		const b = r.body as Record<string, unknown>;
		expect(b['titulo']).toBe('Título nuevo');
		expect(b['precio']).toBe('1000');
		expect(b['flex_price']).toBe(true);
		expect(b['disponible']).toBe(false);
		expect(b['editada']).toBe(true);
		expect(new Date(b['updated_at'] as string).getTime()).toBeGreaterThanOrEqual(
			new Date(antes['created_at'] as string).getTime()
		);
		const vacio = await c.llamar(`/postas/${id}`, {
			method: 'PATCH',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({})
		});
		expect(vacio.status).toBe(400);
		await c.llamar(`/postas/${id}`, { method: 'DELETE' });
	});

	gate('ajena da 403 al editar y al borrar', async () => {
		const a = `post03a_${sufijo()}`;
		const b = `post03b_${sufijo()}`;
		await registrar(a);
		await registrar(b);
		const ca = await loguear(a);
		const cb = await loguear(b);
		const id = await postaDe(ca);
		const ed = await cb.llamar(`/postas/${id}`, {
			method: 'PATCH',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ titulo: 'hack' })
		});
		expect(ed.status).toBe(403);
		const del = await cb.llamar(`/postas/${id}`, { method: 'DELETE' });
		expect(del.status).toBe(403);
		await ca.llamar(`/postas/${id}`, { method: 'DELETE' });
	});

	gate('borrar es lógico, idempotente 200 y saca de feed y guardados', async () => {
		const u = `post03d_${sufijo()}`;
		await registrar(u);
		const c = await loguear(u);
		const id = await postaDe(c, { titulo: `Borrada ${sufijo()}` });
		const g = await c.llamar(`/postas/${id}/guardar`, { method: 'POST' });
		expect([200, 201]).toContain(g.status);
		const d1 = await c.llamar(`/postas/${id}`, { method: 'DELETE' });
		expect(d1.status).toBe(200);
		const d2 = await c.llamar(`/postas/${id}`, { method: 'DELETE' });
		expect(d2.status).toBe(200);
		expect((await c.llamar(`/postas/${id}`)).status).toBe(404);
		const feed = (await c.llamar('/postas')).body as unknown[];
		expect(feed.some((p) => (p as { id: string }).id === id)).toBe(false);
		const guards = (await c.llamar('/cuenta/guardados')).body as unknown[];
		expect(guards.some((p) => (p as { id: string }).id === id)).toBe(false);
	});

	gate('PATCH /postas/:id/posicion ya no existe', async () => {
		const u = `post03p_${sufijo()}`;
		await registrar(u);
		const c = await loguear(u);
		const id = await postaDe(c);
		const r = await c.llamar(`/postas/${id}/posicion`, {
			method: 'PATCH',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ x: 1, y: 1 })
		});
		expect(r.status).toBe(404);
		await c.llamar(`/postas/${id}`, { method: 'DELETE' });
	});
});
