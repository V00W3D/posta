// TYPE: Functional
// ROLE: Lógica pura de exploración del mapa (MAPA-07).
// RESPONSIBILITY: Elegir caja al azar entre visibles y filtrar vecinas.
// MAIN OPERATION: elegirAlAzar devuelve una parcela aleatoria; esVecina chequea adyacencia.

import type { Parcela } from '$lib/features/world/api';

/** Propósito: Explorar viaja a una caja al azar solo entre las visibles de la búsqueda. Si falla (vacía), devuelve null y la vista no se mueve. */
export const elegirAlAzar = (visibles: Parcela[], alAzar: () => number = Math.random): Parcela | null => {
	if (visibles.length === 0) return null;
	const i = Math.floor(alAzar() * visibles.length);
	return visibles[Math.min(i, visibles.length - 1)] ?? null;
}

/** Propósito: una vecina es una de las 8 celdas de alrededor (sin la central). */
export const esVecina = (x: number, y: number, p: Parcela): boolean => {
	const dx = Math.abs(p.plot.x - x);
	const dy = Math.abs(p.plot.y - y);
	return dx <= 1 && dy <= 1 && !(dx === 0 && dy === 0);
}
