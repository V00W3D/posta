// TYPE: Functional
// ROLE: Tests de aceptación AUTH-03 contra DB real.
// RESPONSIBILITY: Verificar 401 uniforme en 4 casos y throttle de last_seen_at 1/min.
// MAIN OPERATION: suite CA-AUTH-03-01 (401 ×4) y CA-AUTH-03-02 (visto máx 1/min).
import { describe, test, expect, afterEach } from 'bun:test';
import { sql } from 'drizzle-orm';
import { orm } from '../src/config/pgsql.ts';
import { fijarReloj, restablecerReloj } from '../src/modules/auth/services/tokens.ts';
import { HAS_DB, req, registrar, loguear, _resetRateLimits } from './helpers.ts';

const gate = HAS_DB ? test : test.skip;

afterEach(() => {
	restablecerReloj();
});

function cuerpo401(b: unknown): { code?: string; message?: string } {
	return (b as { error?: { code?: string; message?: string } }).error ?? {};
}

async function vistoDe(username: string): Promise<Date> {
	const filas = await orm().execute(
		sql`SELECT last_seen_at FROM tokens WHERE kind = 'session' AND used_at IS NULL AND revoked_at IS NULL AND user_id = (SELECT id FROM users WHERE username = ${username}) ORDER BY created_at DESC LIMIT 1`
	);
	return new Date((filas as unknown as Array<{ last_seen_at: string }>)[0]!.last_seen_at);
}

describe('AUTH-03 validar sesión (db)', () => {
	gate('CA-AUTH-03-01: sin cookie, inválida, vencida y revocada dan el mismo 401', async () => {
		const u = `a03_${Math.random().toString(36).slice(2, 7)}`;
		await registrar(u);
		const c = await loguear(u);
		_resetRateLimits();

		// 1. Sin cookie.
		const r0 = await req('/auth/me');
		// 2. Cookie inválida.
		const r1 = await req('/auth/me', { headers: { cookie: 'posta_sid=invalida' } });
		// 3. Token vencido.
		await orm().execute(
			sql`UPDATE tokens SET expires_at = now() - INTERVAL '1 minute' WHERE user_id = (SELECT id FROM users WHERE username = ${u}) AND kind = 'session' AND used_at IS NULL`
		);
		const r2 = await c.llamar('/auth/me');
		// Re-loguear para tener un token fresco y revocarlo.
		const c2 = await loguear(u);
		await orm().execute(
			sql`UPDATE tokens SET revoked_at = now() WHERE user_id = (SELECT id FROM users WHERE username = ${u}) AND kind = 'session' AND used_at IS NULL AND revoked_at IS NULL`
		);
		// 4. Token revocado.
		const r3 = await c2.llamar('/auth/me');

		for (const r of [r0, r1, r2, r3]) expect(r.status).toBe(401);
	function sinRid(e: { code?: string; message?: string; request_id?: string }) {
			return { code: e.code, message: e.message };
		}
		const cuerpos = [r0, r1, r2, r3].map((r) => sinRid(cuerpo401(r.body) as { code?: string; message?: string; request_id?: string }));
		for (const e of cuerpos) {
			expect(e.code).toBe('UNAUTHORIZED');
			expect(e.message).toBe('Credenciales inválidas');
		}
		expect(JSON.stringify(cuerpos[1])).toBe(JSON.stringify(cuerpos[0]));
		expect(JSON.stringify(cuerpos[2])).toBe(JSON.stringify(cuerpos[0]));
		expect(JSON.stringify(cuerpos[3])).toBe(JSON.stringify(cuerpos[0]));
	});

	gate('CA-AUTH-03-02: last_seen_at no se escribe más de una vez por minuto', async () => {
		const u = `a03v${Math.random().toString(36).slice(2, 7)}`;
		await registrar(u);
		const c = await loguear(u);
		_resetRateLimits();
		await c.llamar('/auth/me');
		const v0 = await vistoDe(u);
		// Segunda petición inmediata: no reescribe.
		await new Promise((r) => setTimeout(r, 1100));
		await c.llamar('/auth/me');
		const v1 = await vistoDe(u);
		expect(v1.getTime()).toBe(v0.getTime());
		// Pasado el minuto (reloj inyectable +61 s): sí reescribe.
		const t0 = Date.now();
		fijarReloj(() => t0 + 61_000);
		await c.llamar('/auth/me');
		const v2 = await vistoDe(u);
		expect(v2.getTime()).toBeGreaterThan(v1.getTime());
	});
});
