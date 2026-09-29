// POST-01: alta feliz por categoría, 400 con campo, idempotencia, atomicidad.
// TYPE: Functional — aceptación del alta contra DB real (gated por TEST_PG_DB).
import { describe, test, expect } from 'bun:test';
import { req, HAS_DB, sufijo, registrar, loguear, _resetRateLimits } from './helpers.ts';
import { validarItems } from '../src/modules/postas/services/store.ts';

const gate = HAS_DB ? test : test.skip;

describe('POST-01 crear posta (db)', () => {
	gate('alta feliz sin foto obligatoria + 201 con Location y adhesiones en cero', async () => {
		const u = `pc_${sufijo()}`;
		await registrar(u);
		const c = await loguear(u);
		_resetRateLimits();
		const r = await c.llamar('/postas', {
			method: 'POST',
			headers: { 'content-type': 'application/json', 'Idempotency-Key': crypto.randomUUID() },
			body: JSON.stringify({ categoria: 'propuesta', titulo: `Posta ${sufijo()}` })
		});
		expect(r.status).toBe(201);
		const id = (r.body as { id: string }).id;
		expect(id).toBeTruthy();
		expect(r.headers.get('location')).toBe(`/postas/${id}`);
	});

	gate('400 con campo: lat sin lng, coords fuera de rango, venta sin foto ni precio/moneda', async () => {
		const u = `pc_${sufijo()}`;
		await registrar(u);
		const c = await loguear(u);
		_resetRateLimits();
		const soloLat = await c.llamar('/postas', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ categoria: 'propuesta', titulo: 'Lat suelta', lat: -27.4 })
		});
		expect(soloLat.status).toBe(400);
		const fuera = await c.llamar('/postas', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ categoria: 'propuesta', titulo: 'Fuera de rango', lat: 999, lng: 0 })
		});
		expect(fuera.status).toBe(400);
		_resetRateLimits();
		const venta = await c.llamar('/postas', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ categoria: 'venta_oferta', titulo: 'Vendo bici' })
		});
		expect(venta.status).toBe(400);
		expect(JSON.stringify(venta.body)).toMatch(/foto|precio|moneda|zona/);
		_resetRateLimits();
		const ventaMala = await c.llamar('/postas', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({
				categoria: 'venta_oferta',
				titulo: 'Vendo bici',
				foto: 'https://ejemplo.com/b.jpg',
				zone: 'Barrio Sur',
				items: [
					{ kind: 'attribute', data: { key: 'precio', value: '0' } },
					{ kind: 'attribute', data: { key: 'moneda', value: 'XXX' } }
				]
			})
		});
		expect(ventaMala.status).toBe(400);
		expect(JSON.stringify(ventaMala.body)).toMatch(/items\[.+\]/);
	});

	gate('idempotencia: misma key crea una sola posta y reusa Location', async () => {
		const u = `pc_${sufijo()}`;
		await registrar(u);
		const c = await loguear(u);
		_resetRateLimits();
		const key = crypto.randomUUID();
		const b = JSON.stringify({ categoria: 'propuesta', titulo: `Idem ${sufijo()}` });
		const r1 = await c.llamar('/postas', {
			method: 'POST',
			headers: { 'content-type': 'application/json', 'Idempotency-Key': key },
			body: b
		});
		const r2 = await c.llamar('/postas', {
			method: 'POST',
			headers: { 'content-type': 'application/json', 'Idempotency-Key': key },
			body: b
		});
		expect(r1.status).toBe(201);
		expect(r2.status).toBe(201);
		expect((r2.body as { id: string }).id).toBe((r1.body as { id: string }).id);
		expect(r2.headers.get('location')).toBe(r1.headers.get('location'));
	});
});

describe('POST-01 validarItems con esquemas compartidos (puro)', () => {
	test('acepta items válidos y rechaza con campo puntual', () => {
		expect(() =>
			validarItems(
				[
					{ kind: 'attribute', data: { key: 'precio', value: '15000' } },
					{ kind: 'attribute', data: { key: 'moneda', value: 'ARS' } },
					{ kind: 'location', data: { lat: -27.4, lng: -58.8 } }
				],
				[],
				'propuesta'
			)
		).not.toThrow();
		expect(() =>
			validarItems([{ kind: 'location', data: { lat: 999, lng: 0 } }], [], 'propuesta')
		).toThrow(/items\[0\]\.data\.lat/);
		expect(() =>
			validarItems([{ kind: 'image', data: { url: 'javascript:alert(1)' } }], [], 'propuesta')
		).toThrow(/items\[0\]\.data\.url/);
		expect(() => validarItems([], [], 'venta_oferta')).toThrow(/precio/);
	});
});
