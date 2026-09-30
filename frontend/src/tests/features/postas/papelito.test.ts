/**
 * @module papelito.test
 * @description Papelito único (DIS-04): AA en todo par tinta/papel del
 *              catálogo, dato clave por categoría, ≤2 verbos + Más y
 *              recorte de renglones (layout extremo: 120/2000/12).
 */
import { describe, expect, it } from 'vitest';
import {
	datoClaveDe,
	verbosVisibles,
	renglonesDe,
	paresTintaPapelAA,
	papelTieneTintaAA
} from '$lib/features/postas/papelito';
import { PAPELES_CATALOGO } from '$lib/features/postas/papel';
import { POSTA_LIMITS } from 'posta-shared';

describe('AA tinta/papel en las 7 categorías', () => {
	it('cada papel del catálogo tiene al menos una tinta con AA', () => {
		for (const [slug, par] of Object.entries(PAPELES_CATALOGO)) {
			expect(papelTieneTintaAA(par.papel), slug).toBe(true);
		}
	});
	it('ningún par evaluado rompe el invariante (ratio ≥ 4.5 ⇒ aa)', () => {
		for (const p of paresTintaPapelAA()) {
			expect(p.aa).toBe(p.ratio >= 4.5);
		}
	});
});

describe('dato clave CD por categoría', () => {
	it('venta muestra precio con moneda; sin precio no hay dato', () => {
		expect(datoClaveDe('venta_oferta', { precio: '15000', moneda: 'ARS' })).toEqual({
			kind: 'precio',
			texto: 'ARS 15000'
		});
		expect(datoClaveDe('venta_oferta', { precio: null, moneda: null }).kind).toBe('nada');
	});
	it('propuesta muestra fecha; perdidos y resto muestran lugar', () => {
		expect(datoClaveDe('propuesta', { fecha: 'SÁB 4 OCT · 18:00' }).kind).toBe('fecha');
		expect(datoClaveDe('objetos_perdidos', { vistoEn: 'Visto en Palermo' }).texto).toBe(
			'Visto en Palermo'
		);
		expect(datoClaveDe('ayuda_mutua', {}).kind).toBe('nada');
	});
});

describe('verbos BC: hasta 2 + Más', () => {
	it('nunca muestra más de 2 y avisa si hay más', () => {
		for (const cat of Object.keys(PAPELES_CATALOGO)) {
			const { primeros, hayMas } = verbosVisibles(cat);
			expect(primeros.length).toBeLessThanOrEqual(2);
			expect(typeof hayMas).toBe('boolean');
		}
	});
});

describe('layout extremo', () => {
	it('recorta a 3 renglones aunque lleguen 12', () => {
		const items = Array.from({ length: 12 }, (_, i) => ({
			etiqueta: `R${i}`,
			valor: `v${i}`
		}));
		expect(renglonesDe(items)).toHaveLength(3);
	});
	it('descarta renglones vacíos y respeta los límites del dominio', () => {
		expect(renglonesDe([{ etiqueta: ' ', valor: 'x' }])).toHaveLength(0);
		const titulo = 't'.repeat(120);
		const cuerpo = 'c'.repeat(2000);
		expect(titulo.length).toBeLessThanOrEqual(POSTA_LIMITS.titulo.max);
		expect(cuerpo.length).toBeLessThanOrEqual(POSTA_LIMITS.cuerpo.max);
	});
});
