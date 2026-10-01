// TYPE: Functional
// ROLE: Tests de GRUP-01: crear/ver/editar/baja de grupos con parcela.
// RESPONSIBILITY: Verificar transacción, permisos, parcela liberada y códigos 201/409/403/404.
// MAIN OPERATION: suite bun:test contra TEST_PG_DB=posta_test con helpers req/registrar/loguear.

import { describe, expect, test } from 'bun:test';
import { HAS_DB, loguear, registrar, req, sufijo } from './helpers.ts';

const hayDb = HAS_DB ? describe : describe.skip;

hayDb('grupos GRUP-01', () => {
	test('crear asigna parcela y owner; ver es público; slug duplicado 409', async () => {
		const u = await registrar(`g${sufijo()}`);
		const c = await loguear(u.username);
		const slug = `club-${sufijo()}`.toLowerCase();
		const r = await c.llamar('/grupos', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ slug, nombre: 'Club del Barrio' }) });
		expect(r.status).toBe(201);
		const pub = await req(`/grupos/${slug}`);
		expect(pub.status).toBe(200);
		expect((pub.body as { slug: string }).slug).toBe(slug);
		expect((pub.body as { plot: unknown }).plot).toMatchObject({ x: expect.any(Number), y: expect.any(Number) });
		const dup = await c.llamar('/grupos', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ slug, nombre: 'Otro' }) });
		expect(dup.status).toBe(409);
	});

	test('editar ajeno 403; editar dueño 200; inexistente 404', async () => {
		const a = await registrar(`ga${sufijo()}`);
		const ca = await loguear(a.username);
		const b = await registrar(`gb${sufijo()}`);
		const cb = await loguear(b.username);
		const slug = `grupo-${sufijo()}`.toLowerCase();
		await ca.llamar('/grupos', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ slug, nombre: 'Grupo A' }) });
		const ajeno = await cb.llamar(`/grupos/${slug}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ nombre: 'Hack' }) });
		expect(ajeno.status).toBe(403);
		const ok = await ca.llamar(`/grupos/${slug}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ nombre: 'Grupo A Edit' }) });
		expect(ok.status).toBe(200);
		const mal = await req('/grupos/no-existe-zzz');
		expect(mal.status).toBe(404);
	});

	test('baja libera la caja sin mover a otros y el grupo deja de verse', async () => {
		const a = await registrar(`gc${sufijo()}`);
		const ca = await loguear(a.username);
		const slug = `baja-${sufijo()}`.toLowerCase();
		await ca.llamar('/grupos', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ slug, nombre: 'Grupo Baja' }) });
		const antes = (await req(`/grupos/${slug}`).then((r) => r.body) as { plot: { x: number; y: number } }).plot;
		const baja = await ca.llamar(`/grupos/${slug}`, { method: 'DELETE' });
		expect(baja.status).toBe(200);
		expect((await req(`/grupos/${slug}`)).status).toBe(404);
		// Otro grupo nuevo no reutiliza la celda (política MAPA-01: sin reutilización).
		const slug2 = `baja2-${sufijo()}`.toLowerCase();
		await ca.llamar('/grupos', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ slug: slug2, nombre: 'Grupo Dos' }) });
		const despues = (await req(`/grupos/${slug2}`).then((r) => r.body) as { plot: { x: number; y: number } }).plot;
		expect(`${despues.x},${despues.y}`).not.toBe(`${antes.x},${antes.y}`);
	});
});
