import { describe, expect, it } from 'vitest';
import { hash2, manzanaCaja } from '$lib/features/world/ciudad';

describe('ciudad procedural', () => {
	it('hash determinista', () => {
		expect(hash2(3, 7)).toBe(hash2(3, 7));
	});
	it('manzana varía pero acotada', () => {
		const a = manzanaCaja(1, 2);
		const b = manzanaCaja(5, 9);
		expect(a.w).toBeGreaterThanOrEqual(270);
		expect(a.w).toBeLessThanOrEqual(367);
		expect(a.h).toBeGreaterThanOrEqual(225);
		expect(a.h).toBeLessThanOrEqual(345);
		expect(a.w !== b.w || a.h !== b.h).toBe(true);
	});
});
