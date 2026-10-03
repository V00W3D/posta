/**
 * @module papelito
 * @description Lógica pura del Papelito (DIS-04): dato clave por categoría,
 *              verbos visibles (≤2 + Más), renglones recortados y chequeo AA.
 */

import { contraste, PAPEL_INK_OSCURO, PAPEL_INK_CLARO, PAPELES_CATALOGO } from './note-palette';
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

/** ¿El par tinta/papel cumple AA (≥4.5)? Recorre el catálogo + tintas base. */
export const paperInkPairsAA = (): Array<{ paper: string; ink: string; ratio: number; aa: boolean }> => {
	const papers = Object.values(PAPELES_CATALOGO).map((p) => p.papel);
	const inks = [PAPEL_INK_OSCURO, PAPEL_INK_CLARO];
	return papers.flatMap((paper) =>
		inks.map((ink) => {
			const ratio = Math.round(contraste(paper, ink) * 100) / 100;
			return { paper, ink, ratio, aa: ratio >= 4.5 };
		})
	);
}

/** ¿Hay al menos una tinta AA para este papel? */
export const paperHasAaInk = (paper: string): boolean => {
	return contraste(paper, PAPEL_INK_OSCURO) >= 4.5 || contraste(paper, PAPEL_INK_CLARO) >= 4.5;
}
