/**
 * @module dis25-sugerencias
 * @description Panel de sugerencias del buscador (DIS-25): consume el
 * `GET /mapa/sugerencias?q=` en 3 grupos top-4, teclado y URL.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
	normalizarSugerencias,
	aplanarSugerencias,
	moverActivo,
	urlAplicarSugerencia
} from '$lib/features/buscador/sugerencias';

describe('DIS-25 sugerencias', () => {
	it('CA-DIS-25-01: normaliza a 3 grupos de hasta 4 y el legado array da vacío', () => {
		const crudo = {
			atributos: [1, 2, 3, 4, 5, 6].map((n) => ({ clave: 'vive_en', valor: `v${n}` })),
			cuentas: [1, 2, 3, 4, 5].map((n) => ({ username: `u${n}` })),
			postas: [1, 2, 3, 4, 5].map((n) => ({ titulo: `t${n}` }))
		};
		const s = normalizarSugerencias(crudo);
		expect(s.atributos.length).toBe(4);
		expect(s.cuentas.length).toBe(4);
		expect(s.postas.length).toBe(4);
		expect(normalizarSugerencias([])).toEqual({ atributos: [], cuentas: [], postas: [] });
		expect(normalizarSugerencias(null)).toEqual({ atributos: [], cuentas: [], postas: [] });
	});
	it('CA-DIS-25-01: aplanar ordena Atributos→Cuentas→Postas y las flechas circulan', () => {
		const s = normalizarSugerencias({
			atributos: [{ clave: 'vive_en', valor: 'Palermo' }],
			cuentas: [{ username: 'maria' }],
			postas: [{ titulo: 'Bici' }]
		});
		const items = aplanarSugerencias(s);
		expect(items.map((x) => x.grupo)).toEqual(['atributo', 'cuenta', 'posta']);
		expect(aplanarSugerencias({ atributos: [], cuentas: [], postas: [] })).toEqual([]);
		expect(moverActivo(2, 1, 3)).toBe(0);
		expect(moverActivo(0, -1, 3)).toBe(2);
		expect(moverActivo(0, 1, 0)).toBe(0);
	});
	it('CA-DIS-25-01: aplicar navega a /mapa?q= y la URL cambia', () => {
		const s = normalizarSugerencias({
			atributos: [{ clave: 'vive_en', valor: 'Palermo' }],
			cuentas: [{ username: 'maria' }],
			postas: [{ titulo: 'Bici' }]
		});
		expect(urlAplicarSugerencia(null, s, 'bici')).toBe('/mapa?q=bici');
		expect(urlAplicarSugerencia(null, s, '  ')).toBe('/mapa');
		expect(urlAplicarSugerencia({ grupo: 'cuenta', indice: 0 }, s, '')).toBe('/mapa?q=maria');
		expect(urlAplicarSugerencia({ grupo: 'posta', indice: 0 }, s, '')).toBe('/mapa?q=Bici');
		expect(urlAplicarSugerencia({ grupo: 'atributo', indice: 0 }, s, '')).toBe(
			'/mapa?q=Palermo'
		);
	});
	it('CA-DIS-25-01: el panel vive bajo el campo del header con teclado completo', () => {
		const shell = readFileSync(
			fileURLToPath(new URL('../lib/features/nav/Shell.svelte', import.meta.url)),
			'utf8'
		);
		expect(shell).toContain('/mapa/sugerencias');
		expect(shell).toContain('sugerencias-header');
		expect(shell).toContain('ArrowDown');
		expect(shell).toContain('ArrowUp');
		expect(shell).toContain('Escape');
		expect(shell).toContain('Atributos');
		expect(shell).toContain('Cuentas y grupos');
		expect(shell).toContain('Postas');
	});
});
