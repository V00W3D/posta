import { describe, expect, test } from 'vitest';
import { repartirPegado, codigoCompleto, formatoTiempo } from '$lib/features/auth/verify-codigo';

describe('verify-codigo', () => {
	test('pegar 6 dígitos completa las celdas', () => {
		expect(repartirPegado('123456')).toEqual(['1', '2', '3', '4', '5', '6']);
		expect(repartirPegado(' 12-34-56 ')).toEqual(['1', '2', '3', '4', '5', '6']);
		expect(repartirPegado('123')).toBeNull();
	});
	test('código completo solo con 6 dígitos', () => {
		expect(codigoCompleto(['1', '2', '3', '4', '5', '6'])).toBe(true);
		expect(codigoCompleto(['1', '', '3', '4', '5', '6'])).toBe(false);
	});
	test('countdown y cooldown cuentan bien', () => {
		expect(formatoTiempo(900)).toBe('15:00');
		expect(formatoTiempo(61)).toBe('01:01');
		expect(formatoTiempo(0)).toBe('00:00');
	});
});
