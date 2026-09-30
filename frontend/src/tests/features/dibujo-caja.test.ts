import { describe, expect, it } from 'vitest';
import { oscurecer, pantallaCaja } from '$lib/features/world/dibujoCaja';

const G = String.fromCharCode(35);
const blanco = `${G}ffffff`;

describe('dibujoCaja', () => {
	it('oscurece un blanco en 12% y 22%', () => {
		expect(oscurecer(blanco, 0.12)).toBe(`${G}e0e0e0`);
		expect(oscurecer(blanco, 0.22)).toBe(`${G}c7c7c7`);
	});
	it('color inválido devuelve base', () => {
		expect(oscurecer('rojo', 0.2)).toBe('rojo');
	});
	it('pantallaCaja centra y aplica zoom', () => {
		const a = pantallaCaja(0, 0, { x: 0, y: 0 }, 1, 800, 600);
		expect(a).toEqual({ x: 400, y: 300 });
		const b = pantallaCaja(1, 0, { x: 0, y: 0 }, 2, 800, 600);
		expect(b.x).toBeGreaterThan(a.x);
	});
});
