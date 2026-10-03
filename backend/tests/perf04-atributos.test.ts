// PERF-04 — Atributos del perfil: alta/edición/baja por clave.
// TYPE: Functional — prueba de la card PERF-04 (CU-PERF-04-01/02).

import { describe, expect, test } from 'bun:test';
import { loguear, registrar, sufijo } from './helpers.ts';

const json = (body: unknown): string => {	return JSON.stringify(body);
}

describe('PERF-04', () => {
	test('CA-PERF-04-01: alta, edición y baja de un atributo', async () => {
		const nombre = `perf04a${sufijo()}`;
		await registrar(nombre);
		const u = await loguear(nombre);
		const alta = await u.llamar('/me/atributos/vive_en', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: json({ valor: 'Palermo' }) });
		expect(alta.status).toBe(200);
		expect(alta.body).toMatchObject({ clave: 'vive_en', valor: 'Palermo', visible: true });
		const propios = await u.llamar('/cuenta/atributos');
		expect((propios.body as Array<{ clave: string }>).some((a) => a.clave === 'vive_en')).toBe(true);
		const edicion = await u.llamar('/me/atributos/vive_en', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: json({ valor: 'Belgrano', visible: false }) });
		expect(edicion.status).toBe(200);
		expect(edicion.body).toMatchObject({ clave: 'vive_en', valor: 'Belgrano', visible: false });
		const baja = await u.llamar('/me/atributos/vive_en', { method: 'DELETE' });
		expect(baja.status).toBe(200);
		const tras = (await u.llamar('/cuenta/atributos')).body as Array<{ clave: string }>;
		expect(tras.some((a) => a.clave === 'vive_en')).toBe(false);
	});

	test('CA-PERF-04-02: clave duplicada actualiza en lugar de duplicar', async () => {
		const nombre = `perf04b${sufijo()}`;
		await registrar(nombre);
		const u = await loguear(nombre);
		await u.llamar('/me/atributos/Guiso', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: json({ valor: 'Lentejas' }) });
		await u.llamar('/me/atributos/guiso', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: json({ valor: 'Locro' }) });
		const lista = (await u.llamar('/cuenta/atributos')).body as Array<{ clave: string; valor: string }>;
		expect(lista.filter((a) => a.clave === 'guiso')).toHaveLength(1);
		expect(lista.find((a) => a.clave === 'guiso')?.valor).toBe('Locro');
		const alias = await u.llamar('/cuenta/atributos/guiso', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: json({ valor: 'Carbonada' }) });
		expect(alias.status).toBe(200);
		const lista2 = (await u.llamar('/cuenta/atributos')).body as Array<{ clave: string; valor: string }>;
		expect(lista2.filter((a) => a.clave === 'guiso')).toHaveLength(1);
		const malo = await u.llamar('/me/atributos/guiso', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: json({ valor: '' }) });
		expect(malo.status).toBe(400);
	});

	test('CA-PERF-04-03: quitar un atributo inexistente responde 200', async () => {
		const nombre = `perf04c${sufijo()}`;
		await registrar(nombre);
		const u = await loguear(nombre);
		const r = await u.llamar('/me/atributos/no_existe', { method: 'DELETE' });
		expect(r.status).toBe(200);
		expect(r.body).toEqual({ ok: true });
	});
});
