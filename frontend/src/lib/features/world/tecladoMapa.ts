// TYPE: Functional
// ROLE: Navegación por teclado del lienzo del mapa (MAPA-09).
// RESPONSIBILITY: Elegir el cubo vecino más cercano en una dirección y la lista accesible.
// MAIN OPERATION: vecinoEnDireccion (flechas) + entradasListaAccesible (lista oculta sin datos privados).
import { labelCaja, type BoxData } from '$lib/features/world/caja';

/** Dirección de navegación por flechas en el lienzo del mapa. */
export type Direccion = 'izquierda' | 'derecha' | 'arriba' | 'abajo';
/** Cubo candidato para navegación por teclado (usuario + coords de parcela). */
export type Punto = { username: string; x: number; y: number }

/** Propósito: flecha elige el vecino más cercano en esa dirección. Falla si: salta lejos. Efecto: selección sin mouse. */
export const vecinoEnDireccion = (
	boxes: Punto[],
	actual: string | null,
	dir: Direccion
): string | null => {
	if (boxes.length === 0) return null;
	if (!actual) {
		return boxes[0]?.username ?? null;
	}
	const yo = boxes.find((c) => c.username === actual);
	if (!yo) return null;
	let mejor: Punto | null = null;
	let mejorDist = Infinity;
	for (const c of boxes) {
		if (c.username === actual) continue;
		const dx = c.x - yo.x;
		const dy = c.y - yo.y;
		const enDir =
			dir === 'izquierda' ? dx < 0 : dir === 'derecha' ? dx > 0 : dir === 'arriba' ? dy < 0 : dy > 0;
		if (!enDir) continue;
		// Distancia con penalización al desvío lateral: prefiere el más alineado.
		const dist = Math.hypot(dx, dy) + Math.abs(dir === 'izquierda' || dir === 'derecha' ? dy : dx) * 2;
		if (dist < mejorDist) {
			mejorDist = dist;
			mejor = c;
		}
	}
	return mejor?.username ?? actual;
}

/** Entrada de la lista oculta para lector de pantalla (mismos cubos del canvas). */
export type EntradaAccesible = { username: string; etiqueta: string }

/** Propósito: lista oculta con los mismos cubos del canvas. Falla si: filtra un dato privado. Efecto: lector de pantalla equivalente. */
export const entradasListaAccesible = (boxes: Array<{ username: string; privada?: boolean | null; tipo?: string | null; tipo_cuenta?: string | null; n_posts?: number }>): EntradaAccesible[] => {
	return boxes.map((c) => ({ username: c.username, etiqueta: labelCaja({ username: c.username, tipo: c.tipo ?? null, tipo_cuenta: c.tipo_cuenta ?? null, n_posts: c.n_posts ?? 0, privada: c.privada ?? false }) }));
}
