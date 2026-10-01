/**
 * @module errores-ui35
 * @description Tests de UI-35: pantalla estática de mantenimiento, sin red.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { TEXTO_MANTENIMIENTO } from '$lib/features/errores/clasificar';

const FUENTE = readFileSync('src/routes/mantenimiento/+page.svelte', 'utf8');

describe('UI-35 mantenimiento', () => {
	it('CA-UI-35-01: aviso temporal exacto', () => {
		expect(TEXTO_MANTENIMIENTO.titular).toBe('VOLVEMOS EN UN RATO');
		expect(TEXTO_MANTENIMIENTO.texto).toContain('unos minutos');
	});
	it('CA-UI-35-01: la pantalla no depende del backend', () => {
		expect(FUENTE).not.toMatch(/core\/http|createResource|fetch\(|goto\(/);
		expect(FUENTE).toContain('TEXTO_MANTENIMIENTO');
	});
});
