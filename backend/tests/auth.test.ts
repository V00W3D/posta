// Contratos puros de auth: rate-limit, cookies y CSRF (sin DB).
// TYPE: Functional — tests de contrato sin base (rate-limit, cookies, CSRF).
import { describe, test, expect } from 'bun:test';
import {
	anotar,
	limpiar,
	_resetRateLimits,
	VENTANA_SEGS,
	MAX_INTENTOS
} from '../src/modules/auth/services/limites.ts';
import {
	setSessionCookie,
	clearSessionCookie,
	sesionDeCookieCruda,
	SESSION_COOKIE
} from '../src/modules/auth/guard.ts';
import { origenPermitido, DEFAULT_ORIGINS } from '../src/config/index.ts';

describe('rate-limit', () => {
	test('cuatro fallos pasan y el quinto es 429 con espera', () => {
		_resetRateLimits();
		for (let i = 0; i < MAX_INTENTOS - 1; i++) {
			expect(anotar('t', 'juan')).toBeNull();
		}
		const espera = anotar('t', 'juan');
		expect(espera).not.toBeNull();
		expect(espera!).toBeGreaterThan(0);
		expect(espera!).toBeLessThanOrEqual(VENTANA_SEGS);
	});
	test('el acierto limpia el cupo', () => {
		_resetRateLimits();
		for (let i = 0; i < MAX_INTENTOS - 1; i++) anotar('t2', 'ana');
		limpiar('t2', 'ana');
		expect(anotar('t2', 'ana')).toBeNull();
	});
	test('claves distintas no comparten cupo', () => {
		_resetRateLimits();
		for (let i = 0; i < MAX_INTENTOS; i++) anotar('t3', 'uno');
		expect(anotar('t3', 'uno')).not.toBeNull();
		expect(anotar('t3', 'otro')).toBeNull();
	});
});

describe('cookie de sesión', () => {
	test('set lleva flags y sin Secure en dev; persistente lleva Max-Age', () => {
		const c = setSessionCookie('abc', false);
		expect(c.startsWith(`${SESSION_COOKIE}=abc`)).toBe(true);
		expect(c).toContain('HttpOnly');
		expect(c).toContain('SameSite=Lax');
		expect(c).toContain('Path=/');
		expect(c).not.toContain('Max-Age');
		expect(c).not.toContain('Secure');
		expect(setSessionCookie('abc', true)).toContain(`Max-Age=${30 * 24 * 60 * 60}`);
	});
	test('clear expira la cookie', () => {
		expect(clearSessionCookie()).toContain('Max-Age=0');
	});
	test('lee posta_sid del header Cookie', () => {
		const c = { req: { header: () => 'otra=1; posta_sid=tok123; x=2' } };
		expect(sesionDeCookieCruda(c as never)).toBe('tok123');
		const vacia = { req: { header: () => '' } };
		expect(sesionDeCookieCruda(vacia as never)).toBeNull();
	});
});

describe('csrf por origen', () => {
	test('sin origin pasa y ajeno no', () => {
		expect(origenPermitido(DEFAULT_ORIGINS, null)).toBe(true);
		expect(origenPermitido(DEFAULT_ORIGINS, 'http://localhost:1420')).toBe(true);
		expect(origenPermitido(DEFAULT_ORIGINS, 'https://evil.com')).toBe(false);
	});
});

describe('GET /auth/me', () => {
	test('sin cookie es 401 sin decir cuál', async () => {
		const { createApp } = await import('../src/config/http.ts');
		const res = await createApp().request('/auth/me');
		expect(res.status).toBe(401);
		const body = (await res.json()) as { error?: { message?: string } };
		expect(body.error?.message).toBe('Credenciales inválidas');
	});
});
