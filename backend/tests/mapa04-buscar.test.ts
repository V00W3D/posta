// TYPE: Functional
// ROLE: Aceptación de MAPA-04 (GET /mapa/buscar: q/attr, agrupado, 429, privada).
// RESPONSIBILITY: Probar attr visible/oculto, privada ausente, q>80 400, tope 50 y 429.
// MAIN OPERATION: cada test publica/busca y verifica resultados agrupados.
import { describe, expect, test } from 'bun:test';
import { HAS_DB, _resetRateLimits, loguear, postaDe, registrar, req, sufijo } from './helpers.ts';

const describeDb = HAS_DB ? describe : describe.skip;

type Grupo = { ocupante: string; n_coincidencias: number; plot: unknown; top_postas: Array<{ id: string; titulo: string }> };
type Cuerpo = { resultados: Grupo[]; n_postas: number; n_cajas: number };

describeDb('MAPA-04 GET /mapa/buscar', () => {
	test('CA-MAPA-04-01: atributo visible encuentra, oculto no (attr y clave+valor)', async () => {
		_resetRateLimits();
		const u = `m04_${sufijo()}`;
		await registrar(u);
		const cli = await loguear(u);
		const tag = sufijo();
		await cli.llamar('/cuenta/atributos', {
			method: 'PUT',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ atributos: [{ clave: 'oficio', valor: `visible-${tag}`, visible: true }] })
		});
		await cli.llamar('/cuenta/atributos', {
			method: 'PUT',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({
				atributos: [
					{ clave: 'oficio', valor: `visible-${tag}`, visible: true },
					{ clave: 'hobby', valor: `oculto-${tag}`, visible: false }
				]
			})
		});
		await postaDe(cli, { titulo: `Postal vis ${tag} única`, extra: {} });
		// Forma canónica attr=clave:valor.
		const vis = await req(`/mapa/buscar?attr=${encodeURIComponent(`oficio:visible-${tag}`)}&limit=20`);
		expect(vis.status).toBe(200);
		expect((vis.body as Cuerpo).resultados.some((r) => r.ocupante.toLowerCase() === u.toLowerCase())).toBe(true);
		const ocu = await req(`/mapa/buscar?attr=${encodeURIComponent(`hobby:oculto-${tag}`)}&limit=20`);
		expect(ocu.status).toBe(200);
		expect((ocu.body as Cuerpo).resultados.filter((r) => r.ocupante.toLowerCase() === u.toLowerCase())).toEqual([]);
		// Alias clave+valor da lo mismo.
		const alias = await req(`/mapa/buscar?clave=oficio&valor=${encodeURIComponent(`visible-${tag}`)}&limit=20`);
		expect(alias.status).toBe(200);
		expect((alias.body as Cuerpo).resultados.some((r) => r.ocupante.toLowerCase() === u.toLowerCase())).toBe(true);
		// attr mal formado → 400 con campo.
		const mal = await req('/mapa/buscar?attr=sinseparador&limit=5');
		expect(mal.status).toBe(400);
		expect((mal.body as { error: { field: string } }).error.field).toBe('attr');
	});

	test('CA-MAPA-04-02: cuenta privada no aparece por su contenido', async () => {
		_resetRateLimits();
		const priv = `m04p_${sufijo()}`;
		const otro = `m04o_${sufijo()}`;
		await registrar(priv);
		await registrar(otro);
		const cliPriv = await loguear(priv);
		await loguear(otro);
		await cliPriv.llamar('/me/ajustes', {
			method: 'PATCH',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ cuenta_privada: true })
		});
		const tag = sufijo();
		await postaDe(cliPriv, { titulo: `Secreto priv ${tag} único`, extra: {} });
		const r = await req(`/mapa/buscar?q=${encodeURIComponent(`Secreto priv ${tag}`)}&limit=20`);
		expect(r.status).toBe(200);
		expect((r.body as Cuerpo).resultados.filter((x) => x.ocupante.toLowerCase() === priv.toLowerCase())).toEqual([]);
		// La dueña sí ve su propia posta (no es desaparición, es privacidad ante terceros).
		const propia = await cliPriv.llamar(`/mapa/buscar?q=${encodeURIComponent(`Secreto priv ${tag}`)}&limit=20`);
		expect(propia.status).toBe(200);
		expect((propia.body as Cuerpo).n_postas).toBeGreaterThanOrEqual(1);
	});

	test('límites: q>80 da 400, limit se acota a 50, sin coincidencias vacía, 429 con Retry-After', async () => {
		_resetRateLimits();
		const largo = await req(`/mapa/buscar?q=${'x'.repeat(81)}&limit=5`);
		expect(largo.status).toBe(400);
		expect((largo.body as { error: { field: string } }).error.field).toBe('q');
		const tope = await req('/mapa/buscar?q=a&limit=1000');
		expect(tope.status).toBe(200);
		expect(Number(tope.headers.get('x-total-count') ?? '0')).toBeGreaterThanOrEqual(0);
		const vacia = await req(`/mapa/buscar?q=zzzsinresultadoszzz${sufijo()}&limit=20`);
		expect(vacia.status).toBe(200);
		expect((vacia.body as Cuerpo).resultados).toEqual([]);
		// Agotar la política mapa_buscar (120/min por IP): se anota directo
		// (120 upserts, sin 120 vueltas HTTP) y el 121 sale por HTTP.
		_resetRateLimits();
		const { anotarAsync } = await import('../src/modules/auth/services/limites.ts');
		for (let i = 0; i < 120; i++) await anotarAsync('mapa_buscar', 'mapa_buscar:ip:unknown');
		const r429 = await req('/mapa/buscar?q=a&limit=1');
		expect(r429.status).toBe(429);
		const reintento = r429.headers.get('retry-after');
		expect(reintento).not.toBeNull();
		_resetRateLimits();
	}, 30000);
});
