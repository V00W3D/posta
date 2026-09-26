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

/** Franja visible mínima al solapar: 25% del papel o 120px (lo menor). */
export function franjaMinima(w: number): number {
	return Math.min(w * 0.25, 120);
}

/** ¿Dos cajas AABB se solapan? Puro y testeable. */
export function seSolapan(a: Caja, b: Caja): boolean {
	return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}

/**
 * Acota un papel para nunca tapar del todo a un hermano: cada hermano
 * conserva una franja visible mínima (ver franjaMinima). Puro y testeable.
 */
export function acotarAntiTapa(nx: number, ny: number, w: number, h: number, hermanos: Caja[]): { x: number; y: number } {
	let cx = nx;
	let cy = ny;
	for (const r of hermanos) {
		const yo = { x: cx, y: cy, w, h };
		if (!seSolapan(yo, r)) continue;
		const visX = Math.min(yo.x + w, r.x + r.w) - Math.max(yo.x, r.x);
				const ocultaX = r.w - (Math.min(yo.x + w, r.x + r.w) - Math.max(yo.x, r.x));
		// Ancho/alto visible que le queda al hermano bajo el papel.
		const quedaW = r.w - (Math.min(cx + w, r.x + r.w) - Math.max(cx, r.x));
		const quedaH = r.h - (Math.min(cy + h, r.y + r.h) - Math.max(cy, r.y));
		const fx = franjaMinima(r.w);
		const fy = franjaMinima(r.h);
		void visX;
		void ocultaX;
		if (quedaW >= fx || quedaH >= fy) continue;
		// Lo tapa del todo: se corre por el eje de menor desplazamiento.
		const opIzq = r.x - w + fx;
		const opDer = r.x + r.w - fx;
		const opArr = r.y - h + fy;
		const opAba = r.y + r.h - fy;
		const opts = [
			{ v: opIzq, c: Math.abs(cx - opIzq) },
			{ v: opDer, c: Math.abs(cx - opDer) },
			{ v: opArr, c: Math.abs(cy - opArr), ejeY: true },
			{ v: opAba, c: Math.abs(cy - opAba), ejeY: true }
		].sort((a, b) => a.c - b.c);
		const mejor = opts[0];
		if ((mejor as { ejeY?: boolean }).ejeY) cy = (mejor as { v: number }).v;
		else cx = (mejor as { v: number }).v;
	}
	return { x: cx, y: cy };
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
