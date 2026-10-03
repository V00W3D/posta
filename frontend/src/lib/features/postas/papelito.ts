/**
 * @module papelito
 * @description Lógica pura del Papelito (DIS-04): dato clave por categoría,
 *              verbos visibles (≤2 + Más), renglones recortados y chequeo AA.
 */

import { contraste, PAPEL_INK_OSCURO, PAPEL_INK_CLARO, PAPELES_CATALOGO } from './papel';
import { verbosDe } from '$lib/domain/posta';

/** Dato clave CD por categoría: una sola cosa, definida por plantilla. */
export const datoClaveDe = (
	categoria: string,
	posta: {
		precio?: string | null;
		moneda?: string | null;
		fecha?: string | null;
		zona?: string | null;
		vistoEn?: string | null;
	}
): { kind: 'precio' | 'fecha' | 'lugar' | 'nada'; texto: string } => {
	if (categoria === 'venta_oferta' && posta.precio) {
		return { kind: 'precio', texto: posta.moneda ? `${posta.moneda} ${posta.precio}` : posta.precio };
	}
	if (categoria === 'propuesta' && posta.fecha) return { kind: 'fecha', texto: posta.fecha };
	const lugar = posta.vistoEn ?? posta.zona;
	if (lugar) return { kind: 'lugar', texto: lugar };
	return { kind: 'nada', texto: '' };
}

/** Verbos visibles BC: hasta 2 + bandera de Más. Puro y testeable. */
export const verbosVisibles = (categoria: string): { primeros: string[]; hayMas: boolean } => {
	const todos = verbosDe(categoria);
	return { primeros: todos.slice(0, 2), hayMas: todos.length > 2 };
}

/** Renglones CC: hasta 3 pares etiqueta/valor de la plantilla. */
export const renglonesDe = (
	items: Array<{ etiqueta: string; valor: string }>,
	max = 3
): Array<{ etiqueta: string; valor: string }> => {
	return items.filter((r) => r.etiqueta.trim() && r.valor.trim()).slice(0, max);
}

/** ¿El par tinta/papel cumple AA (≥4.5)? Recorre el catálogo + tintas base. */
export const paresTintaPapelAA = (): Array<{ papel: string; tinta: string; ratio: number; aa: boolean }> => {
	const papeles = Object.values(PAPELES_CATALOGO).map((p) => p.papel);
	const tintas = [PAPEL_INK_OSCURO, PAPEL_INK_CLARO];
	return papeles.flatMap((papel) =>
		tintas.map((tinta) => {
			const ratio = Math.round(contraste(papel, tinta) * 100) / 100;
			return { papel, tinta, ratio, aa: ratio >= 4.5 };
		})
	);
}

/** ¿Hay al menos una tinta AA para este papel? */
export const papelTieneTintaAA = (papel: string): boolean => {
	return contraste(papel, PAPEL_INK_OSCURO) >= 4.5 || contraste(papel, PAPEL_INK_CLARO) >= 4.5;
}
