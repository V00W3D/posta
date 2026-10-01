/**
 * @module dis04-capas-movimiento.test
 * @description Escala fija de apilamiento y movimiento (DIS-04): tokens
 *              --z-* con los valores de la card, duraciones y easing,
 *              entrada de hoja/modal en 220 ms y ningún z-* numérico
 *              suelto en el código. Movimiento reducido a fundido de 1 ms.
 */
import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const CSS = readFileSync(join(RAIZ, 'app.css'), 'utf8');

function listar(dir: string): string[] {
	const salida: string[] = [];
	for (const e of readdirSync(dir)) {
		const p = join(dir, e);
		if (statSync(p).isDirectory()) {
			if (e === 'assets') continue;
			salida.push(...listar(p));
		} else if (/\.(svelte|ts|css)$/.test(e)) salida.push(p);
	}
	return salida;
}

describe('DIS-04 · tokens de capas y movimiento', () => {
	it('CA-DIS-04-01 · capas con los valores de la card', () => {
		for (const [token, valor] of [
			['--z-mapa', '0'],
			['--z-mapa-overlay', '10'],
			['--z-nav', '30'],
			['--z-menu', '40'],
			['--z-hoja', '50'],
			['--z-toast', '60'],
			['--z-tooltip', '70']
		] as const) {
			expect(CSS, token).toMatch(new RegExp(`${token}:\\s*${valor};`));
		}
	});

	it('CA-DIS-04-01 · duraciones, easing y entrada de hoja/modal', () => {
		expect(CSS).toMatch(/--duration-fast:\s*110ms;/);
		expect(CSS).toMatch(/--duration-base:\s*180ms;/);
		expect(CSS).toMatch(/--duration-hoja:\s*220ms;/);
		expect(CSS).toMatch(/--duration-slow:\s*300ms;/);
		expect(CSS).toMatch(/--ease-out:\s*cubic-bezier\(0?\.4,\s*0,\s*0?\.2,\s*1\);/);
	});

	it('CA-DIS-04-01 · hoja y modal entran en 220 ms', () => {
		const modal = readFileSync(join(RAIZ, 'lib/design-system/primitives/Modal.svelte'), 'utf8');
		const hoja = readFileSync(join(RAIZ, 'lib/design-system/primitives/Hoja.svelte'), 'utf8');
		expect(modal).toMatch(/duration:\s*220/);
		expect(hoja).toMatch(/duration:\s*220/);
	});
	it('CA-DIS-04-01 · movimiento reducido a fundido de 1 ms', () => {
		expect(CSS).toMatch(/prefers-reduced-motion:\s*reduce/);
		expect(CSS).toMatch(/0\.01ms/);
	});

	it('CA-DIS-04-01 · sin z-index ni z-* numéricos fuera de los tokens', () => {
		const hallazgos: string[] = [];
		for (const archivo of listar(RAIZ)) {
			const relativo = archivo.slice(RAIZ.length + 1);
			if (relativo === 'app.css' || relativo === 'lib/features/carpeta/documento.css') continue;
			const texto = readFileSync(archivo, 'utf8');
			texto.split('\n').forEach((linea, i) => {
				const codigo = linea.split('//')[0] ?? '';
				if (/z-index\s*:\s*\d+/.test(codigo)) {
					hallazgos.push(`${relativo}:${i + 1} z-index suelto: ${codigo.trim()}`);
				}
				const m = codigo.match(/\bz-(10|20|30|40|50|100)\b/);
				if (m) hallazgos.push(`${relativo}:${i + 1} z-numérico suelto (usar z-mapa*)  : ${codigo.trim()}`);
			});
		}
		expect(hallazgos, hallazgos.join('\n')).toEqual([]);
	});
});
