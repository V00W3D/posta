// FUND-06: idempotencia de escrituras (CA-01 reintento único, CA-02 body distinto 422).
// TYPE: Functional — aceptación contra DB real (gated por TEST_PG_DB).
import { describe, test, expect } from 'bun:test';
import { req, HAS_DB, sufijo, registrar, loguear, _resetRateLimits } from './helpers.ts';
import { _resetIdem } from '../src/utils/idempotencia.ts';
import { resetContadores } from '../src/utils/contadores.ts';

const gate = HAS_DB ? test : test.skip;

describe('FUND-06 idempotencia de escrituras (db)', () => {
	gate('CA-FUND-06-01: dos POST /postas con la misma key crean una sola posta', async () => {
		_resetRateLimits();
		_resetIdem();
		await resetContadores();
		const u = `f6_${sufijo()}`;
		await registrar(u);
		const c = await loguear(u);
		_resetRateLimits();
		const key = crypto.randomUUID();
		const b = JSON.stringify({ categoria: 'propuesta', titulo: `F6 ${sufijo()}` });
		const h = { 'content-type': 'application/json', 'Idempotency-Key': key };
		const r1 = await c.llamar('/postas', { method: 'POST', headers: h, body: b });
		const r2 = await c.llamar('/postas', { method: 'POST', headers: h, body: b });
		expect(r1.status).toBe(201);
		expect(r2.status).toBe(201);
		expect((r2.body as { id: string }).id).toBe((r1.body as { id: string }).id);
		expect(r2.headers.get('location')).toBe(r1.headers.get('location'));
		// Una sola posta del autor con ese título en el feed.
		const feed = await c.llamar('/feed?limit=50', { method: 'GET' });
		const mias = (feed.body as { id: string }[]).filter(
			(p) => p.id === (r1.body as { id: string }).id
		);
		expect(mias.length).toBe(1);
	});

	gate('CA-FUND-06-02: misma key con body distinto da 422 y no crea otra posta', async () => {
		_resetRateLimits();
		_resetIdem();
		await resetContadores();
		const u = `f6_${sufijo()}`;
		await registrar(u);
		const c = await loguear(u);
		_resetRateLimits();
		const key = crypto.randomUUID();
		const h = { 'content-type': 'application/json', 'Idempotency-Key': key };
		const b1 = JSON.stringify({ categoria: 'propuesta', titulo: `F6a ${sufijo()}` });
		const r1 = await c.llamar('/postas', { method: 'POST', headers: h, body: b1 });
		expect(r1.status).toBe(201);
		const r2 = await c.llamar('/postas', {
			method: 'POST',
			headers: h,
			body: JSON.stringify({ categoria: 'propuesta', titulo: `F6b ${sufijo()}` })
		});
		expect(r2.status).toBe(422);
		// El reintento idéntico sigue reusando el 201 original.
		const r3 = await c.llamar('/postas', { method: 'POST', headers: h, body: b1 });
		expect(r3.status).toBe(201);
		expect((r3.body as { id: string }).id).toBe((r1.body as { id: string }).id);
	});

	gate('CA-FUND-06-02 (register): misma key con body distinto da 422', async () => {
		_resetRateLimits();
		_resetIdem();
		await resetContadores();
		const suf = sufijo();
		const key = crypto.randomUUID();
		const base = {
			username: `f6_${suf}`,
			email: `f6_${suf}@ejemplo.com`,
			password: 'Clave1234!',
			first_name: 'Seis',
			last_names: ['Fund'],
			acepta_terminos: true,
			mayor_13: true
		};
		const r1 = await req('/register', {
			method: 'POST',
			headers: { 'content-type': 'application/json', 'Idempotency-Key': key },
			body: JSON.stringify(base)
		});
		expect(r1.status).toBe(201);
		// Sin _resetRateLimits acá: también vacía el mapa de idempotencia (memReset).
		const r2 = await req('/register', {
			method: 'POST',
			headers: { 'content-type': 'application/json', 'Idempotency-Key': key },
			body: JSON.stringify({ ...base, first_name: 'Otro' })
		});
		expect(r2.status).toBe(422);
	});
});
