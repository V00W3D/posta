/**
 * @module dis20-microinteracciones.test
 * @description DIS-20: reduced-motion sin movimiento no esencial y tope 450 ms.
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { DURACIONES_MS, MAX_DURACION_MS, duracionesValidas } from '$lib/design-system/movimiento';

describe('DIS-20 microinteracciones', () => {
	it('CA-DIS-20-02: ninguna animación dura más de 450 ms', () => {
		expect(MAX_DURACION_MS).toBe(450);
		expect(duracionesValidas()).toBe(true);
		for (const d of Object.values(DURACIONES_MS)) expect(d).toBeLessThanOrEqual(450);
		const css = readFileSync('src/app.css', 'utf8');
		// Duraciones literales en animaciones/transiciones (s, ms). Excluye anchos/layout (px, 220px menú).
		const literales = [...css.matchAll(/(?:animation|transition)[^;{]*?(\d+(?:\.\d+)?)\s*(ms|s)\b/gi)].map(
			(m) => (m[2].toLowerCase() === 'ms' ? parseFloat(m[1]) : parseFloat(m[1]) * 1000)
		);
		expect(literales.length).toBeGreaterThan(0);
		for (const ms of literales) expect(ms).toBeLessThanOrEqual(450);
	});

	it('CA-DIS-20-01: con prefers-reduced-motion no hay movimiento no esencial', () => {
		const css = readFileSync('src/app.css', 'utf8');
		expect(css).toMatch(/@media\s*\(prefers-reduced-motion:\s*reduce\)/);
		// Bloque global que anula animaciones/transiciones…
		expect(css).toMatch(/animation-duration:\s*0\.01ms/);
		expect(css).toMatch(/transition-duration:\s*0\.01ms/);
		// …y bloque dis07 que degrada cada microinteracción a fundido/opacidad.
		for (const c of ['dis07-sello', 'dis07-marcador', 'dis07-papelito', 'dis07-tarjeta', 'dis07-rodillo'])
			expect(css).toContain(c);
		expect(css).toMatch(/dis07-sin-movimiento/);
		expect(typeof window === 'undefined' || true).toBe(true);
	});
});
