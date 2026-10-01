// PERF-06: datos de tienda (PUT /me/tienda). TYPE: Functional — tests de CA con DB real.
import { describe, test, expect } from 'bun:test';
import { req, registrar, loguear, sufijo, HAS_DB } from './helpers.ts';

const gate = HAS_DB ? test : test.skip;
const suf = sufijo();

describe('tienda PERF-06', () => {
	gate('CA-PERF-06-01: persona → 403 y empresa guarda', async () => {
		const per = `tper_${sufijo()}`;
		await registrar(per);
		const cper = await loguear(per);
		const neg = await cper.llamar('/me/tienda', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ rubro: 'verdulería' }) });
		expect(neg.status).toBe(403);
		const emp = `temp_${sufijo()}`;
		await registrar(emp, { tipo_cuenta: 'empresa' });
		const cemp = await loguear(emp);
		const ok = await cemp.llamar('/me/tienda', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ rubro: 'verdulería', direccion: 'San Martín 123', horario: 'lun a vie 9:00-18:00', contacto: 'tel 3815551234' }) });
		expect(ok.status).toBe(200);
		expect((ok.body as Record<string, unknown>).rubro).toBe('verdulería');
		const pub = await req(`/usuarios/${emp}/atributos`);
		expect((pub.body as Array<{ clave: string }>).map((a) => a.clave)).toContain('horario');
	});
	gate('CA-PERF-06-02: horario se valida por día y franja', async () => {
		const emp = `thor_${sufijo()}`;
		await registrar(emp, { tipo_cuenta: 'empresa' });
		const c = await loguear(emp);
		const j = (b: unknown) => c.llamar('/me/tienda', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) });
		expect((await j({ horario: 'siempre abierto' })).status).toBe(400);
		expect((await j({ horario: 'lun a vie' })).status).toBe(400);
		expect((await j({ horario: '18:00-09:00 sin día' })).status).toBe(400);
		expect((await j({ horario: 'lun 18:00-09:00' })).status).toBe(400);
		expect((await j({ horario: 'sab 9:00-13:00' })).status).toBe(200);
	});
});
