// TYPE: Functional
// ROLE: Tests de GRUP-04: unirse según visibilidad y resolver solicitudes.
// RESPONSIBILITY: Verificar público directo, privado pendiente, 200 ya-miembro y 403/409.
// MAIN OPERATION: suite bun:test contra TEST_PG_DB=posta_test.

import { describe, expect, test } from 'bun:test';
import { HAS_DB, loguear, registrar, sufijo } from './helpers.ts';

const hayDb = HAS_DB ? describe : describe.skip;

const crearGrupo = async (username: string, slug: string) => {	const c = await loguear(username);
	const r = await c.llamar('/grupos', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ slug, nombre: `Grupo ${slug}` }) });
	if (r.status !== 201) throw new Error(`crear grupo → ${r.status}: ${JSON.stringify(r.body)}`);
	return c;
}

const hacerPrivado = async (c: { llamar: (p: string, i?: RequestInit) => Promise<{ status: number; body: unknown }> }, slug: string) => {	const r = await c.llamar(`/grupos/${slug}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ visibilidad: 'privado' }) });
	if (r.status !== 200) throw new Error(`privatizar → ${r.status}: ${JSON.stringify(r.body)}`);
}

hayDb('GRUP-04 unirse/solicitar', () => {
	test('CA-GRUP-04-01 público directo 201+activo; privado pendiente; ya-miembro 200', async () => {
		const s = sufijo();
		const dueno = await registrar(`g4du${s}`);
		const pub = await registrar(`g4pu${s}`);
		const pri = await registrar(`g4pr${s}`);
		const slugPub = `g4pub-${s}`.toLowerCase();
		const slugPri = `g4pri-${s}`.toLowerCase();
		await crearGrupo(dueno.username, slugPub);
		const cd = await loguear(dueno.username);
		await crearGrupo(dueno.username, slugPri);
		await hacerPrivado(cd, slugPri);
		// Pública por canónica de la card (/miembros) entra directo; legacy /solicitar deja pendiente
		const cp = await loguear(pub.username);
		const r1 = await cp.llamar(`/grupos/${slugPub}/miembros`, { method: 'POST' });
		expect(r1.status).toBe(201);
		expect((r1.body as { estado: string }).estado).toBe('activo');
		const r1b = await cp.llamar(`/grupos/${slugPub}/miembros`, { method: 'POST' });
		expect(r1b.status).toBe(200);
		// Privado queda pendiente
		const cq = await loguear(pri.username);
		const r2 = await cq.llamar(`/grupos/${slugPri}/miembros`, { method: 'POST' });
		expect(r2.status).toBe(201);
		expect((r2.body as { estado: string }).estado).toBe('solicitud');
		const mem = await cq.llamar(`/grupos/${slugPri}/membresia`);
		expect((mem.body as { membresia: { estado: string } }).membresia.estado).toBe('solicitud');
	});

	test('CA-GRUP-04-02 aceptar crea miembro; sin permiso 403; pendiente repetida 409', async () => {
		const s = sufijo();
		const dueno = await registrar(`g4ad${s}`);
		const soli = await registrar(`g4so${s}`);
		const aje = await registrar(`g4aj${s}`);
		const slug = `g4ac-${s}`.toLowerCase();
		const cd = await crearGrupo(dueno.username, slug);
		await hacerPrivado(cd, slug);
		const cs = await loguear(soli.username);
		const ok = await cs.llamar(`/grupos/${slug}/solicitar`, { method: 'POST' });
		expect(ok.status).toBe(201);
		const rep = await cs.llamar(`/grupos/${slug}/solicitar`, { method: 'POST' });
		expect(rep.status).toBe(409);
		const ca = await loguear(aje.username);
		const sin = await ca.llamar(`/grupos/${slug}/aceptar`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username: soli.username }) });
		expect(sin.status).toBe(403);
		const ace = await cd.llamar(`/grupos/${slug}/aceptar`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username: soli.username }) });
		expect(ace.status).toBe(200);
		const mem = await cs.llamar(`/grupos/${slug}/membresia`);
		expect((mem.body as { membresia: { estado: string } }).membresia.estado).toBe('activo');
	});
});
