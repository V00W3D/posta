// TYPE: Functional
// ROLE: Suite de aceptación ADM-02 (cambiar rol, sin dejar sin admin).
// RESPONSIBILITY: Verificar 403/400/409/404 y promoción feliz de PATCH /admin/users/:id/rol.
// MAIN OPERATION: suite bun:test contra TEST_PG_DB=posta_test con helpers registrar/loguear.

import { describe, expect, test } from 'bun:test';
import { eq } from 'drizzle-orm';
import { orm } from '../src/config/pgsql.ts';
import { roles, users } from '../src/schema.ts';
import { HAS_DB, registrar, loguear, sufijo } from './helpers.ts';

const gate = HAS_DB ? test : test.skip;

async function hacerAdmin(userId: string): Promise<void> {
	const filas = await orm().select({ id: roles.id }).from(roles).where(eq(roles.name, 'admin')).limit(1);
	await orm().update(users).set({ roleId: filas[0].id }).where(eq(users.id, userId));
}

function parcheo(rol: unknown) {
	return { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ role: rol }) };
}

describe('ADM-02 cambiar rol', () => {
	gate('CA-ADM-02-01: último admin y auto-quite 409; feliz, 403, 400 y 404', async () => {
		const s = sufijo();
		const adm = await registrar(`adm02a_${s}`);
		await hacerAdmin(adm.user_id);
		const ca = await loguear(adm.username);
		const otro = await registrar(`adm02b_${s}`);
		const co = await loguear(otro.username);

		// Sin admin: 403 en el endpoint de rol.
		const nul = '00000000-0000-0000-0000-000000000000';
		const fbd = await co.llamar(`/admin/users/${otro.user_id}/rol`, parcheo('admin'));
		expect(fbd.status).toBe(403);

		// Promoción feliz user→admin.
		const promo = await ca.llamar(`/admin/users/${otro.user_id}/rol`, parcheo('admin'));
		expect(promo.status).toBe(200);
		expect((promo.body as { role: string }).role).toBe('admin');

		// Rol inválido: 400.
		const malo = await ca.llamar(`/admin/users/${otro.user_id}/rol`, parcheo('superadmin'));
		expect(malo.status).toBe(400);

		// Inexistente: 404.
		const nf = await ca.llamar(`/admin/users/${nul}/rol`, parcheo('user'));
		expect(nf.status).toBe(404);

		// Auto-quite siendo 2 admins: 409 (el servicio lo frena siempre).
		const aq = await ca.llamar(`/admin/users/${adm.user_id}/rol`, parcheo('user'));
		expect(aq.status).toBe(409);

		// Degradar al otro admin de vuelta a user: 200 (sigue habiendo un admin).
		const demo = await ca.llamar(`/admin/users/${otro.user_id}/rol`, parcheo('user'));
		expect(demo.status).toBe(200);
		expect((demo.body as { role: string }).role).toBe('user');

		// Último admin no puede perder el rol: 409.
		const ult = await ca.llamar(`/admin/users/${adm.user_id}/rol`, parcheo('user'));
		expect(ult.status).toBe(409);
	});
});
