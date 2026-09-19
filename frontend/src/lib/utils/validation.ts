/**
 * @module validation
 * @description Reglas de validación del form. Los números salen de
 *              `CARTEL_LIMITS` (dominio, única fuente del frontend).
 *              Cada función retorna `null` si es válido, o string de error.
 */

import { CARTEL_LIMITS } from '$lib/domain/cartel';

/**
 * Valida que un título de cartel tenga la longitud requerida.
 *
 * @param titulo - Título a validar.
 * @returns `null` si es válido, string de error si no lo es.
 *
 * @example
 * ```ts
 * validateTitulo(''); // "El título es obligatorio"
 * validateTitulo('Bici'); // null
 * ```
 */
export function validateTitulo(titulo: string): string | null {
	const trimmed = titulo.trim();
	const { min, max } = CARTEL_LIMITS.titulo;
	if (trimmed.length === 0) return 'El título es obligatorio';
	if (trimmed.length < min) return `El título debe tener al menos ${min} caracteres`;
	if (trimmed.length > max) return `El título no puede superar ${max} caracteres`;
	return null;
}

/**
 * Valida que el cuerpo de un cartel no exceda la longitud máxima.
 *
 * @param cuerpo - Cuerpo a validar (opcional).
 * @returns `null` si es válido, string de error si no lo es.
 */
export function validateCuerpo(cuerpo: string | undefined): string | null {
	if (!cuerpo) return null;
	if (cuerpo.length > CARTEL_LIMITS.cuerpo.max)
		return `El cuerpo no puede superar ${CARTEL_LIMITS.cuerpo.max} caracteres`;
	return null;
}

/**
 * Valida que una coordenada geográfica esté en rango válido.
 *
 * @param lat - Latitud (-90 a 90).
 * @param lng - Longitud (-180 a 180).
 * @returns `null` si es válido, string de error si no lo es.
 */
export function validateCoords(lat: number | null, lng: number | null): string | null {
	if (lat === null && lng === null) return null;
	if (lat === null || lng === null) return 'Latitud y longitud deben ir juntas';
	const { min: latMin, max: latMax } = CARTEL_LIMITS.lat;
	const { min: lngMin, max: lngMax } = CARTEL_LIMITS.lng;
	if (lat < latMin || lat > latMax) return `Latitud fuera de rango (${latMin} a ${latMax})`;
	if (lng < lngMin || lng > lngMax) return `Longitud fuera de rango (${lngMin} a ${lngMax})`;
	return null;
}
