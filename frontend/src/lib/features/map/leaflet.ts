/**
 * @module leaflet
 * @description Capa fina sobre Leaflet para Posta — carga diferida, íconos
 *              de marcador con colores de los tokens del design system.
 */

import type { DivIcon } from 'leaflet';

/** San Miguel de Tucumán: centro inicial del mapa. */
export const CENTRO_TUCUMAN: [number, number] = [-26.8308, -65.2053];

export const ZOOM_INICIAL = 13;

/** Estado de verificación → color del marcador (tokens, nunca hex). */
export type EstadoMarcador = 'idle' | 'loading' | 'inside' | 'outside';

const COLORES_MARCADOR: Record<EstadoMarcador, string> = {
	idle: 'var(--color-brand)',
	loading: 'var(--color-ink-600)',
	inside: 'var(--color-success)',
	outside: 'var(--color-danger)'
};

type LeafletNS = typeof import('leaflet');

/** Carga Leaflet solo cuando se monta el mapa (code-splitting, CSS incluido). */
export const cargarLeaflet = async (): Promise<LeafletNS> => {
	await import('leaflet/dist/leaflet.css');
	return await import('leaflet');
}

/** Ícono circular con el color del estado. Escrito una sola vez. */
export const iconoMarcador = (L: LeafletNS, estado: EstadoMarcador): DivIcon => {
	return L.divIcon({
		className: 'location-picker-marker',
		html: `<div style="width:16px;height:16px;border-radius:50%;background:${COLORES_MARCADOR[estado]};border:3px solid var(--color-paper-raised);box-shadow:0 1px 4px var(--color-scrim);"></div>`,
		iconSize: [16, 16],
		iconAnchor: [8, 8]
	});
}

/** Crea el mapa con tiles OSM (con atribución, como exige su licencia). */
export const crearMapa = (L: LeafletNS, el: HTMLDivElement): import('leaflet').Map => {
	const mapa = L.map(el, { center: CENTRO_TUCUMAN, zoom: ZOOM_INICIAL });
	L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
		maxZoom: 19,
		attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
	}).addTo(mapa);
	return mapa;
}
