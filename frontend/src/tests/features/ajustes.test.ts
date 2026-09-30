import { describe, expect, it } from 'vitest';
import { AJUSTES_SECCIONES, moverSeccion, redirectLogin, filtrarSecciones } from '$lib/features/ajustes/secciones';

describe('ajustes', () => {
	it('tiene las ocho secciones en orden con zona peligrosa última', () => {
		expect(AJUSTES_SECCIONES.map((s) => s.id)).toEqual([
			'perfil',
			'seguridad',
			'privacidad',
			'avisos',
			'bloqueados',
			'apariencia',
			'datos',
			'peligrosa'
		]);
		expect(AJUSTES_SECCIONES.at(-1)?.peligro).toBe(true);
	});
	it('mueve con reborde', () => {
		expect(moverSeccion(7, 1, 8)).toBe(0);
		expect(moverSeccion(0, -1, 8)).toBe(7);
		expect(moverSeccion(0, 1, 0)).toBe(-1);
	});
	it('sin sesión redirige a login con redirect', () => {
		expect(redirectLogin(true, false)).toBe('/login?redirect=/ajustes');
		expect(redirectLogin(true, false, '/ajustes/privacidad')).toBe('/login?redirect=/ajustes/privacidad');
		expect(redirectLogin(true, true)).toBeNull();
		expect(redirectLogin(false, false)).toBeNull();
	});
	it('el buscador encuentra por título y por clave sin tildes', () => {
		expect(filtrarSecciones('').length).toBe(8);
		expect(filtrarSecciones('privacidad').map((s) => s.id)).toEqual(['privacidad']);
		expect(filtrarSecciones('telefono').map((s) => s.id)).toContain('seguridad');
		expect(filtrarSecciones('baja').map((s) => s.id)).toContain('peligrosa');
		expect(filtrarSecciones('zzz')).toEqual([]);
	});
});
