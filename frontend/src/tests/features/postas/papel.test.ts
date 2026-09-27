/**
 * @module papel.test
 * @description Regresión de contraste AA del papelito: las 6 tintas (+auto
 *              por textura) eligen tinta de texto con contraste ≥4.5.
 */
import { describe, expect, it } from 'vitest';
import {
	TINTA_BASE,
	contraste,
	rotacionPapel,
	tintaAuto,
	tintaTextoFondo,
	papelDeCategoria,
	conCinta,
	avatarColor,
	adornoPapel,
	anchoPapelDe,
	TAMANO_POR_CATEGORIA
} from '$lib/features/postas/papel';

describe('tinta de texto sobre pastel', () => {
	for (const [clave, base] of Object.entries(TINTA_BASE)) {
		it(`${clave} (${base}) alcanza AA con la tinta elegida`, () => {
			const ink = tintaTextoFondo(base);
			expect(contraste(base, ink)).toBeGreaterThanOrEqual(4.5);
		});
	}
	it('auto resuelve por textura y alcanza AA en las 3 texturas', () => {
		for (const textura of ['kraft', 'cuadriculado', 'liso']) {
			const base = TINTA_BASE[tintaAuto(textura)]!;
			expect(contraste(base, tintaTextoFondo(base))).toBeGreaterThanOrEqual(4.5);
		}
	});
	it('un fondo oscuro futuro cae a la tinta clara con AA', () => {
		const ink = tintaTextoFondo('#2a2118');
		expect(contraste('#2a2118', ink)).toBeGreaterThanOrEqual(4.5);
	});
});

describe('rotación del papelito', () => {
	it('está acotada a ±2° y es determinista por id', () => {
		for (const id of ['a', 'posta-1', 'xyz-999']) {
			const r = rotacionPapel(id);
			expect(r).toBeGreaterThanOrEqual(-2);
			expect(r).toBeLessThanOrEqual(2);
			expect(rotacionPapel(id)).toBe(r);
		}
	});
	it('varía entre ids distintos', () => {
		const giros = new Set(['1', '2', '3', '4', '5', '6', '7', '8'].map(rotacionPapel));
		expect(giros.size).toBeGreaterThan(1);
	});
});

describe('papel por categoría', () => {
	it('ventas amarillo, perdidos celeste, alerta rojo suave', () => {
		expect(papelDeCategoria('venta_oferta').tinta).toBe('#f7e8a8');
		expect(papelDeCategoria('perdidos').tinta).toBe('#d8ecfa');
		expect(papelDeCategoria('alerta').tinta).toBe('#f3d3cb');
	});
	it('desconocida cae a marfil y el papel alcanza AA', () => {
		const p = papelDeCategoria('invento');
		expect(p.tinta).toBe(TINTA_BASE['marfil']);
		expect(contraste(p.tinta, tintaTextoFondo(p.tinta))).toBeGreaterThanOrEqual(4.5);
	});
	it('cinta determinista por id y avatar determinista por usuario', () => {
		expect(conCinta('a')).toBe(conCinta('a'));
		expect(avatarColor('Vero')).toBe(avatarColor('vero'));
		expect(avatarColor('')).toMatch(/^#/);
	});
	it('adorno determinista por id y con las 4 variantes en varios ids', () => {
		expect(adornoPapel('a')).toBe(adornoPapel('a'));
		const vistos = new Set(Array.from({ length: 40 }, (_, i) => adornoPapel(`posta-${i}`)));
		expect(vistos.size).toBeGreaterThan(1);
		for (const v of vistos) expect(['clip', 'doble', 'cafe', 'nada']).toContain(v);
	});
});

describe('ancho por categoría', () => {
	it('alerta/perdidos grandes (+40), servicios/avisos chicos (-40), resto 320', () => {
		expect(TAMANO_POR_CATEGORIA.base).toBe(320);
		expect(anchoPapelDe('alerta')).toBe(360);
		expect(anchoPapelDe('perdidos')).toBe(360);
		expect(anchoPapelDe('servicios')).toBe(280);
		expect(anchoPapelDe('avisos')).toBe(280);
		expect(anchoPapelDe('ventas')).toBe(320);
		expect(anchoPapelDe('invento')).toBe(320);
	});
});
