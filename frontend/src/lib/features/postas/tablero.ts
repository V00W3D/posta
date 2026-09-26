// TYPE: Functional
// ROLE: Posiciones del tablero libre — abanico inicial y límites.
// RESPONSIBILITY: Solo calcular x/y iniciales y acotar al paño.
// MAIN OPERATION: posicionInicial.

/** Ancho/alto del papelito y paso de la tira horizontal (px). */
export const TABLERO = { w: 320, gapX: 420, gapY: 420, filas: 1 } as const;

/** Límite del backend (CHECK 0–5000). */
export const POS_MAX = 5000;

/** Acota una coordenada al paño 0–5000. */
export function acotar(v: number): number {
	return Math.min(POS_MAX, Math.max(0, Math.round(v)));
}

/** Posición en tira horizontal para las postas sin pos_x/pos_y (índice en la lista). */
export function posicionInicial(i: number): { x: number; y: number } {
	return {
		x: 24 + Math.floor(i / TABLERO.filas) * TABLERO.gapX,
		y: 24 + (i % TABLERO.filas) * TABLERO.gapY
	};
}

/** Grilla prolija para el botón "Ordenar": columnas fijas de papelitos
 *  alineados (índice en la lista ya ordenada). */
export function posicionGrilla(i: number, columnas = 4): { x: number; y: number } {
	const col = i % columnas;
	const fila = Math.floor(i / columnas);
	return { x: 24 + col * TABLERO.gapX, y: 24 + fila * TABLERO.gapY };
}

/** Ancho del paño según cantidad (para el scroll horizontal). */
export function anchoPano(n: number): number {
	return 48 + Math.ceil(n / TABLERO.filas) * TABLERO.gapX;
}

export interface Caja {
	x: number;
	y: number;
	w: number;
	h: number;
}

/**
 * Desliza un papel sin solapar hermanos: colisión AABB, corrige por el
 * eje de menor penetración. Puro y testeable.
 */
export function deslizarSinSolape(nx: number, ny: number, w: number, h: number, hermanos: Caja[]): { x: number; y: number } {
	let cx = nx;
	let cy = ny;
	for (const r of hermanos) {
		const ox = Math.min(cx + w, r.x + r.w) - Math.max(cx, r.x);
		const oy = Math.min(cy + h, r.y + r.h) - Math.max(cy, r.y);
		if (ox > 0 && oy > 0) {
			if (ox < oy) cx = cx + w / 2 < r.x + r.w / 2 ? r.x - w : r.x + r.w;
			else cy = cy + h / 2 < r.y + r.h / 2 ? r.y - h : r.y + r.h;
		}
	}
	return { x: cx, y: cy };
}
