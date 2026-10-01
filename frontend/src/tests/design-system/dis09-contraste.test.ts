/**
 * CA-DIS-09-01: las 8 tintas de avatar cumplen contraste AA (≥4.5) con
 * iniciales blancas. Cubre CU-DIS-09-01 (ver cuenta en lista, sin foto).
 */
import { describe, expect, it } from 'vitest';

import { AVATAR_TINTAS, THEME } from '$lib/design-system/tokens';

function luminancia(hex: string): number {
	const rgb = [1, 3, 5].map((i) => {
		const c = parseInt(hex.slice(i, i + 2), 16) / 255;
		return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
	});
	return 0.2126 * rgb[0]! + 0.7152 * rgb[1]! + 0.0722 * rgb[2]!;
}

function contraste(a: string, b: string): number {
	const [l1, l2] = [luminancia(a), luminancia(b)].sort((x, y) => y - x);
	return (l1 + 0.05) / (l2 + 0.05);
}

describe('CA-DIS-09-01', () => {
	it('las 8 tintas cumplen AA con iniciales blancas', () => {
		expect(AVATAR_TINTAS).toHaveLength(8);
		for (const tinta of AVATAR_TINTAS) {
			expect(contraste(tinta, THEME.onBrand), tinta).toBeGreaterThanOrEqual(4.5);
		}
	});
});
