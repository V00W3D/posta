// TYPE: Functional
// ROLE: Tests de GRUP-06: matriz de permisos de roles dentro del grupo.
// RESPONSIBILITY: Verificar CA-GRUP-06-01 (matriz por rol, fundador no degradable, 403).
// MAIN OPERATION: suite bun:test contra TEST_PG_DB=posta_test con helpers req/registrar/loguear.

import { describe, expect, test } from 'bun:test';
import { HAS_DB, loguear, registrar, req, sufijo } from './helpers.ts';

const hayDb = HAS_DB ? describe : describe.skip;

// Nota de auditoría GRUP-06: la card dice `PATCH /grupos/:slug/miembros/:id` con
// roles fundador/admin/moderador/miembro. El código usa `:username` (no `:id`) y
// roles owner/admin/miembro (fundador=owner; sin moderador). No hay alias `:id`
// posible (chocaría con `:username` en la misma posición). Los nombres de la
// card se mapean: fundador→owner. `moderador` y `fundador` como valores dan 400.
hayDb('grupos GRUP-06 roles', () => {
	test('CA-GRUP-06-01 matriz de permisos por rol', async () => {
		const s = sufijo();
		const dueno = await registrar(`g6d${s}`);
		const miem = await registrar(`g6m${s}`);
		const ajeno = await registrar(`g6a${s}`);
		const slug = `g6g-${s}`.toLowerCase();
		const cd = await loguear(dueno.username);
		const g = await cd.llamar('/grupos', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ slug, nombre: `G6 ${s}` }) });
		expect(g.status).toBe(201);

		// entra como miembro activo (grupo público)
		const cm = await loguear(miem.username);
		const une = await cm.llamar(`/grupos/${slug}/miembros`, { method: 'POST' });
		expect([200, 201]).toContain(une.status);

		const patch = (uname: string, rol: string) =>
			cd.llamar(`/grupos/${slug}/miembros/${uname}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ rol }) });

		// owner promueve miembro→admin: 200
		expect((await patch(miem.username, 'admin')).status).toBe(200);

		// admin (ahora gestor) degrada admin→miembro: 200
		const ca = await loguear(miem.username);
		const degrada = await ca.llamar(`/grupos/${slug}/miembros/${miem.username}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ rol: 'miembro' }) });
		expect(degrada.status).toBe(200);

		// miembro sin permiso: 403
		const sin = await cm.llamar(`/grupos/${slug}/miembros/${dueno.username}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ rol: 'miembro' }) });
		expect(sin.status).toBe(403);

		// sin sesión: 401
		const anon = await req(`/grupos/${slug}/miembros/${miem.username}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ rol: 'admin' }) });
		expect(anon.status).toBe(401);

		// no-owner otorga owner: 403 (promover a admin primero para que tenga permiso)
		expect((await patch(miem.username, 'admin')).status).toBe(200);
		const daOwner = await ca.llamar(`/grupos/${slug}/miembros/${ajeno.username}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ rol: 'owner' }) });
		expect(daOwner.status).toBe(403);

		// degradar al único fundador: 409 y sigue siendo owner
		const degFund = await patch(dueno.username, 'miembro');
		expect(degFund.status).toBe(409);
		const mem = await cd.llamar(`/grupos/${slug}/membresia`);
		expect(mem.status).toBe(200);
		expect((mem.body as { membresia: { rol: string } }).membresia.rol).toBe('owner');

		// nombres de la card que el código no usa: 400
		expect((await patch(miem.username, 'moderador')).status).toBe(400);
		expect((await patch(miem.username, 'fundador')).status).toBe(400);
	});
});
