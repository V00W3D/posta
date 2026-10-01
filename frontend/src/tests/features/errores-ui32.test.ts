/**
 * @module errores-ui32
 * @description Tests de UI-32: inexistente, privado y bloqueado producen la
 *              misma pantalla 404, sin rutas ni trazas.
 */
import { describe, expect, it } from 'vitest';
import {
	clasificarError,
	TEXTO_NO_DISPONIBLE
} from '$lib/features/errores/clasificar';

describe('UI-32 recurso no disponible', () => {
	it('CA-UI-32-01: inexistente, privado y bloqueado dan la misma pantalla', () => {
		for (const s of [404, 401, 403, 410]) expect(clasificarError(s)).toBe('no-disponible');
	});
	it('CA-UI-32-01: titular y texto exactos de la card', () => {
		expect(TEXTO_NO_DISPONIBLE.titular).toBe('ESTE PAPELITO YA NO ESTÁ CLAVADO');
		expect(TEXTO_NO_DISPONIBLE.texto).toBe(
			'Puede que lo hayan borrado o que ya no puedas verlo.'
		);
	});
});
