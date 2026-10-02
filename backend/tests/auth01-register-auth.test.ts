// TYPE: Functional
// ROLE: Aceptación de AUTH-01 canónica (POST /auth/register con sesión).
// RESPONSIBILITY: Probar 201 usuario+cookie+parcela, 409 con sugerencia, atomicidad y sin secretos.
// MAIN OPERATION: cada test pega a /auth/register contra DB real (solo con TEST_PG_DB).

// Solo corre contra TEST_PG_DB=posta_test (los helpers ya lo gatean).
import { describe, test, expect, afterEach } from 'bun:test';
import { and, eq, sql } from 'drizzle-orm';
import { req, HAS_DB, sufijo, cookieDe, _resetRateLimits } from './helpers.ts';
import { orm } from '../src/config/pgsql.ts';
import { parcelas, users } from '../src/schema.ts';
import { _resetIdem } from '../src/utils/idempotencia.ts';

const gate = HAS_DB ? test : test.skip;

const base = (suf: string, extra?: Record<string, unknown>) => ({
	username: `ra_${suf}`,
	email: `ra_${suf}@ejemplo.com`,
	password: 'Clave1234!',
	first_name: 'Regi',
	last_names: ['Stro'],
	acepta_terminos: true,
	mayor_13: true,
	...extra
});

afterEach(() => {
	_resetRateLimits();
	_resetIdem();
});

