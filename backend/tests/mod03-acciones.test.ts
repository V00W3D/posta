// TYPE: Functional
// ROLE: Suite de aceptación MOD-03 (acciones vía PATCH /admin/reportes/:id).
// RESPONSIBILITY: Verificar que cada acción cambia el objeto y cierra sus reportes con motivo obligatorio.
// MAIN OPERATION: suite bun:test contra TEST_PG_DB=posta_test con helpers req/registrar/loguear.
import { describe, expect, test } from 'bun:test';
import { eq } from 'drizzle-orm';
import { orm } from '../src/config/pgsql.ts';
import { auditoria, postas, reportes, roles, users } from '../src/schema.ts';
import { HAS_DB, registrar, loguear, sufijo, req, _resetRateLimits } from './helpers.ts';

const gate = HAS_DB ? test : test.skip;
const suf = sufijo();

async function hacerAdmin(userId: string): Promise<void> {
	const filas = await orm().select({ id: roles.id }).from(roles).where(eq(roles.name, 'admin')).limit(1);
	await orm().update(users).set({ roleId: filas[0].id }).where(eq(users.id, userId));
}

async function armarPostaReportada(adminCookie: string, tag: string): Promise<{ postaId: string; reporteId: string }> {
	const ru = await registrar(`mod3_${tag}_${suf}`);
	const cu = await loguear(ru.username);
	const p = await req('/postas', {
		method: 'POST',
		headers: { 'content-type': 'application/json', cookie: cu.cookie, 'Idempotency-Key': crypto.randomUUID() },
		body: JSON.stringify({ categoria: 'propuesta', titulo: `Mod3 ${tag} ${suf}`, zone: `Zona mod3 ${tag} ${suf}` })
	});
	expect(p.status).toBe(201);
	const postaId = (p.body as { id: string }).id;
	const rep = await req('/reportes', {
		method: 'POST',
		headers: { 'content-type': 'application/json', cookie: adminCookie },
		body: JSON.stringify({ objeto_tipo: 'posta', objeto_id: postaId, motivo: 'spam' })
	});
	expect([200, 201]).toContain(rep.status);
	const filas = await orm().select().from(reportes).where(eq(reportes.objetoId, postaId)).limit(1);
	expect(filas[0]?.id).toBeTruthy();
	return { postaId, reporteId: filas[0].id };
}

async function actuar(adminCookie: string, reporteId: string, cuerpo: Record<string, unknown>): Promise<{ status: number; body: unknown }> {
	return req(`/admin/reportes/${reporteId}`, {
		method: 'PATCH',
		headers: { 'content-type': 'application/json', cookie: adminCookie },
		body: JSON.stringify(cuerpo)
	});
}

