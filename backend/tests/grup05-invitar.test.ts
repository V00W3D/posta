// TYPE: Functional
// ROLE: Tests de GRUP-05: invitar a grupo (canónica + alias, permiso, bloqueo 404, aviso).
// RESPONSIBILITY: Verificar CA-GRUP-05-01 y el contrato de invitación.
// MAIN OPERATION: suite bun:test contra TEST_PG_DB=posta_test con helpers req/registrar/loguear.

import { describe, expect, test } from 'bun:test';
import { HAS_DB, loguear, registrar, sufijo } from './helpers.ts';

const hayDb = HAS_DB ? describe : describe.skip;

hayDb('grupos GRUP-05 invitar', () => {
	test('CA-GRUP-05-01 invitar a cuenta bloqueada da 404; canónica y alias crean invitado; sin permiso 403; aviso al invitado', async () => {
		const s = sufijo();
		const dueno = await registrar(`g5d${s}`);
		const inv1 = await registrar(`g5i${s}`);
		const inv2 = await registrar(`g5j${s}`);
		const ajeno = await registrar(`g5a${s}`);
		const slug = `g5g-${s}`.toLowerCase();
		const cd = await loguear(dueno.username);
		const g = await cd.llamar('/grupos', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ slug, nombre: `G5 ${s}` }) });
		expect(g.status).toBe(201);

		// sin permiso → 403 (canónica)
		const ca = await loguear(ajeno.username);
		const sin = await ca.llamar(`/grupos/${slug}/invitaciones`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username: inv1.username }) });
		expect(sin.status).toBe(403);

		// canónica crea invitado 201
		const ok = await cd.llamar(`/grupos/${slug}/invitaciones`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username: inv1.username }) });
		expect(ok.status).toBe(201);

		// alias también crea invitado 201
		const ok2 = await cd.llamar(`/grupos/${slug}/invitar`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username: inv2.username }) });
		expect(ok2.status).toBe(201);

		// aviso: el invitado tiene notificación invitacion_grupo
		const ci = await loguear(inv1.username);
		const nt = await ci.llamar('/notificaciones?limit=50');
		expect(nt.status).toBe(200);
		expect(JSON.stringify(nt.body)).toContain('invitacion_grupo');

		// bloqueada → 404: el invitado bloquea al dueño, el dueño lo invita de nuevo tras rechazar
		const bloq = await registrar(`g5b${s}`);
		const cb2 = await loguear(bloq.username);
		await cb2.llamar(`/usuarios/${dueno.username}/bloquear`, { method: 'POST' });
		const inv = await cd.llamar(`/grupos/${slug}/invitaciones`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username: bloq.username }) });
		expect(inv.status).toBe(404);
		// sin oráculo: idéntico al de cuenta inexistente
		const noex = await cd.llamar(`/grupos/${slug}/invitaciones`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username: `nadie-${s}` }) });
		expect(noex.status).toBe(404);
	});
});
