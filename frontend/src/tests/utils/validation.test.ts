import { describe, it, expect } from 'vitest';
import {
	validateBio,
	validateFoto,
	validateTitulo,
	validateCuerpo,
	validateCoords,
	validateUsername,
	validateEmail,
	validatePassword,
	validatePhone,
	passwordChecks
} from '$lib/utils/validation';

describe('validateTitulo', () => {
	it('retorna null para título válido', () => {
		expect(validateTitulo('Bicicleta perdida')).toBeNull();
	});

	it('retorna error para título vacío', () => {
		expect(validateTitulo('')).toBe('El título es obligatorio');
	});

	it('retorna error para título muy corto', () => {
		expect(validateTitulo('Bi')).toBe('El título debe tener al menos 3 caracteres');
	});

	it('retorna error para título muy largo', () => {
		expect(validateTitulo('A'.repeat(121))).toBe('El título no puede superar 120 caracteres');
	});

	it('hace trim antes de validar', () => {
		expect(validateTitulo('   Bici   ')).toBeNull();
	});
});

describe('validateCuerpo', () => {
	it('retorna null para cuerpo undefined', () => {
		expect(validateCuerpo(undefined)).toBeNull();
	});

	it('retorna null para cuerpo válido', () => {
		expect(validateCuerpo('Detalle del posta')).toBeNull();
	});

	it('retorna error para cuerpo muy largo', () => {
		expect(validateCuerpo('X'.repeat(2001))).toBe('El cuerpo no puede superar 2000 caracteres');
	});

	it('mide con trim: espacios solos no cuentan como contenido', () => {
		expect(validateCuerpo(' '.repeat(2001))).toBeNull();
		expect(validateCuerpo('  ' + 'X'.repeat(2001) + '  ')).toBe(
			'El cuerpo no puede superar 2000 caracteres'
		);
	});
});

describe('validateCoords', () => {
	it('retorna null para ambas null', () => {
		expect(validateCoords(null, null)).toBeNull();
	});

	it('retorna error si solo una es null', () => {
		expect(validateCoords(-26.8, null)).toBe('Latitud y longitud deben ir juntas');
	});

	it('retorna error para latitud fuera de rango', () => {
		expect(validateCoords(-91, -65)).toBe('Latitud fuera de rango (-90 a 90)');
	});

	it('retorna error para longitud fuera de rango', () => {
		expect(validateCoords(-26.8, -181)).toBe('Longitud fuera de rango (-180 a 180)');
	});

	it('retorna null para coordenadas válidas', () => {
		expect(validateCoords(-26.8308, -65.2053)).toBeNull();
	});
});

describe('validateUsername', () => {
	it('retorna null para usuario válido', () => {
		expect(validateUsername('juanvecino')).toBeNull();
	});

	it('exige obligatoriedad (mismo mensaje que la API)', () => {
		expect(validateUsername('   ')).toBe('el usuario mide 3 a 30 caracteres');
	});

	it('rechaza corto y largo', () => {
		expect(validateUsername('ab')).toBe('el usuario mide 3 a 30 caracteres');
		expect(validateUsername('a'.repeat(31))).toBe('el usuario mide 3 a 30 caracteres');
	});
});

describe('validateEmail', () => {
	it('retorna null para email válido', () => {
		expect(validateEmail('juan@barrio.com')).toBeNull();
	});

	it('exige obligatoriedad (mismo mensaje que la API)', () => {
		expect(validateEmail('')).toBe('dirección inválida');
	});

	it('rechaza formato inválido', () => {
		expect(validateEmail('juan@barrio')).toBe('dirección inválida');
	});
});

