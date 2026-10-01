/**
 * @module compartir.test
 * @description Tests del enlace compartible de postas (UI-38 sobre POST-22).
 */

import { describe, expect, test, vi } from 'vitest';
import { copiarAlPortapapeles, urlDeCompartir } from '$lib/features/postas/compartir';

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

	test('CA-UI-38-01: copiar pega el enlace de /compartir/postas/:id', async () => {
		const writeText = vi.fn(async () => {});
		vi.stubGlobal('navigator', { clipboard: { writeText } });
		const enlace = urlDeCompartir('abc-123', 'http://127.0.0.1:8081');
		expect(await copiarAlPortapapeles(enlace)).toBe(true);
		expect(writeText).toHaveBeenCalledWith('http://127.0.0.1:8081/compartir/postas/abc-123');
		vi.unstubAllGlobals();
	});
});
