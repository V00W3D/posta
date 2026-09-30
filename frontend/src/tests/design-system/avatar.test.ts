/**
 * Tests de `avatar-color`: 8 tintas, estable por username, iniciales.
 */
import { describe, expect, it } from 'vitest';

import { AVATAR_TINTAS, colorDeAvatar, inicialesDe } from '$lib/design-system/avatar-color';

describe('colorDeAvatar', () => {
	it('usa solo las 8 tintas de la paleta', () => {
		expect(AVATAR_TINTAS).toHaveLength(8);
		for (const u of ['ana', 'beto', 'camila_99', '@dale', '']) {
			expect(AVATAR_TINTAS).toContain(colorDeAvatar(u));
		}
	});

	it('es estable para el mismo username', () => {
		expect(colorDeAvatar('ana')).toBe(colorDeAvatar('ana'));
	});

	it('vacío no rompe', () => {
		expect(colorDeAvatar('')).toBe(AVATAR_TINTAS[0]);
	});
});

describe('inicialesDe', () => {
	it('dos partes → dos letras en mayúsculas', () => {
		expect(inicialesDe('ana garcia')).toBe('AG');
	});

	it('username simple → dos primeras', () => {
		expect(inicialesDe('beto')).toBe('BE');
	});

	it('ignora @ inicial y vacíos', () => {
		expect(inicialesDe('@cami')).toBe('CA');
		expect(inicialesDe('')).toBe('?');
	});
});
