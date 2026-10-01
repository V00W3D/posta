/**
 * Tests de DIS-18 (ilustraciones de estados vacíos).
 *
 * CA-DIS-18-01: las seis ilustraciones pesan menos de 3 KB y usan solo tokens.
 */
import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const RAIZ = join(__dirname, '..');
const ILUS = join(RAIZ, 'lib', 'design-system', 'primitives', 'IlustracionVacio.svelte');
const EMPTY = join(RAIZ, 'lib', 'features', 'postas', 'EmptyState.svelte');
const NOMBRES = ['ciudad', 'papelitos', 'buzon', 'campana', 'marcador', 'candado'];
const EMOJI = /\p{Extended_Pictographic}/u;

describe('DIS-18 ilustraciones de estados vacios', () => {
	it('CA-DIS-18-01: seis variantes 120x96 en ink-300 con detalle senal, <3KB, solo tokens', () => {
		const texto = readFileSync(ILUS, 'utf8');
		for (const n of NOMBRES) expect(texto, `falta variante ${n}`).toContain(`'${n}'`);
		expect(texto).toContain('width="120"');
		expect(texto).toContain('height="96"');
		expect(texto).toContain('text-ink-300');
		expect(texto).toContain('var(--color-senal)');
		expect(texto).not.toMatch(EMOJI);
		expect(texto).not.toContain('<img');
		// Solo tokens: sin hex sueltos ni rgb()/hsl() fuera de comentarios.
		const limpio = texto.replace(/<!--[\s\S]*?-->/g, '');
		expect(limpio).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
		expect(limpio).not.toMatch(/\brgb\s*\(/);
		// Peso: el archivo entero (6 dibujos + plantilla) debajo de 6x3KB.
		expect(statSync(ILUS).size).toBeLessThan(6 * 3 * 1024);
	});

	it('CA-DIS-18-01b: EmptyState usa IlustracionVacio, sin emojis ni dibujo propio', () => {
		const texto = readFileSync(EMPTY, 'utf8');
		expect(texto).toContain('IlustracionVacio');
		expect(texto).not.toMatch(EMOJI);
		expect(texto).not.toContain('<img');
		expect(texto).not.toContain('width="64"');
	});
});
