// TYPE: Functional
// ROLE: Suite de aceptación POST-05 (catálogos cacheables, admin categorías, zona).
// RESPONSIBILITY: Verificar Cache-Control, alta/desactivación y zona dentro/fuera/malformada.
// MAIN OPERATION: suite bun:test contra TEST_PG_DB=posta_test con helpers req/registrar/loguear.

import { describe, expect, test } from 'bun:test';
import { eq } from 'drizzle-orm';
import { orm } from '../src/config/pgsql.ts';
import { categorias, roles, users } from '../src/schema.ts';
import { contiene } from '../src/modules/postas/services/zona.ts';
import { HAS_DB, req, registrar, loguear, postaDe, sufijo, _resetRateLimits } from './helpers.ts';

const gate = HAS_DB ? test : test.skip;

async function hacerAdmin(userId: string): Promise<void> {
	const filas = await orm().select({ id: roles.id }).from(roles).where(eq(roles.name, 'admin')).limit(1);
	await orm().update(users).set({ roleId: filas[0].id }).where(eq(users.id, userId));
}

describe('POST-05 catálogos y zonas', () => {
	gate('catálogos públicos con Cache-Control', async () => {
		_resetRateLimits();
		for (const p of ['/categorias', '/zonas']) {
			const r = await req(p);
			expect(r.status).toBe(200);
			expect(r.headers.get('cache-control')).toContain('public');
		}
		const pl = await req('/plantillas/propuesta');
		expect([200, 404]).toContain(pl.status);
		if (pl.status === 200) expect(pl.headers.get('cache-control')).toContain('public');
	});

	gate('zona/verificar: fuera sin error y borde', async () => {
		_resetRateLimits();
		const fuera = await req('/zona/verificar?lat=0&lng=0');
		expect(fuera.status).toBe(200);
		expect(fuera.body).toMatchObject({ dentro: false, zona: null, code: null, country: null });
		// Polígono malformado nunca lanza: contiene puro devuelve false.
		expect(contiene('no-es-array' as never, -26.8, -65.2)).toBe(false);
		expect(contiene([[1, 2]] as never, -26.8, -65.2)).toBe(false);
		expect(contiene([['a', 'b'], [null, null], [{}, {}]] as never, -26.8, -65.2)).toBe(false);
		// Cuadrado simple: dentro true, borde definido sin excepción.
		const sq: Array<[number, number]> = [[0, 0], [0, 10], [10, 10], [10, 0]];
		expect(contiene(sq, 5, 5)).toBe(true);
		expect(() => contiene(sq, 0, 5)).not.toThrow();
	});

	gate('admin agrega y desactiva; desactivada no se ofrece pero sus postas visibles', async () => {
		_resetRateLimits();
		const s = sufijo();
		const adm = await registrar(`post05a_${s}`);
		await hacerAdmin(adm.user_id);
		const ca = await loguear(adm.username);
		const slug = `cat_${s}`.toLowerCase();
		const alta = await ca.llamar('/admin/categorias', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ slug, label_es: `Cat ${s}` }) });
		expect(alta.status).toBe(201);
		const dup = await ca.llamar('/admin/categorias', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ slug, label_es: `Cat ${s}` }) });
		expect(dup.status).toBe(409);
		const u = await registrar(`post05u_${s}`);
		const cu = await loguear(u.username);
		// La desactivada no se ofrece: el alta con esa categoría da 400.
		const des = await ca.llamar(`/admin/categorias/${slug}/desactivar`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({}) });
		expect(des.status).toBe(200);
		const cat = await req('/categorias');
		expect((cat.body as Array<{ slug: string }>).some((c) => c.slug === slug)).toBe(false);
		const pl = await req(`/plantillas/${slug}`);
		expect(pl.status).toBe(404);
		const mala = await cu.llamar('/postas', { method: 'POST', headers: { 'content-type': 'application/json', 'Idempotency-Key': crypto.randomUUID() }, body: JSON.stringify({ categoria: slug, titulo: `X ${s}` }) });
		expect(mala.status).toBe(400);
		// Pero una posta creada antes sigue visible: reactivar vía flag no es endpoint, se prueba con propuesta.
		const id = await postaDe(cu, { categoria: 'propuesta' });
		await ca.llamar('/admin/categorias/propuesta/desactivar', { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({}) });
		const ver = await req(`/postas/${id}`);
		expect(ver.status).toBe(200);
		// Limpieza: reactivar propuesta para no romper otras suites.
		await orm().update(categorias).set({ active: true }).where(eq(categorias.slug, 'propuesta'));
		const noAdmin = await cu.llamar('/admin/categorias', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ slug: `ot_${s}`, label_es: 'Otra' }) });
		expect(noAdmin.status).toBe(403);
	});
});
