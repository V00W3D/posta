import { describe, expect, it } from 'vitest';
import { arboles, esAvenida, esPlaza, hash2, manzanaCaja } from '$lib/features/world/ciudad';

describe('ciudad procedural', () => {
	it('hash determinista', () => {
		expect(hash2(3, 7)).toBe(hash2(3, 7));
	});
	it('manzana varía pero acotada', () => {
		const a = manzanaCaja(1, 2);
		const b = manzanaCaja(5, 9);
		expect(a.w).toBeGreaterThanOrEqual(130);
		expect(a.w).toBeLessThanOrEqual(180);
		expect(a.w !== b.w || a.h !== b.h).toBe(true);
	});
	it('avenida cada 4 y plaza central', () => {
		expect(esAvenida(0)).toBe(true);
		expect(esAvenida(4)).toBe(true);
		expect(esAvenida(1)).toBe(false);
		expect(esPlaza(-1, -1)).toBe(true);
		expect(esPlaza(5, 5)).toBe(false);
		expect(arboles(1, 1).length).toBeLessThanOrEqual(1);
		for (let mx = -6; mx <= 6; mx++)
			for (let my = -6; my <= 6; my++)
				for (const a of arboles(mx, my)) expect(a.r).toBeLessThanOrEqual(5.5);
	});
});
