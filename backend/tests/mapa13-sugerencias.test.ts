// TYPE: Functional
// ROLE: Aceptación de MAPA-13 (sugerencias por atributos en común).
// RESPONSIBILITY: Probar que GET /mapa/sugerencias excluye bloqueadas y silenciadas.
// MAIN OPERATION: dos cuentas con mismo vive_en; tras silenciar/bloquear desaparecen.
import { describe, expect, test } from 'bun:test';
import { HAS_DB, _resetRateLimits, loguear, registrar, sufijo } from './helpers.ts';

const describeDb = HAS_DB ? describe : describe.skip;

describeDb('MAPA-13 sugerencias por atributos en común', () => {
	test('CA-MAPA-13-01 excluye cuentas bloqueadas o silenciadas', async () => {
		_resetRateLimits();
		const barrio = `barrio-${sufijo()}`;
		const a = `m13a_${sufijo()}`;
		const b = `m13b_${sufijo()}`;
		const c = `m13c_${sufijo()}`;
		await registrar(a);
		await registrar(b);
		await registrar(c);
		const cliA = await loguear(a);
		const cliB = await loguear(b);
		const cliC = await loguear(c);
		for (const cli of [cliA, cliB, cliC]) {
			const r = await cli.llamar('/cuenta/atributos', {
				method: 'PUT',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ atributos: [{ clave: 'vive_en', valor: barrio, visible: true }] })
			});
			expect(r.status).toBe(200);
		}
		// Base: b y c aparecen en las sugerencias de a.
		let s = await cliA.llamar('/mapa/sugerencias');
		expect(s.status).toBe(200);
		const base = (s.body as Array<{ username: string }>).map((p) => p.username.toLowerCase());
		expect(base).toContain(b.toLowerCase());
		expect(base).toContain(c.toLowerCase());
		// A silencia a B → B desaparece, C sigue.
		_resetRateLimits();
		const sil = await cliA.llamar(`/usuarios/${b}/silenciar`, { method: 'POST' });
		expect(sil.status).toBe(200);
		s = await cliA.llamar('/mapa/sugerencias');
		expect(s.status).toBe(200);
		const trasSil = (s.body as Array<{ username: string }>).map((p) => p.username.toLowerCase());
		expect(trasSil).not.toContain(b.toLowerCase());
		expect(trasSil).toContain(c.toLowerCase());
		// A bloquea a C → C también desaparece.
		_resetRateLimits();
		const blo = await cliA.llamar(`/usuarios/${c}/bloquear`, { method: 'POST' });
		expect(blo.status).toBe(200);
		s = await cliA.llamar('/mapa/sugerencias');
		expect(s.status).toBe(200);
		const trasBlo = (s.body as Array<{ username: string }>).map((p) => p.username.toLowerCase());
		expect(trasBlo).not.toContain(b.toLowerCase());
		expect(trasBlo).not.toContain(c.toLowerCase());
		void cliB;
		void cliC;
	});
});
