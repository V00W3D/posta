// TYPE: Functional
// ROLE: Tests AUTH-09 (verificación de teléfono: ciclo send/confirm por teléfono).
// RESPONSIBILITY: Probar el CA-AUTH-09-01 contra app y servicios reales.
// MAIN OPERATION: CA-AUTH-09-01 — send 200, reenvío 429, confirm erróneo 400, confirm feliz verifica vphone.
import { describe, expect, test } from 'bun:test';
import { HAS_DB, _resetRateLimits, loguear, registrar } from './helpers.ts';
import { confirmarVerificacion } from '../src/modules/auth/services/verify.ts';
import { emitir } from '../src/modules/auth/services/tokens.ts';
import { orm } from '../src/config/pgsql.ts';
import { users } from '../src/schema.ts';
import { eq } from 'drizzle-orm';

const j = (b: unknown) => JSON.stringify(b);
const TEL = `+549381555${String(Math.floor(Math.random() * 900) + 100)}`;

describe.skipIf(!HAS_DB)('AUTH-09 phone', () => {
	test('CA-AUTH-09-01: ciclo completo de envío y confirmación por teléfono', async () => {
		_resetRateLimits();
		const u = await registrar(`a09a${Math.random().toString(36).slice(2, 8)}`);
		const cli = await loguear(u.username);
		// Cargar teléfono (limpia vphone)
		const t = await (cli as any).llamar('/me/phone', {
			method: 'PATCH',
			headers: { 'content-type': 'application/json' },
			body: j({ phone: TEL })
		});
		expect(t.status).toBe(200);
		// Send por HTTP → 200 con expires_in_secs
		_resetRateLimits();
		const r1 = await (cli as any).llamar('/auth/verify/phone/send', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: j({ value: TEL })
		});
		expect(r1.status).toBe(200);
		expect(r1.body.expires_in_secs).toBe(600);
		// Reenvío inmediato → 429
		_resetRateLimits();
		const r2 = await (cli as any).llamar('/auth/verify/phone/send', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: j({ value: TEL })
		});
		expect(r2.status).toBe(429);
		// Confirm con código erróneo → 400
		_resetRateLimits();
		const c0 = await (cli as any).llamar('/auth/verify/phone/confirm', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: j({ code: '000000' })
		});
		expect(c0.status).toBe(400);
		// Confirm feliz con código conocido (HMAC user_id|kind|código)
		await emitir({ userId: u.user_id, kind: 'phone_verify', ttlSecs: 600, payload: TEL, codigo: '456123' });
		_resetRateLimits();
		const c1 = await (cli as any).llamar('/auth/verify/phone/confirm', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: j({ code: '456123' })
		});
		expect(c1.status).toBe(200);
		expect(c1.body.verified).toBe(true);
		const f = await orm().select({ vphone: users.vphone }).from(users).where(eq(users.id, u.user_id)).limit(1);
		expect(f[0]!.vphone).toBe(TEL);
		// Reuso del mismo código → 400
		_resetRateLimits();
		await expect(confirmarVerificacion(u.user_id, 'phone_verify', 'vphone', '456123')).rejects.toMatchObject({ status: 400 });
	});
});
