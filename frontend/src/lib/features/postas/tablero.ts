// TYPE: Functional
// ROLE: Posiciones del tablero libre — abanico inicial y límites.
// RESPONSIBILITY: Solo calcular x/y iniciales y acotar al paño.
// MAIN OPERATION: posicionInicial.
// NOTA: z es orden local por último tocado (frente en TableroPapelitos),
// sin persistir; acá no hay zDePila a propósito.

/** Ancho/alto del papelito y paso de la tira horizontal (px). */
/** Celda de la grilla de posiciones (px). La posición persistida de cada
 *  posta es su celda (x,y múltiplos de GRID); z sigue local, sin persistir. */
export const GRID = 24;

/** Ancho/alto del papelito y paso de la tira horizontal (px). */
export const TABLERO = { w: 320, gapX: 420, gapY: 420, filas: 1 } as const;

/** Límite del backend (CHECK 0–5000). */
export const POS_MAX = 5000;

/** Acota una coordenada al paño 0–5000. */
export function acotar(v: number): number {
	return Math.min(POS_MAX, Math.max(0, Math.round(v)));
}

/** Redondea una coordenada a la celda (múltiplo de GRID), acotada al paño. */
export function encajarGrid(v: number): number {
	return acotar(Math.round(v / GRID) * GRID);
}

/** Celdas que ocupa un papel de 320×~300 con su esquina en (x, y).
 *  Devuelve las esquinas de celda que pisa (esquina encajada + ancho/alto
 *  en celdas). Puro y testeable. */
export function celdaDe(x: number, y: number, w = TABLERO.w, h = 300): { col: number; fila: number; cols: number; filas: number } {
	const cx = encajarGrid(x);
	const cy = encajarGrid(y);
	return {
		col: cx / GRID,
		fila: cy / GRID,
		cols: Math.max(1, Math.ceil(w / GRID)),
		filas: Math.max(1, Math.ceil(h / GRID))
	};
}

/** Posición en tira horizontal para las postas sin pos_x/pos_y (índice en la lista). */
export function posicionInicial(i: number): { x: number; y: number } {
	return {
		x: encajarGrid(24 + Math.floor(i / TABLERO.filas) * TABLERO.gapX),
		y: encajarGrid(24 + (i % TABLERO.filas) * TABLERO.gapY)
	};
}

/** Grilla prolija para el botón "Ordenar": columnas fijas de papelitos
 *  alineados (índice en la lista ya ordenada). */
export function posicionGrilla(i: number, columnas = 4): { x: number; y: number } {
	const col = i % columnas;
	const fila = Math.floor(i / columnas);
	return { x: encajarGrid(24 + col * TABLERO.gapX), y: encajarGrid(24 + fila * TABLERO.gapY) };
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
 * La regla se evalúa sobre celdas: candidato y hermanos se encajan a la
 * grilla antes de comparar y el resultado sale encajado.
 */
export function acotarAntiTapa(nx: number, ny: number, w: number, h: number, hermanos: Caja[]): { x: number; y: number } {
	let cx = encajarGrid(nx);
	let cy = encajarGrid(ny);
	const fijos = hermanos.map((r) => ({ ...r, x: encajarGrid(r.x), y: encajarGrid(r.y) }));
	for (const r of fijos) {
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
		// Las opciones se encajan a la celda y se elige la más cercana que
		// deje la franja (el encaje puede achicar el margen exacto).
		const opIzq = r.x - w + fx;
		const opDer = r.x + r.w - fx;
		const opArr = r.y - h + fy;
		const opAba = r.y + r.h - fy;
		const opts = [
			{ v: encajarGrid(opIzq), c: Math.abs(cx - encajarGrid(opIzq)) },
			{ v: encajarGrid(opDer), c: Math.abs(cx - encajarGrid(opDer)) },
			{ v: encajarGrid(opArr), c: Math.abs(cy - encajarGrid(opArr)), ejeY: true },
			{ v: encajarGrid(opAba), c: Math.abs(cy - encajarGrid(opAba)), ejeY: true }
		].sort((a, b) => a.c - b.c);
		const deja = (o: { v: number; ejeY?: boolean }): boolean => {
			const px = o.ejeY ? cx : o.v;
			const py = o.ejeY ? o.v : cy;
			if (!seSolapan({ x: px, y: py, w, h }, r)) return true;
			const qw = r.w - (Math.min(px + w, r.x + r.w) - Math.max(px, r.x));
			const qh = r.h - (Math.min(py + h, r.y + r.h) - Math.max(py, r.y));
			return qw >= fx || qh >= fy;
		};
		const mejor = opts.find(deja) ?? opts[0];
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
