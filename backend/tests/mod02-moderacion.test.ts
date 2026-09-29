// TYPE: Functional
// ROLE: Suite de aceptación MOD-02 (cola de moderación y suspensiones).
// RESPONSIBILITY: Verificar acciones, suspensión (login 403/401, sesiones revocadas, caja sin contenido) y freno admin-sobre-admin.
// MAIN OPERATION: suite bun:test contra TEST_PG_DB=posta_test con helpers req/registrar/loguear.
import { describe, expect, test } from 'bun:test';
import { eq } from 'drizzle-orm';
import { orm } from '../src/config/pgsql.ts';
import { reportes, roles, users } from '../src/schema.ts';
import { HAS_DB, registrar, loguear, sufijo, req, _resetRateLimits } from './helpers.ts';

const gate = HAS_DB ? test : test.skip;
const suf = sufijo();

async function hacerAdmin(userId: string): Promise<void> {
	const filas = await orm().select({ id: roles.id }).from(roles).where(eq(roles.name, 'admin')).limit(1);
	await orm().update(users).set({ roleId: filas[0].id }).where(eq(users.id, userId));
}

describe('MOD-02 moderación y suspensiones (db)', () => {
	let adminCookie = '';
	let adminId = '';
	let postaId = '';
	let autorId = '';
	let autorCookie = '';

	gate('arma admin, autor con posta y reporte', async () => {
		const ra = await registrar(`mod2adm_${suf}`);
		await hacerAdmin(ra.user_id);
		adminId = ra.user_id;
		adminCookie = (await loguear(ra.username)).cookie;
		const ru = await registrar(`mod2u_${suf}`);
		autorId = ru.user_id;
		const cu = await loguear(ru.username);
		autorCookie = cu.cookie;
		const p = await req('/postas', {
			method: 'POST',
			headers: { 'content-type': 'application/json', cookie: autorCookie, 'Idempotency-Key': crypto.randomUUID() },
			body: JSON.stringify({ categoria: 'propuesta', titulo: `Mod2 ${suf}`, zone: `Zona mod2 ${suf}` })
		});
		expect(p.status).toBe(201);
		postaId = (p.body as { id: string }).id;
		const rep = await req('/reportes', {
			method: 'POST',
			headers: { 'content-type': 'application/json', cookie: adminCookie },
			body: JSON.stringify({ objeto_tipo: 'posta', objeto_id: postaId, motivo: 'spam' })
		});
		expect([200, 201]).toContain(rep.status);
	});

	gate('cola agrupa por objeto con historial', async () => {
		const r = await req('/admin/moderacion', { headers: { cookie: adminCookie } });
		expect(r.status).toBe(200);
		const fila = (r.body as Record<string, unknown>[]).find((g) => g.objeto_id === postaId);
		expect(fila).toBeTruthy();
		expect(fila!.n_reportes).toBe(1);
		expect(fila!.autor_id).toBe(autorId);
		expect(fila!.historial).toBeTruthy();
	});

	gate('user común recibe 403 en la cola', async () => {
		const r = await req('/admin/moderacion', { headers: { cookie: autorCookie } });
		expect(r.status).toBe(403);
	});

	gate('ocultar saca la posta del feed y cierra reportes', async () => {
		const r = await req('/admin/moderacion/actuar', {
			method: 'POST',
			headers: { 'content-type': 'application/json', cookie: adminCookie },
			body: JSON.stringify({ objeto_tipo: 'posta', objeto_id: postaId, accion: 'ocultar', motivo: 'spam' })
		});
		expect(r.status).toBe(200);
		const d = await req(`/postas/${postaId}`);
		expect(d.status).toBe(404);
		const reps = await orm().select().from(reportes).where(eq(reportes.objetoId, postaId));
		expect(reps.every((x) => x.estado !== 'pendiente')).toBe(true);
		expect(reps[0]?.accion).toBe('ocultar');
	});

	gate('restaurar la devuelve al feed', async () => {
		const r = await req('/admin/moderacion/actuar', {
			method: 'POST',
			headers: { 'content-type': 'application/json', cookie: adminCookie },
			body: JSON.stringify({ objeto_tipo: 'posta', objeto_id: postaId, accion: 'restaurar', motivo: 'revisada' })
		});
		expect(r.status).toBe(200);
		const d = await req(`/postas/${postaId}`);
		expect(d.status).toBe(200);
	});

	gate('suspender revoca sesiones, bloquea login con 403 y vacía el feed', async () => {
		const ru = await registrar(`mod2s_${suf}`);
		const antes = await loguear(ru.username);
		const ps = await req('/postas', {
			method: 'POST',
			headers: { 'content-type': 'application/json', cookie: antes.cookie, 'Idempotency-Key': crypto.randomUUID() },
			body: JSON.stringify({ categoria: 'propuesta', titulo: `Mod2s ${suf}`, zone: `Zona mod2s ${suf}` })
		});
		expect(ps.status).toBe(201);
		const postaSusp = (ps.body as { id: string }).id;
		const rep = await req('/reportes', {
			method: 'POST',
			headers: { 'content-type': 'application/json', cookie: adminCookie },
			body: JSON.stringify({ objeto_tipo: 'perfil', objeto_id: ru.user_id, motivo: 'acoso' })
		});
		expect([200, 201]).toContain(rep.status);
		const s = await req('/admin/moderacion/actuar', {
			method: 'POST',
			headers: { 'content-type': 'application/json', cookie: adminCookie },
			body: JSON.stringify({ objeto_tipo: 'perfil', objeto_id: ru.user_id, accion: 'suspender', motivo: 'acoso', dias: 7 })
		});
		expect(s.status).toBe(200);
		// Sesión viva cae con 401.
		const me = await req('/auth/me', { headers: { cookie: antes.cookie } });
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
		expect((l.body as { error: Record<string, unknown> }).error.hasta).toBeTruthy();
		// Login con clave errónea: 401 genérico, sin oráculo.
		_resetRateLimits();
		const l2 = await req('/login', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ identifier: ru.username, password: 'Equivocada1!' })
		});
		expect(l2.status).toBe(401);
		// La caja sigue (parcela ocupada): el resumen la sigue contando,
		// pero su posta ya no se ve (detalle 404, feed sin ella).
		const pc = await req('/world/plots/resumen');
		expect(pc.status).toBe(200);
		const ds = await req(`/postas/${postaSusp}`);
		expect(ds.status).toBe(404);
		const feed = await req('/feed?limit=50');
		expect(feed.status).toBe(200);
		const ids = (feed.body as { id: string }[]).map((p) => p.id);
		expect(ids).not.toContain(postaSusp);
	});

	gate('admin no actúa sobre sí mismo ni sobre otro admin', async () => {
		const ra = await registrar(`mod2adm2_${suf}`);
		await hacerAdmin(ra.user_id);
		const ca = (await loguear(ra.username)).cookie;
		const rep = await req('/reportes', {
			method: 'POST',
			headers: { 'content-type': 'application/json', cookie: autorCookie },
			body: JSON.stringify({ objeto_tipo: 'perfil', objeto_id: ra.user_id, motivo: 'spam' })
		});
		expect([200, 201]).toContain(rep.status);
		const s = await req('/admin/moderacion/actuar', {
			method: 'POST',
			headers: { 'content-type': 'application/json', cookie: ca },
			body: JSON.stringify({ objeto_tipo: 'perfil', objeto_id: ra.user_id, accion: 'suspender', motivo: 'x', dias: 1 })
		});
		expect(s.status).toBe(403);
		const yo = await req('/admin/moderacion/actuar', {
			method: 'POST',
			headers: { 'content-type': 'application/json', cookie: adminCookie },
			body: JSON.stringify({ objeto_tipo: 'perfil', objeto_id: adminId, accion: 'advertir', motivo: 'x' })
		});
		expect(yo.status).toBe(403);
		const yo2 = await req('/reportes', {
			method: 'POST',
			headers: { 'content-type': 'application/json', cookie: autorCookie },
			body: JSON.stringify({ objeto_tipo: 'perfil', objeto_id: adminId, motivo: 'spam' })
		});
		expect([200, 201]).toContain(yo2.status);
		const yo3 = await req('/admin/moderacion/actuar', {
			method: 'POST',
			headers: { 'content-type': 'application/json', cookie: adminCookie },
			body: JSON.stringify({ objeto_tipo: 'perfil', objeto_id: adminId, accion: 'advertir', motivo: 'x' })
		});
		expect(yo3.status).toBe(403);
	});
});
