// TYPE: Functional
// ROLE: Tests de MOD-05 auditoría de acciones administrativas.
// RESPONSIBILITY: Verificar que las acciones admin dejan registro y que nada modifica auditoria.
// MAIN OPERATION: CA-MOD-05-01 cuatro acciones dejan registro; CA-MOD-05-02 sin endpoint de escritura.

import { describe, expect, test } from 'bun:test';
import { HAS_DB, loguear, registrar, sufijo } from './helpers.ts';
import { orm } from '../src/config/pgsql.ts';
import { roles, users } from '../src/schema.ts';
import { eq } from 'drizzle-orm';

const describeDb = HAS_DB ? describe : describe.skip;

async function hacerAdmin(userId: string): Promise<void> {
	const r = await orm().select({ id: roles.id }).from(roles).where(eq(roles.name, 'admin')).limit(1);
	await orm().update(users).set({ roleId: r[0]!.id }).where(eq(users.id, userId));
}

describeDb('MOD-05 auditoría', () => {
	test('CA-MOD-05-01 cambiar rol, baja, suspender y resolver reporte dejan registro', async () => {
		const s = sufijo();
		const adm = await registrar(`m5adm${s}`);
		await hacerAdmin(adm.user_id);
		const admin = await loguear(adm.username);

		const u1 = await registrar(`m5u1${s}`);
		const c1 = await loguear(u1.username);
		expect((await admin.llamar(`/admin/users/${u1.user_id}/rol`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ role: 'admin' }) })).status).toBe(200);

		const u2 = await registrar(`m5u2${s}`);
		expect((await admin.llamar(`/admin/users/${u2.user_id}`, { method: 'DELETE' })).status).toBe(204);

		const u3 = await registrar(`m5u3${s}`);
		const c3 = await loguear(u3.username);
		const p = await c3.llamar('/postas', { method: 'POST', headers: { 'content-type': 'application/json', 'Idempotency-Key': crypto.randomUUID() }, body: JSON.stringify({ categoria: 'propuesta', titulo: `Posta m5 ${s}` }) });
		expect(p.status).toBe(201);
		const postaId = (p.body as { id: string }).id;
		await c1.llamar(`/postas/${postaId}/reportar`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ motivo: 'spam' }) });
		const act = await admin.llamar('/admin/moderacion/actuar', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ objeto_tipo: 'posta', objeto_id: postaId, accion: 'suspender', motivo: 'm5', dias: 3 }) });
		expect(act.status).toBe(200);

		const p2 = await c3.llamar('/postas', { method: 'POST', headers: { 'content-type': 'application/json', 'Idempotency-Key': crypto.randomUUID() }, body: JSON.stringify({ categoria: 'propuesta', titulo: `Posta m5b ${s}` }) });
		const postaId2 = (p2.body as { id: string }).id;
		await c1.llamar(`/postas/${postaId2}/reportar`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ motivo: 'spam' }) });
		const lista = await admin.llamar('/admin/reportes?limit=100&offset=0');
		const items = lista.body as { items?: { id: string }[] };
		const arr = Array.isArray(lista.body) ? (lista.body as { id: string }[]) : (items.items ?? []);
		const res = await admin.llamar(`/admin/reportes/${arr[0]!.id}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ estado: 'revisado' }) });
		expect(res.status).toBe(200);

		const aud = await admin.llamar('/admin/auditoria?limit=100&offset=0');
		expect(aud.status).toBe(200);
		const acciones = (aud.body as { accion: string }[]).map((f) => f.accion);
		for (const a of ['rol_cambiado', 'usuario_baja', 'moderacion_suspender', 'reporte_resuelto']) expect(acciones).toContain(a);

		const f1 = await admin.llamar('/admin/auditoria?limit=50&offset=0&accion=rol_cambiado');
		expect((f1.body as { accion: string }[]).every((f) => f.accion === 'rol_cambiado')).toBe(true);
		const f2 = await admin.llamar(`/admin/auditoria?limit=50&offset=0&actor=${admin.user_id}`);
		expect((f2.body as { actor_id: string }[]).every((f) => f.actor_id === admin.user_id)).toBe(true);
		const pag = await admin.llamar('/admin/auditoria?limit=5&offset=0');
		expect(pag.headers.get('x-total-count')).not.toBeNull();
		expect(pag.headers.get('x-has-more')).not.toBeNull();
	});

	test('CA-MOD-05-02 ningún endpoint modifica auditoria', async () => {
		const s = sufijo();
		const adm = await registrar(`m5b${s}`);
		await hacerAdmin(adm.user_id);
		const admin = await loguear(adm.username);
		const u = await registrar(`m5c${s}`);
		const cli = await loguear(u.username);
		expect((await cli.llamar('/admin/auditoria?limit=20&offset=0')).status).toBe(403);
		for (const m of ['POST', 'PUT', 'PATCH', 'DELETE'] as const) {
			const r = await admin.llamar('/admin/auditoria', { method: m });
			expect([404, 405]).toContain(r.status);
		}
	});
});
