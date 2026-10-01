// TYPE: Functional
// ROLE: Tests UI-26 — filas de seguidores/seguidos.
// RESPONSIBILITY: Verificar que el botón de cada fila refleja el vínculo real.
// MAIN OPERATION: CA-UI-26-01 — etiqueta por estado + FilaRed usa BotonSeguir.

import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { etiquetaVinculo } from '$lib/features/world/vinculo';

describe('CA-UI-26-01: el botón de cada fila refleja el vínculo real', () => {
	it('ninguno → Seguir, sigue → Siguiendo, pendiente → Solicitado', () => {
		expect(etiquetaVinculo('ninguno')).toBe('Seguir');
		expect(etiquetaVinculo('sigue')).toBe('Siguiendo');
		expect(etiquetaVinculo('pendiente')).toBe('Solicitado');
	});

	it('FilaRed delega en BotonSeguir (vínculo real de GET vinculo), no en texto fijo', () => {
		const fila = readFileSync(join(process.cwd(), 'src/lib/features/world/FilaRed.svelte'), 'utf8');
		expect(fila).toContain('BotonSeguir');
		expect(fila).not.toMatch(/>Seguir</);
	});
});
