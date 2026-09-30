import { describe, expect, test } from 'vitest';
import {
	AVISO_ENLACE_ENVIADO,
	MENSAJE_ENLACE_VENCIDO,
	MENSAJE_EXITO,
	esEnlaceVencido,
	esErrorDeToken,
	leerToken,
	urlSinToken
} from '../routes/account-recovery/recovery-ui';

describe('recovery-ui', () => {
	test('aviso idéntico siempre (sin oráculo)', () => {
		expect(AVISO_ENLACE_ENVIADO).toContain('Si ese email existe');
		expect(MENSAJE_ENLACE_VENCIDO).toBe('Este enlace ya no sirve.');
		expect(MENSAJE_EXITO).toBe('Contraseña cambiada. Ya podés ingresar.');
	});
	test('leerToken lee ?token= y recorta', () => {
		expect(leerToken('?token=abc123')).toBe('abc123');
		expect(leerToken('?token=%20abc%20')).toBe('abc');
		expect(leerToken('')).toBe('');
		expect(leerToken('?otro=1')).toBe('');
	});
	test('urlSinToken limpia el token y conserva el resto', () => {
		const limpia = urlSinToken('http://x.test/account-recovery/reset?token=abc&otro=1');
		expect(limpia).not.toContain('token=');
		expect(limpia).toContain('otro=1');
	});
	test('vencido sin token o con error de token', () => {
		expect(esEnlaceVencido('', false)).toBe(true);
		expect(esEnlaceVencido('abc', true)).toBe(true);
		expect(esEnlaceVencido('abc', false)).toBe(false);
	});
	test('esErrorDeToken distingue token de clave débil', () => {
		expect(esErrorDeToken(undefined)).toBe(true);
		expect(esErrorDeToken('token_invalido')).toBe(true);
		expect(esErrorDeToken('clave_debil')).toBe(false);
	});
});
