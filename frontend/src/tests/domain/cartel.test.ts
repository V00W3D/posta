/**
 * Tests de `toCartelInput` y los límites del dominio cartelera.
 */
import { describe, expect, it } from 'vitest';

import {
	CARTEL_LIMITS,
	REGLAS,
	toCartelInput,
	type CartelFormState
} from '$lib/domain/cartel';

const BASE: CartelFormState = {
	category: 'propuesta',
	title: 'Bicicleta perdida',
	body: 'Detalle',
	tag: 'urgente',
	zone: 'Centro',
	lat: -26.8,
	lng: -65.2,
	resolutionRule: 'expira'
};

describe('CARTEL_LIMITS', () => {
	it('coinciden con el contrato del backend', () => {
		expect(CARTEL_LIMITS.titulo).toEqual({ min: 3, max: 120 });
		expect(CARTEL_LIMITS.cuerpo.max).toBe(2000);
	});

	it('REGLAS trae valor, label y hint juntos', () => {
		expect(REGLAS.map((r) => r.value)).toEqual(['consenso', 'claim', 'expira']);
		for (const r of REGLAS) {
			expect(r.label.length).toBeGreaterThan(0);
			expect(r.hint.length).toBeGreaterThan(0);
		}
	});
});

describe('toCartelInput', () => {
	it('mapea el form al payload (español de API)', () => {
		expect(toCartelInput(BASE)).toEqual({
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
		const out = toCartelInput({ ...BASE, body: '   ', tag: '', zone: '' });
		expect(out.cuerpo).toBeUndefined();
		expect(out.tag).toBeUndefined();
		expect(out.zone).toBeUndefined();
		expect(out.titulo).toBe('Bicicleta perdida');
	});

	it('solo manda lat/lng si van juntos', () => {
		expect(toCartelInput({ ...BASE, lng: null }).lng).toBeUndefined();
		expect(toCartelInput({ ...BASE, lat: null }).lat).toBeUndefined();
		expect(toCartelInput({ ...BASE, lat: null, lng: null }).lat).toBeUndefined();
	});
});
