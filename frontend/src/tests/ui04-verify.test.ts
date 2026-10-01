import { describe, expect, test } from 'vitest';
import { readFileSync } from 'node:fs';
import {
	repartirPegado,
	codigoCompleto,
	formatoTiempo,
	focoTrasBackspace
} from '$lib/features/auth/verify-codigo';
import { enmascararEmail } from '../routes/verify/verificacion';

const pagina = readFileSync(new URL('../routes/verify/+page.svelte', import.meta.url), 'utf8');

describe('UI-04 verify', () => {
	test('CA-UI-04-01: pegar 123456 llena las seis casillas y Backspace retrocede', () => {
		expect(repartirPegado('123456')).toEqual(['1', '2', '3', '4', '5', '6']);
		expect(codigoCompleto(repartirPegado('123456')!)).toBe(true);
		expect(focoTrasBackspace(3, ['1', '2', '3', '', '', ''])).toBe(2);
		expect(focoTrasBackspace(0, ['', '', '', '', '', ''])).toBe(-1);
		expect(focoTrasBackspace(2, ['1', '2', '3', '', '', ''])).toBe(-1);
		expect(pagina).toContain('focoTrasBackspace');
	});
	test('CA-UI-04-02: el email se muestra enmascarado', () => {
		expect(enmascararEmail('juan@correo.com')).toBe('j***@correo.com');
		expect(pagina).toContain('destinoMascara');
		expect(pagina).not.toContain('<strong>{destino}');
	});
	test('CA-UI-04-03: el 429 del reenvío se muestra como cuenta regresiva', () => {
		expect(formatoTiempo(60)).toBe('01:00');
		expect(pagina).toContain('429');
		expect(pagina).toContain('bloqueoEn');
		expect(pagina).toContain('Probá de nuevo en');
	});
});
