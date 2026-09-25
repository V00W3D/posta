import { describe, expect, it } from 'vitest';
import { acotar, posicionInicial } from '$lib/features/postas/tablero';

describe('tablero', () => {
	it('abanico: primeras 4 en fila con paso 260', () => {
		expect(posicionInicial(0)).toEqual({ x: 24, y: 24 });
		expect(posicionInicial(1).x).toBe(24 + 260);
		expect(posicionInicial(4).y).toBe(24 + 200);
	});
	it('acota al paño 0–5000', () => {
		expect(acotar(-5)).toBe(0);
		expect(acotar(6000)).toBe(5000);
		expect(acotar(120.4)).toBe(120);
	});
});
