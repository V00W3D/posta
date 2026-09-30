import { describe, expect, test } from 'vitest';
import { filtrarRed, textoBuscadorRed } from '$lib/features/world/red';
import type { RenglonRed } from '$lib/features/world/api';

const filas: RenglonRed[] = [
	{ username: 'Ana', foto_url: null, bio: 'Vendo miel', tipo_cuenta: 'persona' },
	{ username: 'beto', foto_url: null, bio: 'Club de barrio', tipo_cuenta: 'empresa' },
	{ username: 'Ceci', foto_url: null, bio: null, tipo_cuenta: 'persona' }
];

describe('UI-16 red', () => {
	test('vacío devuelve todo', () => {
		expect(filtrarRed(filas, '')).toHaveLength(3);
		expect(filtrarRed(filas, '   ')).toHaveLength(3);
	});

	test('filtra por username sin mayúsculas', () => {
		expect(filtrarRed(filas, 'ana').map((f) => f.username)).toEqual(['Ana']);
		expect(filtrarRed(filas, 'BETO').map((f) => f.username)).toEqual(['beto']);
	});

	test('filtra por bio', () => {
		expect(filtrarRed(filas, 'miel').map((f) => f.username)).toEqual(['Ana']);
	});

	test('fila sin bio no rompe', () => {
		expect(filtrarRed(filas, 'zzz')).toHaveLength(0);
	});

	test('texto del buscador con total', () => {
		expect(textoBuscadorRed('seguidores', 318)).toBe('Buscar entre 318 seguidores');
		expect(textoBuscadorRed('seguidos', 0)).toBe('Buscar seguidos');
	});
});
