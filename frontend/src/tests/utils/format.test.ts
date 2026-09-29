import { describe, it, expect } from 'vitest';
import {
	formatoFecha,
	formatoFechaSeguro,
	haceRelativo,
	tieneFechaHoraMinima,
	urlSegura
} from '$lib/utils/format';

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

	it('acepta fallback propio (encuentro → "a convenir")', () => {
		expect(formatoFechaSeguro('basura', 'es-AR', 'a convenir')).toBe('a convenir');
	});
});

describe('tieneFechaHoraMinima', () => {
	it('acepta día + hora', () => {
		expect(tieneFechaHoraMinima('Mañana 18 h')).toBe(true);
		expect(tieneFechaHoraMinima('lunes 10:30')).toBe(true);
	});
	it('rechaza sin día o sin hora', () => {
		expect(tieneFechaHoraMinima('cuando sea')).toBe(false);
		expect(tieneFechaHoraMinima('mañana')).toBe(false);
		expect(tieneFechaHoraMinima('a la tarde')).toBe(false);
	});
});

describe('urlSegura', () => {
	it('acepta http(s) y relativa', () => {
		expect(urlSegura('https://x.com/f.jpg')).toBe('https://x.com/f.jpg');
		expect(urlSegura('/fotos/a.jpg')).toBe('/fotos/a.jpg');
	});
	it('absolutiza la foto propia contra la API (MED-01)', () => {
		const id = '123e4567-e89b-12d3-a456-426614174000';
		expect(urlSegura(`/medios/${id}`)).toBe(`http://127.0.0.1:8081/medios/${id}`);
	});
	it('rechaza javascript: y data:', () => {
		expect(urlSegura('javascript:alert(1)')).toBeNull();
		expect(urlSegura('data:text/html,hola')).toBeNull();
		expect(urlSegura('//evil.com/x')).toBeNull();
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
