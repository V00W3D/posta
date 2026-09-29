/**
 * @module compartir.test
 * @description Tests del enlace compartible de postas (POST-10).
 */

import { describe, expect, test } from 'vitest';
import { urlDeCompartir } from '$lib/features/postas/compartir';

describe('urlDeCompartir', () => {
	test('arma el enlace contra la tarjeta OG del backend', () => {
		expect(urlDeCompartir('abc-123', 'http://127.0.0.1:8081')).toBe(
			'http://127.0.0.1:8081/compartir/postas/abc-123'
		);
	});

	test('tolera la base con barra final', () => {
		expect(urlDeCompartir('abc-123', 'http://127.0.0.1:8081/')).toBe(
			'http://127.0.0.1:8081/compartir/postas/abc-123'
		);
	});
});
