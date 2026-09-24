import { describe, it, expect } from 'vitest';
import { formatoFecha, formatoFechaSeguro } from '$lib/utils/format';

describe('formatoFecha', () => {
	it('formatea una fecha ISO válida', () => {
		const result = formatoFecha('2026-09-16T13:20:00Z');
		expect(result).toMatch(/16\/9\/2026/);
	});

	it('lanza RangeError con fecha inválida', () => {
		expect(() => formatoFecha('no-es-fecha')).toThrow(RangeError);
	});

	it('acepta locale personalizado', () => {
		const result = formatoFecha('2026-09-16T12:00:00Z', 'en-US');
		expect(result).toMatch(/9\/16\/2026/);
	});
});

describe('formatoFechaSeguro', () => {
	it('formatea fecha válida igual que formatoFecha', () => {
		expect(formatoFechaSeguro('2026-09-16T13:20:00Z')).toMatch(/16\/9\/2026/);
	});

	it('devuelve fallback sin lanzar ante inválida', () => {
		expect(formatoFechaSeguro('basura')).toBe('fecha desconocida');
	});

	it('devuelve fallback ante ausente', () => {
		expect(formatoFechaSeguro(null)).toBe('fecha desconocida');
		expect(formatoFechaSeguro(undefined)).toBe('fecha desconocida');
	});
});
