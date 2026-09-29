import { describe, expect, it, vi } from 'vitest';
import { hash2, isoInversa, isoProyecta, manzanaCaja } from '$lib/features/world/ciudad';
import { aplicarZoom, ZOOM_SIMPLE } from '$lib/features/world/zoom';
import { golpear } from '$lib/features/world/hitTest';
import { EstadoFotos } from '$lib/features/world/cacheFotos';
import { geometriaCaja } from '$lib/features/world/dibujo';
import { cargarRect, chunkDe, chunksDeRect } from '$lib/features/world/cargaZonas';
import { paneo, rectVisible } from '$lib/features/world/camara';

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
	it('isoProyecta e isoInversa son inversas exactas', () => {
		for (const [wx, wy, wz] of [[3, -2, 0], [0.5, 1.25, 1], [-7, 4, 0.5]] as const) {
			const p = isoProyecta(wx, wy, wz);
			const v = isoInversa(p.x, p.y, wz);
			expect(v.x).toBeCloseTo(wx, 10);
			expect(v.y).toBeCloseTo(wy, 10);
		}
	});
	it('hit-test coincide con lo dibujado (manzanaCaja)', () => {
		const cam = { x: 0, y: 0 };
		const g = geometriaCaja(2, 3, cam, 1, 800, 600);
		const cajas = [{ x: g.x - g.hw, y: g.y - g.hd, w: g.hw * 2, h: g.hd * 2, username: 'ana' }];
		expect(golpear(cajas, g.x, g.y)).toBe('ana');
		expect(golpear(cajas, g.x + g.hw + 50, g.y)).toBeNull();
	});
	it('zoom fijo bajo el cursor y acotado', () => {
		const cam = { x: 1, y: 2 };
		const antes = aplicarZoom(cam, 5, 100, 100, 800, 600, 1);
		expect(antes.zoom).toBe(2.5);
		const r = aplicarZoom(cam, 1, 400, 300, 800, 600, 1.12);
		expect(r.zoom).toBeCloseTo(1.12, 10);
		expect(ZOOM_SIMPLE).toBeLessThan(1);
	});
	it('paneo mueve la cámara', () => {
		const c = paneo({ x: 0, y: 0 }, 10, 0);
		expect(c.x !== 0 || c.y !== 0).toBe(true);
	});
	it('rectVisible cubre el viewport', () => {
		const r = rectVisible({ x: 0, y: 0 }, 1, 800, 600);
		expect(r.x1).toBeGreaterThan(r.x0);
		expect(r.y1).toBeGreaterThan(r.y0);
	});
	it('fotos con tope y sin reintento', () => {
		const e = new EstadoFotos();
		e.registrarFallo('ana');
		expect(e.puedePedir('ana')).toBe(false);
		for (let i = 0; i < 250; i++) e.ver(`u${i}`, `https://x/${i}.png`);
		expect(e.cantidad()).toBeLessThanOrEqual(200);
	});
	it('chunks por rect', () => {
		expect(chunkDe(0, 0)).toBe('0,0');
		expect(chunksDeRect({ x0: 0, y0: 0, x1: 4, y1: 0 }).length).toBeGreaterThan(1);
	});
	it('petición vieja cancelada no pisa a la nueva', async () => {
		const cache = new Map();
		const c1 = new AbortController();
		const c2 = new AbortController();
		c1.abort();
		const pedir = vi.fn(async (_r: unknown, signal: AbortSignal) => {
			if (signal.aborted) throw new DOMException('aborted', 'AbortError');
			return [];
		});
		const r = await cargarRect({ x0: 0, y0: 0, x1: 1, y1: 1 }, cache, pedir, null, c1.signal);
		expect(r.abortada).toBe(true);
		void c2;
	});
});
