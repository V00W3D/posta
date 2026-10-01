// TYPE: Functional
// ROLE: Tests de aceptación MAPA-05 (sugerencias del buscador).
// RESPONSIBILITY: Verificar los tres grupos con tope 4 y grupos vacíos sin coincidencias.
// MAIN OPERATION: suite contra TEST_PG_DB que siembra atributos, cuentas y postas y pide ?q=.

import { describe, test, expect, beforeAll } from 'bun:test';
import { req, registrar, loguear, HAS_DB, sufijo, _resetRateLimits } from './helpers.ts';

const gate = HAS_DB ? test : test.skip;
const suf = sufijo();

describe('MAPA-05 sugerencias (db)', () => {
	gate('CA-MAPA-05-01: cada grupo trae como máximo 4 elementos', async () => {
		_resetRateLimits();
		const base = `sug${suf}`;
		// 6 usuarios con username que matchea + atributo visible que matchea.
		for (let i = 0; i < 6; i++) {
			const u = `${base}${i}`;
			await registrar(u);
			const c = await loguear(u);
			await c.llamar('/cuenta/atributos', {
				method: 'PUT',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ atributos: [{ clave: 'vive_en', valor: `Rosario ${suf}`, visible: true }] })
			});
			await c.llamar('/postas', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ titulo: `Oferta ${suf} bici ${i}`, cuerpo: `Cuerpo largo de la posta ${i} para pasar el mínimo.`, categoria: 'propuesta' })
			});
		}
		const r = await req(`/mapa/sugerencias?q=${encodeURIComponent(base)}`);
		expect(r.status).toBe(200);
		const b = r.body as { atributos: unknown[]; cuentas: unknown[]; postas: unknown[] };
		expect(Array.isArray(b.atributos)).toBe(true);
		expect(Array.isArray(b.cuentas)).toBe(true);
		expect(Array.isArray(b.postas)).toBe(true);
		expect(b.atributos.length).toBeLessThanOrEqual(4);
		expect(b.cuentas.length).toBeLessThanOrEqual(4);
		expect(b.postas.length).toBeLessThanOrEqual(4);
		// Sin coincidencias: grupos vacíos.
		const vacia = await req('/mapa/sugerencias?q=zzzsincoincidenciazzz');
		expect(vacia.status).toBe(200);
		expect(vacia.body).toEqual({ atributos: [], cuentas: [], postas: [] });
		// Sin q: legado MAPA-07 (array).
		const legado = await req('/mapa/sugerencias');
		expect(legado.status).toBe(200);
		expect(Array.isArray(legado.body)).toBe(true);
	});
});

beforeAll(() => {
	if (!HAS_DB) console.log('skip db: falta TEST_PG_DB');
});
