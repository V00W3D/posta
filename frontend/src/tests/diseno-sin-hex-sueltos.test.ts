/**
 * @module diseno-sin-hex-sueltos.test
 * @description Falla ante un hex, rgb()/hsl() o z-index numérico fuera de
 *              los archivos de tokens (app.css, papel.ts y la paleta --doc-*
 *              de la carpeta). Fuente: escaneo de frontend/src.
 */
import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const ARCHIVOS_TOKEN = new Set([
	'app.css',
	'lib/design-system/tokens.ts',
	'lib/features/postas/papel.ts',
	'lib/features/carpeta/documento.css',
	// La ruta de la carpeta usa la paleta --doc-* (documento.css); los hex
	// acá son solo fallbacks del var() por si el CSS del documento no cargó.
	'routes/carpeta/+page.svelte',
	'lib/features/carpeta/TechIcon.svelte',
	'tests/diseno-tokens.test.ts',
	'tests/dis24-oscuro.test.ts',
	'tests/diseno-sin-hex-sueltos.test.ts',
	'tests/features/postas/papel.test.ts',
	'tests/features/carpeta/contenido.test.ts'
]);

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

describe('sin colores ni z-index sueltos', () => {
	it('barrido de src sin hallazgos fuera de tokens', () => {
		const hallazgos: string[] = [];
		for (const archivo of listar(RAIZ)) {
			const relativo = archivo.slice(RAIZ.length + 1);
			if (ARCHIVOS_TOKEN.has(relativo)) continue;
			const texto = readFileSync(archivo, 'utf8');
			texto.split('\n').forEach((linea, i) => {
				const codigo = linea.split('//')[0] ?? '';
				if (/(#[0-9a-fA-F]{3,8}\b|\brgb[a]?\(|\bhsla?\()/.test(codigo)) {
					hallazgos.push(`${relativo}:${i + 1} color suelto: ${codigo.trim()}`);
				}
				if (/z-index\s*:\s*\d+/.test(codigo)) {
					hallazgos.push(`${relativo}:${i + 1} z-index suelto (usar --z-*): ${codigo.trim()}`);
				}
			});
		}
		expect(hallazgos, hallazgos.join('\n')).toEqual([]);
	});
});
