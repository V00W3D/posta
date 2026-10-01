import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { AJUSTES_SECCIONES, moverSeccion, redirectLogin, filtrarSecciones, urlSeccion } from '$lib/features/ajustes/secciones';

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
	it('CA-UI-13-01 · cada sección es una URL enlazable', () => {
		expect(AJUSTES_SECCIONES.map((s) => urlSeccion(s.id))).toEqual([
			'/ajustes',
			'/ajustes/seguridad',
			'/ajustes/privacidad',
			'/ajustes/avisos',
			'/ajustes/bloqueados',
			'/ajustes/apariencia',
			'/ajustes/datos',
			'/ajustes/peligrosa'
		]);
		const shell = readFileSync('src/lib/features/ajustes/AjustesShell.svelte', 'utf8');
		expect(shell).toContain('urlSeccion');
	});
	it('CA-UI-13-02 · ajustes y perfil usan el mismo ListaAtributos, no una copia', () => {
		const shell = readFileSync('src/lib/features/ajustes/AjustesShell.svelte', 'utf8');
		const perfil = readFileSync('src/routes/user/[username]/+page.svelte', 'utf8');
		expect(shell).toContain('$lib/features/world/ListaAtributos.svelte');
		expect(perfil).toContain('$lib/features/world/ListaAtributos.svelte');
		expect(shell).not.toMatch(/<dl[^>]*aria-label="Sobre mí"/);
	});
	it('CA-UI-15-01 · los interruptores de privacidad anuncian su estado', () => {
		const src = readFileSync('src/lib/features/ajustes/PrivacidadAjustes.svelte', 'utf8');
		for (const campo of ['cuenta_privada', 'aparece_en_busqueda', 'mostrar_foto', 'mostrar_bio']) {
			expect(src).toContain(`aria-checked={ajustes.${campo}}`);
			expect(src).toContain(`bind:checked={ajustes.${campo}}`);
		}
		expect(src).toContain('role="switch"');
		expect(src).toContain('bind:value={ajustes.mensajes_de}');
		expect(src).toContain('Gente que sigo');
		expect(src).toContain('bind:value={ajustes.visibilidad_default}');
		for (const v of ['publica', 'seguidores', 'cercanos', 'solo_yo']) {
			expect(src).toContain(`value="${v}"`);
		}
		expect(src).not.toMatch(/caja/);
	});
});
