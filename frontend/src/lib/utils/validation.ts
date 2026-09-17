/**
 * @module validation
 * @description Reglas de validación compartidas entre frontend y backend.
 *              Cada función retorna `null` si es válido, o un string de error.
 *              Mantené sincronizado con las validaciones de `cartel.rs`.
 */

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
	if (trimmed.length === 0) return 'El título es obligatorio';
	if (trimmed.length < 3) return 'El título debe tener al menos 3 caracteres';
	if (trimmed.length > 120) return 'El título no puede superar 120 caracteres';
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
	if (cuerpo.length > 2000) return 'El cuerpo no puede superar 2000 caracteres';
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
	if (lat < -90 || lat > 90) return 'Latitud fuera de rango (-90 a 90)';
	if (lng < -180 || lng > 180) return 'Longitud fuera de rango (-180 a 180)';
	return null;
}
