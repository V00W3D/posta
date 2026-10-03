// TYPE: Functional
// ROLE: Orden e interacción por teclado/lista del mapa.
// RESPONSIBILITY: Solo ordenar, filtrar y mover el índice de caja seleccionada.
// MAIN OPERATION: moverIndice (siguiente/anterior con reborde sobre lista ordenada).

import type { Parcela } from '$lib/features/world/api';

/** Propósito: orden estable por username para teclado y lista. Qué falla si: el canvas y la lista difieren. Efecto: mismo orden en ambos. */
export const ordenarParcelas = (parcelas: Parcela[]): Parcela[] => {
	return [...parcelas].sort((a, b) => a.username.localeCompare(b.username, 'es'));
}

/** Propósito: filtrar la lista por texto (username, slug/nombre de grupo o bio). Qué falla si: oculta todo sin aviso. Efecto: subconjunto que coincide. */
export const filtrarParcelas = (parcelas: Parcela[], q: string): Parcela[] => {
	const t = q.trim().toLowerCase();
	if (!t) return ordenarParcelas(parcelas);
	return ordenarParcelas(parcelas).filter(
		(p) =>
			p.username.toLowerCase().includes(t) ||
			(p.slug ?? '').toLowerCase().includes(t) ||
			((p as { nombre?: string | null }).nombre ?? '').toLowerCase().includes(t) ||
			(p.bio ?? '').toLowerCase().includes(t)
	);
}

/** Propósito: pasar de caja en caja con flechas, con reborde. Qué falla si: índice fuera de rango. Efecto: índice válido o -1 si vacío. */
export const moverIndice = (actual: number, dir: 1 | -1, total: number): number => {
	if (total <= 0) return -1;
	if (actual < 0) return dir > 0 ? 0 : total - 1;
	return (actual + dir + total) % total;
}
