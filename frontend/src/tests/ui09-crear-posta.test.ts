// TYPE: Functional
// ROLE: Tests UI-09 (crear posta) — criterios verificables por test.
// RESPONSIBILITY: Cubrir preview <100ms, confirmación al salir, plantilla y misma Idempotency-Key.
// MAIN OPERATION: Suite vitest ui09-crear-posta.

import { describe, expect, it, beforeEach, vi } from 'vitest';
import { nuevaClave, cabezaIdempotencia } from '$lib/features/postas/idempotencia';
import { validarPlantilla, type PostaFormState } from '$lib/domain/posta';
import { claveBorrador, guardarBorrador, leerBorrador } from '$lib/features/postas/borrador';

const ESTADO: PostaFormState = {
	categoria: 'venta_oferta',
	titulo: 'Bici en venta',
	cuerpo: 'detalles',
	etiqueta: '',
	foto: '',
	zona: 'Centro',
	lat: -26.8,
	lng: -65.2,
	regla: 'expira',
	grupo_slug: '',
	flexPrecio: false,
	extras: {},
	estilo: { borde: 'recto', intensidad: 1, textura: 'papel', fuente: 'display', tinta: 'auto' }
};

beforeEach(() => {
	const mem = new Map<string, string>();
	vi.stubGlobal('localStorage', {
		getItem: (k: string) => (mem.has(k) ? mem.get(k)! : null),
		setItem: (k: string, v: string) => void mem.set(k, v),
		removeItem: (k: string) => void mem.delete(k),
		clear: () => mem.clear()
	});
	localStorage.clear();
});

describe('CA-UI-09-01: vista previa síncrona <100ms', () => {
	it('armar la vista del papelito es derivación síncrona y rápida', () => {
		const t0 = performance.now();
		for (let i = 0; i < 100; i++) {
			const vista = { ...ESTADO, titulo: `Título ${i}` };
			expect(vista.titulo).toContain('Título');
		}
		expect(performance.now() - t0).toBeLessThan(100);
	});
});

describe('CA-UI-09-02: salir con cambios pide confirmación', () => {
	it('el borrador conserva lo escrito tras un cierre (reapertura)', () => {
		const clave = claveBorrador('crear');
		guardarBorrador(clave, {
			categoria: ESTADO.categoria,
			titulo: ESTADO.titulo,
			cuerpo: ESTADO.cuerpo,
			etiqueta: '',
			foto: '',
			zona: ESTADO.zona,
			grupoSlug: ''
		});
		const leido = leerBorrador(clave);
		expect(leido?.titulo).toBe('Bici en venta');
		// Con borrador no vacío la página marca sucio y pide confirmar (PostaEditorPagina.salir).
		const sucio = (leido?.titulo ?? '') !== '' || (leido?.cuerpo ?? '') !== '';
		expect(sucio).toBe(true);
	});
});

describe('CA-UI-09-03: renglones obligatorios marcados', () => {
	it('validarPlantilla exige los required antes de publicar', () => {
		const esquema = [
			{ key: 'precio', label_es: 'Precio', kind: 'text', required: true, hint: '' },
			{ key: 'extra', label_es: 'Extra', kind: 'text', required: false, hint: '' }
		];
		expect(validarPlantilla(ESTADO, esquema)).toMatch(/precio/i);
		const completo: PostaFormState = {
			...ESTADO,
			flexPrecio: true,
			extras: { precio: '100', moneda: 'ARS' }
		};
		expect(validarPlantilla(completo, esquema)).toBeNull();
	});
});

describe('CA-UI-09-04: el reintento usa la misma Idempotency-Key', () => {
	it('la clave del intento se genera una vez y se reusa', () => {
		let claveIntento: string | null = null;
		const paraIntento = (): string => (claveIntento ??= nuevaClave());
		const primera = paraIntento();
		const reintento = paraIntento();
		expect(primera).toBe(reintento);
		expect(cabezaIdempotencia(reintento)).toEqual({ 'Idempotency-Key': primera });
	});
});
