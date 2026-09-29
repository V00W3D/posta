// Criterios de aceptación AUTH-03: login por username/email, 401 idéntico ×3,
// flags de cookie + Max-Age solo con recordarme, sin token en el body.
// TYPE: Functional — tests de aceptación AUTH-03 contra DB real (skip sin TEST_PG_DB).
import { describe, test, expect } from 'bun:test';
import { eq } from 'drizzle-orm';
import { req, HAS_DB, sufijo, _resetRateLimits } from './helpers.ts';
import { orm } from '../src/config/pgsql.ts';
import { users } from '../src/schema.ts';

const gate = HAS_DB ? test : test.skip;
const suf = sufijo();
const U = `lg_${suf}`;
const E = `${U}@ejemplo.com`;
const P = 'Clave1234!';

function login(identifier: string, password: string, recordarme?: boolean) {
	return req('/login', {
		method: 'POST',
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify({ identifier, password, recordarme })
	});
}

describe('AUTH-03 login (db)', () => {
	gate('alta del usuario de prueba', async () => {
		_resetRateLimits();
		const r = await req('/register', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ username: U, email: E, password: P, first_name: 'Log', last_names: ['In'] , acepta_terminos: true, mayor_13: true})
		});
		expect(r.status).toBe(201);
	});

	gate('login por username y por email (ci), 200 con 4 campos y sin token', async () => {
		_resetRateLimits();
		for (const id of [U, E, U.toUpperCase(), E.toUpperCase()]) {
			const { status, body, headers } = await login(id, P);
			expect(status).toBe(200);
			const b = body as Record<string, unknown>;
			expect(b['user_id']).toBeTruthy();
			expect(b['username']).toBe(U);
			expect(b['tipo_cuenta']).toBe('persona');
			expect(b['rol']).toBeTruthy();
			expect(b['token']).toBeUndefined();
			const sc = headers.get('set-cookie') ?? '';
			expect(sc).toContain('posta_sid=');
			expect(sc).toContain('HttpOnly');
			expect(sc).toContain('Path=/');
		}
	});

	gate('401 idéntico: inexistente, clave errónea y borrada', async () => {
		_resetRateLimits();
		const a = await login(`nadie_${suf}`, P);
		const b = await login(U, 'Malísima1!');
		// Marca borrada y reintenta con la clave correcta.
		await orm().update(users).set({ deleted: true }).where(eq(users.username, U));
		const c = await login(U, P);
		await orm().update(users).set({ deleted: false }).where(eq(users.username, U));
		for (const r of [a, b, c]) {
			expect(r.status).toBe(401);
			const sinId = (b: unknown) => {
				const c = structuredClone(b) as { error: Record<string, unknown> };
				delete c.error.request_id;
				return c;
			};
			expect(sinId(r.body)).toEqual(sinId(a.body));
		}
	});

	gate('Max-Age solo con recordarme', async () => {
		_resetRateLimits();
		const sin = await login(U, P, false);
		expect(sin.status).toBe(200);
		expect(sin.headers.get('set-cookie') ?? '').not.toContain('Max-Age');
		const con = await login(U, P, true);
		expect(con.status).toBe(200);
		expect(con.headers.get('set-cookie') ?? '').toContain(`Max-Age=${30 * 24 * 60 * 60}`);
	});
});
