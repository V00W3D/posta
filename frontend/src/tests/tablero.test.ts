import { describe, expect, it } from 'vitest';
import {
	acotar,
	anchoPano,
	cajaEnVista,
	encajarGrid,
	franjaMinima,
	posicionInicial,
	seSolapan,
	SIEMBRA,
	tapaEntera,
	acotarZoom,
	ordenarPila,
	gruposSolape,
	abanico,
	TOPE_PILA,
	clavePila,
	rotarPila,
	parsearCoord,
	nivelZoom,
	agruparCercanas,
	centroide,
	categoriaMayoritaria,
	offsetCascada,
	PASO_CASCADA,
	RADIO_AGRUPAR
} from '$lib/features/postas/tablero';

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
	it('zoom de cámara: acotado 0.5–1.5', () => {
		expect(acotarZoom(1)).toBeCloseTo(1, 5);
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
	it('acota al mundo -100000–100000', () => {
		expect(acotar(-200000)).toBe(-100000);
		expect(acotar(200000)).toBe(100000);
		expect(acotar(-500)).toBe(-500);
		expect(acotar(120.4)).toBe(120);
	});
	it('snap de 1px (continuo) con encaje acotado', () => {
		expect(encajarGrid(10.4)).toBe(10);
		expect(encajarGrid(13.6)).toBe(14);
		expect(encajarGrid(444.2)).toBe(444);
		expect(encajarGrid(-500)).toBe(-500);
		expect(encajarGrid(-200000)).toBe(-100000);
		expect(encajarGrid(200000)).toBe(100000);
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
		expect(seSolapan({ x: 0, y: 0, w: 320, h: 300 }, { x: 100, y: 100, w: 320, h: 300 })).toBe(
			true
		);
		expect(seSolapan({ x: 0, y: 0, w: 320, h: 300 }, { x: 500, y: 500, w: 320, h: 300 })).toBe(
			false
		);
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
	it('nivelZoom: burbuja <0.6, cascada 0.6–0.9, individual >0.9', () => {
		expect(nivelZoom(0.5)).toBe('burbuja');
		expect(nivelZoom(0.59)).toBe('burbuja');
		expect(nivelZoom(0.6)).toBe('cascada');
		expect(nivelZoom(0.9)).toBe('cascada');
		expect(nivelZoom(1)).toBe('individual');
		expect(nivelZoom(1.5)).toBe('individual');
	});
	it('cascada: +18px por nivel, base en 0', () => {
		expect(PASO_CASCADA).toBe(18);
		expect(offsetCascada(0)).toEqual({ dx: 0, dy: 0 });
		expect(offsetCascada(2)).toEqual({ dx: 36, dy: 36 });
	});
	it('agruparCercanas: junta por radio, transitiva, determinista', () => {
		expect(RADIO_AGRUPAR).toBe(200);
		const pts = [
			{ id: 'b', x: 10, y: 10 },
			{ id: 'a', x: 0, y: 0 },
			{ id: 'c', x: 2000, y: 0 }
		];
		expect(agruparCercanas(pts, 200)).toEqual([['a', 'b']]);
		// Transitiva: a—b—c aunque a y c estén lejos.
		const cadena = [
			{ id: 'a', x: 0, y: 0 },
			{ id: 'b', x: 150, y: 0 },
			{ id: 'c', x: 300, y: 0 }
		];
		expect(agruparCercanas(cadena, 200)).toEqual([['a', 'b', 'c']]);
		expect(agruparCercanas([], 200)).toEqual([]);
		expect(
			centroide([
				{ id: 'a', x: 0, y: 0 },
				{ id: 'b', x: 10, y: 20 }
			])
		).toEqual({ x: 5, y: 10 });
	});
	it('categoriaMayoritaria: gana la más repetida, empate alfabético', () => {
		expect(categoriaMayoritaria([])).toBe(null);
		expect(categoriaMayoritaria(['b', 'a', 'b'])).toBe('b');
		expect(categoriaMayoritaria(['b', 'a'])).toBe('a');
	});
});

describe('explorador de pila', () => {
	it('ordena recientes/antiguas/categoría/A-Z', async () => {
		const { ordenarExplorador } = await import('$lib/features/postas/tablero');
		const fichas = [
			{
				id: 'b',
				titulo: 'Zanahoria',
				autor: 'Vero',
				creada: '2024-06-01T00:00:00Z',
				categoria: 'ventas'
			},
			{
				id: 'a',
				titulo: 'Acelga',
				autor: 'Ana',
				creada: '2023-01-01T00:00:00Z',
				categoria: 'alerta'
			},
			{
				id: 'c',
				titulo: 'Mandioca',
				autor: 'Leo',
				creada: '2024-01-01T00:00:00Z',
				categoria: 'alerta'
			}
		];
		expect(ordenarExplorador(fichas, 'recientes').map((f) => f.id)).toEqual(['b', 'c', 'a']);
		expect(ordenarExplorador(fichas, 'antiguas').map((f) => f.id)).toEqual(['a', 'c', 'b']);
		expect(ordenarExplorador(fichas, 'az').map((f) => f.id)).toEqual(['a', 'c', 'b']);
		expect(ordenarExplorador(fichas, 'categoria').map((f) => f.id)).toEqual(['a', 'c', 'b']);
		expect(ordenarExplorador([], 'az')).toEqual([]);
	});
	it('anchoPapel delega al canon de papel', async () => {
		const { anchoPapel } = await import('$lib/features/postas/tablero');
		expect(anchoPapel('alerta')).toBe(360);
		expect(anchoPapel('servicios')).toBe(280);
		expect(anchoPapel('ventas')).toBe(320);
	});
});
