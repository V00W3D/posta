import { describe, expect, it } from 'vitest';
import { BIO_LINEAS, etiquetaPestana, recortarBio } from './perfilUi';

describe('perfilUi (UI-10)', () => {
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
});
