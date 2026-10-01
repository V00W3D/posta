// TYPE: Functional
// ROLE: Tests de GRUP-08: publicar una posta en nombre de un grupo.
// RESPONSIBILITY: Verificar CA-GRUP-08-01 (403 sin permiso; con permiso queda a nombre del grupo).
// MAIN OPERATION: hayDb publica con grupo_slug y verifica autor visible + editar/resolver/borrar.

import { describe, expect, test } from 'bun:test';
import { HAS_DB, loguear, registrar, req, sufijo } from './helpers.ts';

const hayDb = HAS_DB ? describe : describe.skip;

hayDb('GRUP-08 publicar como grupo', () => {
	test('CA-GRUP-08-01 sin permiso 403; con permiso queda a nombre del grupo', async () => {
		const s = sufijo();
		const dueno = await loguear((await registrar(`g8du-${s}`)).username);
		const miembro = await loguear((await registrar(`g8mi-${s}`)).username);
		const slug = `g8-${s}`.toLowerCase();
		const cg = await dueno.llamar('/grupos', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ slug, nombre: `Grupo ${slug}` }) });
		expect(cg.status).toBe(201);
		await miembro.llamar(`/grupos/${slug}/solicitar`, { method: 'POST' });
		await dueno.llamar(`/grupos/${slug}/aceptar`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username: miembro.username }) });
		// Miembro raso sin permiso de publicar: 403.
		const sin = await miembro.llamar('/postas', { method: 'POST', headers: { 'content-type': 'application/json', 'Idempotency-Key': crypto.randomUUID() }, body: JSON.stringify({ categoria: 'propuesta', titulo: `Sin permiso ${s}`, grupo_slug: slug }) });
		expect(sin.status).toBe(403);
		// Owner con permiso: la posta queda a nombre del grupo y registra quién la publicó.
		const ok = await dueno.llamar('/postas', { method: 'POST', headers: { 'content-type': 'application/json', 'Idempotency-Key': crypto.randomUUID() }, body: JSON.stringify({ categoria: 'propuesta', titulo: `Del grupo ${s}`, grupo_slug: slug }) });
		expect(ok.status).toBe(201);
		const body = ok.body as { id: string; grupo_slug: string; grupo_nombre: string; author_username: string };
		expect(body.grupo_slug).toBe(slug);
		expect(body.grupo_nombre).toBe(`Grupo ${slug}`);
		expect(body.author_username).toBe(dueno.username);
		// El detalle muestra autor (quién publicó) + grupo visible.
		const det = await req(`/postas/${body.id}`);
		expect(det.status).toBe(200);
		const d = det.body as { author_username: string; grupo_slug: string | null };
		expect(d.grupo_slug).toBe(slug);
		expect(d.author_username).toBe(dueno.username);
		// Editar, resolver y borrar usan la misma comprobación (puedeActuarComo).
		const ajeno = await loguear((await registrar(`g8aj-${s}`)).username);
		const f = await ajeno.llamar(`/postas/${body.id}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ titulo: 'Hack' }) });
		expect(f.status).toBe(403);
		const e = await dueno.llamar(`/postas/${body.id}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ titulo: `Del grupo edit ${s}` }) });
		expect(e.status).toBe(200);
		const r = await dueno.llamar(`/postas/${body.id}/resolver`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({}) });
		expect([200, 400]).toContain(r.status);
		const b = await dueno.llamar(`/postas/${body.id}`, { method: 'DELETE' });
		expect(b.status).toBe(200);
	});
});
