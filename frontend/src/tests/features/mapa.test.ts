/**
 * @module mapa
 * @description URLs de mapa sin API key: embed e enlace externo.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { urlMapaEmbed, urlGoogleMaps, coordsValidas } from '$lib/features/postas/mapa';

describe('mapa', () => {
	it('arma el embed con lat,lng y zoom 15', () => {
		expect(urlMapaEmbed(-26.83, -65.2)).toBe(
			'https://maps.google.com/maps?q=-26.83,-65.2&z=15&output=embed'
		);
	});
	it('arma el enlace externo de Google Maps', () => {
		expect(urlGoogleMaps(-26.83, -65.2)).toBe(
			'https://www.google.com/maps/search/?api=1&query=-26.83,-65.2'
		);
	});
	it('rechaza rangos fuera de lat/lng', () => {
		expect(urlMapaEmbed(91, 0)).toBeNull();
		expect(urlMapaEmbed(0, 181)).toBeNull();
		expect(urlGoogleMaps(-91, 0)).toBeNull();
		expect(urlGoogleMaps(0, -181)).toBeNull();
		expect(coordsValidas(NaN, 0)).toBe(false);
		expect(coordsValidas(0, Infinity)).toBe(false);
	});
	it('acepta los bordes del rango', () => {
		expect(coordsValidas(-90, -180)).toBe(true);
		expect(coordsValidas(90, 180)).toBe(true);
	});
	it('el iframe del papelito va con sandbox sin top-navigation (el link externo ya existe aparte)', () => {
		const ruta = fileURLToPath(
			new URL('../../lib/features/postas/LugarPapelito.svelte', import.meta.url)
		);
		const fuente = readFileSync(ruta, 'utf8');
		expect(fuente).toContain('sandbox="allow-scripts allow-same-origin"');
		expect(fuente).not.toContain('allow-top-navigation');
	});
});
