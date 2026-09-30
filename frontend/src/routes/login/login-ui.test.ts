import { describe, expect, it } from 'vitest';
import {
	formatearCuentaRegresiva,
	formatearFechaSuspension,
	nombreDestino
} from './login-ui';

describe('nombreDestino', () => {
	it('nombra destinos conocidos', () => {
		expect(nombreDestino('/guardados')).toBe('Guardados');
		expect(nombreDestino('/mapa')).toBe('Mapa');
	});
	it('nombra perfiles y postas por patrón', () => {
		expect(nombreDestino('/user/maria')).toBe('el perfil de maria');
		expect(nombreDestino('/postas/abc')).toBe('la posta que pediste');
	});
	it('ignora rutas externas y nulos', () => {
		expect(nombreDestino(null)).toBeNull();
		expect(nombreDestino('https://otro.com/x')).toBeNull();
		expect(nombreDestino('//mal')).toBeNull();
	});
});

describe('formatearCuentaRegresiva', () => {
	it('240 segundos son 4:00', () => {
		expect(formatearCuentaRegresiva(240)).toBe('4:00');
	});
	it('corta y rellena con cero', () => {
		expect(formatearCuentaRegresiva(61.9)).toBe('1:01');
		expect(formatearCuentaRegresiva(-5)).toBe('0:00');
	});
});

describe('formatearFechaSuspension', () => {
	it('ISO → día y mes en español', () => {
		expect(formatearFechaSuspension('2026-10-12T00:00:00.000Z')).toBe('12 de octubre');
	});
	it('null o basura → null', () => {
		expect(formatearFechaSuspension(null)).toBeNull();
		expect(formatearFechaSuspension('no-fecha')).toBeNull();
	});
});
