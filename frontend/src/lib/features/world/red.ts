// TYPE: Functional
// ROLE: Lógica pura de la UI de red (UI-16) — filtro y etiquetas.
// RESPONSIBILITY: Filtrar filas por texto y rotular estados sin tocar la red.
// MAIN OPERATION: filtrarRed(filas, consulta): RenglonRed[].

import type { RenglonRed } from '$lib/features/world/api';

/** Propósito: filtro local del buscador fijo; compara username y bio sin
 *  distinguir mayúsculas. Vacío devuelve todo. Si falla, muestra todo. */
export const filtrarRed = (filas: RenglonRed[], consulta: string): RenglonRed[] => {
	const q = consulta.trim().toLowerCase();
	if (!q) return filas;
	return filas.filter(
		(f) =>
			f.username.toLowerCase().includes(q) || (f.bio ?? '').toLowerCase().includes(q)
	);
}

/** Propósito: texto del buscador con el total ya cargado ("Buscar entre N …"). */
export const textoBuscadorRed = (lado: 'seguidores' | 'seguidos', total: number): string => {
	const qué = lado === 'seguidores' ? 'seguidores' : 'seguidos';
	return total > 0 ? `Buscar entre ${total} ${qué}` : `Buscar ${qué}`;
}
