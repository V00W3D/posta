// PERF-05 — Visibilidad de un atributo.
// TYPE: Functional — prueba de la card PERF-05 (CU-PERF-05-01).

import { describe, expect, test } from 'bun:test';
import { loguear, registrar, req, sufijo } from './helpers.ts';

const json = (body: unknown): string => {	return JSON.stringify(body);
}

describe('PERF-05', () => {
	test('CA-PERF-05-01: oculto no aparece en lecturas públicas ni en búsqueda', async () => {
		const nombre = `perf05${sufijo()}`;
		await registrar(nombre);
		const u = await loguear(nombre);
		const alta = await u.llamar('/me/atributos/hobbie', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: json({ valor: 'ceramica', visible: true }) });
		expect(alta.status).toBe(200);
		const oc = await u.llamar('/me/atributos/hobbie/visibilidad', { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: json({ visible: false }) });
		expect(oc.status).toBe(200);
		expect(oc.body).toMatchObject({ clave: 'hobbie', valor: 'ceramica', visible: false });
		const alias = await u.llamar('/cuenta/atributos/hobbie/visibilidad', { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: json({ visible: false }) });
		expect(alias.status).toBe(200);
		const pub = await req(`/usuarios/${nombre}/atributos`);
		expect((pub.body as Array<{ clave: string }>).some((a) => a.clave === 'hobbie')).toBe(false);
		const b = await req(`/mapa/buscar?clave=hobbie&valor=ceramica`);
		expect(b.status).toBe(200);
		expect(((b.body as { resultados: Array<{ ocupante: string }> }).resultados ?? []).some((r) => r.ocupante.toLowerCase() === nombre.toLowerCase())).toBe(false);
		const e404 = await u.llamar('/me/atributos/no_existe/visibilidad', { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: json({ visible: false }) });
		expect(e404.status).toBe(404);
		const e400 = await u.llamar('/me/atributos/hobbie/visibilidad', { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: json({ visible: 'si' }) });
		expect(e400.status).toBe(400);
		const e401 = await req('/me/atributos/hobbie/visibilidad', { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: json({ visible: true }) });
		expect(e401.status).toBe(401);
		const mo = await u.llamar('/me/atributos/hobbie/visibilidad', { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: json({ visible: true }) });
		expect(mo.status).toBe(200);
		const pub2 = await req(`/usuarios/${nombre}/atributos`);
		expect((pub2.body as Array<{ clave: string }>).some((a) => a.clave === 'hobbie')).toBe(true);
	});
});