describe('MOD-03 acciones de moderación vía PATCH (db)', () => {
	let adminCookie = '';

	gate('arma admin', async () => {
		const ra = await registrar(`mod3adm_${suf}`);
		await hacerAdmin(ra.user_id);
		adminCookie = (await loguear(ra.username)).cookie;
	});

	gate('CA-MOD-03-01: ocultar cambia la posta y cierra sus reportes', async () => {
		const { postaId, reporteId } = await armarPostaReportada(adminCookie, 'ocultar');
		const r = await actuar(adminCookie, reporteId, { accion: 'ocultar', motivo: 'spam grave' });
		expect(r.status).toBe(200);
		const d = await req(`/postas/${postaId}`);
		expect(d.status).toBe(404);
		const reps = await orm().select().from(reportes).where(eq(reportes.objetoId, postaId));
		expect(reps.length).toBeGreaterThan(0);
		expect(reps.every((x) => x.estado !== 'pendiente')).toBe(true);
		const aud = await orm().select().from(auditoria);
		expect(aud.some((a) => String(a.accion).includes('ocultar'))).toBe(true);
	});

	gate('CA-MOD-03-01: restaurar la devuelve', async () => {
		const { postaId, reporteId } = await armarPostaReportada(adminCookie, 'restaurar');
		await actuar(adminCookie, reporteId, { accion: 'ocultar', motivo: 'tapa' });
		const r = await actuar(adminCookie, reporteId, { accion: 'restaurar', motivo: 'revisada' });
		expect(r.status).toBe(200);
		const d = await req(`/postas/${postaId}`);
		expect(d.status).toBe(200);
	});

	gate('CA-MOD-03-01: advertir y descartar cierran reportes sin borrar', async () => {
		const a = await armarPostaReportada(adminCookie, 'advertir');
		const r1 = await actuar(adminCookie, a.reporteId, { accion: 'advertir', motivo: 'ojo con esto' });
		expect(r1.status).toBe(200);
		const d1 = await req(`/postas/${a.postaId}`);
		expect(d1.status).toBe(200);
		const b = await armarPostaReportada(adminCookie, 'descartar');
		const r2 = await actuar(adminCookie, b.reporteId, { accion: 'descartar', motivo: 'sin mérito' });
		expect(r2.status).toBe(200);
		const reps = await orm().select().from(reportes).where(eq(reportes.objetoId, b.postaId));
		expect(reps.every((x) => x.estado === 'descartado')).toBe(true);
	});

	gate('CA-MOD-03-01: suspender bloquea login y baja da de baja', async () => {
		const ru = await registrar(`mod3s_${suf}`);
		await req('/reportes', {
			method: 'POST',
			headers: { 'content-type': 'application/json', cookie: adminCookie },
			body: JSON.stringify({ objeto_tipo: 'perfil', objeto_id: ru.user_id, motivo: 'acoso' })
		});
		const fr = await orm().select().from(reportes).where(eq(reportes.objetoId, ru.user_id)).limit(1);
		const s = await actuar(adminCookie, fr[0].id, { accion: 'suspender', motivo: 'acoso', dias: 5 });
		expect(s.status).toBe(200);
		_resetRateLimits();
		const l = await req('/login', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ identifier: ru.username, password: 'Clave1234!' })
		});
		expect(l.status).toBe(403);
		const ru2 = await registrar(`mod3b_${suf}`);
		await req('/reportes', {
			method: 'POST',
			headers: { 'content-type': 'application/json', cookie: adminCookie },
			body: JSON.stringify({ objeto_tipo: 'perfil', objeto_id: ru2.user_id, motivo: 'spam' })
		});
		const fr2 = await orm().select().from(reportes).where(eq(reportes.objetoId, ru2.user_id)).limit(1);
		const bj = await actuar(adminCookie, fr2[0].id, { accion: 'dar de baja', motivo: 'spam reiterado' });
		expect(bj.status).toBe(200);
		const u = await orm().select({ d: users.deleted }).from(users).where(eq(users.id, ru2.user_id)).limit(1);
		expect(u[0]?.d).toBe(true);
		const reps = await orm().select().from(reportes).where(eq(reportes.objetoId, ru2.user_id));
		expect(reps.every((x) => x.estado !== 'pendiente')).toBe(true);
	});

	gate('CA-MOD-03-01: sin motivo es 400 y sobre admin es 403', async () => {
		const { reporteId } = await armarPostaReportada(adminCookie, 'motivo');
		const sin = await actuar(adminCookie, reporteId, { accion: 'ocultar' });
		expect(sin.status).toBe(400);
		const ra = await registrar(`mod3adm2_${suf}`);
		await hacerAdmin(ra.user_id);
		await req('/reportes', {
			method: 'POST',
			headers: { 'content-type': 'application/json', cookie: adminCookie },
			body: JSON.stringify({ objeto_tipo: 'perfil', objeto_id: ra.user_id, motivo: 'spam' })
		});
		const fr = await orm().select().from(reportes).where(eq(reportes.objetoId, ra.user_id)).limit(1);
		const sob = await actuar(adminCookie, fr[0].id, { accion: 'advertir', motivo: 'x' });
		expect(sob.status).toBe(403);
	});

	gate('PATCH legacy con estado sigue funcionando', async () => {
		const { reporteId } = await armarPostaReportada(adminCookie, 'legacy');
		const r = await actuar(adminCookie, reporteId, { estado: 'revisado' });
		expect(r.status).toBe(200);
		expect((r.body as { estado: string }).estado).toBe('revisado');
		const _ = await orm().select({ d: postas.deleted }).from(postas).limit(1);
		expect(true).toBe(true);
	});
});
