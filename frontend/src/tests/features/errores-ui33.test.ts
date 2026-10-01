/**
 * @module errores-ui33
 * @description Tests de UI-33: error del servidor (500/503) muestra el
 *              titular fijo, request_id en micro y ninguna traza.
 */
import { describe, expect, it } from 'vitest';
import {
	clasificarError,
	extraerRequestId,
	TEXTO_SERVIDOR
} from '$lib/features/errores/clasificar';

describe('UI-33 error del servidor', () => {
	it('CA-UI-33-01: 500 y 503 van a la misma pantalla de servidor', () => {
		expect(clasificarError(500)).toBe('servidor');
		expect(clasificarError(503)).toBe('servidor');
	});
	it('CA-UI-33-01: titular exacto y request_id en micro sin trazas', () => {
		expect(TEXTO_SERVIDOR.titular).toBe('ALGO SE ROMPIÓ DE NUESTRO LADO');
		expect(extraerRequestId('falló todo req_8f3aZZ reintentá')).toBe('req_8f3aZZ');
		expect(extraerRequestId('Error 500 en /api/postas con stack')).toBeNull();
		expect(extraerRequestId(null)).toBeNull();
	});
});
