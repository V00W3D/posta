// TYPE: Functional
// ROLE: Tests UI-27 — solicitudes de seguimiento.
// RESPONSIBILITY: Verificar que aceptar/rechazar actualizan el contador sin recargar.
// MAIN OPERATION: CA-UI-27-01 — quitarResuelta + rutas canónicas + botones.

import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { quitarResuelta } from '$lib/features/world/solicitudes';

describe('CA-UI-27-01: aceptar y rechazar actualizan el contador sin recargar', () => {
	it('aceptar quita la fila y baja el total en uno', () => {
		const resto = quitarResuelta(['ana', 'beto', 'cia'], 'beto');
		expect(resto).toEqual(['ana', 'cia']);
	});

	it('rechazar la última deja la lista vacía y el total en cero', () => {
		expect(quitarResuelta(['ana'], 'ana')).toEqual([]);
	});

	it('la API usa la ruta canónica GET /me/solicitudes y POST /me/solicitudes/:username', () => {
		const api = readFileSync(join(process.cwd(), 'src/lib/features/world/api.ts'), 'utf8');
		expect(api).toContain("'/me/solicitudes'");
		expect(api).toContain('/me/solicitudes/${encodeURIComponent(username)}/aceptar');
		expect(api).toContain('/me/solicitudes/${encodeURIComponent(username)}/rechazar');
	});

	it('la lista avisa el total por onconteo y resuelve con Aceptar/Rechazar', () => {
		const lista = readFileSync(
			join(process.cwd(), 'src/lib/features/world/ListaSolicitudes.svelte'),
			'utf8'
		);
		expect(lista).toContain('onconteo?.(pendientes.length)');
		expect(lista).toContain('quitarResuelta');
		const fila = readFileSync(join(process.cwd(), 'src/lib/features/world/FilaRed.svelte'), 'utf8');
		expect(fila).toContain('Aceptar');
		expect(fila).toContain('Rechazar');
	});
});
