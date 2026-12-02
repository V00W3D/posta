// TYPE: Functional
// ROLE: Client format and form helpers.
// RESPONSIBILITY: Dates, forms, scroll and validation helpers.
// DEFINES: ver marcadores por bloque.
import { DocBlock, audioUrls, extractText, imageUrls } from '$lib/contracts/doc';
import { isFieldError } from '$lib/contracts/errors';
import { ACCOUNT_LIMITS } from '$lib/contracts/limits';

// ── format.ts: format.ts ──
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
 * Minutos transcurridos desde una fecha, o `null` si no se puede leer.
 * Es el preámbulo común de `timeAgo` y `shortAgo`: parsea, descarta lo
 * inválido y nunca devuelve negativos (un reloj adelantado no rompe la UI).
 * @param iso ISO-8601 o ausente; @param now Reloj inyectable en ms.
 */
const minutosDesde = (iso: string | null | undefined, now: number): { t: number; min: number } | null => {
	if (!iso) return null;
	const t = new Date(iso).getTime();
	if (isNaN(t)) return null;
	return { t, min: Math.max(0, Math.floor((now - t) / 60000)) };
};

/**
 * Tiempo relativo rioplatense hasta 7 días, después fecha corta.
 * @param iso ISO-8601 o ausente; @param now Reloj inyectable en ms; @returns "recién", "hace 3 h", "ayer" o fecha.
 */
