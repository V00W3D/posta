// TYPE: Functional
// ROLE: Tests AUTH-14 (cambiar contraseña: fallo no cambia nada).
// RESPONSIBILITY: Probar que la actual incorrecta da 400 sin rotar clave ni revocar sesiones.
// MAIN OPERATION: PATCH /me/password fallido — falla si (clave vieja inválida u otra sesión muerta).

import { describe, expect, test } from 'bun:test';
import { HAS_DB, registrar, loguear, sufijo, CLAVE, _resetRateLimits } from './helpers.ts';

const DB = HAS_DB ? describe : describe.skip;

DB('AUTH-14 cambiar contraseña', () => {
	test('CA-AUTH-14-01: actual incorrecta no cambia nada; correcta revoca las otras', async () => {
		const s = sufijo();
		const u = await registrar(`pw14${s}`);
		const c1 = await loguear(u.username);
		_resetRateLimits();
		const c2 = await loguear(u.username);
		// Intento fallido: 400 con campo actual
		const mal = await c1.llamar('/me/password', {
			method: 'PATCH',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ actual: 'Mal12345!', nueva: 'Nueva1234!' })
		});
		expect(mal.status).toBe(400);
		// Sin cambios: la clave vieja sigue válida y ambas sesiones viven
		_resetRateLimits();
		const vieja = await loguear(u.username, CLAVE);
		expect((await vieja.llamar('/auth/me')).status).toBe(200);
		expect((await c1.llamar('/auth/me')).status).toBe(200);
		expect((await c2.llamar('/auth/me')).status).toBe(200);
		// Intento correcto: 200, conserva la actual y revoca las otras
		const ok = await c1.llamar('/me/password', {
			method: 'PATCH',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ actual: CLAVE, nueva: 'Nueva1234!' })
		});
		expect(ok.status).toBe(200);
		expect((await c1.llamar('/auth/me')).status).toBe(200);
		expect((await c2.llamar('/auth/me')).status).toBe(401);
		_resetRateLimits();
		const nueva = await loguear(u.username, 'Nueva1234!');
		expect((await nueva.llamar('/auth/me')).status).toBe(200);
	});
});
