import { describe, expect, test } from 'vitest';
import { elegirAlAzar, esVecina } from '$lib/features/world/exploracion';
import type { Parcela } from '$lib/features/world/api';

const p = (username: string, x: number, y: number): Parcela => ({
	username,
	plot: { x, y },
	n_postas: 0
});

describe('MAPA-07 exploración', () => {
	test('vacía → null (la vista no se mueve)', () => {
		expect(elegirAlAzar([])).toBeNull();
	});
	test('elige solo entre visibles (determinista con random inyectado)', () => {
		const vis = [p('a', 0, 0), p('b', 1, 0), p('c', 2, 0)];
		expect(elegirAlAzar(vis, () => 0)?.username).toBe('a');
		expect(elegirAlAzar(vis, () => 0.99)?.username).toBe('c');
	});
	test('vecina: 8 celdas sin la central', () => {
		expect(esVecina(5, 5, p('v', 6, 6))).toBe(true);
		expect(esVecina(5, 5, p('yo', 5, 5))).toBe(false);
		expect(esVecina(5, 5, p('lejos', 7, 5))).toBe(false);
	});
});
