import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { masDelAutor, migasDe, parecidas, redireccionLogin } from '$lib/features/postas/detalle';
import type { Posta } from '$lib/domain/posta';

function posta(parcial: Partial<Posta> & { id?: string }): Posta {
	return {
		id: 'x',
		categoria: 'ventas',
		titulo: 'Bicicleta rodado 26',
		author_id: 'u1',
		author_username: 'maria',
		resolved: false,
		...parcial
	} as Posta;
}

describe('detalle UI-08', () => {
	it('arma migas Feed › categoría › título', () => {
		expect(migasDe(posta({}))).toEqual(['Feed', 'ventas', 'Bicicleta rodado 26']);
	});

	it('recorta el título largo de la miga', () => {
		const m = migasDe(posta({ titulo: 'x'.repeat(50) }));
		expect(m[2].endsWith('…')).toBe(true);
	});

	it('más del autor excluye la actual y topa en 3', () => {
		const actual = posta({ id: 'a' });
		const todas = [actual, posta({ id: 'b' }), posta({ id: 'c' }), posta({ id: 'd' }), posta({ id: 'e' })];
		expect(masDelAutor(todas, actual).map((p) => p.id)).toEqual(['b', 'c', 'd']);
	});

	it('parecidas piden misma categoría y otro autor', () => {
		const actual = posta({ id: 'a', categoria: 'ventas' });
		const todas = [
			actual,
			posta({ id: 'b', categoria: 'ventas', author_id: 'u2' }),
			posta({ id: 'c', categoria: 'ventas', author_id: 'u1' }),
			posta({ id: 'd', categoria: 'trueque', author_id: 'u2' })
		];
		expect(parecidas(todas, actual).map((p) => p.id)).toEqual(['b']);
	});

	it('redirección a login conserva el detalle', () => {
		expect(redireccionLogin('abc')).toBe('/login?redirect=%2Fpostas%2Fabc');
	});

	const fuente = readFileSync(join(process.cwd(), 'src/routes/postas/[id]/+page.svelte'), 'utf8');

	it('CA-UI-08-01: hay un único h1 (el título de la posta)', () => {
		const h1 = fuente.match(/<h1[\s>]/g) ?? [];
		expect(h1.length).toBe(1);
		expect(fuente).toContain('{posta.titulo}</h1>');
	});

	it('CA-UI-08-02: el visor atrapa el foco y Esc lo devuelve al disparador', () => {
		expect(fuente).toContain("document.getElementById('visor-foto')");
		expect(fuente).toContain("e.key === 'Escape'");
		expect(fuente).toContain('visorDisparador?.focus?.()');
	});

	it('CA-UI-08-03: el menú de Editar y Borrar solo existe para el autor', () => {
		expect(fuente).toMatch(/\{#if esMia\}[\s\S]*?Editar[\s\S]*?Borrar/);
		// Sin rama para no autores: Editar/Borrar solo aparecen dentro del {#if esMia}
		const fuera = fuente.replace(/\{#if esMia\}[\s\S]*?\{\/if\}/g, '');
		expect(fuera).not.toContain('>Editar<');
		expect(fuera).not.toContain('>Borrar<');
	});
});
