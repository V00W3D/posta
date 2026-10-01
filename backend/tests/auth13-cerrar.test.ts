// Criterio AUTH-13 contra DB real: cerrar puntual ajena 404 y cerrar actual = logout.
// TYPE: Functional — tests de aceptación de cierre de sesiones (AUTH-13).
import { describe, test, expect } from 'bun:test';
import { HAS_DB, req, registrar, loguear, cookieDe, CLAVE, _resetRateLimits } from './helpers.ts';

const gate = HAS_DB ? test : test.skip;

describe('AUTH-13 cerrar sesión de otro dispositivo (db)', () => {
	gate('CA-AUTH-13-01 cerrar una sesión ajena a otra cuenta da 404', async () => {
		const a = `t13a${Math.random().toString(36).slice(2, 6)}`;
		const b = `t13b${Math.random().toString(36).slice(2, 6)}`;
		await registrar(a);
		await registrar(b);
		const ca = await loguear(a);
		const cb = await loguear(b);
		const lb = (await cb.llamar('/me/sesiones')).body as Array<{ family_id: string }>;
		const r = await ca.llamar(`/me/sesiones/${lb[0]!.family_id}`, { method: 'DELETE' });
		expect(r.status).toBe(404);
		expect(await cb.llamar('/auth/me').then((x) => x.status)).toBe(200);
	});

	gate('cerrar la actual equivale a logout (revoca y limpia cookie)', async () => {
		const a = `t13c${Math.random().toString(36).slice(2, 6)}`;
		await registrar(a);
		const c = await loguear(a);
		const mia = (await c.llamar('/me/sesiones')).body as Array<{ family_id: string; actual: boolean }>;
		const actual = mia.find((s) => s.actual)!;
		const r = await c.llamar(`/me/sesiones/${actual.family_id}`, { method: 'DELETE' });
		expect(r.status).toBe(200);
		expect((r.body as { actual: boolean }).actual).toBe(true);
		expect(r.headers.get('set-cookie') ?? '').toContain('posta_sid=');
		expect((await req('/auth/me', { headers: { cookie: c.cookie } })).status).toBe(401);
	});

	gate('DELETE /me/sesiones cierra las demás y conserva la actual', async () => {
		const a = `t13d${Math.random().toString(36).slice(2, 6)}`;
		await registrar(a);
		const c1 = await loguear(a);
		_resetRateLimits();
		const r2 = await req('/login', {
			method: 'POST',
			headers: { 'content-type': 'application/json', 'user-agent': 'OtroNavegador/1.0' },
			body: JSON.stringify({ identifier: a, password: CLAVE })
		});
		expect(r2.status).toBe(200);
		const r = await c1.llamar('/me/sesiones', { method: 'DELETE' });
		expect(r.status).toBe(200);
		expect(((await c1.llamar('/me/sesiones')).body as unknown[]).length).toBe(1);
		expect((await req('/auth/me', { headers: { cookie: cookieDe(r2) } })).status).toBe(401);
	});
});
