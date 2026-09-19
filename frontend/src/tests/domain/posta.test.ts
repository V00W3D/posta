/**
 * Tests de `toPostaInput` y los límites del dominio cartelera.
 */
import { describe, expect, it } from 'vitest';

import {
	POSTA_LIMITS,
	REGLAS,
	toPostaInput,
	type PostaFormState
} from '$lib/domain/posta';

const BASE: PostaFormState = {
	categoria: 'propuesta',
	titulo: 'Bicicleta perdida',
	cuerpo: 'Detalle',
	etiqueta: 'urgente',
	zona: 'Centro',
	lat: -26.8,
	lng: -65.2,
	regla: 'expira'
};

describe('POSTA_LIMITS', () => {
	it('coinciden con el contrato del backend', () => {
		expect(POSTA_LIMITS.titulo).toEqual({ min: 3, max: 120 });
		expect(POSTA_LIMITS.cuerpo.max).toBe(2000);
	});

	it('REGLAS trae valor, label y hint juntos', () => {
		expect(REGLAS.map((r) => r.value)).toEqual(['consenso', 'claim', 'expira']);
		for (const r of REGLAS) {
			expect(r.label.length).toBeGreaterThan(0);
			expect(r.hint.length).toBeGreaterThan(0);
		}
	});
});

describe('toPostaInput', () => {
	it('mapea el form al payload (nombres de API)', () => {
		expect(toPostaInput(BASE)).toEqual({
			categoria: 'propuesta',
			titulo: 'Bicicleta perdida',
			regla_resolucion: 'expira',
			cuerpo: 'Detalle',
			tag: 'urgente',
			zone: 'Centro',
			lat: -26.8,
			lng: -65.2
		});
	});

	it('trimmea y omite vacíos', () => {
		const out = toPostaInput({ ...BASE, cuerpo: '   ', etiqueta: '', zona: '' });
		expect(out.cuerpo).toBeUndefined();
		expect(out.tag).toBeUndefined();
		expect(out.zone).toBeUndefined();
		expect(out.titulo).toBe('Bicicleta perdida');
	});

	it('solo manda lat/lng si van juntos', () => {
		expect(toPostaInput({ ...BASE, lng: null }).lng).toBeUndefined();
		expect(toPostaInput({ ...BASE, lat: null }).lat).toBeUndefined();
		expect(toPostaInput({ ...BASE, lat: null, lng: null }).lat).toBeUndefined();
	});
});
