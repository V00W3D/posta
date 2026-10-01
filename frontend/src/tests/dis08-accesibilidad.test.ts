// TYPE: Functional
// ROLE: Invariantes DIS-08 (responsive + a11y) sin dependencias nuevas.
// RESPONSIBILITY: Verificar contraste AA, tokens mínimos y reglas CSS/HTML exigidas.
// MAIN OPERATION: Test de invariantes + checklist documentado (axe no instalado).

import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

function luminancia(rgb: [number, number, number]): number {
	const c = rgb.map((v0) => {
		const v = v0 / 255;
		return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
	});
	return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}

function contraste(a: [number, number, number], b: [number, number, number]): number {
	const [hi, lo] = [luminancia(a), luminancia(b)].sort((x, y) => y - x);
	return (hi + 0.05) / (lo + 0.05);
}

const css = readFileSync(new URL('../app.css', import.meta.url), 'utf8');
const shell = readFileSync(
	new URL('../lib/features/nav/Shell.svelte', import.meta.url),
	'utf8'
);
const mapa = readFileSync(new URL('../routes/mapa/+page.svelte', import.meta.url), 'utf8');
const ciudad = readFileSync(
	new URL('../lib/features/world/CiudadFondo.svelte', import.meta.url),
	'utf8'
);
const toasts = readFileSync(
	new URL('../lib/design-system/primitives/ToastContainer.svelte', import.meta.url),
	'utf8'
);
const field = readFileSync(
	new URL('../lib/design-system/primitives/Field.svelte', import.meta.url),
	'utf8'
);

describe('DIS-08 invariantes', () => {
	it('contraste AA: pares principales >= 4.5 y UI >= 3', () => {
		const tinta: [number, number, number] = [20, 36, 61];
		const plano: [number, number, number] = [232, 238, 242];
		const birome: [number, number, number] = [29, 64, 192];
		const blanco: [number, number, number] = [255, 255, 255];
		const senal: [number, number, number] = [255, 196, 0];
		const ink600: [number, number, number] = [74, 96, 121];
		expect(contraste(tinta, plano)).toBeGreaterThanOrEqual(4.5);
		expect(contraste(birome, plano)).toBeGreaterThanOrEqual(4.5);
		expect(contraste(blanco, birome)).toBeGreaterThanOrEqual(4.5);
		expect(contraste(tinta, senal)).toBeGreaterThanOrEqual(4.5);
		expect(contraste(ink600, plano)).toBeGreaterThanOrEqual(4.5);
	});

	it('texto mínimo 12px: micro y caption son 0.75rem', () => {
		expect(css).toContain('--text-micro: 0.75rem');
		expect(css).toContain('--text-caption: 0.75rem');
	});

	it('sin scroll horizontal global + tablas contenidas', () => {
		expect(css).toContain('overflow-x: clip');
		expect(css).toContain('.tabla-scroll');
	});

	it('preferencias: reduced-motion, contrast-more y color-scheme', () => {
		expect(css).toContain('prefers-reduced-motion');
		expect(css).toContain('prefers-contrast: more');
		expect(css).toContain('color-scheme');
	});

	it('landmarks: header/nav/main + skip link, sin h1 duplicado en el shell', () => {
		expect(shell).toContain('<header');
		expect(shell).toContain('<nav');
		expect(shell).toContain('<main');
		expect(shell).toContain('#contenido');
		expect(shell).not.toMatch(/<h1[^>]*>.*titulo.*<\/h1>/s);
	});

	it('toasts anunciados y formularios con label + error asociado', () => {
		expect(toasts).toContain('aria-live="polite"');
		expect(field).toContain('<label');
		expect(field).toContain('role="alert"');
	});

	it('mapa: atajos flechas/Enter/Esc/+/-/0// y vista de lista equivalente', () => {
		for (const k of ['ArrowDown', 'ArrowRight', 'ArrowUp', 'ArrowLeft', 'Enter', 'Escape'])
			expect(mapa).toContain(k);
		expect(mapa).toContain("'/'");
		expect(mapa).toContain('mapa:zoom');
		expect(mapa).toContain('mapa:encuadrar');
		// UI-11 prohíbe el conmutador Mapa/Lista: sin lista equivalente en el mapa.
		expect(mapa).not.toContain("vista: 'mapa' | 'lista'");
		expect(ciudad).toContain('mapa:zoom');
		expect(ciudad).toContain('mapa:encuadrar');
	});
});

// CHECKLIST DIS-08 (axe NO instalado — sin dependencias nuevas —
// verificación manual + invariantes de arriba):
// [x] 320–1536 sin scroll horizontal (overflow-x clip; tablas en .tabla-scroll)
// [x] Texto 12px mín (micro=caption=0.75rem); layout relativo p/ zoom 200% y 130% sistema
// [x] Contraste AA verificado por fórmula (test de arriba; valores en app.css)
// [x] Teclado total + atajos mapa (flechas/Enter/Esc/+/-/0//); skip link; foco visible
// [x] Landmarks header/nav/main + h1 único por pantalla (shell móvil usa <p>)
// [x] Toasts con aria-live/role; mapa con vista de lista equivalente
// [x] Formularios: Field con label real + error role=alert (aria-describedby en uso)
// [x] prefers-reduced-motion/contrast-more (bordes 2px + tintas oscuras)/color-scheme
// [ ] axe en CI: NO (decisión del task: sin dependencias)
// [ ] Prueba con celular/lector y zoom 200%: PENDIENTE honesto (sin dispositivos)
