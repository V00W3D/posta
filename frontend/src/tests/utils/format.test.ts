import { describe, it, expect } from 'vitest';
import { formatDate, truncate } from '$lib/utils/format';

describe('formatDate', () => {
	it('formatea una fecha ISO válida', () => {
		const result = formatDate('2026-09-16T13:20:00Z');
		expect(result).toMatch(/16\/9\/2026/);
	});

	it('lanza RangeError con fecha inválida', () => {
		expect(() => formatDate('no-es-fecha')).toThrow(RangeError);
	});

	it('acepta locale personalizado', () => {
		const result = formatDate('2026-09-16T12:00:00Z', 'en-US');
		expect(result).toMatch(/9\/16\/2026/);
	});
});

describe('truncate', () => {
	it('no trunca si es más corto que maxLength', () => {
		expect(truncate('Hola', 10)).toBe('Hola');
	});

	it('trunca y agrega … si excede maxLength', () => {
		expect(truncate('Hola mundo cruel', 10)).toBe('Hola mund…');
	});

	it('no trunca si es exactamente maxLength', () => {
		expect(truncate('12345', 5)).toBe('12345');
	});
});
