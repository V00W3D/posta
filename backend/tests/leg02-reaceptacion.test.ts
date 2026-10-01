// TYPE: Functional
// ROLE: Reaceptación de LEG-02 (versión nueva obliga a aceptar de nuevo).
// RESPONSIBILITY: Probar que versión vieja fuerza banner y reaceptación en el siguiente ingreso.
// MAIN OPERATION: cada test pega a /register|/login|/auth/me|/me/terminos con DB real.

import { describe, test, expect } from 'bun:test';
import { eq } from 'drizzle-orm';
import { req, HAS_DB, sufijo, _resetRateLimits, cookieDe } from './helpers.ts';
import { orm } from '../src/config/pgsql.ts';
import { users } from '../src/schema.ts';
import { LEGALES_VERSION } from '../src/modules/legales/contenido.ts';
import { _resetIdem } from '../src/utils/idempotencia.ts';

const gate = HAS_DB ? test : test.skip;

const base = (suf: string) => ({
	username: `leg2_${suf}`,
	email: `leg2_${suf}@ejemplo.com`,
	password: 'Clave1234!',
	first_name: 'Legi',
	last_names: ['Dos'],
	acepta_terminos: true,
	mayor_13: true
});

describe('LEG-02 reaceptación ante versión nueva (db)', () => {
	gate('CA-LEG-02-01: subir la versión obliga a aceptar de nuevo en el siguiente ingreso', async () => {
		_resetRateLimits();
		_resetIdem();
		const suf = sufijo();
		const r = await req('/register', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify(base(suf))
		});
		expect(r.status).toBe(201);
		const userId = (r.body as { user_id: string }).user_id;
		// Simula que la versión vigente subió: lo aceptado queda viejo.
		await orm().update(users).set({ terminosVersion: '0.0.0' }).where(eq(users.id, userId));
		_resetRateLimits();
		const l = await req('/login', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ identifier: `leg2_${suf}`, password: 'Clave1234!' })
		});
		expect(l.status).toBe(200);
		const lb = l.body as { terminos_aceptados: boolean; terminos_version: string };
		expect(lb.terminos_aceptados).toBe(false);
		expect(lb.terminos_version).toBe(LEGALES_VERSION);
		const cookie = cookieDe(l);
		const me = await req('/auth/me', { headers: { cookie } });
		const mb = me.body as { terminos_aceptados: boolean; terminos_version: string };
		expect(mb.terminos_aceptados).toBe(false);
		expect(mb.terminos_version).toBe(LEGALES_VERSION);
		// Sin aceptar marca: 400 con el campo.
		const mala = await req('/me/terminos', {
			method: 'POST',
			headers: { 'content-type': 'application/json', cookie },
			body: JSON.stringify({ acepta_terminos: false, mayor_13: true })
		});
		expect(mala.status).toBe(400);
		// Acepta: se actualiza la versión y el banner desaparece.
		const acc = await req('/me/terminos', {
			method: 'POST',
			headers: { 'content-type': 'application/json', cookie },
			body: JSON.stringify({ acepta_terminos: true, mayor_13: true })
		});
		expect(acc.status).toBe(200);
		expect((acc.body as { version: string }).version).toBe(LEGALES_VERSION);
		const me2 = await req('/auth/me', { headers: { cookie } });
		expect((me2.body as { terminos_aceptados: boolean }).terminos_aceptados).toBe(true);
		const filas = await orm().select().from(users).where(eq(users.id, userId)).limit(1);
		expect(filas[0]!.terminosVersion).toBe(LEGALES_VERSION);
		expect(filas[0]!.terminosAt).toBeTruthy();
	});
});
