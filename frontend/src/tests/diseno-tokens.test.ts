/**
 * @module diseno-tokens.test
 * @description Contraste AA de los pares texto/fondo del design system
 *              (tokens de app.css + noche del tablón). Fuente: fórmula WCAG.
 */
import { describe, expect, it } from 'vitest';
import { contraste } from '$lib/features/postas/papel';

const PARES: Array<[string, string, string, number]> = [
	['ink-900/paper', '#17171A', '#FAF8F4', 4.5],
	['ink-700/paper', '#3A3B40', '#FAF8F4', 4.5],
	['ink-600/paper', '#5B5C62', '#FAF8F4', 4.5],
	['brand/paper', '#9C4A24', '#FAF8F4', 4.5],
	['on-brand/brand', '#FFFFFF', '#9C4A24', 4.5],
	['success/blanco', '#4E6B43', '#FFFFFF', 4.5],
	['caution/blanco', '#7A5F12', '#FFFFFF', 4.5],
	['warning/blanco', '#96631A', '#FFFFFF', 4.5],
	['danger/blanco', '#9A3A26', '#FFFFFF', 4.5],
	['noche-texto/noche-panel', '#f4e8d0', '#2e2417', 4.5],
	['noche-texto/noche-input', '#f4e8d0', '#241b10', 4.5]
];

describe('contraste AA de tokens', () => {
	for (const [nombre, fg, bg, min] of PARES) {
		it(`${nombre} ≥ ${min}`, () => {
			expect(contraste(fg, bg)).toBeGreaterThanOrEqual(min);
		});
	}
});
