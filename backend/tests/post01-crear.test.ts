// TYPE: Functional
// ROLE: Aceptación POST-01 (crear posta con evidencia por criterio).
// RESPONSIBILITY: Probar alta feliz venta/propuesta, 400 con campo, idempotencia y atomicidad.
// MAIN OPERATION: suite CA-POST-01-01..04 contra DB real (gated por TEST_PG_DB).
import { describe, test, expect } from 'bun:test';
import { HAS_DB, sufijo, registrar, loguear, _resetRateLimits } from './helpers.ts';
import { _resetIdem } from '../src/utils/idempotencia.ts';
import { resetContadores } from '../src/utils/contadores.ts';
import { orm } from '../src/config/pgsql.ts';
import { postas } from '../src/schema.ts';
import { eq } from 'drizzle-orm';

const gate = HAS_DB ? test : test.skip;
const foto = 'https://ejemplo.com/foto.jpg';

function venta(titulo: string) {	return {
		categoria: 'venta_oferta',
		titulo,
		cuerpo: 'Bici en buen estado',
		foto,
		zone: 'SMT',
		precio: '15000',
		items: [
			{ kind: 'attribute', data: { key: 'precio', value: '15000' } },
			{ kind: 'attribute', data: { key: 'moneda', value: 'ARS' } },
			{ kind: 'image', data: { url: foto } }
		]
	};
}

describe('POST-01 crear posta (db)', () => {
	gate('CA-POST-01-01: alta feliz venta y propuesta', async () => {
		_resetRateLimits();
		const u = `p1_${sufijo()}`;
		await registrar(u);
		const c = await loguear(u);
		_resetRateLimits();
		const rv = await c.llamar('/postas', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(venta(`Vendo ${sufijo()}`)) });
		expect(rv.status).toBe(201);
		const bv = rv.body as Record<string, unknown>;
		expect(bv['categoria']).toBe('venta_oferta');
		expect(bv['adhesiones']).toEqual({});
		expect(rv.headers.get('location')).toBe(`/postas/${bv['id']}`);
		expect(bv['expires_at']).toBeTruthy();
		_resetRateLimits();
		const rp = await c.llamar('/postas', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ categoria: 'propuesta', titulo: `Prop ${sufijo()}` }) });
		expect(rp.status).toBe(201);
		expect((rp.body as Record<string, unknown>)['adhesiones']).toEqual({});
	});

	gate('CA-POST-01-02: cada 400 trae field exacto', async () => {
		_resetRateLimits();
		const u = `p1_${sufijo()}`;
		await registrar(u);
		const c = await loguear(u);
		_resetRateLimits();
		const casos: Array<{ body: unknown; field: string }> = [
			{ body: { categoria: 'venta_oferta', titulo: `V ${sufijo()}`, zone: 'SMT', precio: '1', items: venta('x').items }, field: 'foto' },
			{ body: { categoria: 'venta_oferta', titulo: `V ${sufijo()}`, foto, precio: '1', items: venta('x').items }, field: 'zone' },
			{ body: { categoria: 'venta_oferta', titulo: `V ${sufijo()}`, foto, zone: 'SMT', precio: '1', items: [{ kind: 'attribute', data: { key: 'moneda', value: 'ARS' } }, { kind: 'image', data: { url: foto } }] }, field: 'items' },
			{ body: { categoria: 'venta_oferta', titulo: `V ${sufijo()}`, foto, zone: 'SMT', precio: '1', items: [{ kind: 'attribute', data: { key: 'precio', value: '10,999' } }, { kind: 'attribute', data: { key: 'moneda', value: 'ARS' } }, { kind: 'image', data: { url: foto } }] }, field: 'items[0].data.value' },
			{ body: { categoria: 'venta_oferta', titulo: `V ${sufijo()}`, foto, zone: 'SMT', precio: '1', items: [{ kind: 'attribute', data: { key: 'precio', value: '10' } }, { kind: 'attribute', data: { key: 'moneda', value: 'XXX' } }, { kind: 'image', data: { url: foto } }] }, field: 'items[1].data.value' },
			{ body: { categoria: 'propuesta', titulo: `P ${sufijo()}`, lat: -65 }, field: 'lat' }
		];
		for (const k of casos) {
			_resetRateLimits();
			const r = await c.llamar('/postas', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(k.body) });
			expect(r.status).toBe(400);
			expect((r.body as { error: { field: string } }).error.field).toBe(k.field);
		}
	});

	gate('CA-POST-01-03: misma key crea una sola', async () => {
		_resetRateLimits();
		_resetIdem();
		await resetContadores();
		const u = `p1_${sufijo()}`;
		await registrar(u);
		const c = await loguear(u);
		_resetRateLimits();
		const key = crypto.randomUUID();
		const h = { 'content-type': 'application/json', 'Idempotency-Key': key };
		const b = JSON.stringify({ categoria: 'propuesta', titulo: `Idem ${sufijo()}` });
		const r1 = await c.llamar('/postas', { method: 'POST', headers: h, body: b });
		const r2 = await c.llamar('/postas', { method: 'POST', headers: h, body: b });
		expect(r1.status).toBe(201);
		expect((r2.body as { id: string }).id).toBe((r1.body as { id: string }).id);
	});

	gate('CA-POST-01-04: fallo en item no deja la posta', async () => {
		_resetRateLimits();
		const u = `p1_${sufijo()}`;
		await registrar(u);
		const c = await loguear(u);
		_resetRateLimits();
		const titulo = `Atomica ${sufijo()}`;
		const r = await c.llamar('/postas', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ categoria: 'propuesta', titulo, items: [{ kind: 'no_existe', data: {} }] }) });
		expect(r.status).toBe(400);
		const filas = await orm().select({ id: postas.id }).from(postas).where(eq(postas.titulo, titulo));
		expect(filas.length).toBe(0);
	});
});
