// Criterios de aceptación AUTH-12: baja voluntaria con clave, motivo,
// parcela reservada 30d sin mover a nadie, postas/perfil ocultos, login
// dentro del plazo restaura (+aviso), vencido no, admin no se restaura sola.
// TYPE: Functional — tests de aceptación AUTH-12 contra DB real (skip sin TEST_PG_DB).
import { describe, test, expect } from 'bun:test';
import { and, eq, sql } from 'drizzle-orm';
import { req, HAS_DB, registrar, loguear, sufijo, postaDe, _resetRateLimits, CLAVE } from './helpers.ts';
import { orm } from '../src/config/pgsql.ts';
import { parcelas, roles, users } from '../src/schema.ts';

const gate = HAS_DB ? test : test.skip;

async function hacerAdmin(userId: string): Promise<void> {
	const filas = await orm().select({ id: roles.id }).from(roles).where(eq(roles.name, 'admin')).limit(1);
	await orm().update(users).set({ roleId: filas[0].id }).where(eq(users.id, userId));
}

async function estadoParcela(userId: string): Promise<string | null> {
	const filas = await orm()
		.select({ estado: parcelas.estado })
		.from(parcelas)
		.where(and(eq(parcelas.ocupanteId, userId), eq(parcelas.ocupanteTipo, 'usuario')))
		.limit(1);
	return filas[0]?.estado ?? null;
}

describe('AUTH-12 baja voluntaria (db)', () => {
	gate('clave errónea da 400 con campo; correcta da 200 con aviso y revoca', async () => {
		const s = sufijo();
		const u = await registrar(`baja_${s}`);
		const c = await loguear(u.username);
		const mal = await c.llamar('/me', {
			method: 'DELETE',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ password: 'Malísima1!', confirmacion: "BAJA" })
		});
		expect(mal.status).toBe(400);
		const bien = await c.llamar('/me', {
			method: 'DELETE',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ password: CLAVE, confirmacion: "BAJA" })
		});
		expect(bien.status).toBe(200);
		expect(bien.body).toMatchObject({ baja: true, dias_restaurar: 30 });
		expect((bien.headers.get('set-cookie') ?? '').toLowerCase()).toContain('max-age=0');
		const yo = await c.llamar('/auth/me');
		expect(yo.status).toBe(401);
		const fila = await orm().select({ motivo: users.bajaMotivo }).from(users).where(eq(users.id, u.user_id)).limit(1);
		expect(fila[0]?.motivo).toBe('voluntaria');
	});

	gate('postas y perfil ocultos; parcela reservada sin mover a nadie', async () => {
		const s = sufijo();
		const a = await registrar(`bajaA_${s}`);
		const b = await registrar(`bajaB_${s}`);
		const ca = await loguear(a.username);
		const pid = await postaDe(ca);
		const parA = await orm().select({ x: parcelas.x, y: parcelas.y }).from(parcelas).where(and(eq(parcelas.ocupanteId, a.user_id), eq(parcelas.ocupanteTipo, 'usuario'))).limit(1);
		const parBantes = await orm().select({ x: parcelas.x, y: parcelas.y }).from(parcelas).where(and(eq(parcelas.ocupanteId, b.user_id), eq(parcelas.ocupanteTipo, 'usuario'))).limit(1);
		const baja = await ca.llamar('/me', { method: 'DELETE', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ password: CLAVE, confirmacion: "BAJA" }) });
		expect(baja.status).toBe(200);
		expect(await estadoParcela(a.user_id)).toBe('reservada');
		// La baja no mueve a nadie de caja.
		const parBdesp = await orm().select({ x: parcelas.x, y: parcelas.y }).from(parcelas).where(and(eq(parcelas.ocupanteId, b.user_id), eq(parcelas.ocupanteTipo, 'usuario'))).limit(1);
		expect(parBdesp).toEqual(parBantes);
		expect(parA.length).toBe(1);
		// Perfil 404 y posta fuera del feed y del detalle.
		const perfil = await req(`/usuarios/${a.username}/perfil`);
		expect(perfil.status).toBe(404);
		const feed = await req('/feed?limit=100');
		expect(feed.status).toBe(200);
		expect(Array.isArray(feed.body) ? (feed.body as Array<{ id: string }>).some((f) => f.id === pid) : false).toBe(false);
		const det = await req(`/postas/${pid}`);
		expect(det.status).toBe(404);
	});

	gate('login dentro del plazo restaura con aviso y devuelve la parcela', async () => {
		const s = sufijo();
		const u = await registrar(`bajaR_${s}`);
		const c = await loguear(u.username);
		await postaDe(c);
		await c.llamar('/me', { method: 'DELETE', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ password: CLAVE, confirmacion: "BAJA" }) });
		_resetRateLimits();
		const r = await req('/login', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ identifier: u.username, password: CLAVE })
		});
		expect(r.status).toBe(200);
		expect(r.body).toMatchObject({ restaurada: true });
		expect(await estadoParcela(u.user_id)).toBe('ocupada');
		const perfil = await req(`/usuarios/${u.username}/perfil`);
		expect(perfil.status).toBe(200);
	});

	gate('pasado el plazo no restaura (401 genérico)', async () => {
		const s = sufijo();
		const u = await registrar(`bajaV_${s}`);
		const c = await loguear(u.username);
		await c.llamar('/me', { method: 'DELETE', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ password: CLAVE, confirmacion: "BAJA" }) });
		await orm().update(users).set({ deletedAt: sql`now() - interval '31 days'` }).where(eq(users.id, u.user_id));
		_resetRateLimits();
		const r = await req('/login', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ identifier: u.username, password: CLAVE })
		});
		expect(r.status).toBe(401);
		expect(JSON.stringify(r.body)).toContain('Credenciales inválidas');
		const fila = await orm().select({ deleted: users.deleted }).from(users).where(eq(users.id, u.user_id)).limit(1);
		expect(fila[0]?.deleted).toBe(true);
	});

	gate('baja de admin no se restaura sola', async () => {
		const s = sufijo();
		const adm = await registrar(`bajaAdm_${s}`);
		await hacerAdmin(adm.user_id);
		const ca = await loguear(adm.username);
		const victima = await registrar(`bajaVc_${s}`);
		const baja = await ca.llamar(`/admin/users/${victima.user_id}`, { method: 'DELETE' });
		expect([200, 204]).toContain(baja.status);
		const fila = await orm().select({ motivo: users.bajaMotivo }).from(users).where(eq(users.id, victima.user_id)).limit(1);
		expect(fila[0]?.motivo).toBe('admin');
		_resetRateLimits();
		const r = await req('/login', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ identifier: victima.username, password: CLAVE })
		});
		expect(r.status).toBe(401);
	});
});
