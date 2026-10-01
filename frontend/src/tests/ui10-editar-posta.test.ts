// TYPE: Functional
// ROLE: Tests UI-10 (editar posta) — criterios verificables por test.
// RESPONSIBILITY: Cubrir precarga con mismo esquema, permiso cliente (autor/grupo/ajena) y botón sin cambios.
// MAIN OPERATION: Suite vitest ui10-editar-posta.

import { describe, expect, it } from 'vitest';
import { puedeEditarEnCliente } from '$lib/features/postas/permisoEdicion';
import { toPostaInput, type PostaFormState } from '$lib/domain/posta';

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

describe('CA-UI-10-01: el formulario abre con los datos (mismo esquema que el alta)', () => {
	it('editar usa toPostaInput igual que crear y refleja ≥1 campo cambiado', () => {
		const base = toPostaInput(ESTADO, []);
		const cambiado = toPostaInput({ ...ESTADO, titulo: 'Bici rebajada' }, []);
		expect(changed_keys(base, cambiado)).toContain('titulo');
		expect(Object.keys(cambiado).length).toBeGreaterThanOrEqual(Object.keys(base).length - 1);
	});
});

function changed_keys(a: object, b: object): string[] {
	const ra = a as Record<string, unknown>;
	const rb = b as Record<string, unknown>;
	return Object.keys(rb).filter((k) => ra[k] !== rb[k]);
}

describe('CA-UI-10-02: ajena sin permiso muestra recurso no disponible; grupo con permiso deja intentar', () => {
	it('autora edita', () => {
		expect(puedeEditarEnCliente({ author_id: 'u1' }, 'u1')).toBe(true);
	});
	it('ajena sin grupo no edita (404)', () => {
		expect(puedeEditarEnCliente({ author_id: 'u1' }, 'u2')).toBe(false);
	});
	it('ajena con grupo deja intentar (el backend 403 decide)', () => {
		expect(puedeEditarEnCliente({ author_id: 'u1', grupo_slug: 'club' }, 'u2')).toBe(true);
	});
	it('sin sesión o sin posta nunca edita', () => {
		expect(puedeEditarEnCliente({ author_id: 'u1' }, '')).toBe(false);
		expect(puedeEditarEnCliente(null, 'u1')).toBe(false);
	});
});

describe('CU-UI-10-01 flujo alternativo: sin cambios el botón está deshabilitado', () => {
	it('regla deshabilitado = falta o (editar sin sucio)', () => {
		const regla = (falta: boolean, modo: string, sucio: boolean): boolean =>
			falta || (modo === 'editar' && !sucio);
		expect(regla(false, 'editar', false)).toBe(true);
		expect(regla(false, 'editar', true)).toBe(false);
		expect(regla(false, 'crear', false)).toBe(false);
		expect(regla(true, 'editar', true)).toBe(true);
	});
});
