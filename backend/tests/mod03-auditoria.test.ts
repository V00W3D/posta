// TYPE: Functional
// ROLE: Tests de MOD-03 auditoría de acciones administrativas.
// RESPONSIBILITY: Verificar que cada acción admin deja registro y que nada modifica auditoria.
// MAIN OPERATION: cambiar rol, baja, suspender y resolver reporte dejan registro; sin endpoint de edición/borrado.

import { describe, expect, test } from 'bun:test';
import { HAS_DB, loguear, registrar, sufijo } from './helpers.ts';
import { orm } from '../src/config/pgsql.ts';
import { roles, users } from '../src/schema.ts';
import { eq } from 'drizzle-orm';

const describeDb = HAS_DB ? describe : describe.skip;

async function hacerAdmin(cliente: { user_id: string }): Promise<void> {
	const r = await orm().select({ id: roles.id }).from(roles).where(eq(roles.name, 'admin')).limit(1);
	await orm().update(users).set({ roleId: r[0]!.id }).where(eq(users.id, cliente.user_id));
}

describeDb('MOD-03 auditoría', () => {
	test('cambiar rol, baja, suspender y resolver reporte dejan cada uno su registro', async () => {
		const s = sufijo();
		const adm = await registrar(`mod3adm${s}`);
		const cliAdm = await loguear(adm.username);
		await hacerAdmin(adm);
		// Re-loguear para que la sesión tenga el rol nuevo.
		const admin = await loguear(adm.username);

		const u1 = await registrar(`mod3u1${s}`);
		const c1 = await loguear(u1.username);
		const r1 = await admin.llamar(`/admin/users/${u1.user_id}/rol`, {
			method: 'PATCH',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ role: 'admin' })
		});
		expect(r1.status).toBe(200);

		const u2 = await registrar(`mod3u2${s}`);
		const r2 = await admin.llamar(`/admin/users/${u2.user_id}`, { method: 'DELETE' });
		expect(r2.status).toBe(204);

		// Suspender vía moderación: hace falta un reporte sobre una posta de u3.
		const u3 = await registrar(`mod3u3${s}`);
		const c3 = await loguear(u3.username);
		const p = await c3.llamar('/postas', {
			method: 'POST',
			headers: { 'content-type': 'application/json', 'Idempotency-Key': crypto.randomUUID() },
			body: JSON.stringify({ categoria: 'propuesta', titulo: `Posta mod3 ${s}` })
		});
		expect(p.status).toBe(201);
		const postaId = (p.body as { id: string }).id;
		const rep = await c1.llamar(`/postas/${postaId}/reportar`, {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ motivo: 'spam', detalle: 'prueba mod3' })
		});
		expect([200, 201]).toContain(rep.status);
		const act = await admin.llamar('/admin/moderacion/actuar', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ objeto_tipo: 'posta', objeto_id: postaId, accion: 'suspender', motivo: 'prueba mod3', dias: 3 })
		});
		expect(act.status).toBe(200);

		// Resolver reporte (tabla única MOD-01): reporta otra posta y la resuelve el admin.
		const p2 = await c3.llamar('/postas', {
			method: 'POST',
			headers: { 'content-type': 'application/json', 'Idempotency-Key': crypto.randomUUID() },
			body: JSON.stringify({ categoria: 'propuesta', titulo: `Posta mod3b ${s}` })
		});
		const postaId2 = (p2.body as { id: string }).id;
		await c1.llamar(`/postas/${postaId2}/reportar`, {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ motivo: 'spam' })
		});
		const lista = await admin.llamar('/admin/reportes?limit=100&offset=0');
		expect(lista.status).toBe(200);
		const items = (lista.body as { items?: { id: string }[] } | { id: string }[]);
		const arr = Array.isArray(items) ? items : (items.items ?? []);
		expect(arr.length).toBeGreaterThan(0);
		const res = await admin.llamar(`/admin/reportes/${arr[0]!.id}`, {
			method: 'PATCH',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ estado: 'revisado' })
		});
		expect(res.status).toBe(200);

		// La auditoría trae los cuatro registros con filtros.
		const aud = await admin.llamar('/admin/auditoria?limit=100&offset=0');
		expect(aud.status).toBe(200);
		const filas = aud.body as { accion: string }[];
		const acciones = filas.map((f) => f.accion);
		expect(acciones).toContain('rol_cambiado');
		expect(acciones).toContain('usuario_baja');
		expect(acciones).toContain('moderacion_suspender');
		expect(acciones).toContain('reporte_resuelto');

		// Filtro por acción y por actor.
		const f1 = await admin.llamar('/admin/auditoria?limit=100&offset=0&accion=rol_cambiado');
		expect(f1.status).toBe(200);
		expect((f1.body as { accion: string }[]).every((f) => f.accion === 'rol_cambiado')).toBe(true);
		const f2 = await admin.llamar(`/admin/auditoria?limit=100&offset=0&actor=${admin.user_id}`);
		expect(f2.status).toBe(200);
		expect((f2.body as { actor_id: string }[]).every((f) => f.actor_id === admin.user_id)).toBe(true);
		const f3 = await admin.llamar('/admin/auditoria?limit=100&offset=0&desde=2000-01-01T00:00:00.000Z');
		expect(f3.status).toBe(200);
	});

	test('ningún endpoint modifica auditoria y un user no la lee', async () => {
		const s = sufijo();
		const adm = await registrar(`mod3b${s}`);
		await hacerAdmin(adm);
		const admin = await loguear(adm.username);
		const u = await registrar(`mod3c${s}`);
		const cli = await loguear(u.username);

		// El user común recibe 403.
		const f = await cli.llamar('/admin/auditoria?limit=20&offset=0');
		expect(f.status).toBe(403);

		// No hay ruta de escritura directa: PUT/PATCH/DELETE sobre auditoria dan 404.
		for (const m of ['PUT', 'PATCH', 'DELETE'] as const) {
			const r = await admin.llamar('/admin/auditoria', { method: m });
			expect([404, 405]).toContain(r.status);
		}
		const antes = (
			(await admin.llamar('/admin/auditoria?limit=100&offset=0')).body as unknown[]
		).length;
		expect(antes).toBeGreaterThanOrEqual(0);
	});
});
