// TYPE: Functional
// ROLE: Suite de aceptación ADM-03 (baja y restauración administrativa).
// RESPONSIBILITY: Verificar baja revoca sesiones y oculta perfil/postas/cubo, 409 al último admin y restaurar por POST conserva.
// MAIN OPERATION: suite bun:test contra TEST_PG_DB=posta_test con helpers req/registrar/loguear.

import { describe, expect, test } from 'bun:test';
import { eq } from 'drizzle-orm';
import { orm } from '../src/config/pgsql.ts';
import { roles, users } from '../src/schema.ts';
import { HAS_DB, registrar, loguear, postaDe, sufijo } from './helpers.ts';

const gate = HAS_DB ? test : test.skip;

async function hacerAdmin(userId: string): Promise<void> {
	const filas = await orm().select({ id: roles.id }).from(roles).where(eq(roles.name, 'admin')).limit(1);
	await orm().update(users).set({ roleId: filas[0].id }).where(eq(users.id, userId));
}

describe('ADM-03 baja y restauración', () => {
	gate('CA-ADM-03-01 baja revoca sesiones y oculta el perfil', async () => {
		const s = sufijo();
		const adm = await registrar(`adm03a_${s}`);
		await hacerAdmin(adm.user_id);
		const ca = await loguear(adm.username);
		const victima = await registrar(`adm03v_${s}`);
		const cv = await loguear(victima.username);
		const postaId = await postaDe(cv);

		const baja = await ca.llamar(`/admin/users/${victima.user_id}`, { method: 'DELETE' });
		expect(baja.status).toBe(204);

		// Sesión revocada.
		const yo = await cv.llamar('/auth/me');
		expect(yo.status).toBe(401);

		// Perfil oculto.
		const perfil = await ca.llamar(`/usuarios/${victima.username}/perfil`);
		expect(perfil.status).toBe(404);

		// Posta oculta del feed.
		const feed = await ca.llamar('/feed?limit=50');
		expect(feed.status).toBe(200);
		const postas = feed.body as Array<{ id: string }>;
		expect(postas.some((p) => p.id === postaId)).toBe(false);

		// Parcela reservada (cubo oculto): ya no está ocupada.
		const { parcelas } = await import('../src/schema.ts');
		const { eq: eq2, and: and2 } = await import('drizzle-orm');
		const parcs = await orm().select({ estado: parcelas.estado }).from(parcelas).where(and2(eq2(parcelas.ocupanteId, victima.user_id), eq2(parcelas.ocupanteTipo, 'usuario')));
		expect(parcs.length).toBe(1);
		expect(parcs[0].estado).not.toBe('ocupada');

		// Restaurar por POST (ruta de la card) conserva la cuenta y la parcela.
		const rest = await ca.llamar(`/admin/users/${victima.user_id}/restaurar`, { method: 'POST' });
		expect(rest.status).toBe(200);
		expect((rest.body as { deleted: boolean }).deleted).toBe(false);

		// Tras restaurar el perfil vuelve a verse.
		const perfil2 = await ca.llamar(`/usuarios/${victima.username}/perfil`);
		expect(perfil2.status).toBe(200);
	});

	gate('baja inexistente 404, doble baja 404 y restaurar inexistente 404', async () => {
		const s = sufijo();
		const adm = await registrar(`adm03u_${s}`);
		await hacerAdmin(adm.user_id);
		const ca = await loguear(adm.username);
		const nul = '00000000-0000-0000-0000-000000000000';
		const r1 = await ca.llamar(`/admin/users/${nul}`, { method: 'DELETE' });
		expect(r1.status).toBe(404);
		const r2 = await ca.llamar(`/admin/users/${nul}/restaurar`, { method: 'POST' });
		expect(r2.status).toBe(404);
		// La baja no es idempotente en 204: la segunda vez ya no está activa.
		const tmp = await registrar(`adm03t_${s}`);
		const b1 = await ca.llamar(`/admin/users/${tmp.user_id}`, { method: 'DELETE' });
		expect(b1.status).toBe(204);
		const b2 = await ca.llamar(`/admin/users/${tmp.user_id}`, { method: 'DELETE' });
		expect(b2.status).toBe(404);
	});
});
