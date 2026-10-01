/**
 * @module dis03-espaciado.test
 * @description CA-DIS-03-01: tokens de espaciado, radios y elevación
 *              (DIS-03). Verifica que app.css defina las escalas y que no
 *              haya radios ni sombras fuera de los tokens en la app.
 */
import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const SRC = join(__dirname, '..');
const CSS = readFileSync(join(SRC, 'app.css'), 'utf8');

function archivos(dir: string, acc: string[] = []): string[] {
	for (const e of readdirSync(dir)) {
		const p = join(dir, e);
		if (statSync(p).isDirectory()) {
			if (e === 'assets') continue;
			archivos(p, acc);
		} else if (/\.(svelte|ts|css)$/.test(e) && !/\.test\./.test(e)) acc.push(p);
	}
	return acc;
}

// Excepciones justificadas (no son elevación de la escala DIS-03):
// - app.css: define los tokens; foco/field/foco-oscuro son anillos de
//   accesibilidad, scrollbar es chrome del navegador.
// - features/carpeta/**, routes/carpeta/**, documento.css: documento
//   impreso A4 con paleta --doc-* propia, fuera del tema de la app.
// - leaflet.ts: marcador del mapa dibujado en HTML inline.
// - Pin/chincheta de PostaPapel (sombra 3D del objeto), indicador de
//   pestaña Tabs (inset tab), anillo de Avatar (foco), sello activo
//   CategoryFilter (doble borde inset del sello de goma).
const EXCEPCIONES_SOMBRA = [
	'app.css',
	'carpeta',
	'documento.css',
	'leaflet.ts',
	'PostaPapel.svelte',
	'Papelito.svelte',
	'Tabs.svelte',
	'Avatar.svelte',
	'CategoryFilter.svelte'
];

describe('DIS-03: escalas definidas en app.css', () => {
	it('espaciado base 4px: 4, 8, 12, 16, 24, 32, 48, 64', () => {
		for (const [v, rem] of [
			['--space-1', '0.25rem'],
			['--space-2', '0.5rem'],
			['--space-3', '0.75rem'],
			['--space-4', '1rem'],
			['--space-6', '1.5rem'],
			['--space-8', '2rem'],
			['--space-12', '3rem'],
			['--space-16', '4rem']
		] as const) {
			expect(CSS, v).toContain(`${v}: ${rem}`);
		}
	});
	it('radios xs 2, sm 3, md 5, lg 8, full', () => {
		for (const t of [
			'--radius-xs: 2px',
			'--radius-sm: 3px',
			'--radius-md: 5px',
			'--radius-lg: 8px',
			'--radius-full: 9999px'
		]) {
			expect(CSS, t).toContain(t);
		}
	});
	it('elevación sm, md, lg, lift', () => {
		for (const t of ['--shadow-sm:', '--shadow-md:', '--shadow-lg:', '--shadow-lift:']) {
			expect(CSS, t).toContain(t);
		}
	});
});

describe('CA-DIS-03-01: sin radios ni sombras fuera de los tokens', () => {
	const files = archivos(SRC);
	it('sin border-radius literal (solo tokens, 0 o 50%)', () => {
		const mal: string[] = [];
		for (const f of files) {
			if (f.includes('carpeta') || f.includes('assets')) continue;
			const src = readFileSync(f, 'utf8');
			for (const m of src.matchAll(/border-radius\s*:\s*([^;]+);/g)) {
				const v = m[1].trim();
				if (/var\(--radius-|^0([a-z%]*)?$|^50%$|^\{radius\}$/.test(v)) continue;
				mal.push(`${f}: border-radius: ${v}`);
			}
		}
		expect(mal, mal.join('\n')).toEqual([]);
	});
	it('sin box-shadow/drop-shadow literal fuera de excepciones', () => {
		const mal: string[] = [];
		for (const f of files) {
			if (EXCEPCIONES_SOMBRA.some((e) => f.includes(e))) continue;
			const src = readFileSync(f, 'utf8');
			for (const m of src.matchAll(/(box-shadow|drop-shadow)\s*:\s*([^;]+);/g)) {
				const v = m[2].trim();
				if (/var\(--shadow-|^none$/.test(v)) continue;
				mal.push(`${f}: ${m[1]}: ${v}`);
			}
		}
		expect(mal, mal.join('\n')).toEqual([]);
	});
});
