/**
 * DIS-12 — Aviso emergente: CA-DIS-12-01.
 * Errores con role="alert", resto con role="status"; TTL 5 s / 10 s con
 * acción; posición abajo al centro; persistencia con foco.
 */
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { toast } from '$lib/stores/toast.svelte';

const container = readFileSync(
	new URL('../lib/design-system/primitives/ToastContainer.svelte', import.meta.url),
	'utf8'
);

beforeEach(() => {
	vi.useFakeTimers();
});

afterEach(() => {
	for (const t of toast.getList()) toast.dismiss(t.id);
	vi.useRealTimers();
});

describe('DIS-12 aviso emergente', () => {
	it('CA-DIS-12-01: errores role="alert", resto role="status"', () => {
		expect(container).toContain("t.type === 'error' ? 'alert' : 'status'");
		expect(container).toContain('role={rol}');
	});

	it('TTL por defecto 5 s, 10 s con acción', () => {
		toast.show('info', 'sin accion');
		expect(toast.getList()[0].ttl).toBe(5_000);
		toast.show('info', 'con accion', undefined, 'Deshacer', () => {});
		expect(toast.getList()[1].ttl).toBe(10_000);
		vi.advanceTimersByTime(5_000);
		expect(toast.getList().map((t) => t.message)).toEqual(['con accion']);
		vi.advanceTimersByTime(5_000);
		expect(toast.getList()).toHaveLength(0);
	});

	it('abajo al centro y 360 px con 2 líneas', () => {
		expect(container).toContain('inset-x-0 bottom-4');
		expect(container).toContain('items-center');
		expect(container).toContain('width: 360px');
		expect(container).toContain('line-clamp-2');
	});

	it('persiste con foco: pausa y reanuda el auto-dismiss', () => {
		const id = toast.show('info', 'foco');
		toast.pausar(id);
		vi.advanceTimersByTime(10_000);
		expect(toast.getList()).toHaveLength(1);
		toast.reanudar(id);
		vi.advanceTimersByTime(5_000);
		expect(toast.getList()).toHaveLength(0);
		expect(container).toContain('onfocusin');
		expect(container).toContain('onfocusout');
	});
});
