// TYPE: Functional
// ROLE: Tests AUTH-08 (verificación email con HMAC: feliz/bloqueo, sin choques, reenvío 429).
// RESPONSIBILITY: Probar los 3 CA de AUTH-08 contra la app y los servicios reales.
// MAIN OPERATION: CA-AUTH-08-0{1,2,3} — feliz+5to bloqueo, mismo código en 2 usuarios, reenvío <60s→429.
import { describe, expect, test } from 'bun:test';
import { HAS_DB, _resetRateLimits, loguear, registrar } from './helpers.ts';
import { confirmarVerificacion, pedirVerificacion } from '../src/modules/auth/services/verify.ts';
import { emitir } from '../src/modules/auth/services/tokens.ts';
import { orm } from '../src/config/pgsql.ts';
import { users } from '../src/schema.ts';
import { eq } from 'drizzle-orm';

const j = (b: unknown) => JSON.stringify(b);

describe.skipIf(!HAS_DB)('AUTH-08 HMAC', () => {
	test('CA-AUTH-08-01: correcto verifica; incorrecto cuenta; al quinto se bloquea', async () => {
		_resetRateLimits();
		const u = await registrar(`a08a${Math.random().toString(36).slice(2, 8)}`);
		// feliz con código conocido (HMAC incluye user_id|kind|código)
		await emitir({ userId: u.user_id, kind: 'email_verify', ttlSecs: 600, payload: u.email, codigo: '123456' });
		await confirmarVerificacion(u.user_id, 'email_verify', 'vemail', '123456');
		const f = await orm().select({ vemail: users.vemail }).from(users).where(eq(users.id, u.user_id)).limit(1);
		expect(f[0]!.vemail).toBe(u.email);
		// nuevo código: 4 fallos → 400, 5to → 429 bloqueado
		await emitir({ userId: u.user_id, kind: 'email_verify', ttlSecs: 600, payload: u.email, codigo: '654321' });
		for (let i = 0; i < 4; i++) {
			_resetRateLimits();
			await expect(confirmarVerificacion(u.user_id, 'email_verify', 'vemail', '000000')).rejects.toMatchObject({ status: 400 });
		}
		_resetRateLimits();
		await expect(confirmarVerificacion(u.user_id, 'email_verify', 'vemail', '000000')).rejects.toMatchObject({ status: 429 });
	});

	test('CA-AUTH-08-02: dos usuarios con el mismo código no chocan', async () => {
		_resetRateLimits();
		const s = Math.random().toString(36).slice(2, 8);
		const a = await registrar(`a08b${s}`);
		const b = await registrar(`a08c${s}`);
		await emitir({ userId: a.user_id, kind: 'email_verify', ttlSecs: 600, payload: a.email, codigo: '777777' });
		await emitir({ userId: b.user_id, kind: 'email_verify', ttlSecs: 600, payload: b.email, codigo: '777777' });
		_resetRateLimits();
		await confirmarVerificacion(a.user_id, 'email_verify', 'vemail', '777777');
		_resetRateLimits();
		await confirmarVerificacion(b.user_id, 'email_verify', 'vemail', '777777');
		const fa = await orm().select({ vemail: users.vemail }).from(users).where(eq(users.id, a.user_id)).limit(1);
		const fb = await orm().select({ vemail: users.vemail }).from(users).where(eq(users.id, b.user_id)).limit(1);
		expect(fa[0]!.vemail).toBe(a.email);
		expect(fb[0]!.vemail).toBe(b.email);
	});

	test('CA-AUTH-08-03: reenvío antes de 60 s da 429 con Retry-After', async () => {
		_resetRateLimits();
		const u = await registrar(`a08d${Math.random().toString(36).slice(2, 8)}`);
		const cli = await loguear(u.username);
		const r1 = await (cli as any).llamar('/auth/verify/email/send', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: j({ value: u.email })
		});
		expect(r1.status).toBe(200);
		expect(r1.body.expires_in_secs).toBe(600);
		_resetRateLimits();
		const r2 = await (cli as any).llamar('/auth/verify/email/send', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: j({ value: u.email })
		});
		expect(r2.status).toBe(429);
		expect(r2.headers.get('retry-after')).not.toBeNull();
		// pedirVerificacion directo también frena el reenvío
		await expect(pedirVerificacion(u.user_id, 'email_verify', u.email)).rejects.toMatchObject({ status: 429 });
	});
});
