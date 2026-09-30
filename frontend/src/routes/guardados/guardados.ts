// TYPE: Functional
// ROLE: Lógica pura de /guardados (UI-14): filtro, orden y vencen-pronto.
// RESPONSIBILITY: Filtrar por categoría, ordenar y recortar las que vencen.
// MAIN OPERATION: filtrarGuardados + ordenarGuardados + vencenPronto.

import { porVencer, type Posta } from '$lib/domain/posta';

export type OrdenGuardados = 'recientes' | 'vencen-pronto';

/** Filtra por categoría; 'todas' (o vacía) no filtra. Puro y testeable. */
export function filtrarGuardados(lista: Posta[], categoria: string): Posta[] {
	if (!categoria || categoria === 'todas') return [...lista];
	return lista.filter((p) => p.categoria === categoria);
}

/**
 * Ordena guardadas: `recientes` conserva el orden de llegada (la API ya
 * devuelve recientes primero); `vencen-pronto` sube las que vencen en
 * menos de 3 días, por fecha de expiración ascendente.
 */
export function ordenarGuardados(lista: Posta[], orden: OrdenGuardados): Posta[] {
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
export function vencenPronto(lista: Posta[]): Posta[] {
	return lista.filter((p) => porVencer(p));
}
