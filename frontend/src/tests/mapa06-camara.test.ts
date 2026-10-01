import { describe, expect, it } from 'vitest';
import { acotarZoom, aplicarZoom, ZOOM_MAX, ZOOM_MIN } from '$lib/features/world/zoom';
import { avanzarInercia } from '$lib/features/world/camara';
import { MAPA_MOV } from '$lib/design-system/movimiento';

describe('MAPA-06 cámara y zoom', () => {
	it('CA-MAPA-06-01: el zoom se acota a 0.3–4', () => {
		expect(ZOOM_MIN).toBe(0.3);
		expect(ZOOM_MAX).toBe(4);
		expect(acotarZoom(0.1)).toBe(0.3);
		expect(acotarZoom(9)).toBe(4);
		expect(acotarZoom(1)).toBe(1);
		const cam = { x: 0, y: 0 };
		expect(aplicarZoom(cam, 1, 400, 300, 800, 600, 100).zoom).toBe(4);
		expect(aplicarZoom(cam, 1, 400, 300, 800, 600, 0.001).zoom).toBe(0.3);
	});
	it('CA-MAPA-06-01: el zoom se fija bajo el puntero', () => {
		const cam = { x: 1, y: 2 };
		const r = aplicarZoom(cam, 1, 400, 300, 800, 600, 1.12);
		expect(r.zoom).toBeCloseTo(1.12, 10);
		const deNuevo = aplicarZoom(r.cam, r.zoom, 400, 300, 800, 600, 1 / 1.12);
		expect(deNuevo.zoom).toBeCloseTo(1, 10);
		expect(deNuevo.cam.x).toBeCloseTo(cam.x, 8);
		expect(deNuevo.cam.y).toBeCloseTo(cam.y, 8);
	});
	it('CA-MAPA-06-02: con reduced-motion el desplazamiento es inmediato', () => {
		const cam = { x: 3, y: 5 };
		const r = avanzarInercia(cam, { x: 1, y: -2 }, MAPA_MOV.friccion, true);
		expect(r.activa).toBe(false);
		expect(r.vel).toEqual({ x: 0, y: 0 });
		expect(r.cam).toEqual(cam);
	});
	it('CA-MAPA-06-02: sin reduced-motion la inercia decae y frena', () => {
		let cam = { x: 0, y: 0 };
		let vel = { x: 1, y: 0.5 };
		let pasos = 0;
		for (;;) {
			const r = avanzarInercia(cam, vel, MAPA_MOV.friccion, false);
			cam = r.cam;
			vel = r.vel;
			pasos++;
			if (!r.activa) break;
			if (pasos > 10000) throw new Error('la inercia no frena');
		}
		expect(pasos).toBeGreaterThan(1);
		expect(cam.x).toBeGreaterThan(0);
		expect(vel).toEqual({ x: 0, y: 0 });
	});
});
