import { describe, expect, test, vi } from 'vitest';
import {
	AVISO_ENLACE_ENVIADO,
	MENSAJE_ENLACE_VENCIDO,
	MENSAJE_EXITO,
	esEnlaceVencido,
	esErrorDeToken,
	leerToken,
	urlSinToken
} from '../routes/account-recovery/recovery-ui';
import { http } from '$lib/core/http';
import { recoveryApi } from '$lib/features/auth/api';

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
	test('CA-UI-06-01: urlSinToken limpia el token y conserva el resto', () => {
		const limpia = urlSinToken('http://x.test/account-recovery/reset?token=abc&otro=1');
		expect(limpia).not.toContain('token=');
		expect(limpia).toContain('otro=1');
	});
	test('CA-UI-06-02: vencido sin token o con error de token muestra «Este enlace ya no sirve.»', () => {
		expect(MENSAJE_ENLACE_VENCIDO).toBe('Este enlace ya no sirve.');
		expect(esEnlaceVencido('', false)).toBe(true);
		expect(esEnlaceVencido('abc', true)).toBe(true);
		expect(esEnlaceVencido('abc', false)).toBe(false);
	});
	test('esErrorDeToken distingue token de clave débil', () => {
		expect(esErrorDeToken(undefined)).toBe(true);
		expect(esErrorDeToken('token_invalido')).toBe(true);
		expect(esErrorDeToken('clave_debil')).toBe(false);
	});
	test('CA-UI-05-01: aviso idéntico exista o no el email (ruta canónica, 200 uniforme)', async () => {
		expect(AVISO_ENLACE_ENVIADO).toBe(
			'Si ese email existe, te mandamos un enlace. Puede tardar unos minutos.'
		);
		const espia = vi.spyOn(http, 'post').mockResolvedValue({ expires_in_secs: 3600 });
		try {
			await recoveryApi.pedir('existe@posta.com');
			await recoveryApi.pedir('no-existe@posta.com');
			expect(espia).toHaveBeenCalledTimes(2);
			for (const llamada of espia.mock.calls) {
				expect(llamada[0]).toBe('/account-recovery');
			}
			expect(espia.mock.calls[0][1]).toEqual({ email: 'existe@posta.com' });
			expect(espia.mock.calls[1][1]).toEqual({ email: 'no-existe@posta.com' });
		} finally {
			espia.mockRestore();
		}
	});
});
