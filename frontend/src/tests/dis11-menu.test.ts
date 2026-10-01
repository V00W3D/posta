/**
 * @module dis11-menu.test
 * @description Menú desplegable (DIS-11): flechas con wrap, Home/End,
 *              Enter nativo y medidas de la card desde la fuente.
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { indiceSiguiente } from '../lib/design-system/primitives/menu-nav';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const MENU = readFileSync(join(RAIZ, 'lib/design-system/primitives/Menu.svelte'), 'utf8');

describe('DIS-11 · menú desplegable', () => {
	it('CA-DIS-11-01 · flechas recorren los ítems con wrap circular', () => {
		expect(indiceSiguiente(0, 3, 'ArrowDown')).toBe(1);
		expect(indiceSiguiente(2, 3, 'ArrowDown')).toBe(0);
		expect(indiceSiguiente(0, 3, 'ArrowUp')).toBe(2);
		expect(indiceSiguiente(1, 3, 'ArrowUp')).toBe(0);
		expect(indiceSiguiente(0, 3, 'Home')).toBe(0);
		expect(indiceSiguiente(0, 3, 'End')).toBe(2);
		expect(indiceSiguiente(0, 0, 'ArrowDown')).toBe(-1);
	});

	it('CA-DIS-11-01 · Enter activa (botón nativo) y Esc/foco-out cierran', () => {
		expect(MENU).toMatch(/role="menu"/);
		expect(MENU).toMatch(/role="menuitem"/);
		expect(MENU).toMatch(/onKeyItems/);
		expect(MENU).toMatch(/ArrowDown/);
		expect(MENU).toMatch(/ArrowUp/);
		expect(MENU).toMatch(/Escape/);
		expect(MENU).toMatch(/onfocusout/);
		expect(MENU).toMatch(/aria-haspopup="menu"/);
		expect(MENU).toMatch(/aria-expanded/);
	});

	it('CA-DIS-11-01 · medidas de la card: 220px, radio md, sombra md, ítems 40px, hoja en celular', () => {
		expect(MENU).toMatch(/width:\s*220px/);
		expect(MENU).toMatch(/rounded-md/);
		expect(MENU).toMatch(/shadow-md/);
		expect(MENU).toMatch(/h-10/);
		expect(MENU).toMatch(/max-width:\s*639px/);
		expect(MENU).toMatch(/text-danger/);
	});
});
