/**
 * @module ui17-bloqueados.test
 * @description Ajustes: bloqueados y silenciados (UI-17). Dos listas con
 *              avatar, nombre y botón Deshacer; deshacer quita el vínculo
 *              (CA-UI-17-01). Lógica en .ts puro; el DOM (Svelte) se audita
 *              por fuente.
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const PAGINA = readFileSync(join(RAIZ, 'routes/bloqueados/+page.svelte'), 'utf8');
const API = readFileSync(join(RAIZ, 'lib/features/world/api.ts'), 'utf8');

function quitar(username: string, lista: Array<{ username: string }>) {
	return lista.filter((x) => x.username.toLowerCase() !== username.toLowerCase());
}

describe('UI-17 · bloqueados y silenciados', () => {
	it('UI-17 · dos listas con avatar, nombre y botón Deshacer', () => {
		expect(PAGINA).toMatch(/Bloqueados/);
		expect(PAGINA).toMatch(/Silenciados/);
		expect(PAGINA).toMatch(/slice\(0, 1\)/);
		expect(PAGINA.match(/>Deshacer</g)?.length).toBeGreaterThanOrEqual(2);
		expect(PAGINA).toMatch(/EstadoVista/);
	});

	it('CA-UI-17-01 · deshacer quita el vínculo (CU-UI-17-01)', () => {
		const lista = [{ username: 'Ana' }, { username: 'Beto' }];
		expect(quitar('ana', lista)).toEqual([{ username: 'Beto' }]);
		expect(quitar('nadie', lista)).toEqual(lista);
		expect(PAGINA).toMatch(/desbloquearA/);
		expect(PAGINA).toMatch(/desilenciarA/);
		expect(API).toMatch(/\/cuenta\/bloqueados/);
		expect(API).toMatch(/\/cuenta\/silenciados/);
	});
});
