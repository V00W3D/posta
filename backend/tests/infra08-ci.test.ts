// TYPE: Functional
// ROLE: Tests de aceptación INFRA-08 (pipeline de integración continua).
// RESPONSIBILITY: Probar CA-INFRA-08-01 (el workflow corre en cada PR) y CA-INFRA-08-02 (workflow y `bun run ci` con los mismos pasos).
// MAIN OPERATION: bun test tests/infra08-ci.test.ts (solo lee ci.yml y package.json, sin base de datos).

import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const RAIZ = join(import.meta.dir, '..', '..');
const CI_YML = readFileSync(join(RAIZ, '.github', 'workflows', 'ci.yml'), 'utf8');
const PKG_TXT = readFileSync(join(RAIZ, 'package.json'), 'utf8');
// `bun run ci` en texto plano (se evita JSON.parse: el parser de Bun
// rechaza este package.json aunque sea JSON válido con tabs).
const CI_SCRIPT = (PKG_TXT.split('\n').find((l) => l.includes('"ci"')) ?? '');

// Pasos que la card exige: instalación, tests, tipos, lint, build,
// migraciones, db:drift y chequeos por búsqueda de texto.
const PASOS = [
	'bun install',
	'bun run test',
	'bun run typecheck',
	'lint',
	'build',
	'db:migrate',
	'db:drift',
	'ci-greps.sh'
];

describe('INFRA-08: pipeline de integración continua', () => {
	test('CA-INFRA-08-01: el workflow corre en cada pull request y en main', () => {
		expect(CI_YML).toContain('pull_request');
		expect(CI_YML).toContain('branches: [main]');
		// Cada paso sin `continue-on-error`: un paso en rojo bloquea el merge.
		expect(CI_YML).not.toContain('continue-on-error');
	});

	test('CA-INFRA-08-02: workflow y `bun run ci` ejecutan los mismos pasos', () => {
		for (const paso of PASOS) {
			expect(CI_YML).toContain(paso);
			expect(CI_SCRIPT).toContain(paso);
		}
		// Los greps viven en un solo script invocado desde ambos lados.
		expect(CI_YML).toContain('sh backend/scripts/ci-greps.sh');
		expect(CI_SCRIPT).toContain('sh backend/scripts/ci-greps.sh');
	});
});
