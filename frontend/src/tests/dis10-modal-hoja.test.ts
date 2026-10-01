/**
 * @module dis10-modal-hoja.test
 * @description Modal y hoja inferior (DIS-10): medidas de la card, foco
 *              atrapado y devuelto al disparador, Esc y clic en el fondo
 *              que cierran (salvo bloqueante), scroll-lock, entrada en
 *              220 ms y foco inicial nunca en un boton destructivo.
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const MODAL = readFileSync(join(RAIZ, 'lib/design-system/primitives/Modal.svelte'), 'utf8');
const HOJA = readFileSync(join(RAIZ, 'lib/design-system/primitives/Hoja.svelte'), 'utf8');
const HOST = readFileSync(join(RAIZ, 'lib/design-system/primitives/ConfirmHost.svelte'), 'utf8');

describe('DIS-10 · modal y hoja inferior', () => {
	it('CA-DIS-10-01 · medidas de la card: modal 480/640, hoja con agarradera y 3 alturas', () => {
		expect(MODAL).toMatch(/480px/);
		expect(MODAL).toMatch(/640px/);
		expect(MODAL).toMatch(/radius-lg/);
		expect(MODAL).toMatch(/shadow-lg/);
		expect(HOJA).toMatch(/width:\s*36px/);
		expect(HOJA).toMatch(/height:\s*4px/);
		expect(HOJA).toMatch(/96px/);
		expect(HOJA).toMatch(/50%/);
		expect(HOJA).toMatch(/90%/);
		expect(HOJA).toMatch(/radius-lg/);
	});

	it('CA-DIS-10-01 · foco atrapado (Tab), Esc, fondo y scroll-lock en 220 ms', () => {
		expect(MODAL).toMatch(/trapFocus/);
		expect(MODAL).toMatch(/document\.activeElement/);
		expect(MODAL).toMatch(/Escape/);
		expect(MODAL).toMatch(/e\.target === e\.currentTarget/);
		expect(MODAL).toMatch(/bloqueante/);
		expect(MODAL).toMatch(/disparador\?\.focus\(\)/);
		expect(MODAL).toMatch(/overflow/);
		expect(MODAL).toMatch(/duration:\s*220/);
		expect(HOJA).toMatch(/Escape/);
		expect(HOJA).toMatch(/e\.target === e\.currentTarget/);
		expect(HOJA).toMatch(/duration:\s*220/);
	});

	it('CA-DIS-10-02 · foco inicial con [autofocus], nunca en el destructivo', () => {
		expect(MODAL).toMatch(/\[autofocus\]/);
		expect(MODAL).toMatch(/bg-danger/);
		expect(HOST).toMatch(/autofocus/);
		const peligrosas = HOST.match(/variant="danger"[^>]*autofocus|autofocus[^>]*variant="danger"/g) ?? [];
		expect(peligrosas).toEqual([]);
	});

	it('CA-DIS-10-02 · cierre del modal con icono lucide, sin svg en linea', () => {
		expect(MODAL).toMatch(/Icono.*X|X.*Icono/);
		expect(MODAL).not.toMatch(/<svg/);
	});
});
