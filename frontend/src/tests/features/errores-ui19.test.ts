/**
 * @module errores-ui19
 * @description Tests de UI-19: una sola pantalla para 404/privado/borrado,
 *              500/503 sin trazas y request_id solo en micro.
 */
import { describe, expect, it } from 'vitest';
import {
	clasificarError,
	extraerRequestId,
	TEXTO_NO_DISPONIBLE,
	TEXTO_SERVIDOR
} from '$lib/features/errores/clasificar';

describe('UI-19 errores únicos', () => {
	it('inexistente, privado, borrado y bloqueado son idénticos', () => {
		for (const s of [404, 401, 403, 410]) expect(clasificarError(s)).toBe('no-disponible');
	});
	it('500/503 van a la pantalla de servidor', () => {
		expect(clasificarError(500)).toBe('servidor');
		expect(clasificarError(503)).toBe('servidor');
	});
	it('textos exactos del task', () => {
		expect(TEXTO_NO_DISPONIBLE.titular).toBe('ESTE PAPELITO YA NO ESTÁ CLAVADO');
		expect(TEXTO_NO_DISPONIBLE.texto).toContain('borrado');
		expect(TEXTO_SERVIDOR.titular).toBe('ALGO SE ROMPIÓ DE NUESTRO LADO');
	});
	it('request_id se extrae sin trazas ni rutas', () => {
		expect(extraerRequestId('falló req_8f3aZZ todo')).toBe('req_8f3aZZ');
		expect(extraerRequestId('Error 500 en /api/tabla')).toBeNull();
		expect(extraerRequestId(null)).toBeNull();
	});
});
