/**
 * @module dis07-movimiento.test
 * @description Duraciones DIS-07 acotadas y reduced-motion sin movimiento.
 */
import { describe, expect, it } from 'vitest';
import {
	DURACIONES_MS,
	EASINGS,
	LISTA_ESCALON,
	MAPA_MOV,
	MAX_DURACION_MS,
	duracionesValidas,
	retardoTarjeta
} from '$lib/design-system/movimiento';
import { readFileSync } from 'node:fs';

describe('DIS-07 duraciones', () => {
	it('ninguna supera 450 ms', () => {
		expect(duracionesValidas()).toBe(true);
		expect(MAX_DURACION_MS).toBe(450);
	});
	it('valores exactos del task', () => {
		expect(DURACIONES_MS).toMatchObject({
			sello: 180,
			marcador: 220,
			papelito: 300,
			pagina: 150,
			fotoMapa: 120,
			rodillo: 120,
			zoomMapa: 180,
			vueloMapa: 450,
			escalonLista: 30
		});
	});
	it('mapa: fricción 0.92 y rango de fotos 0.4–0.8', () => {
		expect(MAPA_MOV.friccion).toBe(0.92);
		expect(MAPA_MOV.zoomMinFoto).toBe(0.4);
		expect(MAPA_MOV.zoomMaxFoto).toBe(0.8);
	});
	it('listas: escalón 30 ms × 6 como máximo', () => {
		expect(LISTA_ESCALON).toMatchObject({ pasoMs: 30, maximo: 6 });
		expect(retardoTarjeta(0)).toBe(0);
		expect(retardoTarjeta(5)).toBe(150);
		expect(retardoTarjeta(9)).toBe(150);
	});
	it('easings definidos', () => {
		expect(EASINGS.vuelo).toBe('ease-in-out');
	});
});

describe('DIS-07 reduced-motion en app.css', () => {
	const css = readFileSync('src/app.css', 'utf8');
	it('bloque reduce anula traslaciones y deja opacidad', () => {
		expect(css).toMatch(/prefers-reduced-motion:\s*reduce/);
		expect(css).toMatch(/dis07-sin-movimiento/);
	});
	it('define keyframes acotados (sello, rebote, papelito, rodillo)', () => {
		for (const k of ['dis07-sello', 'dis07-marcador', 'dis07-papelito', 'dis07-rodillo'])
			expect(css).toContain(`@keyframes ${k}`);
	});
});
