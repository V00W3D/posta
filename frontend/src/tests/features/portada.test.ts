import { describe, expect, it } from 'vitest';
import {
	ROTACIONES_PAPELITOS,
	PASOS_PORTADA,
	PLACEHOLDER_BUSCADOR,
	recortarDoce,
	recortarTres,
	urlBusquedaPortada,
	debeIrAMapa
} from '$lib/features/portada/portada';

describe('portada UI-01', () => {
	it('rotaciones exactas −2°, 1°, −1°', () => {
		expect([...ROTACIONES_PAPELITOS]).toEqual([-2, 1, -1]);
	});

	it('tres pasos numerados', () => {
		expect(PASOS_PORTADA).toHaveLength(3);
		expect(PASOS_PORTADA[0]).toContain('1');
	});

	it('placeholder del buscador', () => {
		expect(PLACEHOLDER_BUSCADOR).toContain('bici');
	});

	it('recorta 12 cajas y 3 papelitos', () => {
		const xs = Array.from({ length: 30 }, (_, i) => i);
		expect(recortarDoce(xs)).toHaveLength(12);
		expect(recortarTres(xs)).toHaveLength(3);
		expect(recortarTres([1])).toEqual([1]);
	});

	it('buscador lleva a /mapa?q=', () => {
		expect(urlBusquedaPortada('bici')).toBe('/mapa?q=bici');
		expect(urlBusquedaPortada('  ')).toBe('/mapa');
		expect(urlBusquedaPortada('peluquería centro')).toContain('/mapa?q=');
	});

	it('con sesión lista y autenticada va a /mapa', () => {
		expect(debeIrAMapa(true, true)).toBe(true);
		expect(debeIrAMapa(false, true)).toBe(false);
		expect(debeIrAMapa(true, false)).toBe(false);
	});
});
