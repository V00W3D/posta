import { describe, expect, it } from 'vitest';
import { enmascararEmail, enmascararTelefono, intentosDe } from './verificacion';

describe('enmascararEmail', () => {
	it('nunca muestra el email completo', () => {
		const m = enmascararEmail('juan@correo.com');
		expect(m).not.toContain('juan');
		expect(m).toBe('j***@correo.com');
	});
	it('sin arroba devuelve máscara total', () => {
		expect(enmascararEmail('basura')).toBe('***@***');
	});
});

describe('enmascararTelefono', () => {
	it('solo deja los últimos 2 dígitos', () => {
		expect(enmascararTelefono('+5493811234567')).toBe('***67');
	});
});

describe('intentosDe', () => {
	it('lee los intentos restantes', () => {
		expect(intentosDe('Te quedan 3 intentos.')).toBe(3);
		expect(intentosDe('otro error')).toBeNull();
	});
});
