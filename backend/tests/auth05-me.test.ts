// TYPE: Functional
// ROLE: Tests de aceptación AUTH-05 contra DB real.
// RESPONSIBILITY: Verificar GET /auth/me 200 sin sensibles y 401 sin sesión.
// MAIN OPERATION: suite CA-AUTH-05-01 (identidad pública + 401 visitante).
import { describe, test, expect } from 'bun:test';
import { HAS_DB, req, registrar, loguear, _resetRateLimits } from './helpers.ts';

const gate = HAS_DB ? test : test.skip;

describe('AUTH-05 sesión propia (db)', () => {
	gate('CA-AUTH-05-01: con sesión devuelve usuario sin sensibles; sin sesión 401', async () => {
		const u = `a05_${Math.random().toString(36).slice(2, 7)}`;
		await registrar(u);
		const c = await loguear(u);
		_resetRateLimits();
		const r = await c.llamar('/auth/me');
		expect(r.status).toBe(200);
		const b = r.body as Record<string, unknown>;
		expect(b.username).toBe(u.toLowerCase());
		expect(typeof b.user_id).toBe('string');
		expect(typeof b.rol).toBe('string');
		expect(typeof b.tipo_cuenta).toBe('string');
		expect(typeof b.email_verificado).toBe('boolean');
		for (const s of ['pass_hash', 'token_hash', 'email', 'phone', 'telefono', 'token', 'password', 'vemail', 'vphone'])
			expect(b[s]).toBeUndefined();
		const r0 = await req('/auth/me');
		expect(r0.status).toBe(401);
	});
});
