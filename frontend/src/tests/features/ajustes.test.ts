import { describe, expect, it } from 'vitest';
import { AJUSTES_SECCIONES, moverSeccion, redirectLogin } from '$lib/features/ajustes/secciones';

describe('ajustes', () => {
	it('tiene las cinco secciones en orden', () => {
		expect(AJUSTES_SECCIONES.map((s) => s.id)).toEqual(['perfil', 'seguridad', 'privacidad', 'avisos', 'datos']);
	});
	it('mueve con reborde', () => {
		expect(moverSeccion(4, 1, 5)).toBe(0);
		expect(moverSeccion(0, -1, 5)).toBe(4);
		expect(moverSeccion(0, 1, 0)).toBe(-1);
	});
	it('sin sesión redirige a login con redirect', () => {
		expect(redirectLogin(true, false)).toBe('/login?redirect=/ajustes');
		expect(redirectLogin(true, true)).toBeNull();
		expect(redirectLogin(false, false)).toBeNull();
	});
});
