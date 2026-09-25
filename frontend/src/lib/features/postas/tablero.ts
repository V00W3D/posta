// TYPE: Functional
// ROLE: Posiciones del tablero libre — abanico inicial y límites.
// RESPONSIBILITY: Solo calcular x/y iniciales y acotar al paño.
// MAIN OPERATION: posicionInicial.

/** Ancho/alto del papelito y paso del abanico (px). */
export const TABLERO = { w: 280, gapX: 300, gapY: 320, cols: 4 } as const;

/** Límite del backend (CHECK 0–5000). */
export const POS_MAX = 5000;

/** Acota una coordenada al paño 0–5000. */
export function acotar(v: number): number {
	return Math.min(POS_MAX, Math.max(0, Math.round(v)));
}

/** Posición en abanico para las postas sin pos_x/pos_y (índice en la lista). */
export function posicionInicial(i: number): { x: number; y: number } {
	return { x: 24 + (i % TABLERO.cols) * TABLERO.gapX, y: 24 + Math.floor(i / TABLERO.cols) * TABLERO.gapY };
}
