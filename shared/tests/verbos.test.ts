// TYPE: Functional
// ROLE: Tests de la tabla única categoría→verbos de adhesión.
// RESPONSIBILITY: Verificar cobertura total, predicados y regla del monto.
// MAIN OPERATION: bun test corre los asserts de verbos y montos.

import { describe, expect, test } from 'bun:test';
import {
	TIPOS_ADHESION,
	VERBOS_POR_CATEGORIA,
	esMontoAdhesion,
	esTipoAdhesion,
	esVerboDeCategoria,
	verbosDe
} from '../src/verbos.ts';

describe('verbos por categoría', () => {
	test('toda categoría trae verbos y todo verbo vive en alguna', () => {
		expect(Object.keys(VERBOS_POR_CATEGORIA).length).toBe(7);
		const cubiertos = new Set(Object.values(VERBOS_POR_CATEGORIA).flat());
		for (const v of TIPOS_ADHESION) expect(cubiertos.has(v)).toBe(true);
	});
	test('verbo válido e inválido por categoría', () => {
		expect(esVerboDeCategoria('propuesta', 'me_sumo')).toBe(true);
		expect(esVerboDeCategoria('propuesta', 'voy')).toBe(false);
		expect(esVerboDeCategoria('lugares', 'voy')).toBe(true);
		expect(esTipoAdhesion('like')).toBe(false);
		expect(verbosDe('inexistente')).toEqual([]);
	});
	test('monto decimal positivo de hasta 2 decimales', () => {
		expect(esMontoAdhesion(undefined)).toBe(true);
		expect(esMontoAdhesion('100')).toBe(true);
		expect(esMontoAdhesion('12.34')).toBe(true);
		expect(esMontoAdhesion('0')).toBe(false);
		expect(esMontoAdhesion('-5')).toBe(false);
		expect(esMontoAdhesion('12.345')).toBe(false);
		expect(esMontoAdhesion('abc')).toBe(false);
	});
	test('CA-POST-12-01: el CI prohíbe verbos propios en el cliente y «me gusta»', async () => {
		const ci = await Bun.file(new URL('../../backend/scripts/ci-greps.sh', import.meta.url)).text();
		expect(ci).toContain('VERBOS_POR_CATEGORIA');
		expect(ci).toContain('me_gusta');
	});
});
