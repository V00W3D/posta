// TYPE: Functional
// ROLE: Lógica pura de /guardados (UI-22): filtro, orden, vencen-pronto y quitadas.
// RESPONSIBILITY: Filtrar por categoría, ordenar y recortar las que vencen.
// MAIN OPERATION: filtrarGuardados + ordenarGuardados + vencenPronto.

import { porVencer, type Posta } from '$lib/domain/posta';

export type OrdenGuardados = 'recientes' | 'vencen-pronto';

/** Ventana de Deshacer tras quitar una guardada (CU-UI-22-01: 5 s). */
export const DESHACER_MS = 5000;

/** Filtra por categoría; 'todas' (o vacía) no filtra. Puro y testeable. */
export const filtrarGuardados = (lista: Posta[], categoria: string): Posta[] => {
	if (!categoria || categoria === 'todas') return [...lista];
	return lista.filter((p) => p.categoria === categoria);
}

/**
 * Ordena guardadas: `recientes` conserva el orden de llegada (la API ya
 * devuelve recientes primero); `vencen-pronto` sube las que vencen en
 * menos de 3 días, por fecha de expiración ascendente.
 */
export const ordenarGuardados = (lista: Posta[], orden: OrdenGuardados): Posta[] => {
	if (orden !== 'vencen-pronto') return [...lista];
	return [...lista].sort((a, b) => {
		const pa = porVencer(a) ? 0 : 1;
		const pb = porVencer(b) ? 0 : 1;
		if (pa !== pb) return pa - pb;
		if (!a.expires_at && !b.expires_at) return 0;
		if (!a.expires_at) return 1;
		if (!b.expires_at) return -1;
		return Date.parse(a.expires_at) - Date.parse(b.expires_at);
	});
}

/** Guardadas que vencen en menos de 3 días (columna CD "Vencen pronto"). */
export const vencenPronto = (lista: Posta[]): Posta[] => {
	return lista.filter((p) => porVencer(p));
}

/** Saca una quitada de la lista y devuelve su índice (-1 si no estaba). Puro y testeable. */
export const quitarDeLista = (lista: Posta[], id: string): { resto: Posta[]; indice: number } => {
	const indice = lista.findIndex((x) => x.id === id);
	if (indice < 0) return { resto: [...lista], indice: -1 };
	return { resto: lista.filter((x) => x.id !== id), indice };
}

/** Repone una posta en su posición original (Deshacer). Puro y testeable. */
export const reponerEnIndice = (lista: Posta[], posta: Posta, indice: number): Posta[] => {
	const copia = [...lista];
	copia.splice(Math.min(Math.max(indice, 0), copia.length), 0, posta);
	return copia;
}

/**
 * Tarjeta gris «Este papelito ya no está» (CU-UI-22-01): la posta borrada o
 * no visible no llega del GET /cuenta/guardados; la que llega marcada como
 * no disponible se pinta gris con Quitar en vez de papelito.
 */
export const esGris = (p: Posta): boolean => {
	return p.disponible === false;
}
