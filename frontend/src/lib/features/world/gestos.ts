// TYPE: Functional
// ROLE: Umbrales y decisiones puras de los gestos táctiles del lienzo (MAPA-10).
// RESPONSIBILITY: Solo decidir gestos (tap, doble toque, largo, pellizco, arrastre).
// MAIN OPERATION: esDobleToque (dos toques cercanos en tiempo y distancia acercan).

/** Ventana máxima entre dos toques para contar como doble toque (ms). */
export const DOBLE_TOQUE_MS = 300;
/** Distancia máxima entre los dos toques (px). */
export const DOBLE_TOQUE_DIST = 24;
/** Movimiento máximo para que un toque siga siendo toque (px). */
export const TOQUE_QUIETO = 10;
/** Duración para mantener presionado y visitar el perfil (ms). */
export const LARGO_MS = 500;
/** Cambio mínimo de distancia de pellizco para aplicar zoom (px). */
export const PELLIZCO_MIN = 4;
/** Movimiento mínimo para anular el toque largo (px). */
export const ARRASTRE_ANULA_LARGO = 10;
/** Movimiento máximo para que un clic/tap seleccione (px). */
export const CLIC_QUIETO = 6;
/** Factor de zoom del doble toque. */
export const FACTOR_DOBLE_TOQUE = 1.5;

export type Toque = {
	x: number;
	y: number;
	t: number;
}

/** Propósito: decidir si un segundo toque es doble toque (cerca en tiempo y distancia). Qué falla si: un zoom se dispara con dos toques lejanos. Efecto: true solo dentro de la ventana. */
export const esDobleToque = (previo: Toque | null, actual: Toque): boolean => {
	if (!previo) return false;
	if (actual.t - previo.t > DOBLE_TOQUE_MS || actual.t < previo.t) return false;
	return Math.hypot(actual.x - previo.x, actual.y - previo.y) <= DOBLE_TOQUE_DIST;
}

/** Propósito: decidir si un pellizco movió lo suficiente para zoom. Qué falla si: tiembla el zoom con ruido. Efecto: true solo sobre el mínimo. */
export const pellizcoVale = (distAntes: number, distAhora: number): boolean => {
	return Math.abs(distAhora - distAntes) > PELLIZCO_MIN;
}

/** Propósito: factor de zoom de un pellizco (distancia nueva / anterior). Qué falla si: divide por cero. Efecto: 1 si la base es inválida. */
export const factorPellizco = (distAntes: number, distAhora: number): number => {
	if (!(distAntes > 0)) return 1;
	return distAhora / distAntes;
}

/** Propósito: decidir si el dedo se quedó quieto para toque largo. Qué falla si: visita el perfil tras arrastrar. Efecto: true solo bajo el umbral. */
export const toqueQuieto = (inicio: { x: number; y: number }, actual: { x: number; y: number }): boolean => {
	return Math.hypot(actual.x - inicio.x, actual.y - inicio.y) < ARRASTRE_ANULA_LARGO;
}
