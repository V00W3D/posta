// TYPE: Functional
// ROLE: Lógica pura de /guardados (UI-22): quitadas con Deshacer.
// RESPONSIBILITY: Quitar, reponer y detectar no disponibles.
// MAIN OPERATION: quitarDeLista + reponerEnIndice + esGris.

import type { Post } from '$lib/domain/post';

/** Ventana de Deshacer tras quitar una guardada (CU-UI-22-01: 5 s). */
export const DESHACER_MS = 5000;

/** Saca una quitada de la lista y devuelve su índice (-1 si no estaba). Puro y testeable. */
export const quitarDeLista = (list: Post[], id: string): { resto: Post[]; indice: number } => {
	const indice = list.findIndex((x) => x.id === id);
	if (indice < 0) return { resto: [...list], indice: -1 };
	return { resto: list.filter((x) => x.id !== id), indice };
}

/** Repone una posta en su posición original (Deshacer). Puro y testeable. */
export const reponerEnIndice = (list: Post[], post: Post, indice: number): Post[] => {
	const copia = [...list];
	copia.splice(Math.min(Math.max(indice, 0), copia.length), 0, post);
	return copia;
}

/**
 * Tarjeta gris «Este posta ya no está» (CU-UI-22-01): la publicaciÃ³n borrada o
 * no visible no llega del GET /cuenta/guardados; la que llega marcada como
 * no disponible se pinta gris con Quitar en vez de posta.
 */
export const esGris = (p: Post): boolean => {
	return p.disponible === false;
}
