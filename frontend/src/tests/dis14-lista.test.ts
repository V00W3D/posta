import { describe, expect, it } from 'vitest';
import { UMBRAL_CARGA_PX, debeCargarMas, hayMasDesdeTotal } from '$lib/features/world/listaProgresiva';

describe('DIS-14 lista con carga progresiva', () => {
	it('CA-DIS-14-01: pide a 600px del final y no antes', () => {
		expect(UMBRAL_CARGA_PX).toBe(600);
		expect(debeCargarMas(600, true, false, false)).toBe(true);
		expect(debeCargarMas(599, true, false, false)).toBe(true);
		expect(debeCargarMas(601, true, false, false)).toBe(false);
	});

	it('CA-DIS-14-01: no pide sin más, cargando o con error', () => {
		expect(debeCargarMas(0, false, false, false)).toBe(false);
		expect(debeCargarMas(0, true, true, false)).toBe(false);
		expect(debeCargarMas(0, true, false, true)).toBe(false);
	});

	it('fin por X-Total-Count; null sin header (fallback lote lleno)', () => {
		expect(hayMasDesdeTotal(45, 20, 20)).toBe(true);
		expect(hayMasDesdeTotal(40, 20, 20)).toBe(false);
		expect(hayMasDesdeTotal(null, 0, 20)).toBeNull();
	});
});
