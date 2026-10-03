// TYPE: Functional
// ROLE: Tests de la query del feed UI-07.
// RESPONSIBILITY: Cubrir parse/build/conteo/zonasActivas sin DOM.
// MAIN OPERATION: Suite vitest de filtros.ts.

import { describe, expect, it } from 'vitest';
import { buildFeedQuery, contarFiltros, consumirScroll, guardarScroll, parseFeedQuery, SCROLL_KEY, zonasActivas } from './filtros';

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

describe('CA-UI-07-01 · filtros y orden en la URL', () => {
	it('orden y filtros viajan en la query (?cat&zona&orden)', () => {
		const url = buildFeedQuery(new URLSearchParams(), {
			cat: 'venta_oferta,eventos',
			zona: 'palermo',
			orden: 'vencen-pronto'
		});
		expect(url).toBe('/feed?cat=venta_oferta%2Ceventos&zona=palermo&orden=vencen-pronto');
		expect(parseFeedQuery(new URLSearchParams(url.split('?')[1] ?? ''))).toMatchObject({
			zona: 'palermo',
			orden: 'vencen-pronto'
		});
	});
	it('cambiar el orden preserva los filtros activos', () => {
		const url = buildFeedQuery(new URLSearchParams('cat=venta_oferta&zona=palermo&orden=nuevas'), {
			orden: 'vencen-pronto'
		});
		expect(url).toContain('cat=venta_oferta');
		expect(url).toContain('zona=palermo');
		expect(url).toContain('orden=vencen-pronto');
	});
});

describe('CA-UI-07-02 · scroll preservado al volver del detalle', () => {
	const memoria = () => {
		const mapa = new Map<string, string>();
		return {
			getItem: (k: string) => (mapa.has(k) ? (mapa.get(k) as string) : null),
			setItem: (k: string, v: string) => void mapa.set(k, v),
			removeItem: (k: string) => void mapa.delete(k)
		};
	}
	it('guardar + consumir devuelve el Y y limpia la clave', () => {
		const mem = memoria();
		guardarScroll(mem, 480);
		expect(consumirScroll(mem)).toBe(480);
		expect(consumirScroll(mem)).toBeNull();
	});
	it('sin nada guardado no hay restauración', () => {
		expect(consumirScroll(memoria())).toBeNull();
	});
	it('la clave es la usada por la página', () => {
		expect(SCROLL_KEY).toBe('posta-feed-scroll');
	});
});

describe('CA-UI-07-03 · sin scroll horizontal a 320 px', () => {
	it('el layout no fija anchos mayores a 320 ni olvida min-w-0', async () => {
		const fs = await import('node:fs');
		const html = fs.readFileSync(new URL('./+page.svelte', import.meta.url), 'utf8');
		expect(html).toContain('min-w-0');
		const anchosFijos = [...html.matchAll(/w-\[(\d+)px\]/g)].map((m) => Number(m[1]));
		expect(anchosFijos.filter((w) => w > 320)).toEqual([]);
		expect(html).toContain('columns: 2 360px');
	});
});

describe('CA-UI-07-04 · estados con EstadoVista', () => {
	it('vacío, error usan EstadoVista y la carga muestra 4 esqueletos con forma real', async () => {
		const fs = await import('node:fs');
		const html = fs.readFileSync(new URL('./+page.svelte', import.meta.url), 'utf8');
		expect(html).toContain('import EstadoVista');
		expect(html).toContain('<EstadoVista');
		expect(html).toContain('onreintentar');
		expect(html).toContain('tituloVacio');
		expect(html).toContain('{#each [0, 1, 2, 3] as i');
		expect(html).toContain('aria-busy="true"');
	});
});
