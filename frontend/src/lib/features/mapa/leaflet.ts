/**
 * @module leaflet
 * @description Capa fina sobre Leaflet para Posta — carga diferida, íconos
 *              de marker con colores de los tokens del design system y tipos
 *              reales (nada de `unknown` + `as never`).
 */

import type { DivIcon, Map, Marker } from 'leaflet';

export type { Map, Marker, DivIcon };
export type { LeafletMouseEvent } from 'leaflet';

/** San Miguel de Tucumán: centro inicial del mapa. */
export const TUCUMAN_CENTER: [number, number] = [-26.8308, -65.2053];

export const DEFAULT_ZOOM = 13;

/** Estado de verificación → color del marker (tokens, nunca hex hardcodeado). */
export type MarkerStatus = 'idle' | 'loading' | 'inside' | 'outside';

const MARKER_COLORS: Record<MarkerStatus, string> = {
	idle: 'var(--color-brand)',
	loading: 'var(--color-ink-600)',
	inside: 'var(--color-success)',
	outside: 'var(--color-danger)'
};

/** Carga Leaflet solo cuando se monta el mapa (code-splitting). */
export async function loadLeaflet(): Promise<typeof import('leaflet')> {
	return await import('leaflet');
}

/** Ícono circular con el color del estado. Escrito una sola vez. */
export function markerIcon(L: typeof import('leaflet'), status: MarkerStatus): DivIcon {
	return L.divIcon({
		className: 'location-picker-marker',
		html: `<div style="width:16px;height:16px;border-radius:50%;background:${MARKER_COLORS[status]};border:3px solid white;box-shadow:0 1px 4px rgba(0,0,0,0.3);"></div>`,
		iconSize: [16, 16],
		iconAnchor: [8, 8]
	});
}

/** Crea el mapa con tiles OSM (con atribución, como exige su licencia). */
export function createMap(L: typeof import('leaflet'), el: HTMLDivElement): Map {
	const map = L.map(el, { center: TUCUMAN_CENTER, zoom: DEFAULT_ZOOM });
	L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
		maxZoom: 19,
		attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
	}).addTo(map);
	return map;
}
