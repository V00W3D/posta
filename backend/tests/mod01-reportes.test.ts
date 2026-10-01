// MOD-01: tabla única reportes (contratos con DB real, skip sin TEST_PG_DB).
// TYPE: Functional — tests de POST /reportes por tipo, idempotencia, autorreporte y migración.
import { describe, test, expect } from 'bun:test';
import { eq } from 'drizzle-orm';
import { orm } from '../src/config/pgsql.ts';
import { roles, users, grupos } from '../src/schema.ts';
import { req, registrar, loguear, _resetRateLimits, HAS_DB, sufijo } from './helpers.ts';

const gate = HAS_DB ? test : test.skip;
const suf = sufijo();

describe('MOD-01 reportes únicos (db)', () => {
	let a = '';
	let b = '';
	let idA = '';
	let postaId = '';
	let mensajeId = '';
	let grupoId = '';
	gate('dos usuarios, una posta, un mensaje y un grupo', async () => {
		const ra = await registrar(`mod1a_${suf}`);
		const rb = await registrar(`mod1b_${suf}`);
		a = (await loguear(ra.username)).cookie;
		const cb = await loguear(rb.username);
		b = cb.cookie;
		idA = ra.user_id;
		const p = await req('/postas', {
			method: 'POST',
			headers: { 'content-type': 'application/json', cookie: a, 'Idempotency-Key': crypto.randomUUID() },
			body: JSON.stringify({ categoria: 'propuesta', titulo: `Mod1 ${suf}`, zone: `Zona mod1 ${suf}` })
		});
		expect(p.status).toBe(201);
		postaId = (p.body as { id: string }).id;
		const m = await req(`/postas/${postaId}/mensajes`, {
			method: 'POST',
			headers: { 'content-type': 'application/json', cookie: a },
			body: JSON.stringify({ cuerpo: 'hola, vengo a reportar esto' })
		});
		expect(m.status).toBe(201);
		mensajeId = ((m.body as { mensaje: { id: string } }).mensaje).id;
		const g = await req('/grupos', {
			method: 'POST',
			headers: { 'content-type': 'application/json', cookie: a },
			body: JSON.stringify({ slug: `gmod1-${suf}`, nombre: 'Grupo Mod1' })
		});
		expect(g.status).toBe(201);
		const gf = await orm().select({ id: grupos.id }).from(grupos).where(eq(grupos.slug, `gmod1-${suf}`)).limit(1);
		grupoId = gf[0].id;
	});
	gate('reportar cada tipo: 201, idempotente 200', async () => {
		const casos = [
			{ objeto_tipo: 'posta', objeto_id: postaId },
			{ objeto_tipo: 'perfil', objeto_id: idA },
			{ objeto_tipo: 'grupo', objeto_id: grupoId },
			{ objeto_tipo: 'mensaje', objeto_id: mensajeId }
		];
		for (const c of casos) {
			const r = await req('/reportes', {
				method: 'POST',
				headers: { 'content-type': 'application/json', cookie: b },
				body: JSON.stringify({ ...c, motivo: 'spam' })
			});
			expect(r.status).toBe(201);
			const d = await req('/reportes', {
				method: 'POST',
				headers: { 'content-type': 'application/json', cookie: b },
				body: JSON.stringify({ ...c, motivo: 'spam', detalle: 'otra vez' })
			});
			expect(d.status).toBe(200);
		}
	});
	gate('autorreporte 400, motivo malo 400, objeto ausente 404', async () => {
		_resetRateLimits();
		const propio = await req('/reportes', {
			method: 'POST',
			headers: { 'content-type': 'application/json', cookie: a },
			body: JSON.stringify({ objeto_tipo: 'posta', objeto_id: postaId, motivo: 'spam' })
		});
		expect(propio.status).toBe(400);
		const malo = await req('/reportes', {
			method: 'POST',
			headers: { 'content-type': 'application/json', cookie: b },
			body: JSON.stringify({ objeto_tipo: 'posta', objeto_id: postaId, motivo: 'no me gusta' })
		});
		expect(malo.status).toBe(400);
		const largo = await req('/reportes', {
			method: 'POST',
			headers: { 'content-type': 'application/json', cookie: b },
			body: JSON.stringify({ objeto_tipo: 'posta', objeto_id: postaId, motivo: 'spam', detalle: 'x'.repeat(201) })
		});
		expect(largo.status).toBe(400);
		const ausente = await req('/reportes', {
			method: 'POST',
			headers: { 'content-type': 'application/json', cookie: b },
			body: JSON.stringify({ objeto_tipo: 'posta', objeto_id: '00000000-0000-0000-0000-000000000000', motivo: 'spam' })
		});
		expect(ausente.status).toBe(404);
		const tipo = await req('/reportes', {
			method: 'POST',
			headers: { 'content-type': 'application/json', cookie: b },
			body: JSON.stringify({ objeto_tipo: 'nave', objeto_id: postaId, motivo: 'spam' })
		});
		expect(tipo.status).toBe(400);
	});
	gate('429 tras agotar reportar y 404 ante borrado (sin oráculo)', async () => {
		_resetRateLimits();
		for (let i = 0; i < 10; i++)
			await req('/reportes', {
				method: 'POST',
				headers: { 'content-type': 'application/json', cookie: b },
				body: JSON.stringify({ objeto_tipo: 'posta', objeto_id: '00000000-0000-0000-0000-00000000000' + i, motivo: 'spam' })
			});
		const lim = await req('/reportes', {
			method: 'POST',
			headers: { 'content-type': 'application/json', cookie: b },
			body: JSON.stringify({ objeto_tipo: 'posta', objeto_id: '00000000-0000-0000-0000-000000000099', motivo: 'spam' })
		});
		expect(lim.status).toBe(429);
		expect(lim.headers.get('retry-after')).toBeTruthy();
		_resetRateLimits();
		await orm().update(users).set({ deleted: true }).where(eq(users.id, idA));
		const borrado = await req('/reportes', {
			method: 'POST',
			headers: { 'content-type': 'application/json', cookie: b },
			body: JSON.stringify({ objeto_tipo: 'perfil', objeto_id: idA, motivo: 'spam' })
		});
		expect(borrado.status).toBe(404);
		await orm().update(users).set({ deleted: false }).where(eq(users.id, idA));
	});
	gate('el endpoint viejo sigue igual y alimenta la cola admin', async () => {
		_resetRateLimits();
		const v = await req(`/postas/${postaId}/reportar`, {
			method: 'POST',
			headers: { 'content-type': 'application/json', cookie: b },
			body: JSON.stringify({ motivo: 'texto libre viejo' })
		});
		expect([200, 201]).toContain(v.status);
		const filas = await orm().select({ id: roles.id }).from(roles).where(eq(roles.name, 'admin')).limit(1);
		const rc = await registrar(`mod1c_${suf}`);
		await orm().update(users).set({ roleId: filas[0].id }).where(eq(users.id, rc.user_id));
		const admin = await loguear(rc.username);
		const li = await req('/admin/reportes?limit=50', { headers: { cookie: admin.cookie } });
		expect(li.status).toBe(200);
		const items = li.body as Array<Record<string, unknown>>;
		const fila = items.find((i) => i['posta_id'] === postaId);
		expect(fila).toBeDefined();
		expect(fila?.['reporter_username']).toBeTruthy();
	});
});
