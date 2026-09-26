import { describe, expect, it } from 'vitest';
import { acotar, anchoPano, acotarAntiTapa, deslizarSinSolape, franjaMinima, posicionGrilla, posicionInicial, seSolapan } from '$lib/features/postas/tablero';

describe('tablero', () => {
	it('tira horizontal: 1 fila', () => {
		expect(posicionInicial(0)).toEqual({ x: 24, y: 24 });
		expect(posicionInicial(1)).toEqual({ x: 24 + 420, y: 24 });
		expect(posicionInicial(2)).toEqual({ x: 24 + 840, y: 24 });
	});
	it('ancho del paño según cantidad', () => {
		expect(anchoPano(4)).toBe(48 + 4 * 420);
	});
	it('acota al paño 0–5000', () => {
		expect(acotar(-5)).toBe(0);
		expect(acotar(6000)).toBe(5000);
		expect(acotar(120.4)).toBe(120);
	});
	it('grilla prolija: 4 columnas', () => {
		expect(posicionGrilla(0)).toEqual({ x: 24, y: 24 });
		expect(posicionGrilla(4)).toEqual({ x: 24, y: 24 + 420 });
		expect(posicionGrilla(5)).toEqual({ x: 24 + 420, y: 24 + 420 });
	});
	it('desliza sin solapar por el eje de menor penetración', () => {
		const hermano = { x: 400, y: 24, w: 320, h: 300 };
		expect(deslizarSinSolape(300, 24, 320, 300, [hermano])).toEqual({ x: 80, y: 24 });
		expect(deslizarSinSolape(0, 400, 320, 300, [hermano])).toEqual({ x: 0, y: 400 });
		expect(deslizarSinSolape(100, 100, 320, 300, [])).toEqual({ x: 100, y: 100 });
	});
	it('franja mínima: 25% o 120px', () => {
		expect(franjaMinima(320)).toBe(80);
		expect(franjaMinima(800)).toBe(120);
	});
	it('detecta solape AABB', () => {
		expect(seSolapan({ x: 0, y: 0, w: 320, h: 300 }, { x: 100, y: 100, w: 320, h: 300 })).toBe(true);
		expect(seSolapan({ x: 0, y: 0, w: 320, h: 300 }, { x: 500, y: 500, w: 320, h: 300 })).toBe(false);
	});
	it('anti-tapa: solape parcial se permite, tapa total se corre', () => {
		const hermano = { x: 400, y: 24, w: 320, h: 300 };
		// Parcial (le queda franja): no se toca.
		expect(acotarAntiTapa(300, 24, 320, 300, [hermano])).toEqual({ x: 300, y: 24 });
		// Tapa total: se corre dejando franja de 80px.
		const r = acotarAntiTapa(400, 24, 320, 300, [hermano]);
		const quedaW = hermano.w - (Math.min(r.x + 320, hermano.x + hermano.w) - Math.max(r.x, hermano.x));
		const quedaH = hermano.h - (Math.min(r.y + 300, hermano.y + hermano.h) - Math.max(r.y, hermano.y));
		const tapado = seSolapan({ ...r, w: 320, h: 300 }, hermano);
		expect(!tapado || quedaW >= 80 || quedaH >= 75).toBe(true);
	});
});
