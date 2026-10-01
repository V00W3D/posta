// TYPE: Functional
// ROLE: Tests de GRUP-07: salir propio y expulsar por rol.
// RESPONSIBILITY: Verificar CA-GRUP-07-01 (salir, expulsar con permiso, fundador único 409).
// MAIN OPERATION: suite bun:test contra TEST_PG_DB=posta_test con helpers req/registrar/loguear.

import { describe, expect, test } from 'bun:test';
import { HAS_DB, loguear, registrar, req, sufijo } from './helpers.ts';

const hayDb = HAS_DB ? describe : describe.skip;

// Nota de auditoría GRUP-07: la card dice `DELETE /grupos/:slug/miembros/:id`.
// El código expone la canónica partida en dos: `DELETE /grupos/:slug/salir`
// (salida propia) y `DELETE /grupos/:slug/miembros/:username` (expulsión por
// gestor). `:username` matchea la misma posición que `:id`, así que la ruta
// de la card existe por forma; fundador=owner en el código.
hayDb('grupos GRUP-07 salir y expulsar', () => {
	test('CA-GRUP-07-01 salir propio, expulsar por rol y fundador único 409', async () => {
		const s = sufijo();
		const dueno = await registrar(`g7d${s}`);
		const miem = await registrar(`g7m${s}`);
		const ajeno = await registrar(`g7a${s}`);
		const slug = `g7g-${s}`.toLowerCase();
		const cd = await loguear(dueno.username);
		expect((await cd.llamar('/grupos', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ slug, nombre: `G7 ${s}` }) })).status).toBe(201);

		const cm = await loguear(miem.username);
		expect([200, 201]).toContain((await cm.llamar(`/grupos/${slug}/miembros`, { method: 'POST' })).status);

		// miembro sale propio: 200 y ya no es miembro
		expect((await cm.llamar(`/grupos/${slug}/salir`, { method: 'DELETE' })).status).toBe(200);
		const mem = await cm.llamar(`/grupos/${slug}/membresia`);
		expect((mem.body as { membresia: null }).membresia).toBeNull();

		// reingresa para probar expulsión
		expect([200, 201]).toContain((await cm.llamar(`/grupos/${slug}/miembros`, { method: 'POST' })).status);

		// sin permiso (miembro raso) expulsar: 403
		const ca = await loguear(ajeno.username);
		expect([200, 201]).toContain((await ca.llamar(`/grupos/${slug}/miembros`, { method: 'POST' })).status);
		expect((await cm.llamar(`/grupos/${slug}/miembros/${ajeno.username}`, { method: 'DELETE' })).status).toBe(403);

		// sin sesión: 401
		expect((await req(`/grupos/${slug}/miembros/${miem.username}`, { method: 'DELETE' })).status).toBe(401);

		// gestor (dueño) expulsa: 200
		expect((await cd.llamar(`/grupos/${slug}/miembros/${ajeno.username}`, { method: 'DELETE' })).status).toBe(200);

		// quitar al único dueño: 409
		expect((await cd.llamar(`/grupos/${slug}/miembros/${dueno.username}`, { method: 'DELETE' })).status).toBe(409);

		// único fundador no puede salir: 409
		const solo = `g7s-${s}`.toLowerCase();
		expect((await cd.llamar('/grupos', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ slug: solo, nombre: `G7s ${s}` }) })).status).toBe(201);
		expect((await cd.llamar(`/grupos/${solo}/salir`, { method: 'DELETE' })).status).toBe(409);

		// tras transferir sí puede salir: 200
		expect((await cd.llamar(`/grupos/${slug}/transferir`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username: miem.username }) })).status).toBe(200);
		expect((await cd.llamar(`/grupos/${slug}/salir`, { method: 'DELETE' })).status).toBe(200);
	});
});
