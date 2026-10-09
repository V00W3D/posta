// TYPE: Functional
// ROLE: Lógica pura de /guardados (UI-22): filtro, orden, vencen-pronto y quitadas.
// RESPONSIBILITY: Filtrar por categoría, ordenar y recortar las que vencen.
// MAIN OPERATION: filtrarGuardados + ordenarGuardados + vencenPronto.

import { byExpiring, type Post } from '$lib/domain/post';

export type OrdenGuardados = 'recientes' | 'vencen-pronto';

/** Ventana de Deshacer tras quitar una guardada (CU-UI-22-01: 5 s). */
export const DESHACER_MS = 5000;

/** Filtra por categoría; 'todas' (o vacía) no filtra. Puro y testeable. */
export const filtrarGuardados = (list: Post[], category: string): Post[] => {
	if (!category || category === 'todas') return [...list];
	return list.filter((p) => p.categoria === category);
}

/**
 * Ordena guardadas: `recientes` conserva el orden de llegada (la API ya
 * devuelve recientes primero); `vencen-pronto` sube las que vencen en
 * menos de 3 días, por fecha de expiración ascendente.
 */
export const ordenarGuardados = (list: Post[], sort: OrdenGuardados): Post[] => {
	if (sort !== 'vencen-pronto') return [...list];
	return [...list].sort((a, b) => {
		const pa = byExpiring(a) ? 0 : 1;
		const pb = byExpiring(b) ? 0 : 1;
		if (pa !== pb) return pa - pb;
		if (!a.expires_at && !b.expires_at) return 0;
		if (!a.expires_at) return 1;
		if (!b.expires_at) return -1;
		return Date.parse(a.expires_at) - Date.parse(b.expires_at);
	});
}

/** Guardadas que vencen en menos de 3 días (columna CD "Vencen pronto"). */
export const vencenPronto = (list: Post[]): Post[] => {
	return list.filter((p) => byExpiring(p));
}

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
