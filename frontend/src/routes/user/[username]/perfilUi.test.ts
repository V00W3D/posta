import { describe, expect, it } from 'vitest';
import { BIO_LINEAS, esPerfilPropio, etiquetaPestana, formatearAlta, recortarBio } from './perfilUi';

describe('perfilUi (UI-12)', () => {
	it('bio vacía no se recorta', () => {
		expect(recortarBio(null)).toEqual({ visible: null, recortada: false });
		expect(recortarBio('   ')).toEqual({ visible: null, recortada: false });
	});

	it('bio corta se muestra entera', () => {
		expect(recortarBio('Hola\nmundo')).toEqual({ visible: 'Hola\nmundo', recortada: false });
	});

	it('bio larga se recorta a 3 líneas', () => {
		const bio = 'l1\nl2\nl3\nl4\nl5';
		const r = recortarBio(bio);
		expect(r.recortada).toBe(true);
		expect(r.visible?.split('\n')).toHaveLength(BIO_LINEAS);
		expect(r.visible).not.toContain('l4');
	});

	it('etiquetas de pestañas en rioplatense', () => {
		expect(etiquetaPestana('postas')).toBe('Postas');
		expect(etiquetaPestana('sobre-mi')).toBe('Sobre mí');
	});

	it('CA-UI-12-02: el alta se formatea como "mes de año" o se oculta', () => {
		expect(formatearAlta('2026-10-05T00:00:00.000Z')).toBe('octubre de 2026');
		expect(formatearAlta(null)).toBeNull();
		expect(formatearAlta('no-fecha')).toBeNull();
	});

	it('CA-UI-12-03: solo el propio perfil muestra Editar y ocultos', () => {
		expect(esPerfilPropio('Ana', 'ana', true)).toBe(true);
		expect(esPerfilPropio('Ana', 'ANA', true)).toBe(true);
		expect(esPerfilPropio('Ana', 'bea', true)).toBe(false);
		expect(esPerfilPropio('Ana', 'ana', false)).toBe(false);
		expect(esPerfilPropio(null, 'ana', true)).toBe(false);
	});
});
