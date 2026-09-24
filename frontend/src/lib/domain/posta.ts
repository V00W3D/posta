/**
 * @module posta
 * @description Dominio cartelera — tipos, límites y reglas en un solo lugar.
 *              Única fuente del frontend para longitudes, rangos, reglas de
 *              resolución y el mapeo form-state → payload de API (el form
 *              ya habla con nombres de la API).
 *
 * @example
 * ```ts
 * import { toPostaInput, REGLAS } from '$lib/domain/posta';
 * const input = toPostaInput({ categoria, titulo, cuerpo, ... });
 * ```
 */

/** Límites del dominio (backend: CHECK + validator; form: atributos HTML). */
export const POSTA_LIMITS = {
	titulo: { min: 3, max: 120 },
	cuerpo: { max: 2000 },
	lat: { min: -90, max: 90 },
	lng: { min: -180, max: 180 }
} as const;

/** Reglas de resolución: valor de API + label + hint juntos (no en 3 lugares). */
export const REGLAS = [
	{ value: 'consenso', label: 'Consenso', hint: 'se resuelve entre las partes' },
	{ value: 'claim', label: 'Reclamo', hint: 'el primer interesado se lo lleva' },
	{ value: 'expira', label: 'Expira', hint: 'se cierra automáticamente' }
] as const;

export type ReglaResolucion = (typeof REGLAS)[number]['value'];

/** Regla por defecto al abrir el form. */
export const REGLA_DEFAULT: ReglaResolucion = 'expira';

// Catálogo de categorías — fuente de verdad en el backend (GET /categorias).
// El frontend NO hardcodea la lista: se carga una vez y se guarda en
// stores/categorias. `slug` es la clave estable de negocio que viaja
// en Posta.categoria / PostaInput.categoria.
export interface Categoria {
	slug: string;
	label_es: string;
	accent_hex: string;
}

export interface Posta {
	id: string;
	author_id: string;
	author_username: string;
	/** Slug de categoría del catálogo de /categorias (fuente de verdad). */
	categoria: string;
	titulo: string;
	cuerpo: string;
	tag: string | null;
	/** URL de foto (http/https) o null si la posta no trae imagen. */
	foto: string | null;
	lat: number | null;
	lng: number | null;
	zone: string | null;
	regla_resolucion: ReglaResolucion;
	resolved: boolean;
	created_at: string;
	expires_at: string;
}

/** Zona del catálogo de GET /zonas: `code` es la clave corta de negocio. */
export interface Zona {
	code: string;
	name: string;
	/** País ISO-2 de la zona (ej. `AR`). */
	country: string;
}

export interface PostaInput {
	/** Slug de categoría del catálogo de /categorias. */
	categoria: string;
	titulo: string;
	cuerpo?: string;
	tag?: string;
	/** URL de foto (http/https); el backend valida con validator::url. */
	foto?: string;
	zone?: string;
	lat?: number;
	lng?: number;
	regla_resolucion?: ReglaResolucion;
}

/** Estado crudo del form, ya con nombres de la API. */
export interface PostaFormState {
	categoria: string;
	titulo: string;
	cuerpo: string;
	etiqueta: string;
	foto?: string;
	zona: string;
	lat: number | null;
	lng: number | null;
	regla: ReglaResolucion;
}

/**
 * Mapea el estado del form al payload de API: trimmea y omite vacíos,
 * solo manda lat/lng si van juntos. Puro y testeable.
 */
export function toPostaInput(s: PostaFormState): PostaInput {
	const input: PostaInput = {
		categoria: s.categoria,
		titulo: s.titulo.trim(),
		regla_resolucion: s.regla
	};
	const cuerpo = s.cuerpo.trim();
	if (cuerpo) input.cuerpo = cuerpo;
	const etiqueta = s.etiqueta.trim();
	if (etiqueta) input.tag = etiqueta;
	const foto = (s.foto ?? '').trim();
	if (foto) input.foto = foto;
	const zona = s.zona.trim();
	if (zona) input.zone = zona;
	if (s.lat !== null && s.lng !== null) {
		input.lat = s.lat;
		input.lng = s.lng;
	}
	return input;
}

/** Resultado de verificación de zona para un punto geográfico. */
export interface VerificarZonaResult {
	/** `true` si el punto cae dentro de una zona publicada. */
	dentro: boolean;
	/** Nombre de la zona que contiene el punto, o `null` si está fuera. */
	zona: string | null;
	/** Code corto de la zona, o `null` si está fuera. */
	code?: string | null;
	/** País ISO-2 de la zona, o `null` si está fuera. */
	country?: string | null;
}
