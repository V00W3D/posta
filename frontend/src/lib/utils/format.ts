/**
 * @module format
 * @description Funciones de formato reutilizables para Posta.
 *              Cada función es pura, documentada con JSDoc completo
 *              y TypeDoc-ready. Sin dependencias de estado o side effects.
 */

/**
 * Formatea una fecha ISO-8601 al formato local corto (ej. "16/9/2026").
 *
 * @param iso - Fecha en formato ISO-8601 (tal como la devuelve el backend).
 * @param locale - Locale BCP-47 a usar; por defecto `es-AR`.
 * @returns La fecha formateada como string legible para humanos.
 * @throws {RangeError} Si `iso` no es una fecha válida.
 *
 * @example
 * ```ts
 * formatDate('2026-09-16T13:20:00Z'); // "16/9/2026"
 * formatDate('2026-01-01T00:00:00Z', 'en-US'); // "1/1/2026"
 * ```
 */
export function formatDate(iso: string, locale: string = 'es-AR'): string {
	const date = new Date(iso);
	if (isNaN(date.getTime())) throw new RangeError(`Fecha ISO inválida: ${iso}`);
	return date.toLocaleDateString(locale);
}

/**
 * Formatea la fecha actual en formato largo tipo cabecera de diario
 * (ej. "viernes 18 de septiembre de 2026"). Usada en el masthead del
 * header para reforzar la estética editorial — un diario real siempre
 * muestra su fecha de edición junto al nombre.
 *
 * @param date - Fecha a formatear; por defecto la fecha actual.
 * @param locale - Locale BCP-47 a usar; por defecto `es-AR`.
 * @returns La fecha en formato largo, en minúsculas (estilo tipográfico
 *          de cabecera editorial, no Title Case de UI genérica).
 *
 * @example
 * ```ts
 * formatDateline(new Date('2026-09-18')); // "viernes 18 de septiembre de 2026"
 * ```
 */
export function formatDateline(date: Date = new Date(), locale: string = 'es-AR'): string {
	return date.toLocaleDateString(locale, {
		weekday: 'long',
		day: 'numeric',
		month: 'long',
		year: 'numeric'
	});
}

/**
 * Trunca un texto a la longitud máxima indicada, añadiendo "…" si se trunca.
 *
 * @param text - Texto original.
 * @param maxLength - Cantidad máxima de caracteres.
 * @returns El texto truncado con "…" al final si excedía maxLength.
 *
 * @example
 * ```ts
 * truncate('Hola mundo cruel', 10); // "Hola mund…"
 * truncate('Corto', 10); // "Corto"
 * ```
 */
export function truncate(text: string, maxLength: number): string {
	if (text.length <= maxLength) return text;
	return text.slice(0, maxLength - 1) + '…';
}