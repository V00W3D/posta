/**
 * @module ui37-confirmar-destructiva.test
 * @description Ventana de confirmación destructiva (UI-37): título en pregunta,
 *              consecuencia, Cancelar con foco inicial, botón danger, y
 *              Cancelar/Esc sin efecto. Lógica testeable en .ts puro; el DOM
 *              (Svelte) se audita por fuente.
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const HOST = readFileSync(join(RAIZ, 'lib/design-system/primitives/ConfirmHost.svelte'), 'utf8');
const MODAL = readFileSync(join(RAIZ, 'lib/design-system/primitives/Modal.svelte'), 'utf8');
const FEEDCARD = readFileSync(join(RAIZ, 'lib/features/world/FeedCard.svelte'), 'utf8');
const DETALLE = readFileSync(join(RAIZ, 'routes/postas/[id]/+page.svelte'), 'utf8');
const CHARLA = readFileSync(join(RAIZ, 'lib/features/postas/PostaCharla.svelte'), 'utf8');

describe('UI-37 · confirmar una acción destructiva', () => {
	it('CA-UI-37-01 · el foco inicial está en Cancelar, nunca en el destructivo', () => {
		// Cancelar lleva el autofocus; el botón danger no lleva autofocus.
		expect(HOST).toMatch(/autofocus/);
		const peligrosas =
			HOST.match(/variant="danger"[^>]*autofocus|autofocus[^>]*variant="danger"/g) ?? [];
		expect(peligrosas).toEqual([]);
		// El Modal prefiere [autofocus] y evita .bg-danger como foco inicial.
		expect(MODAL).toMatch(/\[autofocus\]/);
		expect(MODAL).toMatch(/bg-danger/);
	});

	it('UI-37 · el host ofrece Cancelar + botón danger según el pedido', () => {
		expect(HOST).toMatch(/cancelLabel/);
		expect(HOST).toMatch(/variant=\{pending\.danger \? 'danger' : 'brand'\}/);
		expect(HOST).toMatch(/confirmDialog\.cancel/);
		expect(HOST).toMatch(/confirmDialog\.accept/);
	});

	it('UI-37 · Esc y fondo cancelan (nada ocurre) vía onclose=cancel', () => {
		expect(HOST).toMatch(/onclose=\{confirmDialog\.cancel\}/);
		expect(MODAL).toMatch(/Escape/);
		expect(MODAL).toMatch(/e\.target === e\.currentTarget/);
	});

	it('UI-37 · los borrados usan ConfirmHost con danger (sin confirm nativo)', () => {
		expect(FEEDCARD).toMatch(/confirmDialog/);
		expect(FEEDCARD).not.toMatch(/[^a-zA-Z]confirm\(/);
		expect(FEEDCARD).toMatch(/danger:\s*true/);
		expect(FEEDCARD).toMatch(/¿Borrar este papelito\?/);
		expect(DETALLE).toMatch(/danger:\s*true/);
		expect(CHARLA).toMatch(/danger:\s*true/);
	});
});
