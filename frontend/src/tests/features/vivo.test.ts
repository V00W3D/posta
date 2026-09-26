// TYPE: Functional
// ROLE: Tests del parser de eventos del tablero en vivo.
// RESPONSIBILITY: Contrato de mensajes del WS sin red.
// DEFINES: casos nominales, límites y mal uso de parsearEventoTablero.

import { describe, expect, it } from 'vitest';
import { esEventoTablero, parsearEventoTablero, textoActividad, textoPresencia } from '$lib/features/postas/vivo';

describe('vivo: eventos del tablero', () => {
	it('acepta movida con coords', () => {
		expect(parsearEventoTablero('{"tipo":"movida","id":"a","x":120,"y":80}')).toEqual({
			tipo: 'movida',
			id: 'a',
			x: 120,
			y: 80
		});
	});

	it('acepta creada/resuelta/borrada sin coords', () => {
		for (const tipo of ['creada', 'resuelta', 'borrada']) {
			expect(parsearEventoTablero(`{"tipo":"${tipo}","id":"a"}`)).toMatchObject({ tipo, id: 'a' });
		}
	});

	it('rechaza ruido sin romper: JSON podrido, tipo raro, movida sin coords', () => {
		expect(parsearEventoTablero('{podrido')).toBeNull();
		expect(parsearEventoTablero('{"tipo":"bailar","id":"a"}')).toBeNull();
		expect(parsearEventoTablero('{"tipo":"movida","id":"a","x":1}')).toBeNull();
		expect(esEventoTablero(null)).toBe(false);
	});

	it('acepta actor opcional y muestra Alguien si falta', () => {
		expect(parsearEventoTablero('{"tipo":"movida","id":"a","x":1,"y":2,"actor":"beto"}')).toMatchObject({ actor: 'beto' });
		expect(parsearEventoTablero('{"tipo":"creada","id":"a"}')).toMatchObject({ tipo: 'creada' });
		expect(textoActividad({ tipo: 'movida', id: 'a', x: 1, y: 2, actor: 'Beto' }, 'Mochila')).toBe('Beto movió «Mochila»');
		expect(textoActividad({ tipo: 'creada', id: 'a', actor: null }, 'Bici')).toBe('Alguien publicó «Bici»');
	});

	it('acepta presencia sin id y frasea el conteo', () => {
		expect(parsearEventoTablero('{"tipo":"presencia","n":3}')).toEqual({ tipo: 'presencia', n: 3 });
		expect(textoPresencia(1)).toBe('solo vos');
		expect(textoPresencia(3)).toBe('3 vecinos mirando');
	});
});
