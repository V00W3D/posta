import { describe, it, expect } from 'vitest';
import { validateTitulo, validateCuerpo, validateCoords } from '$lib/utils/validation';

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
		expect(validateCuerpo('Detalle del cartel')).toBeNull();
	});

	it('retorna error para cuerpo muy largo', () => {
		expect(validateCuerpo('X'.repeat(2001))).toBe('El cuerpo no puede superar 2000 caracteres');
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
