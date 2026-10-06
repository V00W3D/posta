/**
 * @module format
 * @description Reglas únicas de fechas, números y moneda (DIS-33).
 *              Todo formato visible pasa por acá; prohibido formatear a mano.
 */
const MONTHS_SHORT = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'] as const;

const rtf = new Intl.RelativeTimeFormat('es-AR', { numeric: 'auto', style: 'narrow' });
const numAR = new Intl.NumberFormat('es-AR');
const numAR1 = new Intl.NumberFormat('es-AR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/**
 * Fecha corta "4 oct" ("4 oct 2025" si el año difiere).
 * @param date Ya parseada; @param now Referencia del año; @returns Fecha corta sin punto.
 */
export const shortDate = (date: Date, now: Date = new Date()): string => {
	const base = `${date.getDate()} ${MONTHS_SHORT[date.getMonth()]}`;
	return date.getFullYear() === now.getFullYear() ? base : `${base} ${date.getFullYear()}`;
};

/**
 * Fecha completa para title y lector ("4 de octubre de 2025, 14:30").
 * @param date Ya parseada; @returns Fecha completa rioplatense.
 */
export const fullDate = (date: Date): string => {
	const hs = String(date.getHours()).padStart(2, '0');
	const mi = String(date.getMinutes()).padStart(2, '0');
	return `${date.getDate()} de ${date.toLocaleString('es-AR', { month: 'long' })} de ${date.getFullYear()}, ${hs}:${mi}`;
};

/**
 * Tiempo relativo rioplatense hasta 7 días, después fecha corta.
 * @param iso ISO-8601 o ausente; @param now Reloj inyectable en ms; @returns "recién", "hace 3 h", "ayer" o fecha.
 */
export const timeAgo = (iso: string | null | undefined, now: number = Date.now()): string => {
	if (!iso) return 'fecha desconocida';
	const t = new Date(iso).getTime();
	if (isNaN(t)) return 'fecha desconocida';
	const diffMin = Math.max(0, Math.floor((now - t) / 60000));
	if (diffMin < 1) return 'recién';
	if (diffMin < 60) return rtf.format(-diffMin, 'minute');
	const hs = Math.floor(diffMin / 60);
	if (hs < 24) return rtf.format(-hs, 'hour');
	const dias = Math.floor(hs / 24);
	if (dias < 7) return rtf.format(-dias, 'day');
	const d = new Date(t);
	return shortDate(d, new Date(now));
};

/**
 * Hora corta es-AR (HH:MM) para burbujas y filas.
 * @param iso Fecha ISO-8601; @returns Hora o "—" si inválida.
 */
export const shortTime = (iso: string): string => {
	const d = new Date(iso);
	if (isNaN(d.getTime())) return '—';
	return d.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' });
};

/**
 * Fecha + hora corta para listas (sesiones, admin).
 * @param iso Fecha ISO-8601; @returns "4 oct, 14:30" o el ISO crudo si inválido.
 */
export const dateTime = (iso: string): string => {
	const d = new Date(iso);
	if (isNaN(d.getTime())) return iso;
	return `${shortDate(d)} ${shortTime(iso)}`;
};

/**
 * ISO-8601 a fecha corta DIS-33 ("4 oct" / "4 oct 2025").
 * @param iso Fecha ISO-8601; @returns Fecha corta; @throws {RangeError} Si es inválida (usá safeFormatDate en UI).
 */
export const formatDate = (iso: string): string => {
	const date = new Date(iso);
	if (isNaN(date.getTime())) throw new RangeError(`Fecha ISO inválida: ${iso}`);
	return shortDate(date);
};

/**
 * Fecha corta sin romper la UI (fallback ante dato inválido).
 * @param iso ISO-8601 o ausente; @param _locale Reservado (siempre es-AR); @param fallback Texto si no se lee; @returns Fecha corta o fallback.
 */
export const safeFormatDate = (
	iso: string | null | undefined,
	_locale: string = 'es-AR',
	fallback: string = 'fecha desconocida'
): string => {
	if (!iso) return fallback;
	try {
		return formatDate(iso);
	} catch {
		return fallback;
	}
};

/**
 * "octubre de 2026" para altas de perfil y suspensiones.
 * @param date Ya parseada; @returns Mes largo + año en minúsculas.
 */
export const formatMonthYear = (date: Date): string => {
	return `${date.toLocaleString('es-AR', { month: 'long' })} de ${date.getFullYear()}`;
};

/**
 * Fecha completa segura para title y lector; null si inválida.
 * @param iso ISO-8601 o ausente; @returns Fecha completa o null.
 */
export const safeFullDate = (iso: string | null | undefined): string | null => {
	if (!iso) return null;
	const d = new Date(iso);
	if (isNaN(d.getTime())) return null;
	return fullDate(d);
};
/**
 * Fecha numérica es-AR "dd/mm/aaaa" para cabecera de tarjeta (UI-60).
 * @param date Ya parseada; @returns Día/mes/año con ceros.
 */
export const numericDate = (date: Date): string => {
	const dd = String(date.getDate()).padStart(2, '0');
	const mm = String(date.getMonth() + 1).padStart(2, '0');
	return `${dd}/${mm}/${date.getFullYear()}`;
};

/**
 * Relativo corto UI-60 ("hace 1 min", "hace 2 d", "hace 1 mes").
 * Máx 2 cifras por unidad: si pasa de 99 sube a la siguiente.
 * @param iso ISO-8601 o ausente; @param now Reloj inyectable en ms; @returns Relativo corto o "fecha desconocida".
 */
/** Símbolo exportado `shortAgo`. */
export const shortAgo = (iso: string | null | undefined, now: number = Date.now()): string => {
	if (!iso) return 'fecha desconocida';
	const t = new Date(iso).getTime();
	if (isNaN(t)) return 'fecha desconocida';
	const diffMin = Math.max(0, Math.floor((now - t) / 60000));
	if (diffMin < 1) return 'recién';
	if (diffMin <= 99) return `hace ${diffMin} min`;
	const hs = Math.floor(diffMin / 60);
	if (hs <= 99) return `hace ${hs} h`;
	const dias = Math.floor(hs / 24);
	if (dias <= 99) return `hace ${dias} d`;
	const meses = Math.floor(dias / 30);
	if (meses <= 99) return `hace ${meses} mes`;
	const anos = Math.floor(dias / 365);
	return `hace ${anos} años`;
};

/**
 * Cabecera UI-60: "dd/mm/aaaa - hace X" (absoluta + relativo corto).
 * @param iso ISO-8601 o ausente; @param now Reloj inyectable en ms; @returns Fecha compuesta o fallback.
 */
export const cardDate = (iso: string | null | undefined, now: number = Date.now()): string => {
	if (!iso) return 'fecha desconocida';
	const d = new Date(iso);
	if (isNaN(d.getTime())) return 'fecha desconocida';
	return `${numericDate(d)} - ${shortAgo(iso, now)}`;
};
/**
 * Número con miles es-AR ("12.500").
 * @param n Número a formatear; @returns Número agrupado es-AR.
 */
export const formatNumber = (n: number): string => numAR.format(n);

/**
 * Precio con símbolo: "$ 12.500" ARS / "US$ 80" USD; sin decimales si cero.
 * @param amount Monto en la moneda; @param currency ISO (otro código se prefija); @returns Precio rioplatense.
 */
export const formatPrice = (amount: number, currency: string = 'ARS'): string => {
	const whole = Number.isInteger(amount);
	const body = whole ? numAR.format(amount) : numAR1.format(Math.round(amount * 10) / 10);
	if (currency === 'ARS') return `$ ${body}`;
	if (currency === 'USD') return `US$ ${body}`;
	return `${currency} ${body}`;
};

/**
 * Fecha de portada editorial ("viernes 18 de septiembre de 2026").
 * @param date A formatear (hoy); @param locale Siempre es-AR; @returns Fecha larga en minúsculas.
 */
export const coverDate = (date: Date = new Date(), locale: string = 'es-AR'): string => {
	return date.toLocaleDateString(locale, {
		weekday: 'long',
		day: 'numeric',
		month: 'long',
		year: 'numeric'
	});
};

/**
 * ¿El texto libre trae fecha/hora mínima (día + hora)?
 * @param text Texto del campo "cuándo"; @returns true si hay día y hora con dígito.
 */
export const hasMinDateTime = (text: string): boolean => {
	const v = text.toLowerCase().trim();
	if (!v) return false;
	const dia =
		/hoy|mañana|pasado|lunes|martes|miércoles|miercoles|jueves|viernes|sábado|sabado|domingo|\d{1,2}\/\d{1,2}|\d{1,2}-\d{1,2}|\d{4}-\d{2}-\d{2}/.test(
			v
		);
	const hora = /\d{1,2}(:\d{2})?\s*(h|hs|am|pm)?/.test(v);
	const digito = /\d/.test(v);
	return dia && hora && digito;
};

/**
 * URL segura para renderizar: `http(s)` absoluta o relativa.
 * @param url Cruda del item; @returns Recortada si es segura, `null` si se omite.
 */
export const safeUrl = (url: unknown): string | null => {
	if (typeof url !== 'string') return null;
	const v = url.trim();
	if (!v) return null;
	const baja = v.toLowerCase();
	if (baja.startsWith('javascript:') || baja.startsWith('data:') || baja.startsWith('vbscript:'))
		return null;
	if (v.startsWith('/')) {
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
		if (/^[^\s:]+(\/[^\s:]*)?$/.test(v) || /^[^\s:]+\.[^\s:]+(\/\S*)?$/.test(v)) return v;
		return null;
	}
};