export const timeAgo = (iso: string | null | undefined, now: number = Date.now()): string => {
	const desde = minutosDesde(iso, now);
	if (!desde) return 'fecha desconocida';
	const { t, min: diffMin } = desde;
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
 * Relativo corto UI-60 ("hace 1 min", "hace 2 d", "hace 1 mes").
 * Máx 2 cifras por unidad: si pasa de 99 sube a la siguiente.
 * @param iso ISO-8601 o ausente; @param now Reloj inyectable en ms; @returns Relativo corto o "fecha desconocida".
 */
/** Símbolo exportado `shortAgo`. */
export const shortAgo = (iso: string | null | undefined, now: number = Date.now()): string => {
	const desde = minutosDesde(iso, now);
	if (!desde) return 'fecha desconocida';
	const { min: diffMin } = desde;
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
 * Cabecera: relativo corto ("hace 25 h"); la absoluta vive en `datetime`/`title`.
 * @param iso ISO-8601 o ausente; @param now Reloj inyectable en ms; @returns Relativo o fallback.
 */
export const cardDate = (iso: string | null | undefined, now: number = Date.now()): string => {
	if (!iso) return 'fecha desconocida';
	const d = new Date(iso);
	if (isNaN(d.getTime())) return 'fecha desconocida';
	return shortAgo(iso, now);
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

// ── forms.ts: forms.ts ──
/**
 * @module forms
 * @description Ayudas de formulario compartidas (register): pasar texto
 *              coma-separado a lista y soltar el foco sin parpadeo al tabular.
 */

/**
 * "a, b" → ["a", "b"] (el backend pide arreglos de nombres).
 *
 * @param v - Texto coma-separado.
 * @returns Partes recortadas sin vacíos.
 */
/** Símbolo exportado `comaALista`. */
export const comaALista = (v: string): string[] => {
	return v
		.split(',')
		.map((p) => p.trim())
		.filter(Boolean);
}

/**
 * Limpia el foco solo si abandonó inputs/selects (evita parpadeo al tabular).
 * Difiere un cuadro para que `activeElement` ya esté actualizado.
 *
 * @param alSalir - Callback que limpia el estado de foco del llamador.
 */
/** Símbolo exportado `desenfocar`. */
export const desenfocar = (alSalir: () => void): void => {
	requestAnimationFrame(() => {
		if (
			!(document.activeElement instanceof HTMLInputElement) &&
			!(document.activeElement instanceof HTMLSelectElement)
		)
			alSalir();
	});
}

// ── scroll.ts:  Scroll preservado entre lista y detalle ──
/** Clave del scroll preservado (CA-UI-07-02). */
export const SCROLL_KEY = 'posta-feed-scroll';

/** Propósito: guardar la posición Y actual para restaurarla al volver del detalle. */
export const saveScroll = (storage: Pick<Storage, 'setItem'>, yPos: number): void => {
	storage.setItem(SCROLL_KEY, String(Math.max(0, Math.round(yPos))));
}

/** Propósito: leer y consumir la posición guardada; null si no hay nada que restaurar. */
export const consumeScroll = (storage: Pick<Storage, 'getItem' | 'removeItem'>): number | null => {
	const raw = storage.getItem(SCROLL_KEY);
	if (raw === null) return null;
	storage.removeItem(SCROLL_KEY);
	return Number.isFinite(Number(raw)) && Number(raw) > 0 ? Number(raw) : null;
}

// ── validation.ts: validation.ts ──
/**
 * @module validation
 * @description Reglas de validación del form. Los esquemas de cuenta/perfil de
 *              `$lib/contracts` (misma regla y mensaje que la API).
 *              Cada función retorna `null` si es válido, o string de error.
 *              Incluye `passwordChecks`, la única fuente de la fortaleza
 *              0–5 de la contraseña.
 */
import {
	checkBio,
	checkPhoto,
	PasswordSchema,
	EmailSchema,
	messageOf,
	PhoneValueSchema,
	UsernameSchema
} from '$lib/contracts/schemas';

/**
 * Valida que el documento tenga algo: texto, imagen o audio.
 *
 * @param doc - Bloques del documento.
 * @returns `null` si hay contenido, string de error si está vacío.
 */
/** Símbolo exportado `validateDoc`. */
export const validateDoc = (doc: DocBlock[]): string | null => {
	if (extractText(doc).trim() || imageUrls(doc).length > 0 || audioUrls(doc).length > 0) return null;
	return 'Contá algo, poné un título o agregá una foto';
}

/**
 * Valida el nombre de usuario con el esquema compartido (3 a 30, mismo
 * mensaje que la API): `null` si es válido, string de error si no.
 *
 * @param username - Nombre de usuario ya recortado o sin recortar.
 * @returns `null` si es válido, string de error si no lo es.
 */
/** Símbolo exportado `validateUsername`. */
export const validateUsername = (username: string): string | null => {
	return messageOf(UsernameSchema, username);
}

/**
 * Valida el email con el esquema compartido (mismo mensaje que la API).
 *
 * @param email - Email ya recortado o sin recortar.
 * @returns `null` si es válido, string de error si no lo es.
 */
/** Símbolo exportado `validateEmail`. */
export const validateEmail = (email: string): string | null => {
	return messageOf(EmailSchema, email);
}

/**
 * Valida la contraseña fuerte con el esquema compartido (8+ con mayúscula,
 * minúscula, dígito y especial; mismo mensaje que la API).
 *
 * @param password - Contraseña sin recortar (los espacios valen).
 * @returns `null` si es válida, string de error si no lo es.
 */
/** Símbolo exportado `validatePassword`. */
export const validatePassword = (password: string): string | null => {
	return messageOf(PasswordSchema, password);
}

/**
 * Valida el teléfono opcional con el esquema compartido: vacío vale; si hay
 * algo, 7 a 20 caracteres del alfabeto permitido (mismo mensaje que la API).
 *
 * @param phone - Teléfono ya recortado o sin recortar.
 * @returns `null` si es válido, string de error si no lo es.
 */
/** Símbolo exportado `validatePhone`. */
export const validatePhone = (phone: string): string | null => {
	const v = phone.trim();
	if (!v) return null;
	return messageOf(PhoneValueSchema, phone);
}

/**
 * Valida la foto opcional con el esquema compartido (vacía vale; si hay algo
 * tiene que ser URL http/https absoluta, mismo mensaje que la API).
 * El render tolerante a relativas sigue en `safeUrl` (format): eso es
 * mostrar, no validar.
 *
 * @param foto - URL ya recortada o sin recortar.
 * @returns `null` si es válida, string de error si no lo es.
 */
/** Símbolo exportado `validatePhoto`. */
export const validatePhoto = (foto: string | undefined): string | null => {
	if (!foto) return null;
	if (!foto.trim()) return null;
	try {
		checkPhoto(foto);
		return null;
	} catch (e) {
		if (isFieldError(e)) return e.message;
		throw e;
	}
}

/**
 * Valida la bio del perfil con el esquema compartido: vacía vale (borra);
 * si hay algo, como mucho 280 caracteres (mismo mensaje que la API).
 *
 * @param bio - Bio ya recortada o sin recortar.
 * @returns `null` si es válida, string de error si no lo es.
 */
/** Símbolo exportado `validateBio`. */
export const validateBio = (bio: string | undefined | null): string | null => {
	try {
		checkBio(bio);
		return null;
	} catch (e) {
		if (isFieldError(e)) return e.message;
		throw e;
	}
}

/** Resultado puro de `passwordChecks`: cada regla, puntaje y veredicto. */
export type FortalezaPassword = {
	len: boolean;
	may: boolean;
	min: boolean;
	dig: boolean;
	esp: boolean;
	score: number;
	etiqueta: string;
	color: string;
};

/**
 * Calcula la fortaleza 0–5 de una contraseña: cada regla cumplida
 * suma un punto; sin 8 caracteres no hay veredicto (etiqueta vacía).
 *
 * @param password - Contraseña a medir.
 * @returns Reglas individuales, puntaje, etiqueta y color de barra.
 */
/** Símbolo exportado `passwordChecks`. */
export const passwordChecks = (password: string): FortalezaPassword => {
	const len = password.length >= ACCOUNT_LIMITS.clave.min;
	const may = /[A-Z]/.test(password);
	const min = /[a-z]/.test(password);
	const dig = /\d/.test(password);
	const esp = /[^A-Za-z0-9]/.test(password);
	const score = (len ? 1 : 0) + (may ? 1 : 0) + (min ? 1 : 0) + (dig ? 1 : 0) + (esp ? 1 : 0);
	const etiqueta = !len
		? ''
		: score <= 1
			? 'Muy débil'
			: score === 2
				? 'Débil'
				: score === 3
					? 'Decente'
					: score === 4
						? 'Fuerte'
						: 'Muy fuerte';
	const color =
		score <= 1
			? 'bg-danger'
			: score === 2
				? 'bg-warning'
				: score === 3
					? 'bg-caution'
					: score === 4
						? 'bg-success'
						: 'bg-success-deep';
	return { len, may, min, dig, esp, score, etiqueta, color };
}

/** Comportamiento de scroll que respeta `prefers-reduced-motion` (suave o instantáneo). */
export const smoothBehavior = (): ScrollBehavior =>
	window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';

/** Duración de transición JS que respeta `prefers-reduced-motion` (0 si reducido). */
export const motionMs = (ms: number): number =>
	window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : ms;

/**
 * Acorta un UUID para mostrar (8 iniciales, sin adivinar nada).
 * @param id UUID o ausente; @param fallback Texto si no hay (default '—'); @returns Prefijo o fallback.
 */
/** Símbolo exportado `shortId`. */
export const shortId = (id: string | null | undefined, fallback = '—'): string =>
	id ? id.slice(0, 8) : fallback;
