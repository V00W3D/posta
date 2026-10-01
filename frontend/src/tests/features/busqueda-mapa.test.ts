/**
 * @module busquedaMapa
 * @description Búsqueda del mapa: contador y cámara al elegir resultado.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { contadorBusqueda, viajarACaja, centroMundo } from '$lib/features/world/busquedaMapa';

describe('busquedaMapa', () => {
	it('cuenta postas en cajas con singulares', () => {
		expect(contadorBusqueda(12, 5)).toBe('12 postas en 5 cajas');
		expect(contadorBusqueda(1, 1)).toBe('1 posta en 1 caja');
		expect(contadorBusqueda(0, 0)).toBe('0 postas en 0 cajas');
	});
	it('la cámara termina centrada en la caja elegida', () => {
		const cam = viajarACaja({ x: 3, y: 7 });
		expect(cam).toEqual({ x: 3.5, y: 7.5 });
		const c = centroMundo({ x: 3, y: 7 });
		expect(Number.isFinite(c.sx)).toBe(true);
		expect(Number.isFinite(c.sy)).toBe(true);
	});
	it('el mapa atenúa el resto y viaja al elegir (coincidentes + viaje cableados)', () => {
		const fondo = readFileSync(
			fileURLToPath(new URL('../../lib/features/world/CiudadFondo.svelte', import.meta.url)),
			'utf8'
		);
		expect(fondo).toContain('coincidentes');
		expect(fondo).toContain('viaje');
		const pagina = readFileSync(
			fileURLToPath(new URL('../../routes/mapa/+page.svelte', import.meta.url)),
			'utf8'
		);
		const api = readFileSync(
			fileURLToPath(new URL('../../lib/features/world/api.ts', import.meta.url)),
			'utf8'
		);
		expect(api).toContain('/mapa/buscar');
		expect(pagina).toContain('buscarMapa');
		// UI-11: el vacío vive en PanelResultados con VACIOS.mapa + «Quitar búsqueda».
		const panel = readFileSync(
			fileURLToPath(new URL('../../routes/mapa/PanelResultados.svelte', import.meta.url)),
			'utf8'
		);
		expect(panel).toContain('VACIOS.mapa');
		expect(panel).toContain('Quitar búsqueda');
	});
});
