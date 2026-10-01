// TYPE: Functional
// ROLE: Tests de aceptación AUTH-07 contra DB real.
// RESPONSIBILITY: Verificar logout idempotente: token inútil y doble 200.
// MAIN OPERATION: suite CA-AUTH-07-01/02 (revocación + idempotencia).
import { describe, test, expect } from 'bun:test';
import { HAS_DB, req, registrar, loguear, cookieDe, _resetRateLimits } from './helpers.ts';

const gate = HAS_DB ? test : test.skip;

describe('AUTH-07 cerrar sesión (db)', () => {
	gate('CA-AUTH-07-01: después de cerrar, el token no sirve', async () => {
		const u = `a07_${Math.random().toString(36).slice(2, 7)}`;
		await registrar(u);
		const c = await loguear(u);
		_resetRateLimits();
		const r = await c.llamar('/logout', { method: 'POST' });
		expect(r.status).toBe(200);
		const me = await c.llamar('/auth/me');
		expect(me.status).toBe(401);
	});
	gate('CA-AUTH-07-02: cerrar dos veces responde 200 las dos', async () => {
		const u = `a07_${Math.random().toString(36).slice(2, 7)}`;
		await registrar(u);
		const c = await loguear(u);
		_resetRateLimits();
		const r1 = await c.llamar('/logout', { method: 'POST' });
		expect(r1.status).toBe(200);
		const r2 = await c.llamar('/logout', { method: 'POST' });
		expect(r2.status).toBe(200);
		const sin = await req('/logout', { method: 'POST' });
		expect(sin.status).toBe(200);
		expect(cookieDe(sin)).toMatch(/posta_sid=/);
	});
});
