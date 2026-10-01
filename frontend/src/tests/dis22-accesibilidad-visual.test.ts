/**
 * @module dis22-accesibilidad-visual.test
 * @description Auditoría estática de accesibilidad visual (DIS-22):
 *              landmarks + skip link, h1 único por pantalla, avisos con
 *              aria-live, Field con error asociado (aria-describedby +
 *              aria-invalid), foco visible global, prefers-reduced-motion,
 *              prefers-contrast: more y tamaño táctil mínimo 44 px.
 *              Sin axe instalado: esta suite es la auditoría automática.
 */
import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const CSS = readFileSync(join(RAIZ, 'app.css'), 'utf8');
const SHELL = readFileSync(join(RAIZ, 'lib/features/nav/Shell.svelte'), 'utf8');
const FIELD = readFileSync(join(RAIZ, 'lib/design-system/primitives/Field.svelte'), 'utf8');
const TOASTS = readFileSync(
	join(RAIZ, 'lib/design-system/primitives/ToastContainer.svelte'),
	'utf8'
);

function listar(dir: string, ext = /\.(svelte|ts|css)$/): string[] {
	const salida: string[] = [];
	for (const e of readdirSync(dir)) {
		const p = join(dir, e);
		if (statSync(p).isDirectory()) {
			if (e === 'assets') continue;
			salida.push(...listar(p, ext));
		} else if (ext.test(e)) salida.push(p);
	}
	return salida;
}

describe('DIS-22 · accesibilidad visual', () => {
	it('CA-DIS-22-01 · landmarks header/nav/main + skip link en el shell', () => {
		for (const marca of ['<header', '<nav', '<main']) expect(SHELL, marca).toContain(marca);
		expect(SHELL).toContain('#contenido');
		expect(SHELL).toMatch(/skip|saltar/i);
	});

	it('CA-DIS-22-01 · un único h1 por pantalla de ruta', () => {
		const mal: string[] = [];
		for (const archivo of listar(join(RAIZ, 'routes'), /\.svelte$/)) {
			const texto = readFileSync(archivo, 'utf8');
			const marcas = [...texto.matchAll(/<h1[\s>]/g)].map((m) => m.index ?? 0);
			if (marcas.length <= 1) continue;
			// Se permite un h1 por rama exclusiva {#if}/{:else}.
			const entre = texto.slice(marcas[0], marcas[marcas.length - 1]);
			if (!entre.includes('{:else}'))
				mal.push(`${archivo.slice(RAIZ.length + 1)}: ${marcas.length} <h1>`);
		}
		expect(mal, mal.join('\n')).toEqual([]);
	});

	it('CA-DIS-22-01 · avisos emergentes anunciados (aria-live)', () => {
		expect(TOASTS).toContain('aria-live="polite"');
	});

	it('CA-DIS-22-01 · Field: label real + error asociado con aria-describedby', () => {
		expect(FIELD).toContain('<label');
		expect(FIELD).toContain('role="alert"');
		expect(FIELD).toContain('aria-describedby');
		expect(FIELD).toContain('aria-invalid');
		expect(FIELD).toContain('-error');
	});

	it('CA-DIS-22-01 · foco visible global', () => {
		expect(CSS).toContain(':focus-visible');
	});

	it('CA-DIS-22-01 · respeta prefers-reduced-motion y prefers-contrast: more', () => {
		expect(CSS).toContain('prefers-reduced-motion');
		expect(CSS).toContain('prefers-contrast: more');
	});

	it('CA-DIS-22-01 · tamaño táctil mínimo 44 px declarado', () => {
		expect(CSS).toContain('--toque-min: 44px');
		const boton = readFileSync(
			join(RAIZ, 'lib/design-system/primitives/Button.svelte'),
			'utf8'
		);
		expect(boton).toContain('min-h-[44px]');
	});
});
