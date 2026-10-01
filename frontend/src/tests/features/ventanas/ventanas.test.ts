/**
 * @module ventanas.test
 * @description Tests de la lógica pura de las ventanas globales UI-20.
 */
import { describe, expect, test } from 'vitest';

import {
	MOTIVOS_REPORTE_UI,
	DETALLE_REPORTE_MAX,
	motivosCubrenContrato,
	validarReporte,
	puedeEnviarReporte,
	textoConfirmacionOk
} from '$lib/features/ventanas/ventanas';

describe('ventanas UI-20', () => {
	test('los 7 motivos cubren el contrato compartido', () => {
		expect(MOTIVOS_REPORTE_UI).toHaveLength(7);
		expect(motivosCubrenContrato()).toBe(true);
	});

	test('cada motivo tiene título y explicación', () => {
		for (const m of MOTIVOS_REPORTE_UI) {
			expect(m.titulo.trim().length).toBeGreaterThan(0);
			expect(m.explicacion.trim().length).toBeGreaterThan(0);
		}
	});

	test('validarReporte: motivo inválido, detalle largo y caso feliz', () => {
		expect(validarReporte('', '')).not.toBeNull();
		expect(validarReporte('spam', 'x'.repeat(DETALLE_REPORTE_MAX + 1))).not.toBeNull();
		expect(validarReporte('spam', '')).toBeNull();
		expect(validarReporte('otro', 'detalle')).toBeNull();
	});

	test('CA-UI-36-01: sin motivo el botón está deshabilitado', () => {
		expect(puedeEnviarReporte('', false)).toBe(false);
		expect(puedeEnviarReporte('spam', false)).toBe(true);
		expect(puedeEnviarReporte('spam', true)).toBe(false);
		expect(puedeEnviarReporte('invalido', false)).toBe(false);
	});

	test('textoConfirmacionOk: sin texto esperado siempre habilita', () => {
		expect(textoConfirmacionOk(null, '')).toBe(true);
		expect(textoConfirmacionOk('BAJA', 'BAJA')).toBe(true);
		expect(textoConfirmacionOk('BAJA', 'baja')).toBe(false);
		expect(textoConfirmacionOk('BAJA', '')).toBe(false);
	});
});
