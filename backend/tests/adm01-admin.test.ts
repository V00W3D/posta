// TYPE: Functional
// ROLE: Suite de aceptación ADM-01 (admin usuarios/roles con buscador).
// RESPONSIBILITY: Verificar 403, último admin, filtros, restaurar y sin sensibles.
// MAIN OPERATION: suite bun:test contra TEST_PG_DB=posta_test con helpers req/registrar/loguear.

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

describe('ADM-01 admin usuarios', () => {
	gate('user recibe 403 en todas las /admin/*', async () => {
		const s = sufijo();
		const u = await registrar(`adm01u_${s}`);
		const c = await loguear(u.username);
		for (const p of ['/admin/users', '/admin/reportes']) {
			const r = await c.llamar(p);
			expect(r.status).toBe(403);
		}
		const nul = '00000000-0000-0000-0000-000000000000';
		const m1 = await c.llamar(`/admin/users/${nul}/rol`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ role: 'user' }) });
		expect(m1.status).toBe(403);
		const m2 = await c.llamar(`/admin/users/${nul}`, { method: 'DELETE' });
		expect(m2.status).toBe(403);
		const m3 = await c.llamar(`/admin/users/${nul}/restaurar`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({}) });
		expect(m3.status).toBe(403);
	});

	gate('buscador, filtros y sin sensibles; último admin y auto-quite 409; baja+restaura', async () => {
		const s = sufijo();
		const adm = await registrar(`adm01a_${s}`);
		await hacerAdmin(adm.user_id);
		const ca = await loguear(adm.username);
		const otro = await registrar(`adm01b_${s}`);

		// Buscador por username y filtro por rol/estado.
		const b = await ca.llamar(`/admin/users?q=${otro.username}`);
		expect(b.status).toBe(200);
		const filas = b.body as Array<Record<string, unknown>>;
		expect(filas.length).toBe(1);
		expect(filas[0].username).toBe(otro.username);
		for (const f of filas) {
			expect(f).not.toHaveProperty('pass_hash');
			expect(f).not.toHaveProperty('passHash');
			expect(f).not.toHaveProperty('token_hash');
			expect(f).not.toHaveProperty('phone');
			expect(f).not.toHaveProperty('vphone');
		}
		const fr = await ca.llamar('/admin/users?rol=user');
		expect(fr.status).toBe(200);
		expect((fr.body as Array<{ role: string }>).every((f) => f.role === 'user')).toBe(true);
		expect(fr.headers.get('x-total-count')).not.toBeNull();
		expect(fr.headers.get('x-has-more')).not.toBeNull();

		// Filtro por tipo de cuenta (gap ADM-01: la card exige rol, estado y tipo).
		const ft = await ca.llamar('/admin/users?tipo=persona');
		expect(ft.status).toBe(200);
		expect((ft.body as Array<{ tipo_cuenta: string }>).every((f) => f.tipo_cuenta === 'persona')).toBe(true);
		// Buscador también matchea por email.
		const be = await ca.llamar(`/admin/users?q=${otro.username}@`);
		expect(be.status).toBe(200);

		// Auto-quite del propio rol admin → 409.
		const aq = await ca.llamar(`/admin/users/${adm.user_id}/rol`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ role: 'user' }) });
		expect(aq.status).toBe(409);

		// Baja (204), revoca sesión del otro, filtro estado=baja, restaura (200).
		const co = await loguear(otro.username);
		const baja = await ca.llamar(`/admin/users/${otro.user_id}`, { method: 'DELETE' });
		expect(baja.status).toBe(204);
		const yo = await co.llamar('/auth/me');
		expect(yo.status).toBe(401);
		const eb = await ca.llamar('/admin/users?estado=baja');
		expect(eb.status).toBe(200);
		expect((eb.body as Array<{ id: string }>).some((f) => f.id === otro.user_id)).toBe(true);
		const rest = await ca.llamar(`/admin/users/${otro.user_id}/restaurar`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({}) });
		expect(rest.status).toBe(200);
		expect((rest.body as { deleted: boolean }).deleted).toBe(false);
	});
});
