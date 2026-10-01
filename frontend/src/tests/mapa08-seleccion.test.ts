// TYPE: Functional
// ROLE: Verificación MAPA-08 (hover/selección de cubos).
// RESPONSIBILITY: Solo probar clic→selección→tarjeta, suelo→cierre y área con elevación.
// MAIN OPERATION: componer golpear + seleccionarCubo + areaClicCubo.
import { describe, expect, it } from 'vitest';
import { areaClicCubo, seleccionarCubo } from '$lib/features/world/cubo';
import { golpear, type CajaPantalla } from '$lib/features/world/hitTest';

function cajas(): CajaPantalla[] {
	const a = areaClicCubo(100, 200, 65, 32.5, 12, 35);
	return [
		{ ...a, username: 'ana' },
		{ x: 400, y: 400, w: 40, h: 20, username: 'bea' }
	];
}

describe('MAPA-08 hover y selección', () => {
	it('CA-MAPA-08-01: clic selecciona y abre la tarjeta; clic en el suelo la cierra', () => {
		const cs = cajas();
		// clic sobre ana → golpear devuelve ana, selección la elige (abrir tarjeta = onterreno)
		const u = golpear(cs, 100, 160);
		expect(u).toBe('ana');
		expect(seleccionarCubo(null, u)).toBe('ana');
		// clic en suelo vacío → null, selección se limpia (cerrar tarjeta = onvacio)
		const vacio = golpear(cs, 10, 10);
		expect(vacio).toBeNull();
		expect(seleccionarCubo('ana', vacio)).toBeNull();
		// un solo cubo seleccionado: clic en otro cambia, no suma
		expect(seleccionarCubo('ana', 'bea')).toBe('bea');
	});
	it('CA-MAPA-08-02: el área de clic incluye la elevación del cubo', () => {
		const base = areaClicCubo(100, 200, 65, 32.5, 12, 0);
		const alta = areaClicCubo(100, 200, 65, 32.5, 12, 35);
		expect(alta.y).toBeLessThan(base.y);
		expect(alta.h).toBeGreaterThan(base.h);
		// punto en la franja elevada solo lo cubre el área con elevación
		const py = base.y - 10;
		const enAlta = py >= alta.y && py <= alta.y + alta.h;
		const enBase = py >= base.y && py <= base.y + base.h;
		expect(enAlta).toBe(true);
		expect(enBase).toBe(false);
		expect(golpear([{ ...alta, username: 'ana' }], 100, py)).toBe('ana');
		expect(golpear([{ ...base, username: 'ana' }], 100, py)).toBeNull();
	});
});
