import { describe, expect, it } from 'vitest';
import { acotar, anchoPano, acotarAntiTapa, cajaEnVista, celdaDe, deslizarSinSolape, encajarGrid, franjaMinima, GRID, posicionGrilla, posicionInicial, seSolapan, SIEMBRA, tapaEntera, acotarZoom, ordenarPila, gruposSolape, abanico, TOPE_PILA } from '$lib/features/postas/tablero';

describe('tablero', () => {
	it('siembra desordenada: determinista por índice/id', () => {
		expect(posicionInicial(3, 'abc')).toEqual(posicionInicial(3, 'abc'));
		expect(posicionInicial(3, 'abc')).not.toEqual(posicionInicial(4, 'abc'));
	});
	it('siembra desordenada: en rango, encajada y sin tapa total', () => {
		const sembradas: { x: number; y: number; w: number; h: number }[] = [];
		for (let i = 0; i < 12; i++) {
			const p = posicionInicial(i, `posta-${i}`, sembradas);
			expect(p.x % GRID).toBe(0);
			expect(p.y % GRID).toBe(0);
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
	it('grilla prolija: 4 columnas', () => {
		expect(posicionGrilla(0)).toEqual({ x: 24, y: 24 });
		expect(posicionGrilla(4)).toEqual({ x: 24, y: 24 + 420 });
		expect(posicionGrilla(5)).toEqual({ x: 24 + 420, y: 24 + 420 });
	});
	it('grilla: snap de 1px (continuo), encaje y celdas', () => {
		expect(GRID).toBe(1);
		expect(encajarGrid(10.4)).toBe(10);
		expect(encajarGrid(13.6)).toBe(14);
		expect(encajarGrid(444.2)).toBe(444);
		expect(encajarGrid(-5)).toBe(0);
		expect(encajarGrid(6000)).toBe(5000);
		// Un papel de 320×300 ocupa 320×300 celdas de 1px desde su esquina.
		expect(celdaDe(10, 13)).toEqual({ col: 10, fila: 13, cols: 320, filas: 300 });
		expect(celdaDe(444, 24)).toEqual({ col: 444, fila: 24, cols: 320, filas: 300 });
	});
	it('siembra y ordenar salen encajados', () => {
		for (const i of [0, 1, 2, 3, 4, 5, 9]) {
			const a = posicionInicial(i);
			const b = posicionGrilla(i);
			expect(a.x % GRID).toBe(0);
			expect(a.y % GRID).toBe(0);
			expect(b.x % GRID).toBe(0);
			expect(b.y % GRID).toBe(0);
		}
	});
	it('anti-tapa evalúa sobre celdas y devuelve encajado', () => {
		const hermano = { x: 410, y: 30, w: 320, h: 300 };
		const r = acotarAntiTapa(400, 24, 320, 300, [hermano]);
		expect(r.x % GRID).toBe(0);
		expect(r.y % GRID).toBe(0);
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
		// Parcial (le queda franja): no se toca, salvo el encaje a 1px.
		expect(acotarAntiTapa(300, 24, 320, 300, [hermano])).toEqual({ x: 300, y: 24 });
		// Tapa total: se corre dejando franja de 80px.
		const r = acotarAntiTapa(400, 24, 320, 300, [hermano]);
		const quedaW = hermano.w - (Math.min(r.x + 320, hermano.x + hermano.w) - Math.max(r.x, hermano.x));
		const quedaH = hermano.h - (Math.min(r.y + 300, hermano.y + hermano.h) - Math.max(r.y, hermano.y));
		const tapado = seSolapan({ ...r, w: 320, h: 300 }, hermano);
		expect(!tapado || quedaW >= 80 || quedaH >= 75).toBe(true);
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
