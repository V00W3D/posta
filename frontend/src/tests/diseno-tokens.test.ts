/**
 * @module diseno-tokens.test
 * @description Contraste AA de los pares texto/fondo del design system
 *              (tokens de app.css, tema claro único). Fuente: fórmula WCAG.
 */
import { describe, expect, it } from 'vitest';
import { contraste } from '$lib/features/postas/papel';

const PARES: Array<[string, string, string, number]> = [
	['ink-900/paper', '#14243D', '#E8EEF2', 4.5],
	['ink-700/paper', '#2C3F5C', '#E8EEF2', 4.5],
	['ink-600/paper', '#4A6079', '#E8EEF2', 4.5],
	['brand/paper', '#1D40C0', '#E8EEF2', 4.5],
	['on-brand/brand', '#FFFFFF', '#1D40C0', 4.5],
	['ink-900/senal', '#14243D', '#FFC400', 4.5],
	['success/blanco', '#4E6B43', '#FFFFFF', 4.5],
	['caution/blanco', '#7A5F12', '#FFFFFF', 4.5],
	['warning/blanco', '#96631A', '#FFFFFF', 4.5],
	['danger/blanco', '#9A3A26', '#FFFFFF', 4.5]
];

describe('contraste AA de tokens', () => {
	for (const [nombre, fg, bg, min] of PARES) {
		it(`${nombre} ≥ ${min}`, () => {
			expect(contraste(fg, bg)).toBeGreaterThanOrEqual(min);
		});
	}
});
