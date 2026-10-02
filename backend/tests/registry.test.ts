// TYPE: Functional
// ROLE: Tests del registro api/*: ningún endpoint huérfano.
// RESPONSIBILITY: Fallar si un archivo de api/modules exporta un contrato
// que index.ts no registra (ruta que existe pero nunca se monta).
// MAIN OPERATION: bun test registry (lee fuentes, sin DB).

import { describe, expect, test } from 'bun:test';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const API = join(import.meta.dir, '..', 'src', 'api', 'modules');

const files: string[] = [];
const walk = (dir: string): void => {
	for (const e of readdirSync(dir)) {
		const p = join(dir, e);
		if (statSync(p).isDirectory()) walk(p);
		else if (e.endsWith('.ts')) files.push(p);
	}
};

describe('api registry', () => {
	test('todo contrato exportado está registrado en index.ts', () => {
		walk(API);
		const index = readFileSync(join(import.meta.dir, '..', 'src', 'api', 'index.ts'), 'utf8');
		const missing: string[] = [];
		for (const f of files) {
			const src = readFileSync(f, 'utf8');
			for (const m of src.matchAll(/export const ([A-Za-z]+Contract) =/g)) {
				if (!index.includes(m[1])) missing.push(`${f.split('api/modules/')[1]}:${m[1]}`);
			}
		}
		expect(missing).toEqual([]);
	});
});
