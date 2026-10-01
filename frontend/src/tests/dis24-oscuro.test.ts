/**
 * @module dis24-oscuro.test
 * @description CA-DIS-24-01: todos los pares texto/fondo del tema oscuro
 *              plano nocturno cumplen AA (fórmula WCAG en papel.ts).
 */
import { describe, expect, it } from 'vitest';
import { contraste } from '$lib/features/postas/papel';

// Paleta DIS-24 (plano nocturno): fondo #0f1a2b, papel #16243a,
// tinta #e8eef2, marca #7d98f0.
const PARES: Array<[string, string, string, number]> = [
	['tinta/fondo', '#E8EEF2', '#0F1A2B', 4.5],
	['tinta/papel-elevado', '#E8EEF2', '#16243A', 4.5],
	['tinta-suave/fondo', '#C3D0DD', '#0F1A2B', 4.5],
	['tinta-muted/fondo', '#A8BCCD', '#0F1A2B', 4.5],
	['marca/fondo', '#7D98F0', '#0F1A2B', 4.5],
	['marca-clara/fondo', '#A3B5F5', '#0F1A2B', 4.5],
	['on-brand/marca', '#0F1A2B', '#7D98F0', 4.5],
	['on-senal/senal', '#0F1A2B', '#FFC400', 4.5],
	['success/fondo', '#9DC08F', '#0F1A2B', 4.5],
	['caution/fondo', '#E3C86A', '#0F1A2B', 4.5],
	['warning/fondo', '#E8A856', '#0F1A2B', 4.5],
	['danger/fondo', '#EF9A86', '#0F1A2B', 4.5],
	['success-ink/success-soft', '#C4D9BA', '#1E2E1F', 4.5],
	['danger-ink/danger-soft', '#EF9A86', '#301B16', 4.5],
	['caution-ink/caution-soft', '#E3C86A', '#2E2712', 4.5],
	['warning-ink/warning-soft', '#E8A856', '#2F2211', 4.5]
];

describe('CA-DIS-24-01: contraste AA del tema oscuro', () => {
	for (const [nombre, fg, bg, min] of PARES) {
		it(`${nombre} ≥ ${min}`, () => {
			expect(contraste(fg, bg)).toBeGreaterThanOrEqual(min);
		});
	}
});
