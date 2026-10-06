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
