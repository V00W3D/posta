// TYPE: Functional
// ROLE: Trazado procedural determinista de la ciudad de fondo.
// RESPONSIBILITY: Solo decidir qué se dibuja por coordenada de manzana.
// MAIN OPERATION: manzanaCaja (caja de manzana) + isoProyecta (mundo a pantalla).

/** Grilla base de manzana en px de mundo. */
export const MANZANA = 450;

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
	const w = 270 + Math.floor(h1 * 97); // 270–367
	const h = 225 + Math.floor(h2 * 120); // 225–345
	return { w, h, dx: (MANZANA - w) / 2, dy: (MANZANA - h) / 2 };
}

/** Proyección isométrica 2:1 hecha a mano (sin librerías).
 *  TW/TH: semiejes del rombo; ZH: px por unidad de altura. */
export const ISO_TW = 130;
export const ISO_TH = 65;
export const ISO_ZH = 24;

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
 *  Valores espejo de @theme: paper #E8EEF2, ink-200 #C3D0DD,
 *  ink-300 #7A8FA3, brand-soft #D7E0F5, brand #1D40C0, ink-900 #14243D.
 *  Las manzanas usan marfil #FAF5E9 / arena #D8CFB8 (pasteles de papel.ts). */
export const PALETA = {
	fondo: '#e8eef2', // --color-paper
	calle: '#e8eef2',
	avenida: '#c3d0dd', // --color-ink-200
	manzana: '#faf5e9',
	manzanaLuz: '#faf5e9',
	manzanaMedia: '#d8cfb8',
	manzanaSombra: '#7a8fa3', // --color-ink-300
	bordeManzana: '#4a6079', // --color-ink-600
	loteFondo: '#d7e0f5', // --color-brand-soft
	bordePlot: '#1d40c0', // --color-brand
	tinta: '#14243d' // --color-ink-900
};
