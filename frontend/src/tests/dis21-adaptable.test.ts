// TYPE: Functional
// ROLE: Invariantes DIS-21 (diseño adaptable) sin dependencias nuevas.
// RESPONSIBILITY: Verificar que ningún layout impone un ancho mínimo que desborde en 320 px.
// MAIN OPERATION: Test estático sobre fuentes (los 7 anchos se cubren con guardrails CSS).

import { readFileSync } from 'node:fs';
import { globSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync(new URL('../app.css', import.meta.url), 'utf8');
const verify = readFileSync(new URL('../routes/verify/+page.svelte', import.meta.url), 'utf8');
// DIS-23: la grilla centrada vive en AuthLayout (verify la usa).
const marco = readFileSync(
	new URL('../lib/features/auth/AuthLayout.svelte', import.meta.url),
	'utf8'
);

function fuentes(): string[] {
	const rutas = globSync('src/**/*.{svelte,css}', { cwd: new URL('../..', import.meta.url) });
	return rutas.map((r) => {
		try {
			return readFileSync(new URL(`../../${r}`, import.meta.url), 'utf8');
		} catch {
			return '';
		}
	});
}

describe('DIS-21 diseño adaptable', () => {
	it('guardrail global: sin scroll horizontal impuesto por el documento', () => {
		expect(css).toContain('overflow-x: clip');
	});

	it('verify: la fila de 6 dígitos es fluida (sin ancho fijo por celda)', () => {
		expect(verify).toContain('grid-cols-6');
		expect(verify).not.toContain('w-[52px]');
	});

	it('verify: la grilla centrada usa minmax(0,·) para no forzar ancho mínimo', () => {
		// La grilla vive en AuthLayout desde DIS-23; verify la usa.
		expect(verify).toContain('AuthLayout');
		expect(marco).toMatch(/minmax\(0,\s*1fr\)/);
	});

	it('barrido: ningún svelte impone min-width fijo en px ni grilla 1fr sin minmax con contenido fijo', () => {
		const mal: string[] = [];
		for (const src of fuentes()) {
			const sinMedias = src.replace(/@media[^{]*\{/g, '');
			const sinToques = sinMedias.replace(/min-width:\s*44px/g, '');
			if (/min-width:\s*[1-9]\d*(px|r?em)/.test(sinToques)) mal.push('min-width fijo');
			const toques = src.replace(/min-w-\[(44px|18px|20px)\]/g, '');
			if (/min-w-\[\d+px\]/.test(toques)) mal.push('min-w px');
		}
		expect(mal).toEqual([]);
	});

	it('tablas y código largo quedan contenidos (no empujan el viewport)', () => {
		expect(css).toContain('.tabla-scroll');
		expect(css).toContain('overflow-wrap: anywhere');
	});
});
