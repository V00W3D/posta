/**
 * Tests de `toPostaInput` y los límites del dominio cartelera.
 */
import { describe, expect, it } from 'vitest';

import {
	POSTA_LIMITS,
	REGLAS,
	armarItems,
	toPostaInput,
	validarPlantilla,
	ESTILO_DEFAULT,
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
	regla: 'expira',
	extras: {},
	estilo: { ...ESTILO_DEFAULT }
};

describe('POSTA_LIMITS', () => {
	it('coinciden con el contrato del backend', () => {
		expect(POSTA_LIMITS.titulo).toEqual({ min: 3, max: 120 });
		expect(POSTA_LIMITS.cuerpo.max).toBe(2000);
	});

	it('REGLAS trae valor, label y hint juntos', () => {
		expect(REGLAS.map((r) => r.value)).toEqual(['consenso', 'claim', 'expira', 'fija']);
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
			lng: -65.2,
			estilo: { ...ESTILO_DEFAULT }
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

	it('arma items[] desde la plantilla (lugar completo)', () => {
		const esquema = [
			{ kind: 'attribute', key: 'rubro', label_es: 'Rubro', required: true, hint: null },
			{ kind: 'location', key: 'direccion', label_es: 'Dirección', required: true, hint: null },
			{ kind: 'attribute', key: 'contacto', label_es: 'Contacto', required: true, hint: null },
			{ kind: 'attribute', key: 'horario', label_es: 'Horario', required: false, hint: null }
		];
		const s: PostaFormState = {
			...BASE,
			categoria: 'lugares',
			extras: { rubro: 'Bar', contacto: '3815555555', horario: '' }
		};
		expect(validarPlantilla(s, esquema)).toBeNull();
		const out = toPostaInput(s, esquema);
		expect(out.items).toHaveLength(3);
		expect(out.items?.[0]).toEqual({
			kind: 'attribute',
			label: 'Rubro',
			data: { key: 'rubro', value: 'Bar' }
		});
		expect(out.items?.[1].kind).toBe('location');
	});

	it('exige los requeridos con el mensaje del backend', () => {
		const esquema = [
			{ kind: 'attribute', key: 'precio', label_es: 'Precio', required: true, hint: null }
		];
		const s: PostaFormState = { ...BASE, categoria: 'venta_oferta', extras: {} };
		expect(validarPlantilla(s, esquema)).toBe('falta item attribute (precio)');
		expect(armarItems(s, esquema)).toEqual([]);
	});
});

describe('validarVenta', () => {
	it('no pide nada fuera de venta', async () => {
		const { validarVenta } = await import('$lib/domain/posta');
		expect(validarVenta({ ...BASE, categoria: 'propuesta' })).toBeNull();
	});

	it('venta exige foto, zona o punto, precio y moneda', async () => {
		const { validarVenta } = await import('$lib/domain/posta');
		const v: PostaFormState = {
			...BASE,
			categoria: 'venta_oferta',
			foto: '',
			zona: '',
			lat: null,
			lng: null,
			extras: {}
		};
		expect(validarVenta(v)).toBe('La venta pide foto: pegá la URL de la imagen');
		expect(validarVenta({ ...v, foto: 'https://ejemplo.com/foto.jpg' })).toBe(
			'La venta pide zona escrita o punto en el mapa'
		);
		const conZona: PostaFormState = {
			...v,
			foto: 'https://ejemplo.com/foto.jpg',
			zona: 'Centro',
			extras: {}
		};
		expect(validarVenta(conZona)).toBe('La venta pide precio: escribí cuánto pedís');
		expect(validarVenta({ ...conZona, extras: { precio: '15000' } })).toBe(
			'La venta pide moneda: elegí una del listado'
		);
		expect(
			validarVenta({ ...conZona, extras: { precio: '15000', moneda: 'ARS' } })
		).toBeNull();
		expect(
			validarVenta({
				...v,
				foto: 'https://ejemplo.com/foto.jpg',
				lat: -26.8,
				lng: -65.2,
				extras: { precio: '15000', moneda: 'USD' }
			})
		).toBeNull();
	});
});
