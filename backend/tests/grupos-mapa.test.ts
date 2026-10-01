// TYPE: Functional
// ROLE: Tests de GRUP-04: grupos como ocupantes del mapa con tipo y búsqueda.
// RESPONSIBILITY: Verificar que /world/plots trae usuarios y grupos con su tipo y que ?q filtra por nombre.
// MAIN OPERATION: suite bun:test contra TEST_PG_DB=posta_test con helpers req/registrar/loguear.

import { describe, expect, test } from 'bun:test';
import { HAS_DB, loguear, registrar, req, sufijo } from './helpers.ts';

const hayDb = HAS_DB ? describe : describe.skip;

hayDb('grupos en el mapa GRUP-04', () => {
	test('plots trae usuarios y grupos con tipo, slug y nombre; ?q filtra', async () => {
		const u = await registrar(`m${sufijo()}`);
		const c = await loguear(u.username);
		const slug = `vecinos-${sufijo()}`.toLowerCase();
		const nombre = `Vecinos Unidos ${sufijo()}`;
		const r = await c.llamar('/grupos', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ slug, nombre }) });
		expect(r.status).toBe(201);
		const plots = (await req('/world/plots').then((x) => x.body)) as Array<{ username: string; tipo: string; slug: string | null; nombre: string | null; plot: { x: number; y: number } }>;
		const mio = plots.find((p) => p.username === u.username);
		expect(mio?.tipo).toBe('usuario');
		const g = plots.find((p) => p.username === slug);
		expect(g?.tipo).toBe('grupo');
		expect(g?.slug).toBe(slug);
		expect(g?.nombre).toBe(nombre);
		expect(g?.plot).toMatchObject({ x: expect.any(Number), y: expect.any(Number) });
		// Búsqueda por nombre: el grupo aparece, un texto imposible no trae nada.
		const q = await req(`/world/plots?q=${encodeURIComponent(nombre.slice(0, 8))}`).then((x) => x.body) as Array<{ username: string }>;
		expect(q.some((p) => p.username === slug)).toBe(true);
		const nada = await req('/world/plots?q=zzz-imposible-zzz').then((x) => x.body) as unknown[];
		expect(nada).toEqual([]);
	});

	test('la baja del grupo lo saca de plots sin mover a otros', async () => {
		const u = await registrar(`n${sufijo()}`);
		const c = await loguear(u.username);
		const slug = `salida-${sufijo()}`.toLowerCase();
		await c.llamar('/grupos', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ slug, nombre: 'Grupo Salida' }) });
		const antes = (await req('/world/plots').then((x) => x.body)) as Array<{ username: string; plot: { x: number } }>;
		const plotMio = antes.find((p) => p.username === u.username)?.plot;
		expect((await c.llamar(`/grupos/${slug}`, { method: 'DELETE' })).status).toBe(200);
		const despues = (await req('/world/plots').then((x) => x.body)) as Array<{ username: string; plot: { x: number } }>;
		expect(despues.some((p) => p.username === slug)).toBe(false);
		expect(despues.find((p) => p.username === u.username)?.plot).toEqual(plotMio);
	}, 30000);
});
