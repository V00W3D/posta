// TYPE: Functional
// ROLE: Tests de GRUP-02: solicitar/aceptar/invitar/salir/transferir y roles.
// RESPONSIBILITY: Verificar puedeActuarComo único, último owner, 403/409/404 y estados.
// MAIN OPERATION: suite bun:test contra TEST_PG_DB=posta_test con helpers req/registrar/loguear.

import { describe, expect, test } from 'bun:test';
import { HAS_DB, loguear, registrar, req, sufijo } from './helpers.ts';

const hayDb = HAS_DB ? describe : describe.skip;

const grupoDe = async (username: string, slug: string) => {	const c = await loguear(username);
	const r = await c.llamar('/grupos', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ slug, nombre: `Grupo ${slug}` }) });
	if (r.status !== 201) throw new Error(`crear grupo → ${r.status}: ${JSON.stringify(r.body)}`);
	return c;
}

hayDb('grupos GRUP-02 miembros', () => {
	test('solicitar crea solicitud; repetir 409; admin acepta y queda activo', async () => {
		const s = sufijo();
		const dueno = await registrar(`mdu${s}`);
		const otro = await registrar(`mot${s}`);
		const slug = `soli-${s}`.toLowerCase();
		const cd = await grupoDe(dueno.username, slug);
		const co = await loguear(otro.username);
		const sol = await co.llamar(`/grupos/${slug}/solicitar`, { method: 'POST' });
		expect(sol.status).toBe(201);
		const rep = await co.llamar(`/grupos/${slug}/solicitar`, { method: 'POST' });
		expect(rep.status).toBe(409);
		const mem = await co.llamar(`/grupos/${slug}/membresia`);
		expect((mem.body as { membresia: { estado: string } }).membresia.estado).toBe('solicitud');
		const ace = await cd.llamar(`/grupos/${slug}/aceptar`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username: otro.username }) });
		expect(ace.status).toBe(200);
		const mem2 = await co.llamar(`/grupos/${slug}/membresia`);
		expect((mem2.body as { membresia: { estado: string } }).membresia.estado).toBe('activo');
	});

	test('invitar sin permiso 403; con permiso crea invitado; el invitado acepta lo propio', async () => {
		const s = sufijo();
		const dueno = await registrar(`idu${s}`);
		const inv = await registrar(`iin${s}`);
		const ajeno = await registrar(`iaj${s}`);
		const slug = `invi-${s}`.toLowerCase();
		const cd = await grupoDe(dueno.username, slug);
		const ca = await loguear(ajeno.username);
		const sin = await ca.llamar(`/grupos/${slug}/invitar`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username: inv.username }) });
		expect(sin.status).toBe(403);
		const ok = await cd.llamar(`/grupos/${slug}/invitar`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username: inv.username }) });
		expect(ok.status).toBe(201);
		const dup = await cd.llamar(`/grupos/${slug}/invitar`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username: inv.username }) });
		expect(dup.status).toBe(409);
		const ci = await loguear(inv.username);
		const ace = await ci.llamar(`/grupos/${slug}/aceptar`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({}) });
		expect(ace.status).toBe(200);
	});

	test('el último owner no puede salir (409); tras transferir sí', async () => {
		const s = sufijo();
		const dueno = await registrar(`tdu${s}`);
		const otro = await registrar(`tot${s}`);
		const slug = `tran-${s}`.toLowerCase();
		const cd = await grupoDe(dueno.username, slug);
		const co = await loguear(otro.username);
		await co.llamar(`/grupos/${slug}/solicitar`, { method: 'POST' });
		await cd.llamar(`/grupos/${slug}/aceptar`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username: otro.username }) });
		const salir = await cd.llamar(`/grupos/${slug}/salir`, { method: 'DELETE' });
		expect(salir.status).toBe(409);
		const tra = await cd.llamar(`/grupos/${slug}/transferir`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username: otro.username }) });
		expect(tra.status).toBe(200);
		const salir2 = await cd.llamar(`/grupos/${slug}/salir`, { method: 'DELETE' });
		expect(salir2.status).toBe(200);
	});

	test('roles: admin gestiona pero no da owner; quitar y rechazar; inexisistente 404', async () => {
		const s = sufijo();
		const dueno = await registrar(`rdu${s}`);
		const adm = await registrar(`rad${s}`);
		const sol = await registrar(`rso${s}`);
		const slug = `role-${s}`.toLowerCase();
		const cd = await grupoDe(dueno.username, slug);
		const ca = await loguear(adm.username);
		const cs = await loguear(sol.username);
		await cs.llamar(`/grupos/${slug}/solicitar`, { method: 'POST' });
		await ca.llamar(`/grupos/${slug}/solicitar`, { method: 'POST' });
		await cd.llamar(`/grupos/${slug}/aceptar`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username: adm.username }) });
		const promo = await cd.llamar(`/grupos/${slug}/miembros/${adm.username}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ rol: 'admin' }) });
		expect(promo.status).toBe(200);
		// El admin acepta la solicitud pendiente.
		const ace = await ca.llamar(`/grupos/${slug}/aceptar`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username: sol.username }) });
		expect(ace.status).toBe(200);
		// El admin no puede dar owner.
		const own = await ca.llamar(`/grupos/${slug}/miembros/${sol.username}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ rol: 'owner' }) });
		expect(own.status).toBe(403);
		// Miembros solo para gestores: un miembro raso ve 403.
		const lista = await cs.llamar(`/grupos/${slug}/miembros`);
		expect(lista.status).toBe(403);
		const listaOk = await cd.llamar(`/grupos/${slug}/miembros`);
		expect(listaOk.status).toBe(200);
		// Quitar miembro y grupo inexistente.
		const quitar = await cd.llamar(`/grupos/${slug}/miembros/${sol.username}`, { method: 'DELETE' });
		expect(quitar.status).toBe(200);
		expect((await req('/grupos/no-existe-zzz/miembros', { headers: { cookie: '' } })).status).toBe(401);
		const q404 = await cd.llamar('/grupos/no-existe-zzz/miembros/alguien', { method: 'DELETE' });
		expect(q404.status).toBe(404);
	});
});
