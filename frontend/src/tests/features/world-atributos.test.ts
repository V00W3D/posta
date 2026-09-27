/**
 * @module atributos
 * @description Reglas puras de atributos: validación, normalización y match.
 */
import { describe, expect, it } from 'vitest';
import { coincideAtributo, normalizarClave, validarSetAtributos } from '$lib/features/world/atributos';

describe('atributos', () => {
	it('normaliza la clave a minúsculas con trim', () => {
		expect(normalizarClave('  Guiso ')).toBe('guiso');
	});
	it('rechaza set con más de 20', () => {
		const items = Array.from({ length: 21 }, (_, i) => ({ clave: `k${i}`, valor: 'v', visible: true }));
		expect(validarSetAtributos(items)).toContain('20');
	});
	it('rechaza clave repetida tras normalizar', () => {
		expect(
			validarSetAtributos([
				{ clave: 'Guiso', valor: 'a', visible: true },
				{ clave: 'guiso', valor: 'b', visible: true }
			])
		).toContain('repetida');
	});
	it('rechaza valor vacío y acepta set válido', () => {
		expect(validarSetAtributos([{ clave: 'k', valor: '  ', visible: true }])).not.toBeNull();
		expect(validarSetAtributos([{ clave: 'k', valor: 'v', visible: false }])).toBeNull();
	});
	it('matchea el par exacto', () => {
		expect(coincideAtributo([{ clave: 'guiso', valor: 'lentejas' }], 'guiso', 'lentejas')).toBe(true);
		expect(coincideAtributo([{ clave: 'guiso', valor: 'lentejas' }], 'guiso', 'locro')).toBe(false);
	});
});
