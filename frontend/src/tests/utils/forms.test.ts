import { describe, it, expect } from 'vitest';
import { comaALista } from '$lib/utils/forms';

describe('comaALista', () => {
	it('parte coma-separados y recorta', () => {
		expect(comaALista('Pérez, Gómez')).toEqual(['Pérez', 'Gómez']);
	});

	it('filtra vacíos', () => {
		expect(comaALista('a,, ,b')).toEqual(['a', 'b']);
	});

	it('retorna vacío para texto vacío', () => {
		expect(comaALista('')).toEqual([]);
	});
});
