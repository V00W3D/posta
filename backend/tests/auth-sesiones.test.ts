// Criterios AUTH-10 contra DB real: lista propia, 404 ajena, cerrar demás conserva actual.
// TYPE: Functional — tests de aceptación de sesiones activas contra DB real.
import { describe, test, expect } from 'bun:test';
import { HAS_DB, registrar, loguear, cookieDe } from './helpers.ts';

const gate = HAS_DB ? test : test.skip;

describe('AUTH-10 sesiones activas (db)', () => {
	gate('la lista solo incluye las propias y marca la actual', async () => {
		const a = `sa${Math.random().toString(36).slice(2, 7)}`;
		const b = `sb${Math.random().toString(36).slice(2, 7)}`;
		await registrar(a);
		await registrar(b);
		const ca = await loguear(a);
		const cb = await loguear(b);
		const r = await ca.llamar('/me/sesiones');
		expect(r.status).toBe(200);
		const lista = r.body as Array<{ family_id: string; actual: boolean }>;
		expect(Array.isArray(lista)).toBe(true);
		expect(lista.length).toBeGreaterThanOrEqual(1);
		expect(lista.filter((s) => s.actual).length).toBe(1);
		const rb = await cb.llamar('/me/sesiones');
		const listaB = rb.body as Array<{ family_id: string }>;
		for (const s of lista) expect(listaB.map((x) => x.family_id)).not.toContain(s.family_id);
	});

	gate('cerrar una sesión ajena da 404', async () => {
		const a = `sa${Math.random().toString(36).slice(2, 7)}`;
		const b = `sb${Math.random().toString(36).slice(2, 7)}`;
		await registrar(a);
		await registrar(b);
		const ca = await loguear(a);
		const cb = await loguear(b);
		const lb = (await cb.llamar('/me/sesiones')).body as Array<{ family_id: string }>;
		const r = await ca.llamar(`/me/sesiones/${lb[0]!.family_id}`, { method: 'DELETE' });
		expect(r.status).toBe(404);
		// La ajena sigue viva.
		const luego = await cb.llamar('/auth/me');
		expect(luego.status).toBe(200);
	});

	gate('cerrar las demás conserva la actual', async () => {
		const a = `sa${Math.random().toString(36).slice(2, 7)}`;
		await registrar(a);
		const c1 = await loguear(a);
		// Segunda sesión: otro login = otra familia (User-Agent distinto para distinguir).
		const { req } = await import('./helpers.ts');
		const { _resetRateLimits } = await import('./helpers.ts');
		_resetRateLimits();
		const r2 = await req('/login', {
			method: 'POST',
			headers: { 'content-type': 'application/json', 'user-agent': 'OtroNavegador/1.0' },
			body: JSON.stringify({ identifier: a, password: 'Clave1234!' })
		});
		expect(r2.status).toBe(200);
		const lista = (await c1.llamar('/me/sesiones')).body as Array<{ family_id: string }>;
		expect(lista.length).toBeGreaterThanOrEqual(2);
		const r = await c1.llamar('/me/sesiones', { method: 'DELETE' });
		expect(r.status).toBe(200);
		expect((r.body as { cerradas: number }).cerradas).toBeGreaterThanOrEqual(1);
		const despues = (await c1.llamar('/me/sesiones')).body as Array<{ family_id: string }>;
		expect(despues.length).toBe(1);
		// La actual sigue válida.
		const me = await c1.llamar('/auth/me');
		expect(me.status).toBe(200);
		// La otra familia quedó revocada.
		const otra = await req('/auth/me', { headers: { cookie: cookieDe(r2) } });
		expect(otra.status).toBe(401);
	});
});
