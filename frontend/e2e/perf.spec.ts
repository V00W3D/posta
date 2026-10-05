// TYPE: Functional
// ROLE: Spec e2e de presupuesto de rendimiento (CA-INFRA-22-01).
// RESPONSIBILITY: Medir JS inicial de /feed (bundle de producción).
// MAIN OPERATION: Ninguna (spec): peso JS gzip ≤170KB.

import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';

const here = dirname(fileURLToPath(import.meta.url));
const frontend = join(here, '..');
const buildDir = join(frontend, 'build');
const JS_BUDGET = 170 * 1024;

/**
 * Suma gzip real de los .js iniciales del SPA de producción (lo que cita
 * build/index.html entre scripts y modulepreload). Se mide el bundle de
 * producción y no el dev sin empaquetar del harness e2e (deshonesto para
 * peso); si falta build/ se corre `bun run build` una vez.
 */
const initialJsGzip = (): { files: string[]; bytes: number } => {
	if (!existsSync(join(buildDir, 'index.html'))) {
		execFileSync('bun', ['run', 'build'], { cwd: frontend, stdio: 'pipe' });
	}
	const html = readFileSync(join(buildDir, 'index.html'), 'utf8');
	const hrefs = new Set<string>();
	for (const m of html.matchAll(/(?:src|href)="([^"]+\.js)"/g)) hrefs.add(m[1]);
	const files = [...hrefs].map((h) => join(buildDir, h.replace(/^\//, ''))).filter((f) => existsSync(f));
	let bytes = 0;
	for (const f of files) bytes += gzipSync(readFileSync(f)).length;
	return { files: files.map((f) => f.replace(buildDir, 'build')), bytes };
};

/** Peso de JavaScript inicial de /feed ≤170KB comprimidos (CA-INFRA-22-01). */
test('perf: JS inicial de /feed no supera 170KB gzip', async () => {
	test.setTimeout(300_000);
	const { files, bytes } = initialJsGzip();
	expect(
		files.length > 0,
		'sin .js iniciales en build/index.html (revisar el build de producción)'
	).toBe(true);
	expect(bytes, `JS inicial ${(bytes / 1024).toFixed(1)}KB en: ${files.join(', ')}`).toBeLessThanOrEqual(JS_BUDGET);
});
