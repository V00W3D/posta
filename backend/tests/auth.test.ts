// Contratos puros de auth: rate-limit, cookies y CSRF (sin DB).
// TYPE: Functional — tests de contrato sin base (rate-limit, cookies, CSRF).
import { describe, test, expect } from 'bun:test';
import {
	anotar,
	limpiar,
	_resetRateLimits,
	POLITICAS,
	VENTANA_SEGS,
	MAX_INTENTOS
} from '../src/modules/auth/services/limites.ts';
import {
	setSessionCookie,
	clearSessionCookie,
	rawSessionCookie,
	SESSION_COOKIE
} from '../src/modules/auth/guard.ts';
import { origenPermitido, DEFAULT_ORIGINS } from '../src/config/index.ts';

describe('rate-limit', () => {
	test('hasta el cupo pasa y al exceder es 429 con espera', () => {
		_resetRateLimits();
		const max = POLITICAS.recovery.max;
		for (let i = 0; i < max; i++) {
			expect(anotar('recovery', 'juan')).toBeNull();
		}
		const espera = anotar('recovery', 'juan');
		expect(espera).not.toBeNull();
		expect(espera!).toBeGreaterThan(0);
		expect(espera!).toBeLessThanOrEqual(POLITICAS.recovery.ventanaSecs);
	});
	test('pasada la ventana vuelve a permitir', () => {
		_resetRateLimits();
		const max = POLITICAS.recovery.max;
		const t0 = Date.now();
		for (let i = 0; i < max; i++) anotar('recovery', 'juan', t0);
		expect(anotar('recovery', 'juan', t0)).not.toBeNull();
		const despues = t0 + (POLITICAS.recovery.ventanaSecs + 1) * 1000;
		expect(anotar('recovery', 'juan', despues)).toBeNull();
	});
	test('el acierto limpia el cupo', () => {
		_resetRateLimits();
		for (let i = 0; i < MAX_INTENTOS - 1; i++) anotar('t2', 'ana');
		limpiar('t2', 'ana');
		expect(anotar('t2', 'ana')).toBeNull();
	});
	test('claves distintas no comparten cupo', () => {
		_resetRateLimits();
		for (let i = 0; i < MAX_INTENTOS + 1; i++) anotar('t3', 'uno');
		expect(anotar('t3', 'uno')).not.toBeNull();
		expect(anotar('t3', 'otro')).toBeNull();
	});
	test('la tabla trae las 10 políticas', () => {
		expect(Object.keys(POLITICAS).sort()).toEqual(
			['login', 'mapa_buscar', 'mensaje', 'posta_crear', 'recovery', 'register', 'reportar', 'seguir', 'subir', 'verify'].sort()
		);
	});
});

describe('cookie de sesión', () => {
	test('set lleva flags y sin Secure en dev; persistente lleva Max-Age', async () => {
		const { Hono } = await import('hono');
		const app = new Hono();
		app.get('/set', (c) => {
			setSessionCookie(c, 'abc', false);
			return c.text('ok');
		});
		app.get('/set-persist', (c) => {
			setSessionCookie(c, 'abc', true);
			return c.text('ok');
		});
		const r = await app.request('/set');
		const h = r.headers.get('set-cookie') ?? '';
		expect(h.startsWith(`${SESSION_COOKIE}=abc`)).toBe(true);
		expect(h).toContain('HttpOnly');
		expect(h).toContain('SameSite=Lax');
		expect(h).toContain('Path=/');
		expect(h).not.toContain('Max-Age');
		expect(h).not.toContain('Secure');
		const rp = await app.request('/set-persist');
		expect(rp.headers.get('set-cookie') ?? '').toContain(`Max-Age=${30 * 24 * 60 * 60}`);
	});
	test('clear expira la cookie', async () => {
		const { Hono } = await import('hono');
		const app = new Hono();
		app.get('/clear', (c) => {
			clearSessionCookie(c);
			return c.text('ok');
		});
		const r = await app.request('/clear');
		expect(r.headers.get('set-cookie') ?? '').toContain('Max-Age=0');
	});
	test('lee posta_sid del header Cookie', async () => {
		const { Hono } = await import('hono');
		const app = new Hono();
		app.get('/leer', (c) => c.text(rawSessionCookie(c) ?? 'nula'));
		const r = await app.request('/leer', { headers: { cookie: 'otra=1; posta_sid=tok123; x=2' } });
		expect(await r.text()).toBe('tok123');
		const rv = await app.request('/leer');
		expect(await rv.text()).toBe('nula');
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
