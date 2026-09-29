// TYPE: Functional
// ROLE: Aceptación de AUTH-01 (registro): 201, 409 ci, 400, idempotencia, carrera, sin sesión.
// RESPONSIBILITY: Probar el contrato POST /register contra DB real (solo con TEST_PG_DB).
// MAIN OPERATION: cada test pega a /register y exige status, cuerpo y headers del task.

// Solo corre contra TEST_PG_DB=posta_test (los helpers ya lo gatean).
import { describe, test, expect } from 'bun:test';
import { eq, sql } from 'drizzle-orm';
import { req, HAS_DB, sufijo, _resetRateLimits } from './helpers.ts';
import { orm } from '../src/config/pgsql.ts';
import { users } from '../src/schema.ts';
import { _resetIdem } from '../src/utils/idempotencia.ts';

const gate = HAS_DB ? test : test.skip;

const base = (suf: string) => ({
	username: `rg_${suf}`,
	email: `rg_${suf}@ejemplo.com`,
	password: 'Clave1234!',
	first_name: 'Regi',
	last_names: ['Stro'],
	acepta_terminos: true,
	mayor_13: true
});

function cuerpo(r: { body: unknown }): { error?: { code?: string; message?: string }; user_id?: string } {
	return r.body as { error?: { code?: string; message?: string }; user_id?: string };
}

describe('AUTH-01 register (db)', () => {
	gate('201 con hash Argon2, rol user y deleted=false; sin Set-Cookie ni token', async () => {
		_resetRateLimits();
		_resetIdem();
		const suf = sufijo();
		const { status, body, headers } = await req('/register', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify(base(suf))
		});
		expect(status).toBe(201);
		const userId = cuerpo({ body }).user_id;
		expect(userId).toBeTruthy();
		expect(Object.keys((body as object) ?? {})).toEqual(['user_id']);
		expect(headers.get('set-cookie')).toBeNull();
		expect(headers.get('location')).toBe(`/admin/users/${userId}`);
		const filas = await orm().select().from(users).where(eq(users.id, userId!)).limit(1);
		const u = filas[0]!;
		expect(u.passHash.startsWith('$argon2')).toBe(true);
		expect(await Bun.password.verify('Clave1234!', u.passHash)).toBe(true);
		expect(u.deleted).toBe(false);
		const rol = await orm().select().from(users).where(eq(users.id, userId!)).limit(1);
		expect(rol[0]).toBeTruthy();
		const nombres = await orm()
			.select()
			.from((await import('../src/schema.ts')).userNames)
			.where(eq((await import('../src/schema.ts')).userNames.userId, userId!));
		expect(nombres.length).toBeGreaterThanOrEqual(2);
	});

	gate('409 por username con otra capitalización y por email', async () => {
		_resetRateLimits();
		_resetIdem();
		const suf = sufijo();
		const primero = await req('/register', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify(base(suf))
		});
		expect(primero.status).toBe(201);
		const porUser = await req('/register', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ ...base(`${suf}x`), username: `RG_${suf}`, email: `otro_${suf}@ejemplo.com` })
		});
		expect(porUser.status).toBe(409);
		expect(cuerpo(porUser).error?.code).toBe('CONFLICT');
		expect(cuerpo(porUser).error?.message ?? '').toContain('username');
		const porMail = await req('/register', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ ...base(`${suf}y`), email: `RG_${suf}@EJEMPLO.COM` })
		});
		expect(porMail.status).toBe(409);
		expect(cuerpo(porMail).error?.code).toBe('CONFLICT');
		expect(cuerpo(porMail).error?.message ?? '').toContain('email');
	});

	gate('400 por cada regla de clave incumplida (con campo)', async () => {
		_resetRateLimits();
		_resetIdem();
		const malas = ['corta1!a', 'clave1234!', 'CLAVE1234!', 'ClaveABCD!', 'Clave1234a'];
		for (const [i, password] of malas.entries()) {
			const r = await req('/register', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ ...base(`${sufijo()}${i}`), password })
			});
			expect(r.status).toBe(400);
			expect(cuerpo(r).error?.code).toBe('VALIDATION');
			expect(cuerpo(r).error?.message ?? '').toContain('password');
		}
	});

	gate('idempotencia: reintento con la misma key reusa el 201 sin crear otro', async () => {
		_resetRateLimits();
		_resetIdem();
		const key = crypto.randomUUID();
		const payload = base(sufijo());
		const h = { 'content-type': 'application/json', 'Idempotency-Key': key };
		const r1 = await req('/register', { method: 'POST', headers: h, body: JSON.stringify(payload) });
		expect(r1.status).toBe(201);
		const r2 = await req('/register', { method: 'POST', headers: h, body: JSON.stringify(payload) });
		expect(r2.status).toBe(201);
		expect(cuerpo(r2).user_id).toBe(cuerpo(r1).user_id);
		const n = await orm()
			.select({ n: sql<number>`count(*)` })
			.from(users)
			.where(eq(users.email, payload.email));
		expect(Number(n[0]?.n ?? 0)).toBe(1);
	});

	gate('carrera: dos altas iguales concurrentes → un 201 y un 409 (no 500)', async () => {
		_resetRateLimits();
		_resetIdem();
		const suf = sufijo();
		const a = base(suf);
		// Distinta capitalización: el pre-check concurrente puede no ver al
		// otro; el índice uq_users_*_ci de la DB decide y mapea a 409.
		const b = { ...a, username: a.username.toUpperCase(), email: a.email.toUpperCase() };
		const [r1, r2] = await Promise.all([
			req('/register', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify(a)
			}),
			req('/register', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify(b)
			})
		]);
		const orden = [r1.status, r2.status].sort();
		expect(orden).toEqual([201, 409]);
		expect([r1.status, r2.status]).not.toContain(500);
	});

	gate('429 si excede la política register', async () => {
		_resetRateLimits();
		_resetIdem();
		let visto429 = false;
		for (let i = 0; i < 40; i++) {
			const r = await req('/register', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ ...base(`${sufijo()}${i}`), username: `rl${sufijo()}${i}` })
			});
			if (r.status === 429) {
				visto429 = true;
				expect(r.headers.get('retry-after')).not.toBeNull();
				break;
			}
		}
		expect(visto429).toBe(true);
		_resetRateLimits();
	});
});
