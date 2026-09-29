// TYPE: Functional
// ROLE: Aceptación de MAPA-03 (GET /mapa/buscar agrupado por caja).
// RESPONSIBILITY: Probar texto, atributo, categoría, vacío y no-visible ausente.
// MAIN OPERATION: cada test publica/busca y verifica resultados agrupados.
import { describe, expect, test } from 'bun:test';
import { HAS_DB, _resetRateLimits, loguear, postaDe, registrar, req, sufijo } from './helpers.ts';

const describeDb = HAS_DB ? describe : describe.skip;

describeDb('MAPA-03 GET /mapa/buscar', () => {
	test('texto, atributo, categoría y vacío con sugerencia', async () => {
		_resetRateLimits();
		const u = `m03_${sufijo()}`;
		await registrar(u);
		const cli = await loguear(u);
		const tag = sufijo();
		await postaDe(cli, { titulo: `Milanesa ${tag} única`, extra: { cuerpo: 'guiso rico' } });
		await cli.llamar('/cuenta/atributos', {
			method: 'PUT',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ atributos: [{ clave: 'guiso', valor: `milanesa-${tag}`, visible: true }] })
		});
		const t = await req(`/mapa/buscar?q=${encodeURIComponent(`milanesa ${tag}`)}&limit=20`);
		expect(t.status).toBe(200);
		const bt = t.body as { resultados: Array<{ ocupante: string; n_coincidencias: number; plot: unknown; top_postas: unknown[] }>; n_postas: number; n_cajas: number };
		expect(bt.n_cajas).toBeGreaterThanOrEqual(1);
		expect(bt.n_postas).toBeGreaterThanOrEqual(1);
		expect(bt.resultados[0]!.ocupante.toLowerCase()).toBe(u.toLowerCase());
		const a = await req(`/mapa/buscar?clave=guiso&valor=${encodeURIComponent(`milanesa-${tag}`)}&limit=20`);
		expect(a.status).toBe(200);
		expect((a.body as typeof bt).n_cajas).toBeGreaterThanOrEqual(1);
		const c = await req('/mapa/buscar?categoria=propuesta&limit=5');
		expect(c.status).toBe(200);
		const v = await req(`/mapa/buscar?q=zzzsinresultadoszzz${sufijo()}&limit=20`);
		expect(v.status).toBe(200);
		expect((v.body as typeof bt).resultados).toEqual([]);
		expect((v.body as typeof bt).n_cajas).toBe(0);
	});

	test('oculto no aparece y username directo viaja con plot', async () => {
		_resetRateLimits();
		const u = `m03o_${sufijo()}`;
		await registrar(u);
		const cli = await loguear(u);
		const secreto = `secreto-${sufijo()}`;
		await cli.llamar('/cuenta/atributos', {
			method: 'PUT',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ atributos: [{ clave: 'hobby', valor: secreto, visible: false }] })
		});
		const r = await req(`/mapa/buscar?clave=hobby&valor=${encodeURIComponent(secreto)}&limit=20`);
		expect(r.status).toBe(200);
		const ocultos = (r.body as { resultados: Array<{ ocupante: string }> }).resultados.filter(
			(x) => x.ocupante.toLowerCase() === u.toLowerCase()
		);
		expect(ocultos).toEqual([]);
		const d = await req(`/mapa/buscar?q=${u}&limit=20`);
		expect(d.status).toBe(200);
		const dd = d.body as { resultados: Array<{ ocupante: string; plot: { x: number; y: number } | null }> };
		expect(dd.resultados.length).toBeGreaterThanOrEqual(1);
		expect(dd.resultados[0]!.ocupante.toLowerCase()).toBe(u.toLowerCase());
		expect(dd.resultados[0]!.plot).not.toBeNull();
	});
});
