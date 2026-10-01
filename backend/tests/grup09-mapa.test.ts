// TYPE: Functional
// ROLE: Tests de GRUP-09: grupos en el mapa con tipo y tarjeta reducida en privada.
// RESPONSIBILITY: Verificar que /world/plots incluye grupos con tipo grupo y candado en privada.
// MAIN OPERATION: suite bun:test contra TEST_PG_DB=posta_test con helpers req/registrar/loguear.

import { describe, expect, test } from 'bun:test';
import { HAS_DB, loguear, registrar, req, sufijo } from './helpers.ts';

const hayDb = HAS_DB ? describe : describe.skip;

hayDb('grupos en el mapa GRUP-09', () => {
	test('CA-GRUP-09-01: plots incluye grupos con tipo grupo', async () => {
		const u = await registrar(`g9${sufijo()}`);
		const c = await loguear(u.username);
		const slug = `club-${sufijo()}`.toLowerCase();
		const r = await c.llamar('/grupos', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ slug, nombre: 'Club G9' }) });
		expect(r.status).toBe(201);
		const plots = (await req('/world/plots').then((x) => x.body)) as Array<{ username: string; tipo: string; slug: string | null; plot: { x: number; y: number } }>;
		const g = plots.find((p) => p.username === slug);
		expect(g?.tipo).toBe('grupo');
		expect(g?.slug).toBe(slug);
		expect(g?.plot).toMatchObject({ x: expect.any(Number), y: expect.any(Number) });
	});

	test('CU-GRUP-09-01 privada: tarjeta reducida para no miembro, completa para miembro', async () => {
		const owner = await registrar(`o9${sufijo()}`);
		const oc = await loguear(owner.username);
		const ajeno = await registrar(`a9${sufijo()}`);
		const ac = await loguear(ajeno.username);
		const slug = `priv-${sufijo()}`.toLowerCase();
		expect((await oc.llamar('/grupos', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ slug, nombre: 'Club Privado' }) })).status).toBe(201);
		expect((await oc.llamar(`/grupos/${slug}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ visibilidad: 'privado' }) })).status).toBe(200);
		const verAjena = ((await ac.llamar('/world/plots')).body as Array<Record<string, unknown>>).find((p) => p.username === slug) as unknown as { tipo: string; privado: boolean; foto_url: unknown; bio: unknown; nombre: unknown; n_postas: number };
		expect(verAjena?.tipo).toBe('grupo');
		expect(verAjena?.privado).toBe(true);
		expect(verAjena?.foto_url).toBeNull();
		expect(verAjena?.bio).toBeNull();
		expect(verAjena?.nombre).toBeNull();
		expect(verAjena?.n_postas).toBe(0);
		const verDuena = ((await oc.llamar('/world/plots')).body as Array<Record<string, unknown>>);
		const g = verDuena.find((p) => (p as { username: string }).username === slug) as unknown as { nombre: string; privado?: boolean };
		expect(g?.nombre).toBe('Club Privado');
		expect(g?.privado ?? false).toBe(false);
	});
});
