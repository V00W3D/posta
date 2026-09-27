// TYPE: Functional
// ROLE: Trazado procedural determinista de la ciudad de fondo.
// RESPONSIBILITY: Solo decidir qué se dibuja por coordenada de manzana.
// MAIN OPERATION: ciudadPlot (caja de manzana, avenida con nombre, plaza del encuentro, diagonal).

/** Grilla base de manzana en px de mundo. */
export const MANZANA = 220;
export const CALLE = 18;
export const AVENIDA_CADA = 4;
export const AVENIDA_ANCHO = 34;

/** Hash determinista por coordenada entera → [0,1). */
export function hash2(x: number, y: number): number {
	let h = (x * 374761393 + y * 668265263) | 0;
	h = Math.imul(h ^ (h >>> 13), 1274126177);
	return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

/** Ancho/alto interior de la manzana (varía con hash, determinista). */
export function manzanaCaja(mx: number, my: number): { w: number; h: number; dx: number; dy: number } {
	const h1 = hash2(mx, my);
	const h2 = hash2(my, mx * 3 + 7);
	const w = 130 + Math.floor(h1 * 50); // 130–180
	const h = 110 + Math.floor(h2 * 60); // 110–170
	return { w, h, dx: (MANZANA - w) / 2, dy: (MANZANA - h) / 2 };
}

/** True si la calle en ese índice es avenida ancha. */
export function esAvenida(i: number): boolean {
	return ((i % AVENIDA_CADA) + AVENIDA_CADA) % AVENIDA_CADA === 0;
}

/** Qué número de avenida es este índice (0, 1, 2…), para repartir nombres. */
export function ordenAvenida(i: number): number {
	return Math.round(i / AVENIDA_CADA);
}

/** Nombre de la avenida: reparte las etiquetas del catálogo (GET /categorias)
 *  en forma cíclica y determinista; sin catálogo, rótulo genérico honesto. */
export function etiquetaAvenida(i: number, etiquetas: string[]): string {
	if (etiquetas.length === 0) return `Avenida ${i}`;
	return `Av. ${etiquetas[((ordenAvenida(i) % etiquetas.length) + etiquetas.length) % etiquetas.length]}`;
}

/** Nombre fijo de la plaza: lugar de encuentros, sin inventar eventos. */
export const PLAZA_NOMBRE = 'Plaza del encuentro';

/** Manzana de la plaza central (rompe la monotonía). */
export function esPlaza(mx: number, my: number): boolean {
	return mx >= -1 && mx <= 0 && my >= -1 && my <= 0;
}

/** La diagonal cruza donde (mx - my) es 0 o 1: rotonda en el origen. */
export function enDiagonal(mx: number, my: number): boolean {
	return mx - my === 2;
}
export function esRotonda(mx: number, my: number): boolean {
	return mx === 2 && my === 0;
}

/** Árboles decorativos dentro de la manzana: puntos deterministas 0–1. */
export function arboles(mx: number, my: number): { fx: number; fy: number; r: number }[] {
	const n = hash2(mx * 5 + 1, my * 5 + 3) < 0.3 ? 1 : 0;
	const out = [];
	for (let i = 0; i < n; i++) {
		out.push({
			fx: hash2(mx * 11 + i, my * 7 + i * 2),
			fy: hash2(mx * 13 + i * 3, my * 17 + i),
			r: 3 + hash2(mx + i * 29, my + i * 31) * 2.5
		});
	}
	return out;
}

/** Proyección isométrica 2:1 hecha a mano (sin librerías).
 *  TW/TH: semiejes del rombo; ZH: px por unidad de altura. */
export const ISO_TW = 64;
export const ISO_TH = 32;
export const ISO_ZH = 12;

/** Mundo → pantalla (relativo al origen, sin cámara). */
export function isoProyecta(wx: number, wy: number, wz = 0): { x: number; y: number } {
	return { x: ((wx - wy) * ISO_TW) / 2, y: ((wx + wy) * ISO_TH) / 2 - wz * ISO_ZH };
}

/** Pantalla (relativa al origen) → mundo. Inversa exacta de isoProyecta. */
export function isoInversa(sx: number, sy: number, wz = 0): { x: number; y: number } {
	const syc = sy + wz * ISO_ZH;
	return { x: syc / ISO_TH + sx / ISO_TW, y: syc / ISO_TH - sx / ISO_TW };
}

/** Paleta contenida: solo tokens de app.css (sin hex sueltos).
 *  Manzanas en marfil cálido con borde, plaza en success, río en perdidos,
 *  techo terracota suave = cinta-venta, diagonal en señal. */
export const PALETA = {
	fondo: '#d9dcd2', // --color-paper (gris cálido: las calles se leen)
	calle: '#d9dcd2',
	avenida: '#b9c4d0', // --color-ink-200
	manzana: '#faf5e9',
	manzanaLuz: '#faf5e9',
	manzanaMedia: '#d8cfb8',
	manzanaSombra: '#6b7c8d', // --color-ink-300
	bordeManzana: '#54657a',
	loteFondo: '#d7e0f5', // --color-brand-soft
	plaza: '#4e6b43', // --color-success
	plazaLuz: '#4e6b43',
	plazaSombra: '#31492b', // --color-success-deep
	arbol: '#31492b',
	tronco: '#5d4126', // --color-marco
	rio: '#d8ecfa', // --color-papel-perdidos
	rioBorde: '#2f6f9e', // --color-cinta-perdidos
	techo: '#b3541e', // --color-cinta-venta (terracota suave)
	techoSombra: '#9a3a26', // --color-cinta-alerta
	pared: '#fdf8ea',
	paredSombra: '#d8cfb8',
	bordePlot: '#1d40c0', // --color-brand
	diagonal: '#ffc400', // --color-senal
	tinta: '#14243d' // --color-ink-900
};

/** El río corre por la columna mx === -3 (banda celeste continua). */
export function esRio(mx: number): boolean {
	return mx === -3;
}
