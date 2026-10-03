// TYPE: Functional
// ROLE: Trazado procedural determinista de la ciudad de fondo.
// RESPONSIBILITY: Solo decidir qué se dibuja por coordenada de manzana.
// MAIN OPERATION: manzanaCaja (caja de manzana) + isoProyecta (mundo a pantalla).
import { THEME } from '$lib/design-system/tokens';
import { TINTA_BASE } from '$lib/features/posts/note-palette';

/** Grilla base de manzana en px de mundo. */
export const MANZANA = 450;

/** Hash determinista por coordenada entera → [0,1). */
export const hash2 = (x: number, y: number): number => {
	let h = (x * 374761393 + y * 668265263) | 0;
	h = Math.imul(h ^ (h >>> 13), 1274126177);
	return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

/** Ancho/alto interior de la manzana (varía con hash, determinista). */
export const manzanaCaja = (mx: number, my: number): { w: number; h: number; dx: number; dy: number } => {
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
export const isoProject = (wx: number, wy: number, wz = 0): { x: number; y: number } => {
	return { x: ((wx - wy) * ISO_TW) / 2, y: ((wx + wy) * ISO_TH) / 2 - wz * ISO_ZH };
}

/** Pantalla (relativa al origen) → mundo. Inversa exacta de isoProyecta. */
export const isoInverse = (sx: number, sy: number, wz = 0): { x: number; y: number } => {
	const syc = sy + wz * ISO_ZH;
	return { x: syc / ISO_TH + sx / ISO_TW, y: syc / ISO_TH - sx / ISO_TW };
}

/** Paleta contenida: solo tokens del design system (sin hex sueltos).
 *  Valores espejo de @theme vía tokens.ts; las manzanas usan los pasteles
 *  de papel.ts (marfil y arena). */
export const PALETA = {
	fondo: THEME.paper,
	calle: THEME.paper,
	avenida: THEME.ink200,
	manzana: TINTA_BASE['marfil']!,
	manzanaLuz: TINTA_BASE['marfil']!,
	manzanaMedia: TINTA_BASE['arena']!,
	manzanaSombra: THEME.ink300,
	bordeManzana: THEME.ink600,
	loteFondo: THEME.brandSoft,
	bordePlot: THEME.brand,
	tinta: THEME.ink900
};
