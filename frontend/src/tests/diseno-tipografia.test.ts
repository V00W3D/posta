/**
 * @module diseno-tipografia.test
 * @description Escala tipográfica DIS-02: verifica los 9 peldaños en app.css
 *              y que design-system + app.css no usen tamaños fuera de escala.
 *              Fuente del sistema hasta DEC-01 (gancho en app.css).
 */
import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const APP_CSS = readFileSync(join(RAIZ, 'app.css'), 'utf8');

// Peldaños DIS-02 (px): display-xl 44, display-lg 30, display 24,
// display-sm 20, body-lg 17, body 15, button-sm 13, caption 12.
// micro: la card dice 11px pero DIS-08 exige mínimo 12px y su test fija
// micro=caption=0.75rem — contradicción elevada al autor (ver PENDIENTE);
// hasta entonces rige lo vigente (0.75rem).
const ESPERADOS: Array<[string, string]> = [
	['--text-display-xl', '2.75rem'],
	['--text-display-lg', '1.875rem'],
	['--text-display', '1.5rem'],
	['--text-display-sm', '1.25rem'],
	['--text-body-lg', '1.0625rem'],
	['--text-body', '0.9375rem'],
	['--text-button-sm', '0.8125rem'],
	['--text-caption', '0.75rem'],
	['--text-micro', '0.75rem']
];

function listar(dir: string): string[] {
	const salida: string[] = [];
	for (const e of readdirSync(dir)) {
		const p = join(dir, e);
		if (statSync(p).isDirectory()) salida.push(...listar(p));
		else if (/\.(svelte|ts|css)$/.test(e)) salida.push(p);
	}
	return salida;
}

describe('CA-DIS-02-01 escala tipográfica', () => {
	for (const [token, valor] of ESPERADOS) {
		it(`${token} = ${valor}`, () => {
			expect(APP_CSS).toContain(`${token}: ${valor}`);
		});
	}
	it('display usa sistema con gancho DEC-01 documentado', () => {
		expect(APP_CSS).toContain('--font-display');
		expect(APP_CSS).toContain('GANCHO DEC-01');
	});
	it('sin tamaños fuera de escala en design-system + app.css', () => {
		const dirs = [join(RAIZ, 'lib/design-system'), join(RAIZ, 'app.css')];
		const archivos = dirs.flatMap((d) =>
			statSync(d).isDirectory() ? listar(d) : [d]
		);
		const hallazgos: string[] = [];
		for (const archivo of archivos) {
			const relativo = archivo.slice(RAIZ.length + 1);
			const texto = readFileSync(archivo, 'utf8');
			texto.split('\n').forEach((linea, i) => {
				// Tamaños proporcionales calculados (p.ej. iniciales del Avatar
				// escalan con la prop `tamano`): no son peldaños de escala.
				if (/\{Math\.(round|max|min)/.test(linea)) return;
				const codigo = linea.split('//')[0] ?? '';
				// font-size literal con px/rem/pt fuera de var(--text-*): no va.
				const m = codigo.match(/font-size\s*:\s*([^;]+);/);
				if (m && !/var\(--text-/.test(m[1])) {
					hallazgos.push(`${relativo}:${i + 1} tamaño suelto: ${codigo.trim()}`);
				}
				// Clases Tailwind arbitrarias de tamaño: text-[11px] etc.
				const t = codigo.match(/text-\[[^\]]+\]/);
				if (t) hallazgos.push(`${relativo}:${i + 1} clase suelta: ${t[0]}`);
				// --font-* inexistente (p.ej. --font-caption en vez de --text-caption)
				const f = codigo.match(/var\(--font-(display|body)\b/) ? null : codigo.match(/var\(--font-[a-z-]+\)/);
				if (f) hallazgos.push(`${relativo}:${i + 1} token inexistente: ${f[0]}`);
			});
		}
		expect(hallazgos, hallazgos.join('\n')).toEqual([]);
	});
});
