/**
 * Tests de `core/async`: reload concurrente no pisa datos nuevos con
 * resultados viejos (token de generación) e invalidate limpia sin fethear.
 */
import { describe, expect, it } from 'vitest';

import { createResource } from '$lib/core/async.svelte';

function diferido<T>() {
	let resolver!: (v: T) => void;
	let rechazar!: (e: unknown) => void;
	const promesa = new Promise<T>((res, rej) => {
		resolver = res;
		rechazar = rej;
	});
	return { promesa, resolver, rechazar };
}

describe('createResource', () => {
	it('un reload anterior lento no pisa el dato del reload nuevo', async () => {
		const primero = diferido<string>();
		const segundo = diferido<string>();
		let llamadas = 0;
		const r = createResource(() => (++llamadas === 1 ? primero.promesa : segundo.promesa));
		const p1 = r.reload();
		const p2 = r.reload();
		segundo.resolver('nuevo');
		expect(await p2).toBe('nuevo');
		primero.resolver('viejo');
		expect(await p1).toBe('nuevo');
		expect(r.getData()).toBe('nuevo');
		expect(r.getLoading()).toBe(false);
	});

	it('invalidate limpia sin llamar al fetcher', async () => {
		let llamadas = 0;
		const r = createResource(async () => {
			llamadas++;
			return 'dato';
		});
		await r.load();
		expect(r.getData()).toBe('dato');
		r.invalidate();
		expect(r.getData()).toBeNull();
		expect(llamadas).toBe(1);
		await r.load();
		expect(llamadas).toBe(2);
	});
});
