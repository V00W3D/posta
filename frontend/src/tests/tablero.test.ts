import { describe, expect, it } from 'vitest';
import { acotar, anchoPano, posicionGrilla, posicionInicial } from '$lib/features/postas/tablero';

describe('tablero', () => {
	it('tira horizontal: 1 fila', () => {
		expect(posicionInicial(0)).toEqual({ x: 24, y: 24 });
		expect(posicionInicial(1)).toEqual({ x: 24 + 420, y: 24 });
		expect(posicionInicial(2)).toEqual({ x: 24 + 840, y: 24 });
	});
	it('ancho del paño según cantidad', () => {
		expect(anchoPano(4)).toBe(48 + 4 * 420);
	});
	it('acota al paño 0–5000', () => {
		expect(acotar(-5)).toBe(0);
		expect(acotar(6000)).toBe(5000);
		expect(acotar(120.4)).toBe(120);
	});
	it('grilla prolija: 4 columnas', () => {
		expect(posicionGrilla(0)).toEqual({ x: 24, y: 24 });
		expect(posicionGrilla(4)).toEqual({ x: 24, y: 24 + 420 });
		expect(posicionGrilla(5)).toEqual({ x: 24 + 420, y: 24 + 420 });
	});
});
