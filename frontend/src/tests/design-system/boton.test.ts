/**
 * Tests de DIS-07 (botón).
 *
 * CA-DIS-07-01: fuente de Button cubre las 5 variantes, 3 tamaños y los
 * estados (hover/active/foco/deshabilitado/cargando); `/_diseno` los muestra.
 * CA-DIS-07-02: el botón cargando conserva texto, spinner de 16px y ancho
 * (nowrap + spinner fijo + aria-busy). Visual con autor en [~].
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const BTN = join(__dirname, '..', '..', 'lib', 'design-system', 'primitives', 'Button.svelte');
const DISENO = join(__dirname, '..', '..', 'routes', '_diseno', '+page.svelte');

describe('DIS-07 boton', () => {
	it('CA-DIS-07-01: variantes, tamanos y estados en fuente y pagina de referencia', () => {
		const src = readFileSync(BTN, 'utf8');
		for (const v of ['principal', 'brand', 'secondary', 'texto', 'danger'])
			expect(src, `variante ${v}`).toContain(v);
		expect(src).toContain('h-8');
		expect(src).toContain('h-10');
		expect(src).toContain('h-12');
		expect(src).toContain('px-4');
		expect(src).toContain('rounded-md');
		expect(src).toContain('hover:');
		expect(src).toContain('active:translate-y-[1px]');
		expect(src).toContain('focus-visible:');
		expect(src).toContain('outline-brand');
		expect(src).toContain('disabled:bg-disabled-bg');
		expect(src).toContain('disabled:text-disabled-ink');
		expect(src).toContain('cursor-not-allowed');
		expect(src).toContain('aria-busy');
		expect(src).toContain('min-h-[44px]');
		expect(src).toContain('[&_svg]:size-4');
		const ref = readFileSync(DISENO, 'utf8');
		for (const v of ['principal', 'brand', 'secondary', 'texto', 'danger'])
			expect(ref, `referencia ${v}`).toContain(`'${v}'`);
		expect(ref).toContain('size="sm"');
		expect(ref).toContain('size="md"');
		expect(ref).toContain('size="lg"');
		expect(ref).toContain('loading');
		expect(ref).toContain('disabled');
	});

	it('CA-DIS-07-02: cargando conserva texto, spinner 16px y ancho', () => {
		const src = readFileSync(BTN, 'utf8');
		expect(src).toContain('h-4 w-4');
		expect(src).toContain('animate-spin');
		expect(src).toContain('aria-hidden');
		expect(src).toContain('{@render children()}');
		expect(src).toContain('whitespace-nowrap');
		expect(src).toContain('aria-busy={loading');
		expect(src).toContain('disabled={disabled || loading}');
	});
});
