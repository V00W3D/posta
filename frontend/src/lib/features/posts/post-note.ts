/**
 * @module papelito
 * @description Lógica pura del Papelito (DIS-04): dato clave por categoría,
 *              verbos visibles (≤2 + Más) y renglones recortados.
 */

import { verbsOf } from '$lib/domain/post';

/** Dato clave CD por categoría: una sola cosa, definida por plantilla. */
export const keyDetailOf = (
	category: string,
	post: {
		precio?: string | null;
		moneda?: string | null;
		fecha?: string | null;
		zona?: string | null;
		vistoEn?: string | null;
	}
): { kind: 'precio' | 'fecha' | 'lugar' | 'nada'; text: string } => {
	if (category === 'venta_oferta' && post.precio) {
		return { kind: 'precio', text: post.moneda ? `${post.moneda} ${post.precio}` : post.precio };
	}
	if (category === 'propuesta' && post.fecha) return { kind: 'fecha', text: post.fecha };
	const place = post.vistoEn ?? post.zona;
	if (place) return { kind: 'lugar', text: place };
	return { kind: 'nada', text: '' };
}

/** Verbos visibles BC: hasta 2 + bandera de Más. Puro y testeable. */
export const visibleVerbs = (category: string): { first: string[]; hasMore: boolean } => {
	const all = verbsOf(category);
	return { first: all.slice(0, 2), hasMore: all.length > 2 };
}

/** Renglones CC: hasta 3 pares etiqueta/valor de la plantilla. */
export const rowsOf = (
	items: Array<{ label: string; value: string }>,
	max = 3
): Array<{ label: string; value: string }> => {
	return items.filter((r) => r.label.trim() && r.value.trim()).slice(0, max);
}
