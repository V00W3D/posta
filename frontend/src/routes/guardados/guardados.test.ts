// TYPE: Functional
// ROLE: Tests de la lógica de /guardados (UI-14).
// RESPONSIBILITY: Cubrir filtro por categoría, orden y vencen-pronto sin DOM.
// MAIN OPERATION: Suite vitest de guardados.ts.

import { describe, expect, it } from 'vitest';
import { filtrarGuardados, ordenarGuardados, vencenPronto } from './guardados';
import type { Posta } from '$lib/domain/posta';

function posta(parcial: Partial<Posta> & { id: string }): Posta {
	return {
		author_id: 'u1',
		author_username: 'veci',
		categoria: 'venta_oferta',
		titulo: 't',
		cuerpo: 'c',
		tag: null,
		foto: null,
		lat: null,
		lng: null,
		zone: null,
		regla_resolucion: 'expira',
		resolved: false,
		created_at: '2026-09-01T00:00:00Z',
		updated_at: '2026-09-01T00:00:00Z',
		editada: false,
		expires_at: null,
		items: [],
		estilo: { borde: 'recto', intensidad: 1, textura: 'papel', fuente: 'texto', tinta: 'auto' },
		...parcial
	};
}

describe('filtrarGuardados', () => {
	it('todas no filtra y devuelve copia', () => {
		const lista = [posta({ id: 'a' }), posta({ id: 'b', categoria: 'eventos' })];
		const r = filtrarGuardados(lista, 'todas');
		expect(r).toHaveLength(2);
		expect(r).not.toBe(lista);
	});
	it('filtra por slug de categoría', () => {
		const lista = [posta({ id: 'a' }), posta({ id: 'b', categoria: 'eventos' })];
		expect(filtrarGuardados(lista, 'eventos').map((p) => p.id)).toEqual(['b']);
	});
});

describe('ordenarGuardados', () => {
	it('recientes conserva el orden de llegada', () => {
		const lista = [posta({ id: 'a' }), posta({ id: 'b' })];
		expect(ordenarGuardados(lista, 'recientes').map((p) => p.id)).toEqual(['a', 'b']);
	});
	it('vencen-pronto sube las que vencen, por expiración ascendente', () => {
		const lejos = posta({ id: 'lejos', expires_at: new Date(Date.now() + 10 * 864e5).toISOString() });
		const pronto2 = posta({ id: 'p2', expires_at: new Date(Date.now() + 2 * 864e5).toISOString() });
		const pronto1 = posta({ id: 'p1', expires_at: new Date(Date.now() + 1 * 864e5).toISOString() });
		const sinVencer = posta({ id: 'fija' });
		const r = ordenarGuardados([lejos, sinVencer, pronto2, pronto1], 'vencen-pronto');
		expect(r.map((p) => p.id)).toEqual(['p1', 'p2', 'lejos', 'fija']);
	});
});

describe('vencenPronto', () => {
	it('recorta solo las que vencen dentro de 3 días', () => {
		const p = posta({ id: 'p', expires_at: new Date(Date.now() + 2 * 864e5).toISOString() });
		const l = posta({ id: 'l', expires_at: new Date(Date.now() + 10 * 864e5).toISOString() });
		const r = posta({ id: 'r', resolved: true, expires_at: new Date(Date.now() + 864e5).toISOString() });
		expect(vencenPronto([p, l, r]).map((x) => x.id)).toEqual(['p']);
	});
});
