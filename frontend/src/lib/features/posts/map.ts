/**
 * @module mapa
 * @description URLs de mapa sin API key: embed de Google Maps (iframe) y
 *              enlace externo de búsqueda. Puro y testeable; valida rangos.
 */

/** Valida lat/lng finitos dentro de rango geográfico. */
export const coordsValidas = (lat: number, lng: number): boolean => {
	return (
		Number.isFinite(lat) &&
		Number.isFinite(lng) &&
		lat >= -90 &&
		lat <= 90 &&
		lng >= -180 &&
		lng <= 180
	);
}

/**
 * URL de embed gratuito de Google Maps para el iframe (sin API key).
 * Devuelve null si las coords no son válidas.
 */
export const urlMapaEmbed = (lat: number, lng: number): string | null => {
	if (!coordsValidas(lat, lng)) return null;
	return `https://maps.google.com/maps?q=${lat},${lng}&z=15&output=embed`;
}

/**
 * URL externa "Abrir en Google Maps" para la búsqueda por coords.
 * Devuelve null si las coords no son válidas.
 */
export const urlGoogleMaps = (lat: number, lng: number): string | null => {
	if (!coordsValidas(lat, lng)) return null;
	return `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
}
