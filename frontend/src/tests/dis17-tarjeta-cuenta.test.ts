/**
 * @module dis17-tarjeta-cuenta.test
 * @description Tarjeta de cuenta en el mapa (DIS-17): lado según lugar,
 *              sujeción a la pantalla, privada sin fetches, recorte a 3
 *              atributos y marcas visuales de la tarjeta (300 px, sombra
 *              md, flecha de 8 px, Esc/X, hoja 45 % con arrastre).
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
	ANCHO_TARJETA,
	FLECHA_TARJETA,
	MAX_ATRIBUTOS_TARJETA,
	atributosTarjeta,
	ladoTarjeta,
	puedeTraerDatosCuenta,
	sujetarTarjeta
} from '$lib/features/world/tarjetaCuenta';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const TARJETA = readFileSync(join(RAIZ, 'lib/features/world/TarjetaCuenta.svelte'), 'utf8');

describe('DIS-17 · tarjeta de cuenta', () => {
	it('CA-DIS-17-01 · lado: derecha si entran 300 px, si no izquierda', () => {
		expect(ANCHO_TARJETA).toBe(300);
		expect(ladoTarjeta(500)).toBe('derecha');
		expect(ladoTarjeta(300)).toBe('derecha');
		expect(ladoTarjeta(299)).toBe('izquierda');
		expect(ladoTarjeta(Number.NaN)).toBe('izquierda');
	});

	it('CA-DIS-17-01 · la tarjeta nunca se sale de la pantalla', () => {
		const vista = { ancho: 1280, alto: 800 };
		const pegadaDerecha = sujetarTarjeta({ x: 1200, y: 400 }, 'derecha', vista);
		expect(pegadaDerecha.x + ANCHO_TARJETA).toBeLessThanOrEqual(vista.ancho);
		const pegadaIzquierda = sujetarTarjeta({ x: 10, y: 400 }, 'izquierda', vista);
		expect(pegadaIzquierda.x).toBeGreaterThanOrEqual(0);
		const arriba = sujetarTarjeta({ x: 640, y: 5 }, 'derecha', vista);
		expect(arriba.y).toBeGreaterThanOrEqual(0);
		const abajo = sujetarTarjeta({ x: 640, y: 795 }, 'derecha', vista);
		expect(abajo.y).toBeGreaterThanOrEqual(0);
	});

	it('CA-DIS-17-01 · marcas: 300 px, sombra md, flecha de 8 px, Esc y X', () => {
		expect(TARJETA).toMatch(/ANCHO_TARJETA/);
		expect(TARJETA).toMatch(/shadow-md/);
		expect(TARJETA).toMatch(/FLECHA_TARJETA/);
		expect(FLECHA_TARJETA).toBe(8);
		expect(TARJETA).toMatch(/Escape/);
		expect(TARJETA).toMatch(/Icono.*X|X.*Icono/);
		expect(TARJETA).not.toMatch(/<svg/);
	});

	it('CA-DIS-17-01 · contenido: bio a 2 líneas, hasta 3 atributos, postas y Ver perfil', () => {
		expect(TARJETA).toMatch(/line-clamp-2/);
		expect(MAX_ATRIBUTOS_TARJETA).toBe(3);
		expect(atributosTarjeta([1, 2, 3, 4, 5])).toEqual([1, 2, 3]);
		expect(TARJETA).toMatch(/postas publicadas/);
		expect(TARJETA).toMatch(/Ver perfil/);
	});

	it('CA-DIS-17-01 · celular: hoja inferior máx. 45 % que se cierra arrastrando', () => {
		expect(TARJETA).toMatch(/45/);
		expect(TARJETA).toMatch(/ontouchstart|alToqueInicio/);
		expect(TARJETA).toMatch(/arrastre > 60/);
	});

	it('CA-DIS-17-02 · privada: sin fetches, solo @usuario, candado y «Cuenta privada»', () => {
		expect(puedeTraerDatosCuenta(true)).toBe(false);
		expect(puedeTraerDatosCuenta(false, true)).toBe(false);
		expect(puedeTraerDatosCuenta(false, false)).toBe(true);
		expect(TARJETA).toMatch(/nombre="Lock"/);
		expect(TARJETA).toMatch(/Cuenta privada/);
	});
});
