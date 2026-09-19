/**
 * @module cartel
 * @description Dominio cartelera — tipos, límites y reglas en un solo lugar.
 *              Única fuente del frontend para longitudes, rangos, reglas de
 *              resolución y el mapeo form-state → payload de API (el form
 *              habla en inglés, la API en español).
 *
 * @example
 * ```ts
 * import { toCartelInput, REGLAS } from '$lib/domain/cartel';
 * const input = toCartelInput({ category, title, body, ... });
 * ```
 */

/** Límites del dominio (backend: CHECK + validator; form: atributos HTML). */
export const CARTEL_LIMITS = {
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

/** Categoría por defecto al abrir el form (primer slug del catálogo real). */
export const CATEGORIA_FALLBACK = 'propuesta';

// Catálogo de categorías — fuente de verdad en el backend (GET /categorias).
// El frontend NO hardcodea la lista: se carga una vez y se guarda en
// stores/categorias. `slug` es la clave estable de negocio que viaja
// en Cartel.categoria / CartelInput.categoria.
export interface Categoria {
	id: string;
	slug: string;
	label_es: string;
	label_en: string;
	accent_hex: string;
	icon: string;
	sort_order: number;
}

export interface Cartel {
	id: string;
	author_id: string;
	author_username: string;
	/** Slug de categoría del catálogo de /categorias (fuente de verdad). */
	categoria: string;
	titulo: string;
	cuerpo: string;
	tag: string | null;
	lat: number | null;
	lng: number | null;
	zone: string | null;
	regla_resolucion: ReglaResolucion;
	resolved: boolean;
	created_at: string;
	expires_at: string;
}

export interface CartelInput {
	/** Slug de categoría del catálogo de /categorias. */
	categoria: string;
	titulo: string;
	cuerpo?: string;
	tag?: string;
	zone?: string;
	lat?: number;
	lng?: number;
	regla_resolucion?: ReglaResolucion;
}

/** Estado crudo del form (nombres del form, en inglés). */
export interface CartelFormState {
	category: string;
	title: string;
	body: string;
	tag: string;
	zone: string;
	lat: number | null;
	lng: number | null;
	resolutionRule: ReglaResolucion;
}

/**
 * Mapea el estado del form al payload de API: trimmea, omite vacíos y
 * solo manda lat/lng si van juntos. Puro y testeable.
 */
export function toCartelInput(s: CartelFormState): CartelInput {
	const input: CartelInput = {
		categoria: s.category,
		titulo: s.title.trim(),
		regla_resolucion: s.resolutionRule
	};
	const cuerpo = s.body.trim();
	if (cuerpo) input.cuerpo = cuerpo;
	const tag = s.tag.trim();
	if (tag) input.tag = tag;
	const zone = s.zone.trim();
	if (zone) input.zone = zone;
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
}
