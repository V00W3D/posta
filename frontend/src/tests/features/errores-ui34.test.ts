/**
 * @module errores-ui34
 * @description Tests de UI-34: franja sin conexión con texto exacto,
 *              transición offline/online y reintento solo al volver la red.
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import {
	TEXTO_SIN_CONEXION,
	transicionRed
} from '$lib/features/errores/sinConexion';

describe('UI-34 sin conexión', () => {
	it('CA-UI-34-01: texto exacto de la card', () => {
		expect(TEXTO_SIN_CONEXION).toBe('Sin conexión. Mostrando lo último que viste.');
	});
	it('CA-UI-34-01: offline muestra, online oculta con reintento', () => {
		expect(transicionRed('en-linea', 'offline')).toEqual({
			estado: 'sin-conexion',
			reintentar: false
		});
		expect(transicionRed('sin-conexion', 'online')).toEqual({
			estado: 'en-linea',
			reintentar: true
		});
		expect(transicionRed('en-linea', 'online')).toEqual({
			estado: 'en-linea',
			reintentar: false
		});
	});
	it('CA-UI-34-01: franja warning-soft con alert bajo el header, sin hex sueltos', () => {
		const franja = readFileSync(
			'src/lib/features/errores/FranjaSinConexion.svelte',
			'utf8'
		);
		expect(franja).toContain('bg-warning-soft');
		expect(franja).toContain('role="alert"');
		expect(franja).toContain('TEXTO_SIN_CONEXION');
		expect(franja).not.toMatch(/bg-amber|text-amber|border-amber/);
		const shell = readFileSync('src/lib/features/nav/Shell.svelte', 'utf8');
		expect(shell.indexOf('<FranjaSinConexion')).toBeGreaterThan(shell.indexOf('</header>'));
	});
});
