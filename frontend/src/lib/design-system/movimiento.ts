/**
 * @module movimiento
 * @description Duraciones, easings y parámetros de movimiento de DIS-07.
 *              Fuente única: ninguna animación supera 450 ms ni bloquea.
 */
// TYPE: Contract
// ROLE: Vocabulario de movimiento DIS-07 compartido por CSS y mapa
// RESPONSIBILITY: Duraciones, easings y parámetros de cámara en un solo lugar
// DEFINED: DURACIONES_MS, MAPA_MOV, LISTA_ESCALON, MAX_DURACION_MS

/** Duraciones en ms, al pie de DIS-07. Ninguna supera 450. */
export const DURACIONES_MS = {
	sello: 180,
	marcador: 220,
	papelito: 300,
	pagina: 150,
	photoMapa: 120,
	rodillo: 120,
	zoomMapa: 180,
	vueloMapa: 450,
	escalonLista: 30
} as const;

/** Parámetros de cámara del mapa (DIS-07 §4). */
export const MAPA_MOV = {
	friccion: 0.92,
	zoomMinPhoto: 0.4,
	zoomMaxPhoto: 0.8
} as const;

/** Indica si el usuario pide movimiento reducido. */
export const quiereMovimientoReducido = (): boolean => {
	if (typeof window === 'undefined' || typeof window.matchMedia !== 'function')
		return false;
	return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}
