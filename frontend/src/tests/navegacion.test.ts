import { describe, expect, it } from 'vitest';
import { filtrarParcelas, moverIndice, ordenarParcelas } from '$lib/features/world/navegacion';
import type { Parcela } from '$lib/features/world/api';

const mk = (username: string, bio?: string): Parcela => ({ username, bio, plot: { x: 0, y: 0 }, n_postas: 0 });

describe('navegacion del mapa', () => {
	it('ordena igual para canvas y lista', () => {
		expect(ordenarParcelas([mk('zeta'), mk('ana')]).map((p) => p.username)).toEqual(['ana', 'zeta']);
	});
	it('filtra por username o bio', () => {
		const ps = [mk('ana', 'vende miel'), mk('beto', 'busca bici')];
		expect(filtrarParcelas(ps, 'miel').map((p) => p.username)).toEqual(['ana']);
		expect(filtrarParcelas(ps, 'BET').map((p) => p.username)).toEqual(['beto']);
		expect(filtrarParcelas(ps, 'zzz')).toEqual([]);
	});
	it('encuentra grupos por slug o nombre', () => {
		const ps: Parcela[] = [
			mk('ana'),
			{ username: 'vecinos-norte', tipo: 'grupo', slug: 'vecinos-norte', nombre: 'Vecinos del Norte', plot: { x: 1, y: 0 }, n_postas: 2 }
		];
		expect(filtrarParcelas(ps, 'vecinos').map((p) => p.username)).toEqual(['vecinos-norte']);
		expect(filtrarParcelas(ps, 'del norte').map((p) => p.username)).toEqual(['vecinos-norte']);
	});
	it('mueve el índice con reborde', () => {
		expect(moverIndice(-1, 1, 3)).toBe(0);
		expect(moverIndice(-1, -1, 3)).toBe(2);
		expect(moverIndice(2, 1, 3)).toBe(0);
		expect(moverIndice(0, -1, 3)).toBe(2);
		expect(moverIndice(0, 1, 0)).toBe(-1);
	});
});
