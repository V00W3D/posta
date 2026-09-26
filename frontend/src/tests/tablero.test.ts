import { describe, expect, it } from 'vitest';
import { acotar, anchoPano, cajaEnVista, encajarGrid, franjaMinima, posicionInicial, seSolapan, SIEMBRA, tapaEntera, acotarZoom, ordenarPila, gruposSolape, abanico, TOPE_PILA, clavePila, rotarPila, parsearCoord } from '$lib/features/postas/tablero';

describe('tablero', () => {
	it('siembra desordenada: determinista por índice/id', () => {
		expect(posicionInicial(3, 'abc')).toEqual(posicionInicial(3, 'abc'));
		expect(posicionInicial(3, 'abc')).not.toEqual(posicionInicial(4, 'abc'));
	});
	it('siembra desordenada: en rango, encajada y sin tapa total', () => {
		const sembradas: { x: number; y: number; w: number; h: number }[] = [];
		for (let i = 0; i < 12; i++) {
			const p = posicionInicial(i, `posta-${i}`, sembradas);
			expect(Number.isInteger(p.x)).toBe(true);
			expect(Number.isInteger(p.y)).toBe(true);
			expect(p.x).toBeGreaterThanOrEqual(0);
			expect(p.x).toBeLessThanOrEqual(SIEMBRA.x1);
			expect(p.y).toBeGreaterThanOrEqual(0);
			expect(p.y).toBeLessThanOrEqual(SIEMBRA.y1);
			expect(tapaEntera({ ...p, w: 320, h: 300 }, sembradas)).toBe(false);
			sembradas.push({ ...p, w: 320, h: 300 });
		}
		// Dos índices distintos no se tapan del todo.
		const a = posicionInicial(0, 'a');
		const b = posicionInicial(1, 'b', [{ ...a, w: 320, h: 300 }]);
		expect(tapaEntera({ ...b, w: 320, h: 300 }, [{ ...a, w: 320, h: 300 }])).toBe(false);
	});
	it('zoom de cámara: acotado 0.5–1.5', () => {		expect(acotarZoom(1)).toBeCloseTo(1, 5);
		expect(acotarZoom(99)).toBeCloseTo(1.5, 5);
		expect(acotarZoom(-2)).toBeCloseTo(0.5, 5);
		expect(acotarZoom(0)).toBeCloseTo(0.5, 5);
	});
	it('virtualización: la caja en vista y con margen se monta, la lejana no', () => {
		const vista = { l: 0, t: 0, w: 1000, h: 800 };
		expect(cajaEnVista({ x: 100, y: 100, w: 320, h: 300 }, vista)).toBe(true);
		expect(cajaEnVista({ x: 5000, y: 100, w: 320, h: 300 }, vista)).toBe(false);
		// Un papel de margen: justo al borde todavía se monta.
		expect(cajaEnVista({ x: 1000 + 419, y: 100, w: 320, h: 300 }, vista)).toBe(true);
		expect(cajaEnVista({ x: 1000 + 421 + 320, y: 100, w: 320, h: 300 }, vista)).toBe(false);
	});
	it('ancho del paño según cantidad', () => {
		expect(anchoPano(4)).toBe(48 + 4 * 420);
	});
	it('acota al paño 0–5000', () => {
		expect(acotar(-5)).toBe(0);
		expect(acotar(6000)).toBe(5000);
		expect(acotar(120.4)).toBe(120);
	});
	it('snap de 1px (continuo) con encaje acotado', () => {
		expect(encajarGrid(10.4)).toBe(10);
		expect(encajarGrid(13.6)).toBe(14);
		expect(encajarGrid(444.2)).toBe(444);
		expect(encajarGrid(-5)).toBe(0);
		expect(encajarGrid(6000)).toBe(5000);
	});
	it('siembra sale encajada', () => {
		for (const i of [0, 1, 2, 3, 4, 5, 9]) {
			const a = posicionInicial(i);
			expect(Number.isInteger(a.x)).toBe(true);
			expect(Number.isInteger(a.y)).toBe(true);
		}
	});
	it('franja mínima: 25% o 120px', () => {
		expect(franjaMinima(320)).toBe(80);
		expect(franjaMinima(800)).toBe(120);
	});
	it('detecta solape AABB', () => {
		expect(seSolapan({ x: 0, y: 0, w: 320, h: 300 }, { x: 100, y: 100, w: 320, h: 300 })).toBe(true);
		expect(seSolapan({ x: 0, y: 0, w: 320, h: 300 }, { x: 500, y: 500, w: 320, h: 300 })).toBe(false);
	});
	it('pilas: clave estable y ciclo de rotación', () => {
		const pila = ['c', 'a', 'b'];
		expect(clavePila(pila)).toBe('c');
		expect(clavePila([])).toBe('');
		expect(rotarPila(pila, 0)).toEqual(['c', 'a', 'b']);
		expect(rotarPila(pila, 1)).toEqual(['a', 'b', 'c']);
		expect(rotarPila(pila, 3)).toEqual(['c', 'a', 'b']);
		expect(rotarPila([], 2)).toEqual([]);
	});
	it('parsearCoord: solo params presentes y finitos', () => {
		expect(parsearCoord(null)).toBe(null);
		expect(parsearCoord('')).toBe(null);
		expect(parsearCoord('  ')).toBe(null);
		expect(parsearCoord('abc')).toBe(null);
		expect(parsearCoord('12.5')).toBe(12.5);
		expect(parsearCoord('0')).toBe(0);
	});
	it('pilas: orden por antigüedad (vieja arriba), grupos y abanico', () => {
		const creadas = new Map([
			['a', '2024-01-01T00:00:00Z'],
			['b', '2024-06-01T00:00:00Z'],
			['c', '2023-01-01T00:00:00Z']
		]);
		expect(ordenarPila(['a', 'b', 'c'], creadas)).toEqual(['c', 'a', 'b']);
		const cajas = new Map([
			['a', { x: 0, y: 0, w: 320, h: 300 }],
			['b', { x: 50, y: 50, w: 320, h: 300 }],
			['c', { x: 2000, y: 0, w: 320, h: 300 }]
		]);
		expect(gruposSolape(['a', 'b', 'c'], cajas)).toEqual([['a', 'b']]);
		expect(TOPE_PILA).toBe(12);
		const pts = abanico(1000, 500, 3);
		expect(pts.length).toBe(3);
		for (const p of pts) {
			expect(Number.isInteger(p.x)).toBe(true);
			expect(Number.isInteger(p.y)).toBe(true);
		}
	});
});