describe('AUTH-01 POST /auth/register (db)', () => {
	gate('CA-AUTH-01-01 · alta feliz de persona y de empresa: 201 usuario público + cookie + parcela', async () => {
		for (const tipo of ['persona', 'empresa']) {
			const suf = sufijo();
			const { status, body, headers } = await req('/auth/register', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify(base(suf, { tipo_cuenta: tipo }))
			});
			expect(status).toBe(201);
			const b = body as Record<string, unknown>;
			expect(b.user_id).toBeTruthy();
			expect(b.username).toBe(`ra_${suf}`);
			expect(b.tipo_cuenta).toBe(tipo);
			expect(b.rol).toBe('user');
			// Sin secretos ni teléfono en la respuesta.
			for (const k of Object.keys(b)) expect(['pass_hash', 'token_hash', 'token', 'phone', 'telefono', 'email'].includes(k)).toBe(false);
			const setCookie = headers.get('set-cookie') ?? '';
			expect(setCookie).toContain('posta_sid=');
			expect(setCookie).toContain('HttpOnly');
			// La cookie abre sesión: /auth/me responde el mismo usuario.
			const cookie = cookieDe({ headers });
			const me = await req('/auth/me', { headers: { cookie } });
			expect(me.status).toBe(200);
			expect((me.body as { user_id: unknown }).user_id).toBe(b.user_id);
			// Parcela asignada y ocupada para el usuario.
			const par = await orm()
				.select()
				.from(parcelas)
				.where(and(eq(parcelas.ocupanteId, b.user_id as string), eq(parcelas.ocupanteTipo, 'usuario'), eq(parcelas.estado, 'ocupada')))
				.limit(1);
			expect(par.length).toBe(1);
		}
	});

	gate('CA-AUTH-01-02 · usuario duplicado da 409 con sugerencia libre', async () => {
		const suf = sufijo();
		const primero = await req('/auth/register', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify(base(suf))
		});
		expect(primero.status).toBe(201);
		const dup = await req('/auth/register', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ ...base(`${suf}x`), username: `RA_${suf}` })
		});
		expect(dup.status).toBe(409);
		const err = (dup.body as { error: { code: string; message: string; sugerencia: string } }).error;
		expect(err.code).toBe('CONFLICT');
		expect(err.message).toContain('username');
		expect(typeof err.sugerencia).toBe('string');
		expect(err.sugerencia.length).toBeGreaterThan(0);
		// La sugerencia está libre: registrar con ella da 201.
		const conSug = await req('/auth/register', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ ...base(`${suf}y`), username: err.sugerencia, email: `sug_${suf}@ejemplo.com` })
		});
		expect(conSug.status).toBe(201);
	});

	gate('CA-AUTH-01-02b · la vieja /register también trae sugerencia ante duplicado', async () => {
		const suf = sufijo();
		const primero = await req('/register', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify(base(suf))
		});
		expect(primero.status).toBe(201);
		const dup = await req('/register', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ ...base(`${suf}x`), username: `RA_${suf}` })
		});
		expect(dup.status).toBe(409);
		expect((dup.body as { error: { sugerencia: string } }).error.sugerencia).toBeTruthy();
	});

	gate('CA-AUTH-01-03 · falla la parcela: no queda usuario huérfano', async () => {
		// Saboteo real: trigger que rompe todo insert en parcelas; el alta
		// debe fallar y la transacción no debe dejar el usuario creado.
		await orm().execute(sql`CREATE OR REPLACE FUNCTION auth01_romper_parcela() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'auth01 sabotaje parcela'; END; $$`);
		await orm().execute(sql`DROP TRIGGER IF EXISTS auth01_sabotaje ON "parcelas"`);
		await orm().execute(sql`CREATE TRIGGER auth01_sabotaje BEFORE INSERT ON "parcelas" FOR EACH ROW EXECUTE FUNCTION auth01_romper_parcela()`);
		try {
			const suf = sufijo();
			const payload = base(suf);
			const r = await req('/auth/register', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify(payload)
			});
			expect(r.status).toBe(500);
			const huérfanos = await orm().select({ id: users.id }).from(users).where(eq(users.email, payload.email)).limit(1);
			expect(huérfanos.length).toBe(0);
		} finally {
			await orm().execute(sql`DROP TRIGGER IF EXISTS auth01_sabotaje ON "parcelas"`);
			await orm().execute(sql`DROP FUNCTION IF EXISTS auth01_romper_parcela()`);
		}
	});

	gate('CA-AUTH-01-04 · la respuesta no contiene pass_hash (ni token ni teléfono)', async () => {
		const suf = sufijo();
		const digitos = Array.from(suf).map((ch) => String(ch.charCodeAt(0) % 10)).join('').padEnd(6, '0');
		const tel = `+54 9 381 ${digitos}01`.slice(0, 20);
		const conTel = { ...base(suf), phone: tel };
		const { status, body } = await req('/auth/register', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify(conTel)
		});
		expect(status).toBe(201);
		const plano = JSON.stringify(body);
		expect(plano).not.toContain('pass_hash');
		expect(plano).not.toContain('token');
		expect(plano).not.toContain(digitos);
		expect(Object.keys(body as object).sort()).toEqual(['rol', 'terminos_aceptados', 'terminos_version', 'tipo_cuenta', 'user_id', 'username']);
	});

	gate('400 con campo: clave débil y términos sin aceptar', async () => {
		const debil = await req('/auth/register', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ ...base(sufijo()), password: 'corta1!a' })
		});
		expect(debil.status).toBe(400);
		expect((debil.body as { error: { code: string } }).error.code).toBe('VALIDATION');
		const sinTerminos = await req('/auth/register', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ ...base(sufijo()), acepta_terminos: false })
		});
		expect(sinTerminos.status).toBe(400);
		expect(JSON.stringify(sinTerminos.body)).toContain('acepta_terminos');
	});

	gate('429 con Retry-After si excede la política register', async () => {
		// 20 anotaciones directas (sin 20 Argon2 por HTTP) y el 21 sale por HTTP.
		const { anotarAsync } = await import('../src/modules/auth/services/limites.ts');
		for (let i = 0; i < 20; i++) await anotarAsync('register', 'register:ip:unknown');
		const r = await req('/auth/register', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ ...base(`${sufijo()}x`), username: `rr${sufijo()}x` })
		});
		expect(r.status).toBe(429);
		expect(r.headers.get('retry-after')).not.toBeNull();
	}, 30000);
});
