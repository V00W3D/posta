// TYPE: Functional
// ROLE: Aceptación de LEG-03 (edad mínima 13 vía declaración).
// RESPONSIBILITY: Probar que declarar menos de 13 rechaza el alta sin crear cuenta.
// MAIN OPERATION: pega a /register y /auth/register con mayor_13=false y verifica 400 + cero filas.

import { describe, test, expect } from 'bun:test';
import { eq } from 'drizzle-orm';
import { req, HAS_DB, sufijo, _resetRateLimits } from './helpers.ts';
import { orm } from '../src/config/pgsql.ts';
import { users } from '../src/schema.ts';
import { _resetIdem } from '../src/utils/idempotencia.ts';

const gate = HAS_DB ? test : test.skip;

const base = (suf: string) => ({
	username: `edad_${suf}`,
	email: `edad_${suf}@ejemplo.com`,
	password: 'Clave1234!',
	first_name: 'Menor',
	last_names: ['Edad'],
	acepta_terminos: true,
	mayor_13: false
});

describe('LEG-03 edad mínima (db)', () => {
	gate('CA-LEG-03-01 una fecha por debajo del mínimo es rechazada sin crear cuenta', async () => {
		_resetRateLimits();
		_resetIdem();
		for (const ruta of ['/register', '/auth/register']) {
			const suf = sufijo();
			const body = { ...base(suf), username: `edad_${suf}`, email: `edad_${suf}@ejemplo.com` };
			const r = await req(ruta, {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify(body)
			});
			expect(r.status).toBe(400);
			expect(JSON.stringify(r.body)).toMatch('mayor_13');
			const filas = await orm().select({ id: users.id }).from(users).where(eq(users.email, body.email)).limit(1);
			expect(filas.length).toBe(0);
		}
	});
});
