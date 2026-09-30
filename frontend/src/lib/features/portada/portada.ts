// TYPE: Contract
// ROLE: Reglas puras de la portada de visitantes (UI-01).
// RESPONSIBILITY: Helpers sin DOM ni fetch de la portada.
// DEFINED: urlBusquedaPortada, debeIrAMapa, recortes y rotaciones.

/** Rotaciones de los 3 papelitos tarjeta (−2°, 1°, −1°). */
export const ROTACIONES_PAPELITOS: readonly [number, number, number] = [-2, 1, -1];

/** Pasos de la cinta inferior. */
export const PASOS_PORTADA: readonly string[] = [
	'1 Creá tu caja',
	'2 Publicá un papelito',
	'3 Buscá en el mapa'
];

/** Placeholder del buscador grande de la portada. */
export const PLACEHOLDER_BUSCADOR = 'Buscá bici, peluquería, clases…';

/** Primeras N parcelas para el mapa vivo (12 cajas de ejemplo). */
export function recortarDoce<T>(parcelas: T[]): T[] {
	return parcelas.slice(0, 12);
}

/** Primeros 3 papelitos públicos para la columna derecha. */
export function recortarTres<T>(postas: T[]): T[] {
	return postas.slice(0, 3);
}

/** URL del mapa con búsqueda: `/mapa?q=…` (q vacío = `/mapa`). */
export function urlBusquedaPortada(q: string): string {
	const texto = q.trim();
	return texto === '' ? '/mapa' : `/mapa?q=${encodeURIComponent(texto)}`;
}

/** Solo visitantes ven la portada: con sesión lista y autenticada → `/mapa`. */
export function debeIrAMapa(listo: boolean, autenticado: boolean): boolean {
	return listo && autenticado;
}
