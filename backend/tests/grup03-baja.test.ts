// TYPE: Functional
// ROLE: Tests de GRUP-03: solo el fundador da de baja; parcela reservada y postas ocultas.
// RESPONSIBILITY: Verificar el CA de la card contra TEST_PG_DB=posta_test.
// MAIN OPERATION: suite bun:test con helpers req/registrar/loguear.

import { describe, expect, test } from 'bun:test';
import { HAS_DB, loguear, registrar, req, sufijo } from './helpers.ts';
import { orm } from '../src/config/pgsql.ts';
import { grupos, parcelas } from '../src/schema.ts';
import { and, eq, sql } from 'drizzle-orm';

const hayDb = HAS_DB ? describe : describe.skip;

hayDb('GRUP-03 dar de baja un grupo', () => {
	test('CA-GRUP-03-01 solo el fundador puede (owner 200; admin/miembro/ajeno 403; inexistente 404; sin sesión 401)', async () => {
		const s = sufijo();
		const dueno = await registrar(`gb03d${s}`);
		const cd = await loguear(dueno.username);
		const slug = `baja-${s}`.toLowerCase();
		const alta = await cd.llamar('/grupos', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ slug, nombre: 'Club Baja' }) });
		expect(alta.status).toBe(201);

		// Un ajeno (ni miembro) recibe 403, no 404: el grupo existe y es público.
		const otro = await registrar(`gb03o${s}`);
		const co = await loguear(otro.username);
		const ajeno = await co.llamar(`/grupos/${slug}`, { method: 'DELETE' });
		expect(ajeno.status).toBe(403);

		// Un miembro con rol miembro recibe 403.
		await co.llamar(`/grupos/${slug}/solicitar`, { method: 'POST' });
		await cd.llamar(`/grupos/${slug}/aceptar`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username: otro.username }) });
		const miembro = await co.llamar(`/grupos/${slug}`, { method: 'DELETE' });
		expect(miembro.status).toBe(403);

		// Un admin del grupo (no fundador) recibe 403.
		await cd.llamar(`/grupos/${slug}/miembros/${otro.username}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ rol: 'admin' }) });
		const admin = await co.llamar(`/grupos/${slug}`, { method: 'DELETE' });
		expect(admin.status).toBe(403);

		// Sin sesión: 401.
		const sin = await req(`/grupos/${slug}`, { method: 'DELETE' });
		expect(sin.status).toBe(401);

		// Slug inexistente: 404.
		const no = await cd.llamar(`/grupos/noexiste-${s}`, { method: 'DELETE' });
		expect(no.status).toBe(404);

		// El fundador da de baja: 200 y el grupo ya da 404.
		const baja = await cd.llamar(`/grupos/${slug}`, { method: 'DELETE' });
		expect(baja.status).toBe(200);
		const pub = await req(`/grupos/${slug}`);
		expect(pub.status).toBe(404);
	});

	test('CA-GRUP-03-01b parcela reservada y postas ocultas tras la baja', async () => {
		const s = sufijo();
		const dueno = await registrar(`gb03p${s}`);
		const cd = await loguear(dueno.username);
		const slug = `bajb-${s}`.toLowerCase();
		const alta = await cd.llamar('/grupos', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ slug, nombre: 'Club Baja B' }) });
		expect(alta.status).toBe(201);

		// Posta del grupo visible antes de la baja.
		const ok = await cd.llamar('/postas', { method: 'POST', headers: { 'content-type': 'application/json', 'Idempotency-Key': crypto.randomUUID() }, body: JSON.stringify({ categoria: 'propuesta', titulo: `Posta grupo ${s}`, grupo_slug: slug }) });
		expect(ok.status).toBe(201);
		const id = (ok.body as { id: string }).id;
		const antes = await req(`/postas/${id}`);
		expect(antes.status).toBe(200);

		const baja = await cd.llamar(`/grupos/${slug}`, { method: 'DELETE' });
		expect(baja.status).toBe(200);

		// Detalle de la posta: 404 (oculta, sin oráculo).
		const desp = await req(`/postas/${id}`);
		expect(desp.status).toBe(404);
		// Feed: ya no la trae.
		const feed = await req('/feed?limit=50');
		expect(feed.status).toBe(200);
		expect(((feed.body as Array<{ id: string }>) ?? []).some((p) => p.id === id)).toBe(false);

		// Parcela: reservada, no ocupada ni borrada.
		const db = orm();
		const g = await db.select({ id: grupos.id }).from(grupos).where(sql`lower(${grupos.slug}) = lower(${slug})`).limit(1);
		expect(g[0]?.id).toBeTruthy();
		const par = await db.select({ estado: parcelas.estado }).from(parcelas).where(and(eq(parcelas.ocupanteId, g[0]!.id), eq(parcelas.ocupanteTipo, 'grupo'))).limit(1);
		expect(par[0]?.estado).toBe('reservada');
	});
});
