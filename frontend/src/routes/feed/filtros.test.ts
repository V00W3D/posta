// TYPE: Functional
// ROLE: Tests de la query del feed UI-07.
// RESPONSIBILITY: Cubrir parse/build/conteo/zonasActivas sin DOM.
// MAIN OPERATION: Suite vitest de filtros.ts.

import { describe, expect, it } from 'vitest';
import { buildFeedQuery, contarFiltros, parseFeedQuery, zonasActivas } from './filtros';

describe('parseFeedQuery', () => {
	it('lee cat múltiple, zona, q, orden y origen', () => {
		const f = parseFeedQuery(
			new URLSearchParams('cat=venta_oferta,eventos&zona=palermo&q=bici&orden=vencen-pronto&origen=siguiendo')
		);
		expect(f.cats).toEqual(['venta_oferta', 'eventos']);
		expect(f.zona).toBe('palermo');
		expect(f.q).toBe('bici');
		expect(f.orden).toBe('vencen-pronto');
		expect(f.origen).toBe('siguiendo');
	});
	it('acepta categoria legada y orden inválida cae a nuevas', () => {
		const f = parseFeedQuery(new URLSearchParams('categoria=venta_oferta&orden=raro'));
		expect(f.cats).toEqual(['venta_oferta']);
		expect(f.orden).toBe('nuevas');
	});
});

describe('buildFeedQuery', () => {
	it('escribe cat y nunca categoria', () => {
		const url = buildFeedQuery(new URLSearchParams('categoria=venta_oferta'), { cat: 'venta_oferta' });
		expect(url).toBe('/feed?cat=venta_oferta');
	});
	it('borrar filtros deja /feed pelado', () => {
		expect(buildFeedQuery(new URLSearchParams('cat=a&zona=b'), { cat: undefined, zona: undefined })).toBe(
			'/feed'
		);
	});
});

describe('contarFiltros', () => {
	it('cats múltiples cuentan como un filtro', () => {
		expect(
			contarFiltros({ cats: ['a', 'b'], zona: 'z', q: '', orden: 'nuevas', origen: 'todo' })
		).toBe(2);
	});
});

describe('zonasActivas', () => {
	it('top-5 ordenado por cantidad, ignora vacías', () => {
		const r = zonasActivas([
			{ zone: 'palermo' },
			{ zone: 'palermo' },
			{ zone: 'centro' },
			{ zone: null },
			{ zone: '  ' }
		]);
		expect(r).toEqual([
			{ zona: 'palermo', n: 2 },
			{ zona: 'centro', n: 1 }
		]);
	});
});
