// TYPE: Functional
// ROLE: Tests de GRUP-02: editar grupo (solo owner/admin, miembro común 403).
// RESPONSIBILITY: Verificar permiso de edición, edición feliz y visibilidad.
// MAIN OPERATION: suite bun:test contra TEST_PG_DB=posta_test con helpers req/registrar/loguear.

import { describe, expect, test } from 'bun:test';
import { HAS_DB, loguear, registrar, req, sufijo } from './helpers.ts';

const hayDb = HAS_DB ? describe : describe.skip;

hayDb('grupos GRUP-02', () => {
	test('CA-GRUP-02-01: miembro común recibe 403; admin edita 200 con visibilidad', async () => {
		const dueno = await registrar(`ge${sufijo()}`);
		const cd = await loguear(dueno.username);
		const miembro = await registrar(`gm${sufijo()}`);
		const cm = await loguear(miembro.username);
		const slug = `edit-${sufijo()}`.toLowerCase();
		await cd.llamar('/grupos', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ slug, nombre: 'Grupo Edit' }) });
		// El otro entra como miembro común (solicita y el dueño acepta).
		await cm.llamar(`/grupos/${slug}/solicitar`, { method: 'POST' });
		await cd.llamar(`/grupos/${slug}/aceptar`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username: miembro.username }) });
		const negado = await cm.llamar(`/grupos/${slug}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ nombre: 'Hack' }) });
		expect(negado.status).toBe(403);
		// Promovido a admin sí puede editar, incluida la visibilidad.
		await cd.llamar(`/grupos/${slug}/miembros/${miembro.username}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ rol: 'admin' }) });
		const ok = await cm.llamar(`/grupos/${slug}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ nombre: 'Grupo Editado', visibilidad: 'privado' }) });
		expect(ok.status).toBe(200);
		expect((ok.body as { nombre: string }).nombre).toBe('Grupo Editado');
		expect((ok.body as { visibilidad: string }).visibilidad).toBe('privado');
		const pub = await req(`/grupos/${slug}`);
		expect((pub.body as { visibilidad: string }).visibilidad).toBe('privado');
		// Visibilidad inválida es 400.
		const mala = await cm.llamar(`/grupos/${slug}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ visibilidad: 'secreto' }) });
		expect(mala.status).toBe(400);
	});
});
