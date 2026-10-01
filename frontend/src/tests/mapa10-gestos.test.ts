import { describe, expect, it } from 'vitest';
import {
	DOBLE_TOQUE_DIST,
	DOBLE_TOQUE_MS,
	esDobleToque,
	factorPellizco,
	pellizcoVale,
	toqueQuieto
} from '$lib/features/world/gestos';
import { aplicarZoom } from '$lib/features/world/zoom';

describe('MAPA-10 gestos táctiles', () => {
	it('CA-MAPA-10-01: arrastre quieto distingue tap de pan (lógica pura)', () => {
		expect(toqueQuieto({ x: 0, y: 0 }, { x: 5, y: 5 })).toBe(true);
		expect(toqueQuieto({ x: 0, y: 0 }, { x: 30, y: 0 })).toBe(false);
	});
	it('CA-MAPA-10-01: pellizco filtra ruido y calcula factor', () => {
		expect(pellizcoVale(100, 102)).toBe(false);
		expect(pellizcoVale(100, 120)).toBe(true);
		expect(factorPellizco(100, 120)).toBeCloseTo(1.2, 10);
		expect(factorPellizco(0, 50)).toBe(1);
		const r = aplicarZoom({ x: 1, y: 2 }, 1, 400, 300, 800, 600, factorPellizco(100, 120));
		expect(r.zoom).toBeCloseTo(1.2, 10);
	});
	it('CA-MAPA-10-01: doble toque dentro de ventana y distancia acerca', () => {
		const t0 = 1000;
		expect(esDobleToque(null, { x: 0, y: 0, t: t0 })).toBe(false);
		expect(esDobleToque({ x: 10, y: 10, t: t0 }, { x: 12, y: 12, t: t0 + DOBLE_TOQUE_MS })).toBe(
			true
		);
		expect(
			esDobleToque({ x: 10, y: 10, t: t0 }, { x: 12, y: 12, t: t0 + DOBLE_TOQUE_MS + 1 })
		).toBe(false);
		expect(
			esDobleToque(
				{ x: 10, y: 10, t: t0 },
				{ x: 10 + DOBLE_TOQUE_DIST + 1, y: 10, t: t0 + 50 }
			)
		).toBe(false);
		const r = aplicarZoom({ x: 0, y: 0 }, 1, 100, 100, 800, 600, 1.5);
		expect(r.zoom).toBeCloseTo(1.5, 10);
	});
	it('CA-MAPA-10-01: mantener presionado equivale a visita (lógica: quieto + hit)', () => {
		expect(toqueQuieto({ x: 50, y: 50 }, { x: 52, y: 53 })).toBe(true);
		expect(toqueQuieto({ x: 50, y: 50 }, { x: 80, y: 80 })).toBe(false);
	});
});
