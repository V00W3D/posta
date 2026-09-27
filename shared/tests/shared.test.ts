// TYPE: Functional
// ROLE: Test de humo del workspace compartido: límites, códigos y esquemas.
// RESPONSIBILITY: Verificar la fuente única sin los miembros.
// MAIN OPERATION: bun test corre los asserts de límites y esquemas.

import { describe, expect, test } from 'bun:test';
import * as v from 'valibot';
import { POSTA_LIMITS, MENSAJE_LIMITS } from '../src/limites.ts';
import { CODIGOS_ERROR } from '../src/errores.ts';
import { CrearPostaInput, CrearMensajeInput } from '../src/esquemas.ts';

describe('shared', () => {
	test('límites vigentes', () => {
		expect(POSTA_LIMITS.titulo).toEqual({ min: 3, max: 120 });
		expect(MENSAJE_LIMITS.cuerpo).toEqual({ min: 1, max: 1000 });
	});
	test('códigos del envelope', () => {
		expect(CODIGOS_ERROR).toContain('VALIDATION');
		expect(CODIGOS_ERROR).toContain('INTERNAL');
	});
	test('esquema rechaza título corto', () => {
		const r = v.safeParse(CrearPostaInput, { categoria: 'x', titulo: 'ab' });
		expect(r.success).toBe(false);
	});
	test('esquema acepta mensaje válido', () => {
		const r = v.safeParse(CrearMensajeInput, { cuerpo: 'hola' });
		expect(r.success).toBe(true);
	});
});