describe('validatePassword', () => {
	it('retorna null para contraseña fuerte', () => {
		expect(validatePassword('Fuerte1!x')).toBeNull();
	});

	it('exige obligatoriedad (mismo mensaje que la API)', () => {
		expect(validatePassword('')).toBe(
			'la clave pide 8 caracteres con mayúscula, minúscula, dígito y especial'
		);
	});

	it('rechaza cada regla faltante', () => {
		expect(validatePassword('Ab1!')).toBe('la clave pide 8 caracteres con mayúscula, minúscula, dígito y especial');
		expect(validatePassword('fuerte1!x')).toBe(
			'la clave pide 8 caracteres con mayúscula, minúscula, dígito y especial'
		);
		expect(validatePassword('FUERTE1!X')).toBe(
			'la clave pide 8 caracteres con mayúscula, minúscula, dígito y especial'
		);
		expect(validatePassword('Fuertexx!y')).toBe(
			'la clave pide 8 caracteres con mayúscula, minúscula, dígito y especial'
		);
		expect(validatePassword('Fuerte12xx')).toBe(
			'la clave pide 8 caracteres con mayúscula, minúscula, dígito y especial'
		);
	});
});

describe('validatePhone', () => {
	it('acepta vacío (opcional)', () => {
		expect(validatePhone('')).toBeNull();
		expect(validatePhone('   ')).toBeNull();
	});

	it('acepta teléfono válido', () => {
		expect(validatePhone('+54 381 1234567')).toBeNull();
	});

	it('rechaza caracteres y longitudes inválidas (mismo mensaje que la API)', () => {
		expect(validatePhone('abc1234')).toBe(
			'el teléfono pide 7 a 20 caracteres con dígitos, +, espacios, guiones o paréntesis'
		);
		expect(validatePhone('123456')).toBe(
			'el teléfono pide 7 a 20 caracteres con dígitos, +, espacios, guiones o paréntesis'
		);
	});

	it('sigue la regla del backend: sin conteo mínimo de dígitos', () => {
		expect(validatePhone('+++++++')).toBeNull();
		expect(validatePhone('(  ) --+')).toBeNull();
	});
});

describe('validateBio', () => {
	it('acepta vacía (borra) y hasta 160', () => {
		expect(validateBio(undefined)).toBeNull();
		expect(validateBio('   ')).toBeNull();
		expect(validateBio('Vendo guiso')).toBeNull();
		expect(validateBio('x'.repeat(160))).toBeNull();
	});

	it('rechaza más de 160 (mismo mensaje que la API)', () => {
		expect(validateBio('x'.repeat(161))).toBe('como mucho 160 caracteres');
	});
});

describe('validateFoto', () => {
	it('acepta vacía (borra) y http/https', () => {
		expect(validateFoto(undefined)).toBeNull();
		expect(validateFoto('   ')).toBeNull();
		expect(validateFoto('https://ejemplo.com/yo.jpg')).toBeNull();
	});

	it('rechaza esquemas peligrosos y relativas (mismo mensaje que la API)', () => {
		expect(validateFoto('javascript:alert(1)')).toBe('tiene que ser una URL http/https');
		expect(validateFoto('/fotos/a.jpg')).toBe('tiene que ser una URL http/https');
		expect(validateFoto('x'.repeat(501))).toBe('como mucho 500 caracteres');
	});
});

describe('passwordChecks', () => {
	it('puntúa 5 con todas las reglas y etiqueta Muy fuerte', () => {
		const c = passwordChecks('Fuerte1!x');
		expect(c).toMatchObject({
			len: true,
			may: true,
			min: true,
			dig: true,
			esp: true,
			score: 5,
			etiqueta: 'Muy fuerte',
			color: 'bg-success-deep'
		});
	});

	it('sin 8 caracteres no hay veredicto', () => {
		const c = passwordChecks('Ab1!');
		expect(c.score).toBe(4);
		expect(c.etiqueta).toBe('');
	});

	it('etiquetas intermedias por puntaje', () => {
		expect(passwordChecks('abcdefgh').etiqueta).toBe('Débil');
		expect(passwordChecks('ABCDEFGH').etiqueta).toBe('Débil');
		expect(passwordChecks('abcdEFGH').etiqueta).toBe('Decente');
		expect(passwordChecks('abcdEF12').etiqueta).toBe('Fuerte');
		expect(passwordChecks('abcdEFG1').etiqueta).toBe('Fuerte');
		expect(passwordChecks('abcDEF1!').etiqueta).toBe('Muy fuerte');
	});
});
