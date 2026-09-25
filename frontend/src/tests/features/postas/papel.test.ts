/**
 * @module papel.test
 * @description Regresión de contraste AA del papelito: las 6 tintas (+auto
 *              por textura) eligen tinta de texto con contraste ≥4.5.
 */
import { describe, expect, it } from 'vitest';
import { TINTA_BASE, contraste, tintaAuto, tintaTextoFondo } from '$lib/features/postas/papel';

describe('tinta de texto sobre pastel', () => {
	for (const [clave, base] of Object.entries(TINTA_BASE)) {
		it(`${clave} (${base}) alcanza AA con la tinta elegida`, () => {
			const ink = tintaTextoFondo(base);
			expect(contraste(base, ink)).toBeGreaterThanOrEqual(4.5);
		});
	}
	it("auto resuelve por textura y alcanza AA en las 3 texturas", () => {
		for (const textura of ['kraft', 'cuadriculado', 'liso']) {
			const base = TINTA_BASE[tintaAuto(textura)]!;
			expect(contraste(base, tintaTextoFondo(base))).toBeGreaterThanOrEqual(4.5);
		}
	});
	it('un fondo oscuro futuro cae a la tinta clara con AA', () => {
		const ink = tintaTextoFondo('#2a2118');
		expect(contraste('#2a2118', ink)).toBeGreaterThanOrEqual(4.5);
	});
});
