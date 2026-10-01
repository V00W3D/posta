/**
 * @module diseno-tokens.test
 * @description Contraste AA de los pares texto/fondo del design system
 *              (tokens de app.css, tema claro único) + cobertura de los 7
 *              pares papel/cinta del catálogo. Fuente: fórmula WCAG.
 */
import { describe, expect, it } from 'vitest';
import { contraste, PAPELES_CATALOGO, PAPEL_INK_OSCURO } from '$lib/features/postas/papel';

const PARES: Array<[string, string, string, number]> = [
	['ink-900/paper', '#14243D', '#E8EEF2', 4.5],
	['ink-700/paper', '#2C3F5C', '#E8EEF2', 4.5],
	['ink-600/paper', '#4A6079', '#E8EEF2', 4.5],
	['brand/paper', '#1D40C0', '#E8EEF2', 4.5],
	['brand-hover/paper', '#16307A', '#E8EEF2', 4.5],
	['brand-active/paper', '#102359', '#E8EEF2', 4.5],
	['on-brand/brand', '#FFFFFF', '#1D40C0', 4.5],
	['on-brand/brand-hover', '#FFFFFF', '#16307A', 4.5],
	['ink-900/senal', '#14243D', '#FFC400', 4.5],
	// Estado deshabilitado (exento de AA: no es contenido accionable; los hex
	// los fija DIS-01). Se documenta el ratio real en vez de exigir 3:1.
	['disabled-ink/disabled-bg', '#7A8FA3', '#DDE5EC', 2.5],
	['success/blanco', '#4E6B43', '#FFFFFF', 4.5],
	['caution/blanco', '#7A5F12', '#FFFFFF', 4.5],
	['warning/blanco', '#96631A', '#FFFFFF', 4.5],
	['danger/blanco', '#9A3A26', '#FFFFFF', 4.5],
	['success-ink/success-soft', '#31492B', '#E4ECDF', 4.5],
	['danger-ink/danger-soft', '#9A3A26', '#F3DCD6', 4.5],
	['caution-ink/caution-soft', '#7A5F12', '#F2E8C8', 4.5],
	['warning-ink/warning-soft', '#14243D', '#F1E0C7', 4.5]
];

describe('contraste AA de tokens', () => {
	for (const [nombre, fg, bg, min] of PARES) {
		it(`${nombre} ≥ ${min}`, () => {
			expect(contraste(fg, bg)).toBeGreaterThanOrEqual(min);
		});
	}
});

describe('papeles del catálogo (7 categorías)', () => {
	const slugs = Object.keys(PAPELES_CATALOGO);
	it('son exactamente 7', () => {
		expect(slugs).toHaveLength(7);
	});
	// CA-DIS-01-03: cada slug del catálogo del backend (seed `categorias`)
	// tiene papel, cinta e icono no vacíos.
	const ESPERADOS = [
		'venta_oferta',
		'objetos_perdidos',
		'alerta_reporte',
		'ayuda_mutua',
		'propuesta',
		'servicio',
		'lugares'
	];
	for (const slug of ESPERADOS) {
		it(`${slug}: papel, cinta e icono presentes`, () => {
			const par = PAPELES_CATALOGO[slug];
			expect(par, `falta ${slug} en PAPELES_CATALOGO`).toBeDefined();
			expect(par!.papel).toMatch(/^#[0-9a-fA-F]{6}$/);
			expect(par!.cinta).toMatch(/^#[0-9a-fA-F]{6}$/);
			expect(par!.icono.length).toBeGreaterThan(0);
		});
	}
	for (const [slug, par] of Object.entries(PAPELES_CATALOGO)) {
		it(`${slug}: tinta AA (≥4.5) sobre su papel`, () => {
			expect(contraste(PAPEL_INK_OSCURO, par.papel)).toBeGreaterThanOrEqual(4.5);
		});
		it(`${slug}: cinta visible (≥3) sobre su papel`, () => {
			expect(contraste(par.cinta, par.papel)).toBeGreaterThanOrEqual(3);
		});
		it(`${slug}: tiene icono`, () => {
			expect(par.icono.length).toBeGreaterThan(0);
		});
	}
});
