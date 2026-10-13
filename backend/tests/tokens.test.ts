import { describe, expect, test } from 'bun:test';
import { SINGLE_USE, MAX_CODE_ATTEMPTS, type TokenKind } from '../src/api/modules/auth/session.ts';
import { TOKEN_KIND } from '../src/contracts/enums.ts';
import { VERIFY_SECS } from '../src/api/modules/auth/verify.ts';
import { RECOVERY_SECS } from '../src/api/modules/auth/recovery.ts';
import { EMAIL_CHANGE_SECS, PHONE_CHANGE_SECS } from '../src/api/modules/auth/account-svc.ts';
import { DAY_SECS } from '../src/api/modules/auth/export-data.ts';

// F3/H3: matriz kind → ttl + un solo uso. Emisor y consumidor van en comentarios
// (hechos estáticos del grafo: searchCode para códigos, searchLong para largos).
describe('token matrix', () => {
	const ttl: Record<TokenKind, number> = {
		session: 0, // ttl variable (SESSION_HOURS/DAYS según recordar)
		email_verify: VERIFY_SECS,
		phone_verify: VERIFY_SECS,
		recovery: RECOVERY_SECS,
		email_change: EMAIL_CHANGE_SECS,
		phone_change: PHONE_CHANGE_SECS,
		datos_export: DAY_SECS
	};
	test('base kinds plus extended ones cover every emitter', () => {
		expect([...TOKEN_KIND].sort()).toEqual(['email_verify', 'phone_verify', 'recovery', 'session']);
		expect(Object.keys(ttl).sort()).toEqual([
			'datos_export',
			'email_change',
			'email_verify',
			'phone_change',
			'phone_verify',
			'recovery',
			'session'
		]);
	});
	test('single-use revokes previous of same (user, kind); session and export survive', () => {
		for (const k of ['email_verify', 'phone_verify', 'recovery', 'email_change', 'phone_change'] as const)
			expect(SINGLE_USE.has(k)).toBe(true);
		expect(SINGLE_USE.has('session')).toBe(false);
		expect(SINGLE_USE.has('datos_export')).toBe(false);
	});
	test('ttls stay put (verify 10m, recovery 1h, changes 15m, export 1d)', () => {
		expect(VERIFY_SECS).toBe(600);
		expect(RECOVERY_SECS).toBe(3600);
		expect(EMAIL_CHANGE_SECS).toBe(900);
		expect(PHONE_CHANGE_SECS).toBe(900);
		expect(DAY_SECS).toBe(86_400);
		expect(ttl.email_verify).toBe(600);
	});
	test('code attempts stay at 5 per token', () => {
		expect(MAX_CODE_ATTEMPTS).toBe(5);
	});
});
