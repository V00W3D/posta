import { describe, it, expect } from 'vitest';
import { armarRegistro, describirErrorRegistro } from '$lib/features/auth/register';
import { ApiError } from '$lib/core/http';

const crudo = {
	username: '  juan_perez ',
	email: ' juan@posta.com ',
	password: 'Fuerte1!x',
	firstName: ' Juan ',
	middleNames: 'Carlos, Andrés',
	lastNames: 'Pérez, Gómez, ',
	phone: ' +54 381 1234567 ',
	sex: 'masculino',
	tipoCuenta: 'persona' as const,
	aceptaTerminos: true,
	mayor13: true
};

describe('armarRegistro', () => {
	it('recorta, omite vacíos y manda apellidos como arreglo sin vacíos', () => {
		expect(armarRegistro(crudo)).toEqual({
			username: 'juan_perez',
			email: 'juan@posta.com',
			password: 'Fuerte1!x',
			first_name: 'Juan',
			middle_names: ['Carlos', 'Andrés'],
			last_names: ['Pérez', 'Gómez'],
			phone: '+54 381 1234567',
			sex: 'masculino',
			tipo_cuenta: 'persona',
			acepta_terminos: true,
			mayor_13: true
		});
	});

	it('omite phone cuando viene vacío', () => {
		const r = armarRegistro({ ...crudo, phone: '   ' });
		expect(r).not.toHaveProperty('phone');
	});
});

describe('describirErrorRegistro', () => {
	it('409 por username va junto al campo', () => {
		const r = describirErrorRegistro(new ApiError('choca', 409, 'conflicto', undefined, 'username'));
		expect(r.campo).toBe('username');
		expect(r.mensaje).toMatch(/uso/i);
	});

	it('409 por email va junto al campo', () => {
		const r = describirErrorRegistro(new ApiError('choca', 409, 'conflicto', undefined, 'email'));
		expect(r.campo).toBe('email');
	});

	it('429 pide esperar e intentar de nuevo', () => {
		const r = describirErrorRegistro(new ApiError('límite', 429));
		expect(r.mensaje).toMatch(/esperá e intentá de nuevo/);
	});

	it('400 con field marca el campo', () => {
		const r = describirErrorRegistro(new ApiError('clave débil', 400, 'invalido', undefined, 'password'));
		expect(r.campo).toBe('password');
		expect(r.mensaje).toBe('clave débil');
	});
});
