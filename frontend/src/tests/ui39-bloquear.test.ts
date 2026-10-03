/**
 * @module ui39-bloquear.test
 * @description Ventana de bloqueo (UI-39): avatar y @usuario, tres viñetas,
 *              Cancelar con foco inicial, Bloquear (danger), alternativa
 *              visible «Mejor silenciar» que silencia sin bloquear, y uso
 *              real desde el perfil. Lógica en .ts puro; el DOM (Svelte)
 *              se audita por fuente.
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const MODAL = readFileSync(join(RAIZ, 'lib/features/ventanas/BloquearModal.svelte'), 'utf8');
const API = readFileSync(join(RAIZ, 'lib/features/world/api.ts'), 'utf8');
const PERFIL = readFileSync(join(RAIZ, 'routes/user/[username]/+page.svelte'), 'utf8');

describe('UI-39 · ventana: bloquear', () => {
	it('UI-39 · avatar y @usuario con las tres viñetas de la card', () => {
		expect(MODAL).toMatch(/@\{username\}/);
		expect(MODAL).toMatch(/No podrá ver tus postas ni escribirte/);
		expect(MODAL).toMatch(/Dejan de seguirse/);
		expect(MODAL).toMatch(/No se entera/);
	});

	it('UI-39 · Cancelar con foco inicial y Bloquear en danger', () => {
		expect(MODAL).toMatch(/autofocus/);
		expect(MODAL).toMatch(/variant="danger"/);
		const peligrosas = MODAL.match(/variant="danger"[^>]*autofocus|autofocus[^>]*variant="danger"/g) ?? [];
		expect(peligrosas).toEqual([]);
		expect(MODAL).toMatch(/Cancelar/);
	});

	it('CA-UI-39-01 · «Mejor silenciar» crea un silencio y no un bloqueo', () => {
		// La alternativa existe y es visible solo si hay acción de silenciar.
		expect(MODAL).toMatch(/Mejor silenciar/);
		expect(MODAL).toMatch(/onsilenciar/);
		// silenciar llama a onsilenciar (nunca a onbloquear); bloquear
		// llama a onbloquear (nunca a onsilenciar).
		const silenciar = MODAL.match(/const silenciar = async \(\) => \{[^}]*\}/s)?.[0] ?? '';
		expect(silenciar).toMatch(/await onsilenciar\(\)/);
		expect(silenciar).not.toMatch(/onbloquear/);
		const bloquear = MODAL.match(/const bloquear = async \(\) => \{[^}]*\}/s)?.[0] ?? '';
		expect(bloquear).toMatch(/await onbloquear\(\)/);
		expect(bloquear).not.toMatch(/onsilenciar/);
		// Ambas acciones existen como endpoints distintos.
		expect(API).toMatch(/\/bloquear/);
		expect(API).toMatch(/\/silenciar/);
	});

	it('UI-39 · el perfil bloquea desde la ventana (CU-UI-39-01)', () => {
		expect(PERFIL).toMatch(/BloquearModal/);
		expect(PERFIL).toMatch(/bind:open=\{modalBloqueo\}/);
		expect(PERFIL).toMatch(/onbloquear=\{\(\) => worldApi\.bloquearA/);
		expect(PERFIL).toMatch(/onsilenciar=\{\(\) => worldApi\.silenciarA/);
	});
});
