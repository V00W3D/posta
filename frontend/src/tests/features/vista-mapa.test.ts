import { describe, expect, it } from 'vitest';
import { construirQueryVista, parsearVistaMapa } from '$lib/features/world/vistaMapa';

describe('parsearVistaMapa', () => {
	it('ubica u, g, x/y y q válidos', () => {
		const v = parsearVistaMapa(new URLSearchParams('u=juan&g=club&x=3&y=5&q=hola'));
		expect(v).toEqual({ u: 'juan', g: 'club', x: 3, y: 5, q: 'hola' });
	});
	it('la basura se ignora sin romper', () => {
		const v = parsearVistaMapa(new URLSearchParams('u=!!&x=abc&y=NaN&q=   '));
		expect(v).toEqual({ u: null, g: null, x: null, y: null, q: null });
	});
	it('u demasiado corto o largo se ignora', () => {
		expect(parsearVistaMapa(new URLSearchParams('u=ab')).u).toBeNull();
		expect(parsearVistaMapa(new URLSearchParams('u=' + 'a'.repeat(31))).u).toBeNull();
	});
});

describe('construirQueryVista', () => {
	it('construye query mínima y redondea coordenadas', () => {
		expect(construirQueryVista({ u: 'juan', x: 3.6, y: 5.2 })).toBe('?u=juan&x=4&y=5');
	});
	it('omite lo inválido', () => {
		expect(construirQueryVista({ u: '!!', q: '  ' })).toBe('');
	});
});
