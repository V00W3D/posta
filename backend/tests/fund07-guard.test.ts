// TYPE: Functional
// ROLE: Tests de aceptación FUND-07 contra DB real.
// RESPONSIBILITY: Verificar 401 uniforme del guard en los 4 casos.
// MAIN OPERATION: suite CA-FUND-07-01 (sin cookie, inválida, vencida, revocada → mismo 401).
import { describe, test, expect } from 'bun:test';
import { sql } from 'drizzle-orm';
import { orm } from '../src/config/pgsql.ts';
import { HAS_DB, req, registrar, loguear, cookieDe, CLAVE, _resetRateLimits } from './helpers.ts';

const gate = HAS_DB ? test : test.skip;

function errDe(b: unknown): { code?: string; message?: string } {
	const e = (b as { error?: { code?: string; message?: string; request_id?: string } }).error ?? {};
	return { code: e.code, message: e.message };
}

describe('FUND-07 guard de sesión (db)', () => {
	gate('CA-FUND-07-01: sin cookie, inválida, vencida y revocada dan el mismo 401', async () => {
		const u = `f07_${Math.random().toString(36).slice(2, 7)}`;
		await registrar(u);
		const c = await loguear(u);
		_resetRateLimits();

		// Ruta protegida por requerirSesion: POST /postas sin body válido
		// daría 400 con sesión; sin sesión debe dar 401 antes del controlador.
		const cuerpo = { headers: { 'content-type': 'application/json' } };
		const r0 = await req('/postas', { method: 'POST', ...cuerpo });
		const r1 = await req('/postas', {
			method: 'POST',
			headers: { 'content-type': 'application/json', cookie: 'posta_sid=invalida' }
		});
		await orm().execute(
			sql`UPDATE tokens SET expires_at = now() - INTERVAL '1 minute' WHERE user_id = (SELECT id FROM users WHERE username = ${u}) AND kind = 'session' AND used_at IS NULL`
		);
		const r2 = await c.llamar('/postas', { method: 'POST', ...cuerpo });
		const c2 = await loguear(u);
		await orm().execute(
			sql`UPDATE tokens SET revoked_at = now() WHERE user_id = (SELECT id FROM users WHERE username = ${u}) AND kind = 'session' AND used_at IS NULL AND revoked_at IS NULL`
		);
		const r3 = await c2.llamar('/postas', { method: 'POST', ...cuerpo });
		void cookieDe;
		void CLAVE;

		for (const r of [r0, r1, r2, r3]) expect(r.status).toBe(401);
		const cuerpos = [r0, r1, r2, r3].map((r) => errDe(r.body));
		for (const e of cuerpos) {
			expect(e.code).toBe('UNAUTHORIZED');
			expect(e.message).toBe('Credenciales inválidas');
		}
		expect(JSON.stringify(cuerpos[1])).toBe(JSON.stringify(cuerpos[0]));
		expect(JSON.stringify(cuerpos[2])).toBe(JSON.stringify(cuerpos[0]));
		expect(JSON.stringify(cuerpos[3])).toBe(JSON.stringify(cuerpos[0]));
	});
});
