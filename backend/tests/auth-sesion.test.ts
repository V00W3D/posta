// Criterios de aceptación AUTH-05 contra DB real: rotación con reloj inyectable,
// gracia de 30 s, robo que revoca la familia, cuenta borrada → 401.
// TYPE: Functional — tests de aceptación de sesión/rotación/robo contra DB real.
import { describe, test, expect, afterEach } from 'bun:test';
import { sql } from 'drizzle-orm';
import { orm } from '../src/config/pgsql.ts';
import { fijarReloj, restablecerReloj } from '../src/modules/auth/services/tokens.ts';
import { HAS_DB, req, cookieDe, registrar, loguear, _resetRateLimits } from './helpers.ts';

const gate = HAS_DB ? test : test.skip;

afterEach(() => {
	restablecerReloj();
});

function crudoDe(cookie: string): string {
	return cookie.split('=')[1] ?? '';
}

describe('AUTH-05 sesión/rotación/robo (db)', () => {
	gate('fresco no rota; con >15 min rota y setea cookie nueva', async () => {
		const u = `rot${Math.random().toString(36).slice(2, 7)}`;
		await registrar(u);
		const c = await loguear(u);
		const r1 = await c.llamar('/auth/me');
		expect(r1.status).toBe(200);
		expect(r1.headers.get('set-cookie')).toBeNull();
		// Envejecer el token 16 min en la DB y adelantar el reloj igual.
		await orm().execute(sql`UPDATE tokens SET created_at = now() - INTERVAL '16 minutes' WHERE user_id = (SELECT id FROM users WHERE username = ${u}) AND kind = 'session' AND used_at IS NULL`);
		const t0 = Date.now();
		fijarReloj(() => t0);
		const r2 = await c.llamar('/auth/me');
		expect(r2.status).toBe(200);
		const nueva = r2.headers.get('set-cookie');
		expect(nueva).not.toBeNull();
		expect(nueva).toContain('posta_sid=');
		const viejo = crudoDe(c.cookie);
		const nuevo = crudoDe(cookieDe(r2));
		expect(nuevo.length).toBeGreaterThan(30);
		expect(nuevo).not.toBe(viejo);
	});

	gate('el token viejo vale dentro de la gracia y no después', async () => {
		const u = `gra${Math.random().toString(36).slice(2, 7)}`;
		await registrar(u);
		const c = await loguear(u);
		await orm().execute(sql`UPDATE tokens SET created_at = now() - INTERVAL '16 minutes' WHERE user_id = (SELECT id FROM users WHERE username = ${u}) AND kind = 'session' AND used_at IS NULL`);
		const t0 = Date.now();
		fijarReloj(() => t0);
		const r2 = await c.llamar('/auth/me');
		expect(r2.status).toBe(200);
		const cookieNueva = cookieDe(r2);
		const cookieVieja = c.cookie;
		// Dentro de la gracia (+10 s): el viejo resuelve al reemplazo.
		fijarReloj(() => t0 + 10_000);
		const rg = await req('/auth/me', { headers: { cookie: cookieVieja } });
		expect(rg.status).toBe(200);
		// Fuera de la gracia (+60 s): robo, 401 con cookie borrada.
		fijarReloj(() => t0 + 60_000);
		const rr = await req('/auth/me', { headers: { cookie: cookieVieja } });
		expect(rr.status).toBe(401);
		expect(rr.headers.get('set-cookie')).toContain('Max-Age=0');
		// La familia entera quedó revocada: el token nuevo tampoco vale.
		const rn = await req('/auth/me', { headers: { cookie: cookieNueva } });
		expect(rn.status).toBe(401);
	});

	gate('cuenta borrada da 401 uniforme', async () => {
		const u = `bor${Math.random().toString(36).slice(2, 7)}`;
		await registrar(u);
		const c = await loguear(u);
		await orm().execute(sql`UPDATE users SET deleted = true WHERE username = ${u}`);
		const r = await c.llamar('/auth/me');
		expect(r.status).toBe(401);
		expect((r.body as { error?: { message?: string } }).error?.message).toBe('Credenciales inválidas');
	});

	gate('GET /auth/me devuelve la identidad con sesión vigente', async () => {
		const u = `me${Math.random().toString(36).slice(2, 7)}`;
		await registrar(u);
		const c = await loguear(u);
		const r = await c.llamar('/auth/me');
		expect(r.status).toBe(200);
		const b = r.body as { user_id: string; username: string; tipo_cuenta: string; rol: string };
		expect(b.username).toBe(u);
		expect(b.user_id).toBe(c.user_id);
		expect(b.tipo_cuenta).toBe('persona');
		expect(b.rol).toBe('user');
	});

	gate('sin refresh: no queda POST /auth/refresh ni alias de refresh', async () => {
		_resetRateLimits();
		const r = await req('/auth/refresh', {
			method: 'POST',
			headers: { 'content-type': 'application/json', cookie: 'posta_sid=x' },
			body: '{}'
		});
		expect(r.status).toBe(404);
		const g = await import('../src/modules/auth/guard.ts');
		expect('refreshDeCookie' in g).toBe(false);
		expect('setRefreshCookie' in g).toBe(false);
	});
});

describe('AUTH-05 reloj inyectable (sin db)', () => {
	test('fijar/restablecer el reloj altera ahoraMs', async () => {
		const { ahoraMs, fijarReloj, restablecerReloj } = await import(
			'../src/modules/auth/services/tokens.ts'
		);
		fijarReloj(() => 1234567890000);
		expect(ahoraMs()).toBe(1234567890000);
		restablecerReloj();
		expect(Math.abs(ahoraMs() - Date.now())).toBeLessThan(5000);
	});
});
