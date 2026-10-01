/**
 * Grep de CI (DIS-13 CA-13-01): ningún `Skeleton` fuera de `EstadoVista` y de los
 * componentes de tarjeta. `EstadoVista` es el único que decide estados de
 * carga; las tarjetas pueden usarlo para la imagen.
 */
import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const SRC = join(__dirname, '..', '..');
const PERMITIDOS = [
	'lib/design-system/primitives/EstadoVista.svelte',
	'lib/design-system/primitives/Skeleton.svelte',
	'routes/_diseno/+page.svelte',
	// Componentes de tarjeta: pueden usar Skeleton para la imagen (CA-DIS-13-01).
	'lib/features/postas/Papelito.svelte',
	'lib/features/postas/PostaPapel.svelte'
];

function sveltes(dir: string): string[] {
	const out: string[] = [];
	for (const e of readdirSync(dir)) {
		const p = join(dir, e);
		if (statSync(p).isDirectory()) {
			if (e === 'node_modules') continue;
			out.push(...sveltes(p));
		} else if (e.endsWith('.svelte')) out.push(p);
	}
	return out;
}

describe('DIS-13: Skeleton solo en EstadoVista y tarjetas', () => {
	it('CA-DIS-13-01: ninguna pantalla usa Skeleton directo', () => {
		const mal: string[] = [];
		for (const f of sveltes(SRC)) {
			const rel = f.replace(SRC + '/', '');
			if (PERMITIDOS.some((p) => rel.endsWith(p))) continue;
			const src = readFileSync(f, 'utf8');
			if (/<Skeleton[\s>]|from '.*Skeleton\.svelte'/.test(src)) mal.push(rel);
		}
		expect(mal).toEqual([]);
	});
	it('CA-DIS-13-02: con reduced-motion el esqueleto no anima', () => {
		const css = readFileSync(join(SRC, 'lib/design-system/primitives/Skeleton.svelte'), 'utf8');
		expect(css).toContain('prefers-reduced-motion: reduce');
		// Dentro del bloque reduced-motion la animación queda desactivada.
		const bloque = css.slice(css.indexOf('prefers-reduced-motion'));
		expect(bloque).toMatch(/animation:\s*none/);
	});
});
