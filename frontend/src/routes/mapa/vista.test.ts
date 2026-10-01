// TYPE: Functional
// ROLE: Tests de la lógica pura de /mapa (UI-06).
// RESPONSIBILITY: URL ?x&y&z&q&caja, segmentos y sugerencias.
// MAIN OPERATION: suite de parsear/construir/filtrar/agrupar

import { describe, expect, it } from 'vitest';
import {
	agruparSugerencias,
	construirQueryCompleta,
	filtrarPorSegmento,
	parsearVistaCompleta,
	tipoActualizacionUrl
} from './vista';
import type { Parcela } from '$lib/features/world/api';

const parcelas: Parcela[] = [
	{ username: 'maria', tipo: 'usuario', tipo_cuenta: 'persona', n_postas: 2, plot: { x: 1, y: 2 } },
	{ username: 'tienda', tipo: 'usuario', tipo_cuenta: 'empresa', n_postas: 0, plot: { x: 3, y: 4 } },
	{ username: 'club', tipo: 'grupo', tipo_cuenta: null, n_postas: 5, plot: { x: 5, y: 6 } }
];

describe('parsearVistaCompleta', () => {
	it('lee x, y, z, q, attr y caja', () => {
		const v = parsearVistaCompleta(new URLSearchParams('x=12&y=-4&z=1.4&q=bici&attr=rodado:28&caja=maria'));
		expect(v).toMatchObject({ x: 12, y: -4, z: 1.4, q: 'bici', attr: 'rodado:28', caja: 'maria' });
	});

	it('cada parámetro inválido se ignora sin romper los demás', () => {
		const v = parsearVistaCompleta(new URLSearchParams('x=abc&y=no&z=99&q=%20%20&attr=!!&caja=!!'));
		expect(v.x).toBeNull();
		expect(v.y).toBeNull();
		expect(v.z).toBeNull();
		expect(v.q).toBeNull();
		expect(v.attr).toBeNull();
		expect(v.caja).toBeNull();
		const ok = parsearVistaCompleta(new URLSearchParams('x=abc&y=7&z=1&q=bici&attr=rodado&caja=maria'));
		expect(ok).toMatchObject({ x: null, y: 7, z: 1, q: 'bici', attr: 'rodado', caja: 'maria' });
	});

	it('acepta u/g legado como caja', () => {
		expect(parsearVistaCompleta(new URLSearchParams('u=maria')).caja).toBe('maria');
		expect(parsearVistaCompleta(new URLSearchParams('g=club')).caja).toBe('club');
	});
});

describe('construirQueryCompleta', () => {
	it('construye el enlace compartible', () => {
		expect(construirQueryCompleta({ x: 12, y: -4, z: 1.4, q: 'bici', attr: 'rodado:28', caja: 'maria' })).toBe(
			'?x=12&y=-4&z=1.4&q=bici&attr=rodado%3A28&caja=maria'
		);
	});

	it('ida y vuelta reproduce la vista', () => {
		const q = construirQueryCompleta({ x: 12, y: -4, z: 1.4, q: 'bici', attr: 'rodado:28', caja: 'maria' });
		expect(parsearVistaCompleta(new URLSearchParams(q))).toMatchObject({
			x: 12, y: -4, z: 1.4, q: 'bici', attr: 'rodado:28', caja: 'maria'
		});
	});

	it('omite lo vacío', () => {
		expect(construirQueryCompleta({})).toBe('');
	});
});

describe('tipoActualizacionUrl', () => {
	it('mover el mapa reemplaza; seleccionar empuja (Atrás cierra)', () => {
		expect(tipoActualizacionUrl(false)).toBe('replace');
		expect(tipoActualizacionUrl(true)).toBe('push');
	});
});

describe('filtrarPorSegmento', () => {
	it('separa personas, grupos y postas', () => {
		expect(filtrarPorSegmento(parcelas, 'todo')).toHaveLength(3);
		expect(filtrarPorSegmento(parcelas, 'personas').map((p) => p.username)).toEqual(['maria']);
		expect(filtrarPorSegmento(parcelas, 'grupos').map((p) => p.username)).toEqual(['club']);
		expect(filtrarPorSegmento(parcelas, 'postas').map((p) => p.username)).toEqual(
			expect.arrayContaining(['maria', 'tienda'])
		);
	});
});

describe('agruparSugerencias', () => {
	it('arma bloques de personas y postas', () => {
		const r = agruparSugerencias('mar', parcelas, [{ ocupante: 'maria', titulo: 'Marco de bici' }]);
		expect(r.personas.map((p) => p.username)).toEqual(['maria']);
		expect(r.postas).toHaveLength(1);
		const r2 = agruparSugerencias('bici', parcelas, [{ ocupante: 'maria', titulo: 'Marco de bici' }]);
		expect(r2.postas).toHaveLength(1);
	});

	it('texto vacío da bloques vacíos', () => {
		expect(agruparSugerencias('  ', parcelas, [])).toEqual({ personas: [], postas: [] });
	});
});
