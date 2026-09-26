import { describe, it, expect } from 'vitest';
import { formatoFecha, formatoFechaSeguro, haceRelativo } from '$lib/utils/format';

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

describe('haceRelativo', () => {
	const ahora = new Date('2026-09-26T12:00:00Z').getTime();
	it('recién para menos de un minuto', () => {
		expect(haceRelativo('2026-09-26T11:59:30Z', ahora)).toBe('recién');
	});
	it('minutos y horas en rioplatense', () => {
		expect(haceRelativo('2026-09-26T11:30:00Z', ahora)).toBe('hace 30 min');
		expect(haceRelativo('2026-09-26T09:00:00Z', ahora)).toBe('hace 3 horas');
		expect(haceRelativo('2026-09-26T11:00:00Z', ahora)).toBe('hace 1 hora');
	});
	it('días y fallback a fecha', () => {
		expect(haceRelativo('2026-09-24T12:00:00Z', ahora)).toBe('hace 2 días');
		expect(haceRelativo('2026-09-25T12:00:00Z', ahora)).toBe('hace 1 día');
		expect(haceRelativo('2026-01-01T12:00:00Z', ahora)).toMatch(/2026/);
		expect(haceRelativo('basura', ahora)).toBe('fecha desconocida');
	});
});
