import { describe, expect, it, beforeEach, vi } from 'vitest';
import {
	claveBorrador,
	guardarBorrador,
	leerBorrador,
	limpiarBorrador,
	haceCuanto
} from '$lib/features/postas/borrador';

const BASE = {
	categoria: 'venta_oferta',
	titulo: 'Bici',
	cuerpo: 'detalles',
	etiqueta: 'urgente',
	foto: 'https://x.test/f.png',
	zona: 'Centro',
	grupoSlug: ''
};

beforeEach(() => {
	// Entorno node sin localStorage: stub en memoria.
	const mem = new Map<string, string>();
	vi.stubGlobal('localStorage', {
		getItem: (k: string) => (mem.has(k) ? mem.get(k)! : null),
		setItem: (k: string, v: string) => void mem.set(k, v),
		removeItem: (k: string) => void mem.delete(k),
		clear: () => mem.clear()
	});
	localStorage.clear();
});

describe('claveBorrador', () => {
	it('separa el alta de cada edición', () => {
		expect(claveBorrador('crear')).toBe('posta-borrador-nueva');
		expect(claveBorrador('editar', 'abc')).toBe('posta-borrador-editar:abc');
	});
});

describe('borrador', () => {
	it('guarda y lee el snapshot', () => {
		const clave = claveBorrador('crear');
		guardarBorrador(clave, BASE);
		const leido = leerBorrador(clave);
		expect(leido).toMatchObject(BASE);
		expect(leido?.guardadoEn).toBeGreaterThan(0);
	});

	it('limpiar lo borra', () => {
		const clave = claveBorrador('crear');
		guardarBorrador(clave, BASE);
		limpiarBorrador(clave);
		expect(leerBorrador(clave)).toBeNull();
	});

	it('corrupto devuelve null y limpia', () => {
		const clave = claveBorrador('crear');
		localStorage.setItem(clave, '{no-json');
		expect(leerBorrador(clave)).toBeNull();
		expect(localStorage.getItem(clave)).toBeNull();
	});
});

describe('haceCuanto', () => {
	it('etiquetas de tiempo', () => {
		const ahora = 1_000_000;
		expect(haceCuanto(ahora, ahora)).toBe('ahora mismo');
		expect(haceCuanto(ahora - 30_000, ahora)).toBe('hace 30 s');
		expect(haceCuanto(ahora - 5 * 60_000, ahora)).toBe('hace 5 min');
		expect(haceCuanto(ahora - 3 * 3600_000, ahora)).toBe('hace 3 h');
	});
});
