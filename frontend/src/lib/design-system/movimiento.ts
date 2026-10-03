/**
 * @module movimiento
 * @description Duraciones, easings y parámetros de movimiento de DIS-07.
 *              Fuente única: ninguna animación supera 450 ms ni bloquea.
 */
// TYPE: Contract
// ROLE: Vocabulario de movimiento DIS-07 compartido por CSS y mapa
// RESPONSIBILITY: Duraciones, easings y parámetros de cámara en un solo lugar
// DEFINED: DURACIONES_MS, EASINGS, MAPA_MOV, LISTA_ESCALON, MAX_DURACION_MS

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

/** Tope absoluto: ninguna animación lo supera. */
export const MAX_DURACION_MS = 450;

/** Curvas compartidas. */
export const EASINGS = {
	salida: 'cubic-bezier(0.4, 0, 0.2, 1)',
	rebote: 'cubic-bezier(0.34, 1.4, 0.64, 1)',
	vuelo: 'ease-in-out'
} as const;

/** Parámetros de cámara del mapa (DIS-07 §4). */
export const MAPA_MOV = {
	friccion: 0.92,
	zoomMinPhoto: 0.4,
	zoomMaxPhoto: 0.8
} as const;

/** Entrada escalonada de listas: 30 ms por tarjeta, máximo 6. */
export const LISTA_ESCALON = { pasoMs: 30, maximo: 6 } as const;

/** Retardo de entrada de la tarjeta i (0-based), acotado a 6 escalones. */
export const retardoTarjeta = (i: number): number => {
	const n = Math.max(0, Math.floor(i));
	return Math.min(n, LISTA_ESCALON.maximo - 1) * LISTA_ESCALON.pasoMs;
}

/** Toda duración declarada respeta el tope de 450 ms. */
export const duracionesValidas = (): boolean => {
	return Object.values(DURACIONES_MS).every((d) => d <= MAX_DURACION_MS);
}

/** Indica si el usuario pide movimiento reducido. */
export const quiereMovimientoReducido = (): boolean => {
	if (typeof window === 'undefined' || typeof window.matchMedia !== 'function')
		return false;
	return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}
