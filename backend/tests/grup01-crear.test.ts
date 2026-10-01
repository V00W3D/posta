// TYPE: Functional
// ROLE: Tests de GRUP-01: crear grupo con parcela, fundador, 409 con sugerencia y slug inválido.
// RESPONSIBILITY: Verificar los CAs de la card contra TEST_PG_DB=posta_test.
// MAIN OPERATION: suite bun:test con helpers req/registrar/loguear.

import { describe, expect, test } from 'bun:test';
import { HAS_DB, loguear, registrar, req, sufijo } from './helpers.ts';

const hayDb = HAS_DB ? describe : describe.skip;

hayDb('GRUP-01 crear grupo', () => {
	test('CA-GRUP-01-01 alta con parcela y fundador', async () => {
		const u = await registrar(`gc01${sufijo()}`);
		const c = await loguear(u.username);
		const slug = `club-${sufijo()}`.toLowerCase();
		const r = await c.llamar('/grupos', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ slug, nombre: 'Club del Barrio' }) });
		expect(r.status).toBe(201);
		const pub = await req(`/grupos/${slug}`);
		expect(pub.status).toBe(200);
		expect((pub.body as { plot: unknown }).plot).toMatchObject({ x: expect.any(Number), y: expect.any(Number) });
		const mem = await c.llamar(`/grupos/${slug}/membresia`);
		expect(mem.status).toBe(200);
		expect((mem.body as { membresia: unknown }).membresia).toMatchObject({ rol: 'owner', estado: 'activo' });
	});

	test('CA-GRUP-01-02 slug duplicado da 409 con sugerencia libre', async () => {
		const u = await registrar(`gc02${sufijo()}`);
		const c = await loguear(u.username);
		const slug = `dupu-${sufijo()}`.toLowerCase();
		const r = await c.llamar('/grupos', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ slug, nombre: 'Uno' }) });
		expect(r.status).toBe(201);
		const dup = await c.llamar('/grupos', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ slug, nombre: 'Dos' }) });
		expect(dup.status).toBe(409);
		const sug = (dup.body as { error: { sugerencia?: string } }).error?.sugerencia;
		expect(typeof sug).toBe('string');
		expect(sug!.length).toBeGreaterThan(slug.length);
		const retry = await c.llamar('/grupos', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ slug: sug, nombre: 'Dos' }) });
		expect(retry.status).toBe(201);
	});

	test('CU-GRUP-01-01 visibilidad inicial publico/privado (UI-24)', async () => {
		const u = await registrar(`gc04${sufijo()}`);
		const c = await loguear(u.username);
		const slug = `priv-${sufijo()}`.toLowerCase();
		const r = await c.llamar('/grupos', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ slug, nombre: 'Privado', visibilidad: 'privado' }) });
		expect(r.status).toBe(201);
		const pub = await req(`/grupos/${slug}`);
		expect((pub.body as { visibilidad: string }).visibilidad).toBe('privado');
		const mala = await c.llamar('/grupos', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ slug: `mal-${sufijo()}`.toLowerCase(), nombre: 'Malo', visibilidad: 'secreto' }) });
		expect(mala.status).toBe(400);
	});

	test('CU-GRUP-01-01 slug inválido da 400', async () => {
		const u = await registrar(`gc03${sufijo()}`);
		const c = await loguear(u.username);
		const r = await c.llamar('/grupos', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ slug: '!!', nombre: 'Malo' }) });
		expect(r.status).toBe(400);
	});
});
