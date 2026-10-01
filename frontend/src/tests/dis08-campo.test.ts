// TYPE: Functional
// ROLE: Verificar CA-DIS-08-01 y CA-DIS-08-02 con lógica pura + fuente.
// RESPONSIBILITY: Probar reglas de validación/foco/código y presencia de variantes.
// MAIN OPERATION: Vitest node (los .svelte.test están excluidos por config).

import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
	codigoCompleto,
	debeValidar,
	LARGO_CODIGO,
	normalizarCodigo,
	primerCampoConError
} from '$lib/design-system/primitives/campo-formulario';

const raiz = (p: string) => readFileSync(new URL(p, import.meta.url), 'utf8');

describe('CA-DIS-08-01: error al salir y foco al primer error', () => {
	it('no valida mientras se escribe, solo al salir o enviar', () => {
		expect(debeValidar('input')).toBe(false);
		expect(debeValidar('blur')).toBe(true);
		expect(debeValidar('submit')).toBe(true);
	});
	it('el foco va al primer campo con error', () => {
		expect(primerCampoConError({ nombre: undefined, email: 'Mal mail', clave: 'Corta' })).toBe(
			'email'
		);
		expect(primerCampoConError({ a: undefined })).toBeNull();
	});
	it('Field asocia label+error y no valida en input', () => {
		const field = raiz('../lib/design-system/primitives/Field.svelte');
		expect(field).toContain('<label');
		expect(field).toContain('role="alert"');
		expect(field).toContain('Icono');
		expect(field).toContain('nombre="X"');
		expect(field).not.toContain('oninput');
	});
	it('las variantes texto/password/área/selector/casilla/interruptor/código existen', () => {
		for (const f of [
			'../lib/design-system/primitives/Input.svelte',
			'../lib/design-system/primitives/PasswordField.svelte',
			'../lib/design-system/primitives/Textarea.svelte',
			'../lib/design-system/primitives/Select.svelte',
			'../lib/design-system/primitives/Casilla.svelte',
			'../lib/design-system/primitives/Interruptor.svelte',
			'../lib/design-system/primitives/CodigoCampo.svelte'
		]) {
			expect(raiz(f)).toContain('Field');
		}
		const area = raiz('../lib/design-system/primitives/Textarea.svelte');
		expect(area).toContain('autoajustable');
		expect(area).toContain('* 8');
	});
	it('el código es de 6 dígitos y se normaliza', () => {
		expect(LARGO_CODIGO).toBe(6);
		expect(normalizarCodigo('a1b2c3d4e5f6g7')).toBe('123456');
		expect(codigoCompleto('123456')).toBe(true);
		expect(codigoCompleto('123')).toBe(false);
	});
});

describe('CA-DIS-08-02: el interruptor anuncia su estado', () => {
	it('role=switch con aria-checked bindeado', () => {
		const sw = raiz('../lib/design-system/primitives/Interruptor.svelte');
		expect(sw).toContain('role="switch"');
		expect(sw).toContain('aria-checked={activado}');
		expect(sw).toContain('min-h-[44px]');
	});
});
