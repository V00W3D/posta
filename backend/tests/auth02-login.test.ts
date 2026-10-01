// TYPE: Functional
// ROLE: Tests AUTH-02 (login con cookie): 401 idéntico, recordarme, suspensión, 429.
// RESPONSIBILITY: Verificar los 4 criterios CA-AUTH-02 contra la app real.
// MAIN OPERATION: suite con TEST_PG_DB=posta_test; sin ella se saltea.
import { describe, test, expect } from 'bun:test';
import { req, registrar, sufijo, _resetRateLimits, CLAVE } from './helpers.ts';
import { orm } from '../src/config/pgsql.ts';
import { users } from '../src/schema.ts';
import { eq } from 'drizzle-orm';

const HAS_DB = Boolean(process.env.TEST_PG_DB);
const gate = HAS_DB ? test : test.skip;

async function login(path: string, identifier: string, password: string, extra: Record<string, unknown> = {}) {
	_resetRateLimits();
	return req(path, {
		method: 'POST',
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify({ identifier, password, ...extra })
	});
}

describe('AUTH-02 login', () => {
	gate('CA-AUTH-02-01: inexistente y clave incorrecta dan el mismo 401 (CU-AUTH-02-01)', async () => {
		const u = `a02_${sufijo()}`;
		await registrar(u);
		const fantasma = `nadie_${sufijo()}`;
		const t0 = Date.now();
		const r1 = await login('/auth/login', fantasma, 'Cualquiera1!');
		const t1 = Date.now();
		const r2 = await login('/auth/login', u, 'Malísima1!');
		const t2 = Date.now();
		for (const r of [r1, r2]) {
			expect(r.status).toBe(401);
			expect((r.body as { error: { code: string; message: string } }).error.code).toBe('UNAUTHORIZED');
			expect(JSON.stringify(r.body)).not.toMatch(/existe|registrad/i);
			expect((r.body as { token?: string }).token).toBeUndefined();
		}
		const e1 = (r1.body as { error: { code: string; message: string } }).error; const e2 = (r2.body as { error: { code: string; message: string } }).error; expect({ code: e1.code, message: e1.message }).toEqual({ code: e2.code, message: e2.message });
		// Tiempos comparables: el dummy hash iguala (tolerancia 10x por ruido de CI).
		const d1 = t1 - t0;
		const d2 = t2 - t1;
		expect(Math.max(d1, d2)).toBeLessThan(Math.max(50, Math.min(d1, d2) * 10 + 50));
	});

	gate('CA-AUTH-02-02: recordarme fija Max-Age 30d; sin él cookie de sesión (CU-AUTH-02-01)', async () => {
		const u = `a02r_${sufijo()}`;
		await registrar(u);
		const sesion = await login('/login', u, CLAVE);
		expect(sesion.status).toBe(200);
		const sc1 = sesion.headers.get('set-cookie') ?? '';
		expect(sc1).toContain('posta_sid=');
		expect(sc1).toContain('HttpOnly');
		expect(sc1).toContain('SameSite=Lax');
		expect(sc1).not.toContain('Max-Age');
		const rec = await login('/login', u, CLAVE, { recordarme: true });
		expect(rec.status).toBe(200);
		const sc2 = rec.headers.get('set-cookie') ?? '';
		expect(sc2).toContain(`Max-Age=${30 * 24 * 60 * 60}`);
		// Alias canónica: mismo 200 y cookie.
		const canon = await login('/auth/login', u, CLAVE);
		expect(canon.status).toBe(200);
		expect(canon.headers.get('set-cookie') ?? '').toContain('posta_sid=');
		expect((canon.body as { username: string }).username).toBe(u);
		// 200 sin token en el body + flag de verificación pendiente.
		expect((canon.body as { token?: string }).token).toBeUndefined();
		expect(typeof (canon.body as { email_verificado: unknown }).email_verificado).toBe('boolean');
	});

	gate('CA-AUTH-02-03: suspendida con clave correcta 403; con incorrecta 401 (CU-AUTH-02-01)', async () => {
		const u = `a02s_${sufijo()}`;
		const reg = await registrar(u);
		const hasta = new Date(Date.now() + 60 * 60 * 1000).toISOString();
		await orm().update(users).set({ suspendidoHasta: new Date(hasta), suspensionMotivo: 'spam' }).where(eq(users.id, reg.user_id));
		const mala = await login('/auth/login', u, 'Malísima1!');
		expect(mala.status).toBe(401);
		const buena = await login('/auth/login', u, CLAVE);
		expect(buena.status).toBe(403);
		const err = (buena.body as { error: { code: string; message: string } }).error;
		expect(err.code).toBe('suspendida');
		expect(JSON.stringify(buena.body)).toContain('suspendida');
		await orm().update(users).set({ suspendidoHasta: null, suspensionMotivo: null }).where(eq(users.id, reg.user_id));
	});

	gate('CA-AUTH-02-04: el límite devuelve 429 con Retry-After (CU-AUTH-02-01)', async () => {
		const u = `a02l_${sufijo()}`;
		await registrar(u);
		let ultima = await login('/auth/login', u, CLAVE);
		expect(ultima.status).toBe(200);
		// Agota la política login con claves malas hasta el 429.
		let r429: Awaited<ReturnType<typeof login>> | null = null;
		for (let i = 0; i < 30 && !r429; i++) {
			const r = await req('/auth/login', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ identifier: u, password: 'Malísima1!' })
			});
			if (r.status === 429) r429 = r;
		}
		expect(r429).not.toBeNull();
		expect(r429!.headers.get('retry-after')).toBeTruthy();
		_resetRateLimits();
	});
});
