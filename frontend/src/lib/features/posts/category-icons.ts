// TYPE: Contract
// ROLE: Mapa único nombre-de-icono del backend a IconName
// RESPONSIBILITY: Declarar la correspondencia icono-backend → IconName y su fallback
// DEFINED: ICON_BY_KEY, ICON_BY_PROPERTY, iconFor, iconForProperty

import type { IconName } from '$lib/design-system/primitives/Icon.svelte';

/** Correspondencia entre el `icon` del catálogo y el vocabulario DIS-05. */
export const ICON_BY_KEY: Record<string, IconName> = {
	tag: 'Tag',
	search: 'Search',
	'triangle-alert': 'TriangleAlert',
	'hand-heart': 'HandHeart',
	lightbulb: 'Lightbulb',
	wrench: 'Wrench',
	'map-pin': 'MapPin'
};

/**
 * Icono para una clave del backend.
 * @param key Nombre que manda el backend; @returns IconName (Tag si es desconocido).
 */
export const iconFor = (key: string): IconName => ICON_BY_KEY[key] ?? 'Tag';

/** Icono por propiedad visible (D-34): los mismos de la ex-barra. */
export const ICON_BY_PROPERTY: Record<string, IconName> = {
	'mercado': 'Tag',
	'ayuda': 'HandHeart',
	'aviso': 'TriangleAlert',
	'dialogo': 'Lightbulb'
};

/**
 * Icono para una propiedad visible.
 * @param propiedad Propiedad (mercado/ayuda/aviso/dialogo); @returns IconName (TriangleAlert si es desconocida).
 */
export const iconForProperty = (propiedad: string): IconName =>
	ICON_BY_PROPERTY[propiedad] ?? 'TriangleAlert';
