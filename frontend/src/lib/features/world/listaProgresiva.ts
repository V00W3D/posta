/**
 * @module listaProgresiva
 * @description Reglas puras de DIS-14: umbral de precarga y fin por headers.
 */
export const UMBRAL_CARGA_PX = 600;

/** Decide si pedir la página siguiente: cerca del final, con más y sin carga/error en vuelo. */
export const debeCargarMas = (
	distanciaAlFinalPx: number,
	hayMas: boolean,
	cargando: boolean,
	hayError: boolean
): boolean => {
	if (!hayMas || cargando || hayError) return false;
	return distanciaAlFinalPx <= UMBRAL_CARGA_PX;
}

/** Calcula si hay más páginas desde `X-Total-Count` (FUND-05); null si el header falta. */
export const hayMasDesdeTotal = (
	total: number | null,
	offset: number,
	loteLength: number
): boolean | null => {
	if (total === null || !Number.isFinite(total)) return null;
	return offset + loteLength < total;
}
