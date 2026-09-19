import { describe, it, expect } from 'vitest';
import { formatoFecha } from '$lib/utils/format';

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
