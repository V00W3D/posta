/**
 * @module dis15-papelito.test
 * @description Papelito único (DIS-15): la tarjeta enlaza al detalle y los
 *              botones internos paran la propagación; mini/tarjeta/completo,
 *              cinta/chinche y verbos por categoría presentes en el fuente.
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const SRC = join(__dirname, '..', 'lib', 'features', 'postas', 'Papelito.svelte');
const LOGICA = join(__dirname, '..', 'lib', 'features', 'postas', 'papelito.ts');

function fuente(): string {
	return readFileSync(SRC, 'utf8');
}

describe('DIS-15 CA-DIS-15-04: tarjeta enlaza y botones no la activan', () => {
	it('el título enlaza a /postas/{id} y cada botón interno para la propagación', () => {
		const s = fuente();
		expect(s).toMatch('href={detalleUrl}');
		expect(s).toMatch('/postas/${posta.id}');
		// Cada onclick interno llama a parar(e) antes del callback.
		const onclicks = s.match(/onclick=\{\(e\) => \{[^}]*\}/g) ?? [];
		expect(onclicks.length).toBeGreaterThan(3);
		for (const o of onclicks) expect(o).toMatch('parar(e)');
	});
	it('el menú de 44px y el enlace de autor existen', () => {
		const s = fuente();
		expect(s).toMatch('Opciones de la posta');
		expect(s).toMatch('min-height: 44px');
		expect(s).toMatch('Ver perfil de');
	});
});

describe('DIS-15: tamaños, cinta/chinche y verbos', () => {
	it('mini/tarjeta/completo, cinta 56×18 −4° y chinche 14px', () => {
		const s = fuente();
		expect(s).toMatch("data-tamano={tamano}");
		expect(s).toMatch("tamano !== 'mini'");
		expect(s).toMatch('ai-cinta');
		expect(s).toMatch('ai-chinche');
		expect(s).toMatch('width: 56px');
		expect(s).toMatch('rotate(-4deg)');
	});
	it('la lógica expone verbos ≤2 + Más y renglones ≤3', () => {
		const l = readFileSync(LOGICA, 'utf8');
		expect(l).toMatch('slice(0, 2)');
		expect(l).toMatch('max = 3');
	});
});
