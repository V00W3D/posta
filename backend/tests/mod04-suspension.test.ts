// TYPE: Functional
// ROLE: Suite de aceptación MOD-04 (suspender una cuenta).
// RESPONSIBILITY: Verificar suspender/levantar/vencimiento: login 403, sesiones revocadas, vuelta al vencer.
// MAIN OPERATION: suite bun:test contra TEST_PG_DB=posta_test con helpers req/registrar/loguear.
import { describe, expect, test } from 'bun:test';
import { eq } from 'drizzle-orm';
import { orm } from '../src/config/pgsql.ts';
import { roles, users } from '../src/schema.ts';
import { HAS_DB, registrar, loguear, sufijo, req, _resetRateLimits } from './helpers.ts';

const gate = HAS_DB ? test : test.skip;
const suf = sufijo();

async function hacerAdmin(userId: string): Promise<void> {
	const filas = await orm().select({ id: roles.id }).from(roles).where(eq(roles.name, 'admin')).limit(1);
	await orm().update(users).set({ roleId: filas[0].id }).where(eq(users.id, userId));
}

describe('MOD-04 suspender una cuenta (db)', () => {
	let adminCookie = '';

	gate('CA-MOD-04-01 suspender bloquea login y revoca sesiones; levantar y vencer devuelven acceso', async () => {
		const ra = await registrar(`m4adm_${suf}`);
		await hacerAdmin(ra.user_id);
		adminCookie = (await loguear(ra.username)).cookie;
		const ru = await registrar(`m4u_${suf}`);
		const ses = await loguear(ru.username);
		const s = await req('/admin/moderacion/actuar', {
			method: 'POST',
			headers: { 'content-type': 'application/json', cookie: adminCookie },
			body: JSON.stringify({ objeto_tipo: 'perfil', objeto_id: ru.user_id, accion: 'suspender', motivo: 'reincide', dias: 7 })
		});
		expect(s.status).toBe(200);
		// Sesión viva cae con 401 genérico.
		const me = await req('/auth/me', { headers: { cookie: ses.cookie } });
		expect(me.status).toBe(401);
		// Login con clave correcta: 403 suspendida con hasta.
		_resetRateLimits();
		const l = await req('/login', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ identifier: ru.username, password: 'Clave1234!' })
		});
		expect(l.status).toBe(403);
		expect((l.body as { error: Record<string, unknown> }).error.code).toBe('suspendida');
		// Levantar devuelve el acceso.
		const lev = await req('/admin/moderacion/levantar', {
			method: 'POST',
			headers: { 'content-type': 'application/json', cookie: adminCookie },
			body: JSON.stringify({ user_id: ru.user_id })
		});
		expect(lev.status).toBe(200);
		_resetRateLimits();
		const l2 = await loguear(ru.username);
		expect(l2.cookie).toBeTruthy();
		// Suspender de nuevo y simular vencimiento: vuelve a entrar.
		const s2 = await req('/admin/moderacion/actuar', {
			method: 'POST',
			headers: { 'content-type': 'application/json', cookie: adminCookie },
			body: JSON.stringify({ objeto_tipo: 'perfil', objeto_id: ru.user_id, accion: 'suspender', motivo: 'reincide', dias: 1 })
		});
		expect(s2.status).toBe(200);
		await orm().update(users).set({ suspendidoHasta: new Date(Date.now() - 1000) }).where(eq(users.id, ru.user_id));
		_resetRateLimits();
		const l3 = await loguear(ru.username);
		expect(l3.cookie).toBeTruthy();
		await orm().update(users).set({ suspendidoHasta: null, suspensionMotivo: null }).where(eq(users.id, ru.user_id));
	});
});
