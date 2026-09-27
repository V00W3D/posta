/**
 * Tests de `confirmDialog`: un segundo request con diálogo abierto se
 * rechaza con error explícito (nada de `false` silencioso).
 */
import { describe, expect, it } from 'vitest';

import { confirmDialog } from '$lib/design-system/primitives/confirm.svelte';

describe('confirmDialog', () => {
	it('request con busy rechaza con error explícito', async () => {
		confirmDialog.request({ title: 'Uno', message: 'Primero' });
		await expect(confirmDialog.request({ title: 'Dos', message: 'Segundo' })).rejects.toThrow(
			'Ya hay una confirmación abierta'
		);
		confirmDialog.cancel();
	});

	it('tras aceptar/cancelar se puede pedir de nuevo', async () => {
		confirmDialog.request({ title: 'Uno', message: 'Primero' });
		confirmDialog.accept();
		const p = confirmDialog.request({ title: 'Dos', message: 'Segundo' });
		confirmDialog.accept();
		await expect(p).resolves.toBe(true);
	});
});
