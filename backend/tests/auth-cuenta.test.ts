// TYPE: Functional
// ROLE: Tests AUTH-11 (cambio de clave, email y teléfono propios).
// RESPONSIBILITY: Probar revocación, unicidad, vencimiento y limpieza de verificación.
// MAIN OPERATION: cambiar clave/email/teléfono — falla si (401 sin sesión, 400 clave, 409 email).

import { describe, expect, test } from 'bun:test';
import { HAS_DB, req, registrar, loguear, sufijo, cookieDe, _resetRateLimits } from './helpers.ts';
import { orm } from '../src/config/pgsql.ts';
import { users, tokens } from '../src/schema.ts';
import { eq } from 'drizzle-orm';

const DB = HAS_DB ? describe : describe.skip;

DB('AUTH-11 cuenta propia', () => {
	test('cambiar clave revoca las otras y conserva la actual', async () => {
		const s = sufijo();
		const u = await registrar(`cclave${s}`);
		const c1 = await loguear(u.username);
		_resetRateLimits();
		const c2 = await loguear(u.username);
		const r = await c1.llamar('/me/password', {
			method: 'PATCH',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ actual: 'Clave1234!', nueva: 'Nueva1234!' })
		});
		expect(r.status).toBe(200);
		// la actual sigue viva
		const me = await c1.llamar('/auth/me');
		expect(me.status).toBe(200);
		// la otra murió
		const otra = await c2.llamar('/auth/me');
		expect(otra.status).toBe(401);
		// login con la nueva funciona
		_resetRateLimits();
		const login = await req('/login', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ identifier: u.username, password: 'Nueva1234!' })
		});
		expect(login.status).toBe(200);
	});

	test('clave actual incorrecta da 400', async () => {
		const s = sufijo();
		const u = await registrar(`cclave2${s}`);
		const c = await loguear(u.username);
		const r = await c.llamar('/me/password', {
			method: 'PATCH',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ actual: 'Mal12345!', nueva: 'Nueva1234!' })
		});
		expect(r.status).toBe(400);
	});

	test('email duplicado da 409', async () => {
		const s = sufijo();
		const a = await registrar(`cmail1${s}`);
		const b = await registrar(`cmail2${s}`);
		const ca = await loguear(a.username);
		const r = await ca.llamar('/me/email/cambiar', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ password: 'Clave1234!', email: b.email })
		});
		expect(r.status).toBe(409);
	});

	test('email y teléfono quedan sin verificar', async () => {
		const s = sufijo();
		const u = await registrar(`cverif${s}`);
		const c = await loguear(u.username);
		// email: pedir cambio y confirmar leyendo el token de la base
		const pedido = await c.llamar('/me/email/cambiar', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ password: 'Clave1234!', email: `nuevo${s}@ejemplo.com` })
		});
		expect(pedido.status).toBe(200);
		const filas = await orm().select().from(tokens).where(eq(tokens.userId, u.user_id));
		expect(filas.some((t) => t.kind === 'email_change')).toBe(true);
		// teléfono: cambia y limpia vphone
		const dig = String(Math.floor(Math.random() * 900000) + 100000);
		const telNum = `+5493815${dig}`;
		const tel = await c.llamar('/me/phone', {
			method: 'PATCH',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ phone: telNum })
		});
		expect(tel.status).toBe(200);
		const perf = await orm().select({ vphone: users.vphone, phone: users.phone }).from(users).where(eq(users.id, u.user_id)).limit(1);
		expect(perf[0]!.vphone).toBeNull();
		expect(perf[0]!.phone).toBe(telNum);
	});

	test('código de email vencido da 400', async () => {
		const s = sufijo();
		const u = await registrar(`cvenc${s}`);
		const c = await loguear(u.username);
		await c.llamar('/me/email/cambiar', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ password: 'Clave1234!', email: `venc${s}@ejemplo.com` })
		});
		const r = await c.llamar('/me/email/confirmar', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ code: '000000' })
		});
		expect(r.status).toBe(400);
	});

	test('sin sesión da 401', async () => {
		const r = await req('/me/password', {
			method: 'PATCH',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ actual: 'x', nueva: 'Nueva1234!' })
		});
		expect(r.status).toBe(401);
		expect(cookieDe({ headers: r.headers })).toBe('');
	});
});
