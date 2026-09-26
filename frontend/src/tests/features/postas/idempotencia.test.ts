// TYPE: Functional
// ROLE: Tests del helper de idempotencia del alta.
// RESPONSIBILITY: Forma uuid v4, unicidad y armado del header.
// MAIN OPERATION: nuevaClave, cabezaIdempotencia.

import { describe, expect, it } from 'vitest';
import { cabezaIdempotencia, nuevaClave } from '$lib/features/postas/idempotencia';

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe('nuevaClave', () => {
	it('genera uuid v4', () => {
		expect(nuevaClave()).toMatch(UUID_V4);
	});
	it('no repite en 100 intentos', () => {
		const claves = new Set(Array.from({ length: 100 }, () => nuevaClave()));
		expect(claves.size).toBe(100);
	});
});

describe('cabezaIdempotencia', () => {
	it('arma el header con la clave', () => {
		expect(cabezaIdempotencia('abc')).toEqual({ 'Idempotency-Key': 'abc' });
	});
	it('sin clave no manda header', () => {
		expect(cabezaIdempotencia(null)).toEqual({});
		expect(cabezaIdempotencia('  ')).toEqual({});
		expect(cabezaIdempotencia(undefined)).toEqual({});
	});
});
