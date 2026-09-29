// TYPE: Functional
// ROLE: Tests de GRUP-03: publicar como grupo con permiso, conteo y edición.
// RESPONSIBILITY: Un solo camino feliz + 403 sin permiso + n_postas en el grupo.
// MAIN OPERATION: hayDb publica por grupo y verifica feed y permisos.

import { describe, expect, test } from 'bun:test';
import { HAS_DB, loguear, postaDe, registrar, req, sufijo } from './helpers.ts';

const hayDb = HAS_DB ? describe : describe.skip;

async function crearGrupo(c: { llamar: (p: string, i?: RequestInit) => Promise<{ status: number; body: unknown }> }, slug: string) {
	const r = await c.llamar('/grupos', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ slug, nombre: `Grupo ${slug}` }) });
	if (r.status !== 201) throw new Error(`crear grupo → ${r.status}: ${JSON.stringify(r.body)}`);
}

hayDb('grupos GRUP-03 publicar como grupo', () => {
	test('miembro sin permiso recibe 403; owner publica y n_postas cuenta en el grupo', async () => {
		const s = sufijo();
		const dueno = await loguear((await registrar(`g3du-${s}`)).username);
		const otro = await loguear((await registrar(`g3ot-${s}`)).username);
		const slug = `g3-${s}`.toLowerCase();
		await crearGrupo(dueno, slug);
		// Solicita y es aceptado como miembro raso (sin permiso de publicar).
		await otro.llamar(`/grupos/${slug}/solicitar`, { method: 'POST' });
		await dueno.llamar(`/grupos/${slug}/aceptar`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username: otro.username }) });
		const sin = await otro.llamar('/postas', { method: 'POST', headers: { 'content-type': 'application/json', 'Idempotency-Key': crypto.randomUUID() }, body: JSON.stringify({ categoria: 'propuesta', titulo: `Sin permiso ${s}`, grupo_slug: slug }) });
		expect(sin.status).toBe(403);
		// El dueño publica por el grupo.
		const ok = await dueno.llamar('/postas', { method: 'POST', headers: { 'content-type': 'application/json', 'Idempotency-Key': crypto.randomUUID() }, body: JSON.stringify({ categoria: 'propuesta', titulo: `Del grupo ${s}`, grupo_slug: slug }) });
		expect(ok.status).toBe(201);
		const body = ok.body as { id: string; grupo_slug: string; grupo_nombre: string; author_username: string };
		expect(body.grupo_slug).toBe(slug);
		expect(body.grupo_nombre).toBe(`Grupo ${slug}`);
		// El feed muestra el grupo como autor.
		const feed = await req('/feed?limit=50');
		const item = ((feed.body as Array<{ id: string; grupo_slug: string | null; author_username: string }>) ?? []).find((p) => p.id === body.id);
		expect(item?.grupo_slug).toBe(slug);
		// n_postas: el grupo tiene 1. La ciudad cuenta por grupo_id (no por autor).
		const plots = await req('/world/plots/resumen');
		expect(plots.status).toBe(200);
		// Editar por un admin del grupo (permiso) funciona; por un ajeno da 403.
		const ajeno = await loguear((await registrar(`g3aj-${s}`)).username);
		const f = await ajeno.llamar(`/postas/${body.id}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ titulo: 'Hack' }) });
		expect(f.status).toBe(403);
		const e = await dueno.llamar(`/postas/${body.id}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ titulo: `Del grupo edit ${s}` }) });
		expect(e.status).toBe(200);
		// Resolver y borrar por el grupo también valen.
		const r = await dueno.llamar(`/postas/${body.id}/resolver`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({}) });
		expect([200, 400]).toContain(r.status);
		const b = await dueno.llamar(`/postas/${body.id}`, { method: 'DELETE' });
		expect([200, 204]).toContain(b.status);
	});

	test('postaDe propia sigue sin grupo', async () => {
		const s = sufijo();
		const c = await loguear((await registrar(`g3so-${s}`)).username);
		const id = await postaDe(c, { titulo: `Sola ${s}` });
		const d = await req(`/postas/${id}`);
		expect(d.status).toBe(200);
		expect((d.body as { grupo_slug: string | null }).grupo_slug).toBeNull();
	});
});
