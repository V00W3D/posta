// TYPE: Functional
// ROLE: Tests de aceptación FUND-10 contra DB real.
// RESPONSIBILITY: Verificar guard de origen en escrituras con cookie.
// MAIN OPERATION: suite CA-FUND-10-01 (Origin ajeno→403, propio pasa, GET/HEAD exentos).
import { describe, test, expect } from 'bun:test';
import { req, crudo, registrar, loguear, HAS_DB, ORIGEN, _resetRateLimits } from './helpers.ts';

const gate = HAS_DB ? test : test.skip;
const AJENO = 'https://sitio-ajeno.ejemplo';

describe('FUND-10 guard de origen (db)', () => {
	gate('CA-FUND-10-01: escritura con Origin ajeno da 403; con el propio pasa', async () => {
		const u = `f10_${Math.random().toString(36).slice(2, 7)}`;
		await registrar(u);
		const c = await loguear(u);
		_resetRateLimits();
		const cuerpo = (origin: string) => ({
			method: 'POST',
			headers: { 'content-type': 'application/json', origin, 'Idempotency-Key': crypto.randomUUID() },
			body: JSON.stringify({ categoria: 'propuesta', titulo: `F10 ${u}` })
		});

		// Origin ajeno con sesión válida → 403 sin ejecutar la escritura.
		const rAjeno = await c.llamar('/postas', cuerpo(AJENO));
		expect(rAjeno.status).toBe(403);

		// Origin propio con sesión válida → pasa el guard (201 o 400/429, nunca 403).
		const rPropio = await c.llamar('/postas', cuerpo(ORIGEN));
		expect(rPropio.status).not.toBe(403);
		expect([201, 400, 429]).toContain(rPropio.status);

		// Sin Origin en escritura con cookie → 403 (formulario cruzado / curl sin header).
		const rSin = await crudo('/postas', {
			method: 'POST',
			headers: { 'content-type': 'application/json', cookie: c.cookie, 'Idempotency-Key': crypto.randomUUID() },
			body: JSON.stringify({ categoria: 'propuesta', titulo: `F10 sin ${u}` })
		});
		expect(rSin.status).toBe(403);

		// Lecturas exentas: GET con Origin ajeno no lo comprueba (200/401/404, nunca 403 de origen).
		const rGet = await req('/postas', { headers: { origin: AJENO } });
		expect(rGet.status).not.toBe(403);
	});
});
