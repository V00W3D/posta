import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { bajaConfirmada } from '$lib/features/ajustes/seguridad';
import {
	AVISO_COPIA_DIARIA,
	esLimiteDiarioDeDatos,
	puedeDarDeBaja
} from '$lib/features/ajustes/datos';

describe('UI-18 · mis datos y baja', () => {
	it('CA-UI-18-01 · la baja exige contraseña y el texto BAJA', () => {
		expect(puedeDarDeBaja('', 'BAJA')).toBe(false);
		expect(puedeDarDeBaja('   ', 'BAJA')).toBe(false);
		expect(puedeDarDeBaja('clave123', '')).toBe(false);
		expect(puedeDarDeBaja('clave123', 'baja')).toBe(false);
		expect(puedeDarDeBaja('clave123', 'BAJA')).toBe(true);
		expect(bajaConfirmada('BAJA')).toBe(true);
		const cuenta = readFileSync('src/routes/cuenta/+page.svelte', 'utf8');
		expect(cuenta).toContain('puedeDarDeBaja');
		expect(cuenta).toContain('disabled=');
		expect(cuenta).toContain('Dar de baja mi cuenta');
		expect(cuenta).toContain('30 días');
		expect(cuenta).toContain('variant="danger"');
	});

	it('CA-UI-18-02 · un segundo pedido el mismo día muestra el aviso y no crea otra solicitud', () => {
		expect(AVISO_COPIA_DIARIA).toBe('Podés pedir una copia por día.');
		expect(esLimiteDiarioDeDatos(429)).toBe(true);
		expect(esLimiteDiarioDeDatos(403)).toBe(false);
		expect(esLimiteDiarioDeDatos(500)).toBe(false);
		const src = readFileSync('src/lib/features/ajustes/ExportarDatos.svelte', 'utf8');
		expect(src).toContain('AVISO_COPIA_DIARIA');
		expect(src).toContain('esLimiteDiarioDeDatos');
		expect(src).toContain('Pedir mis datos');
		expect(src).toContain('descarga');
	});
});
