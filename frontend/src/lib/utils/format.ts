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
 * @throws {RangeError} Si `iso` no es una fecha válida. Para UI que no
 *          puede romperse, usá `formatoFechaSeguro` (nunca lanza).
 *
 * @example
 * ```ts
 * formatoFecha('2026-09-16T13:20:00Z'); // "16/9/2026"
 * formatoFecha('2026-01-01T00:00:00Z', 'en-US'); // "1/1/2026"
 * ```
 */
/** Símbolo exportado `formatoFecha`. */
export const formatoFecha = (iso: string, locale: string = 'es-AR'): string => {
	const date = new Date(iso);
	if (isNaN(date.getTime())) throw new RangeError(`Fecha ISO inválida: ${iso}`);
	return date.toLocaleDateString(locale);
}

/**
 * Formatea una fecha ISO sin romper la UI: ante dato inválido o
 * ausente devuelve "fecha desconocida" en vez de lanzar.
 *
 * @param iso - Fecha ISO-8601 o valor ausente/inválido del backend.
 * @param locale - Locale BCP-47 a usar; por defecto `es-AR`.
 * @returns Fecha formateada o "fecha desconocida" como fallback.
 *
 * @example
 * ```ts
 * formatoFechaSeguro('2026-09-16T13:20:00Z'); // "16/9/2026"
 * formatoFechaSeguro('basura'); // "fecha desconocida"
 * ```
 */
/** Símbolo exportado `formatoFechaSeguro`. */
export const formatoFechaSeguro = (
	iso: string | null | undefined,
	locale: string = 'es-AR',
	fallback: string = 'fecha desconocida'
): string => {
	if (!iso) return fallback;
	try {
		return formatoFecha(iso, locale);
	} catch {
		return fallback;
	}
}

/**
 * ¿El texto libre trae fecha/hora mínima (día + hora)?
 * Puro y testeable: evita guardar encuentros como "cuando sea" sin dato.
 *
 * @param texto - Texto libre del campo "cuándo" (ej. "Mañana 18 h").
 * @returns true si hay referencia de día y algún número de hora.
 */
/** Símbolo exportado `tieneFechaHoraMinima`. */
export const tieneFechaHoraMinima = (text: string): boolean => {
	const v = text.toLowerCase().trim();
	if (!v) return false;
	const dia =
		/hoy|mañana|pasado|lunes|martes|miércoles|miercoles|jueves|viernes|sábado|sabado|domingo|\d{1,2}\/\d{1,2}|\d{1,2}-\d{1,2}|\d{4}-\d{2}-\d{2}/.test(
			v
		);
	const hora = /\d{1,2}(:\d{2})?\s*(h|hs|am|pm)?/.test(v);
	// Sin dígito no hay hora concreta ("a la tarde" solo no alcanza).
	const digito = /\d/.test(v);
	return dia && hora && digito;
}

/**
 * URL segura para renderizar (foto/enlace): `http(s)` absoluta o
 * relativa; rechaza `javascript:`, `data:` y `vbscript:`.
 * Las fotos propias (/medios/…) se absolutizan contra la API (MED-01:
 * el archivo vive en el backend, no en la SPA). Pura y testeable.
 *
 * @param url - URL cruda del item.
 * @returns La URL recortada si es segura, `null` si hay que omitirla.
 */
/** Símbolo exportado `urlSegura`. */
export const urlSegura = (url: unknown): string | null => {
	if (typeof url !== 'string') return null;
	const v = url.trim();
	if (!v) return null;
	const baja = v.toLowerCase();
	if (baja.startsWith('javascript:') || baja.startsWith('data:') || baja.startsWith('vbscript:'))
		return null;
	if (v.startsWith('/')) {
		// Relativa a la raíz: sin esquema, no hay protocolo que inyectar.
		// `//evil` se lee como protocolo relativo → se rechaza.
		if (v.startsWith('//')) return null;
		if (v.startsWith('/medios/')) {
			const base = (
				(import.meta.env.VITE_API_URL as string | undefined) ?? 'http://127.0.0.1:8081'
			).replace(/\/$/, '');
			return `${base}${v}`;
		}
		return v;
	}
	try {
		const u = new URL(v);
		if (u.protocol === 'http:' || u.protocol === 'https:') return v;
		return null;
	} catch {
		// Relativa sin barra (ej. "fotos/a.jpg"): sin `:` es segura.
		if (/^[^\s:]+(\/[^\s:]*)?$/.test(v) || /^[^\s:]+\.[^\s:]+(\/\S*)?$/.test(v)) return v;
		return null;
	}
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
 * fechaPortada(new Date('2026-09-18')); // "viernes 18 de septiembre de 2026"
 * ```
 */
/** Símbolo exportado `fechaPortada`. */
export const fechaPortada = (date: Date = new Date(), locale: string = 'es-AR'): string => {
	return date.toLocaleDateString(locale, {
		weekday: 'long',
		day: 'numeric',
		month: 'long',
		year: 'numeric'
	});
}

/**
 * Tiempo relativo rioplatense ("hace 3 horas", "hace 2 días").
 * Puro y testeable: recibe `ahora` para no depender del reloj.
 */
export const haceRelativo = (iso: string | null | undefined, ahora: number = Date.now()): string => {
	if (!iso) return 'fecha desconocida';
	const t = new Date(iso).getTime();
	if (isNaN(t)) return 'fecha desconocida';
	const diff = Math.max(0, ahora - t);
	const min = Math.floor(diff / 60000);
	if (min < 1) return 'recién';
	if (min < 60) return `hace ${min} min`;
	const hs = Math.floor(min / 60);
	if (hs < 24) return hs === 1 ? 'hace 1 hora' : `hace ${hs} horas`;
	const dias = Math.floor(hs / 24);
	if (dias < 30) return dias === 1 ? 'hace 1 día' : `hace ${dias} días`;
	return formatoFechaSeguro(iso);
}
