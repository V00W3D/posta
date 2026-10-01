// TYPE: Functional
// ROLE: Tests de aceptación AUTH-18 (restaurar la cuenta dentro del plazo).
// RESPONSIBILITY: Verificar que el login dentro de 30d restaura con parcela y pasado el plazo da 401.
// MAIN OPERATION: suite CA-AUTH-18-01 contra DB real (skip sin TEST_PG_DB).
import { describe, test, expect } from 'bun:test';
import { eq, sql } from 'drizzle-orm';
import { req, HAS_DB, registrar, loguear, sufijo, _resetRateLimits, CLAVE } from './helpers.ts';
import { orm } from '../src/config/pgsql.ts';
import { users } from '../src/schema.ts';

const gate = HAS_DB ? test : test.skip;

describe('AUTH-18 restaurar la cuenta durante el plazo (db)', () => {
	gate('CA-AUTH-18-01 dentro del plazo restaura con su parcela', async () => {
		const u = await registrar(`rest18_${sufijo()}`);
		const c = await loguear(u.username);
		const baja = await c.llamar('/me', {
			method: 'DELETE',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ password: CLAVE, confirmacion: 'BAJA' })
		});
		expect(baja.status).toBe(200);
		_resetRateLimits();
		const r = await req('/auth/login', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ identifier: u.username, password: CLAVE })
		});
		expect(r.status).toBe(200);
		expect(r.body).toMatchObject({ restaurada: true });
		const fila = await orm().select({ deleted: users.deleted, motivo: users.bajaMotivo }).from(users).where(eq(users.id, u.user_id)).limit(1);
		expect(fila[0]?.deleted).toBe(false);
		expect(fila[0]?.motivo).toBeNull();
		const perfil = await req(`/usuarios/${u.username}/perfil`);
		expect(perfil.status).toBe(200);
	});

	gate('CA-AUTH-18-01 pasado el plazo no restaura (401 genérico)', async () => {
		const u = await registrar(`rest18v_${sufijo()}`);
		const c = await loguear(u.username);
		await c.llamar('/me', {
			method: 'DELETE',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ password: CLAVE, confirmacion: 'BAJA' })
		});
		await orm().update(users).set({ deletedAt: sql`now() - interval '31 days'` }).where(eq(users.id, u.user_id));
		_resetRateLimits();
		const r = await req('/auth/login', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ identifier: u.username, password: CLAVE })
		});
		expect(r.status).toBe(401);
		expect(JSON.stringify(r.body)).toContain('Credenciales inválidas');
		const fila = await orm().select({ deleted: users.deleted }).from(users).where(eq(users.id, u.user_id)).limit(1);
		expect(fila[0]?.deleted).toBe(true);
	});
});
