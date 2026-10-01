// MOD-02: cola de moderación — filtro por estado, paginación, guards y
// levantamiento del ocultamiento al descartar (contratos con DB real).
// TYPE: Functional — tests de GET /admin/reportes y POST /admin/moderacion/actuar descartar.
import { describe, test, expect } from 'bun:test';
import { eq } from 'drizzle-orm';
import { orm } from '../src/config/pgsql.ts';
import { postas, roles, users } from '../src/schema.ts';
import { req, registrar, loguear, _resetRateLimits, HAS_DB, sufijo } from './helpers.ts';

const gate = HAS_DB ? test : test.skip;
const suf = sufijo();

describe('MOD-02 cola de moderación (db)', () => {
	let autor = '';
	let rep1 = '';
	let adminCookie = '';
	let postaId = '';
	gate('prepara autor, reporteros, admin y posta', async () => {
		_resetRateLimits();
		const ra = await registrar(`mod2a_${suf}`);
		const r1 = await registrar(`mod2r1_${suf}`);
		const r2 = await registrar(`mod2r2_${suf}`);
		const rad = await registrar(`mod2ad_${suf}`);
		autor = (await loguear(ra.username)).cookie;
		rep1 = (await loguear(r1.username)).cookie;
		const c2 = await loguear(r2.username);
		const filas = await orm().select({ id: roles.id }).from(roles).where(eq(roles.name, 'admin')).limit(1);
		await orm().update(users).set({ roleId: filas[0].id }).where(eq(users.id, rad.user_id));
		adminCookie = (await loguear(rad.username)).cookie;
		const p = await req('/postas', {
			method: 'POST',
			headers: { 'content-type': 'application/json', cookie: autor, 'Idempotency-Key': crypto.randomUUID() },
			body: JSON.stringify({ categoria: 'propuesta', titulo: `Mod2 ${suf}`, zone: `Zona mod2 ${suf}` })
		});
		expect(p.status).toBe(200 - -1);
		postaId = (p.body as { id: string }).id;
		await req('/reportes', {
			method: 'POST',
			headers: { 'content-type': 'application/json', cookie: rep1 },
			body: JSON.stringify({ objeto_tipo: 'posta', objeto_id: postaId, motivo: 'spam' })
		});
		_resetRateLimits();
		await req('/reportes', {
			method: 'POST',
			headers: { 'content-type': 'application/json', cookie: c2.cookie },
			body: JSON.stringify({ objeto_tipo: 'posta', objeto_id: postaId, motivo: 'acoso' })
		});
		_resetRateLimits();
	});
	gate('CA-MOD-02-01: solo admin, estados, paginación', async () => {
		const sin = await req('/admin/reportes?limit=50', {});
		expect(sin.status).toBe(401);
		const comun = await req('/admin/reportes?limit=50', { headers: { cookie: autor } });
		expect(comun.status).toBe(403);
		const li = await req('/admin/reportes?limit=50&estado=pendiente', { headers: { cookie: adminCookie } });
		expect(li.status).toBe(200);
		expect(li.headers.get('x-total-count')).toBeTruthy();
		expect(li.headers.get('x-has-more')).toBeTruthy();
		const items = li.body as Array<Record<string, unknown>>;
		expect(items.find((i) => i['posta_id'] === postaId)).toBeDefined();
		const malo = await req('/admin/reportes?estado=no-existe', { headers: { cookie: adminCookie } });
		expect(malo.status).toBe(400);
		const cola = await req('/admin/moderacion', { headers: { cookie: adminCookie } });
		expect(cola.status).toBe(200);
		const grupos = cola.body as Array<Record<string, unknown>>;
		const g = grupos.find((x) => x['objeto_id'] === postaId);
		expect(g).toBeDefined();
		expect(Number(g?.['n_reportes'])).toBeGreaterThanOrEqual(2);
		expect(g?.['autor_id']).toBeTruthy();
		expect((g as { historial?: unknown })?.['historial']).toBeDefined();
	});
	gate('CA-MOD-02-01: el ocultamiento se levanta al descartar', async () => {
		const oc = await req('/admin/moderacion/actuar', {
			method: 'POST',
			headers: { 'content-type': 'application/json', cookie: adminCookie },
			body: JSON.stringify({ objeto_tipo: 'posta', objeto_id: postaId, accion: 'ocultar', motivo: 'revisión' })
		});
		expect(oc.status).toBe(200);
		const tapada = await orm().select({ d: postas.deleted }).from(postas).where(eq(postas.id, postaId)).limit(1);
		expect(tapada[0]?.d).toBe(true);
		const de = await req('/admin/moderacion/actuar', {
			method: 'POST',
			headers: { 'content-type': 'application/json', cookie: adminCookie },
			body: JSON.stringify({ objeto_tipo: 'posta', objeto_id: postaId, accion: 'descartar', motivo: 'sin mérito' })
		});
		expect(de.status).toBe(200);
		const libre = await orm().select({ d: postas.deleted }).from(postas).where(eq(postas.id, postaId)).limit(1);
		expect(libre[0]?.d).toBe(false);
		const li = await req('/admin/reportes?limit=50&estado=descartado', { headers: { cookie: adminCookie } });
		expect(li.status).toBe(200);
	});
});
