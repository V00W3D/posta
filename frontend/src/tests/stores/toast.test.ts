/**
 * Tests del store `toast`: cap de visibles, cancelación del timer en
 * dismiss, dedupe de mismo tipo+mensaje y renovación del TTL duplicado.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { toast } from '$lib/stores/toast.svelte';

beforeEach(() => {
	vi.useFakeTimers();
});

afterEach(() => {
	for (const t of toast.getList()) toast.dismiss(t.id);
	vi.useRealTimers();
	vi.unstubAllGlobals();
});

describe('toast', () => {
	it('tope 4 visibles: el más viejo sale al entrar uno nuevo', () => {
		for (let i = 0; i < 5; i++) toast.show('info', `mensaje ${i}`);
		expect(toast.getList()).toHaveLength(4);
		expect(toast.getList().map((t) => t.message)).toEqual([
			'mensaje 1',
			'mensaje 2',
			'mensaje 3',
			'mensaje 4'
		]);
	});

	it('dedupe: mismo tipo+mensaje no duplica (devuelve el mismo id)', () => {
		const a = toast.show('error', 'Se cayó la red');
		const b = toast.show('error', 'Se cayó la red');
		expect(b).toBe(a);
		expect(toast.getList()).toHaveLength(1);
	});

	it('mismo mensaje con distinto tipo sí duplica', () => {
		toast.show('error', 'Listo');
		toast.show('success', 'Listo');
		expect(toast.getList()).toHaveLength(2);
	});

	it('dismiss cancela el auto-dismiss (sin doble borrado ni error)', () => {
		const id = toast.show('info', 'Hola', 4000);
		toast.dismiss(id);
		expect(toast.getList()).toHaveLength(0);
		vi.advanceTimersByTime(5000);
		expect(toast.getList()).toHaveLength(0);
	});

	it('auto-dismiss elimina al vencer el TTL', () => {
		toast.show('info', 'Chau', 4000);
		expect(toast.getList()).toHaveLength(1);
		vi.advanceTimersByTime(4000);
		expect(toast.getList()).toHaveLength(0);
	});

	it('el duplicado renueva el TTL', () => {
		toast.show('info', 'Renueva', 4000);
		vi.advanceTimersByTime(3000);
		toast.show('info', 'Renueva', 4000);
		vi.advanceTimersByTime(3000);
		expect(toast.getList()).toHaveLength(1);
		vi.advanceTimersByTime(1000);
		expect(toast.getList()).toHaveLength(0);
	});
});
