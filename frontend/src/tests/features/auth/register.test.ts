import { describe, it, expect } from 'vitest';
import {
	armarRegistro,
	describirErrorRegistro,
	fuerzaRegistro,
	sugerirUsuario
} from '$lib/features/auth/register';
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
	it('409 por username va junto al campo con mensaje de ocupado', () => {
		const r = describirErrorRegistro(new ApiError('choca', 409, 'conflicto', undefined, 'username'));
		expect(r.campo).toBe('username');
		expect(r.mensaje).toMatch(/ocupado/);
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

describe('sugerirUsuario', () => {
	it('agrega _2 a la base (caso del spec: maria → maria_2)', () => {
		expect(sugerirUsuario('maria')).toBe('maria_2');
	});

	it('sanea @, mayúsculas y espacios antes de sugerir', () => {
		expect(sugerirUsuario(' @Maria Perez ')).toBe('maria_perez_2');
	});

	it('incrementa el sufijo si ya termina en número', () => {
		expect(sugerirUsuario('maria_2')).toBe('maria_3');
	});

	it('con base vacía sugiere a partir de usuario', () => {
		expect(sugerirUsuario('   ')).toBe('usuario_2');
	});
});

describe('fuerzaRegistro', () => {
	it('sin 8 caracteres no hay veredicto (nivel 0)', () => {
		expect(fuerzaRegistro('Ab1!')).toEqual({ nivel: 0, etiqueta: '' });
	});

	it('mapea los 4 tramos: Débil / Aceptable / Buena / Muy buena', () => {
		expect(fuerzaRegistro('abcdefgh')).toEqual({ nivel: 1, etiqueta: 'Débil' });
		expect(fuerzaRegistro('abcdefgH')).toEqual({ nivel: 2, etiqueta: 'Aceptable' });
		expect(fuerzaRegistro('abcdefH1')).toEqual({ nivel: 3, etiqueta: 'Buena' });
		expect(fuerzaRegistro('abcdefH1!')).toEqual({ nivel: 4, etiqueta: 'Muy buena' });
	});

	it('informa sin bloquear: una clave fuerte igual puede fallar el esquema', () => {
		expect(fuerzaRegistro('abcdefH1!').nivel).toBe(4);
	});
});
