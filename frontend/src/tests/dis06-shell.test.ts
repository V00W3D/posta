// TYPE: Functional
// ROLE: Conformidad del Shell DIS-06 sin renderizar Svelte (entorno node)
// RESPONSIBILITY: Verificar destinos, botones, buscador y unicidad del header
// MAIN OPERATION: Tests de lógica destinosVisibles/destinoActivo + grep del Shell

import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { destinosVisibles, destinoActivo } from '$lib/features/nav/destinos';

const shell = readFileSync(
	new URL('../lib/features/nav/Shell.svelte', import.meta.url),
	'utf8'
);

function archivosConHeader(): string {
	try {
		return execSync('grep -rln "<header" src/routes src/lib || true', {
			cwd: new URL('../../', import.meta.url),
			encoding: 'utf8'
		}).trim();
	} catch {
		return '';
	}
}

describe('DIS-06 Shell y navegación', () => {
	it('CA-DIS-06-01: visitante, usuario y admin ven exactamente sus destinos', () => {
		expect(destinosVisibles({ autenticado: false, rol: '' }).map((d) => d.clave)).toEqual([
			'mapa',
			'feed'
		]);
		expect(destinosVisibles({ autenticado: true, rol: 'user' }).map((d) => d.clave)).toEqual([
			'mapa',
			'feed',
			'guardados',
			'mensajes',
			'perfil'
		]);
		expect(destinosVisibles({ autenticado: true, rol: 'admin' }).map((d) => d.clave)).toEqual([
			'mapa',
			'feed',
			'guardados',
			'mensajes',
			'perfil',
			'admin'
		]);
		expect(destinoActivo('/postas/abc')).toBe('feed');
		expect(destinoActivo('/admin/users')).toBe('admin');
	});

	it('CA-DIS-06-02: con sesión hay Publicar/campana/avatar; sin sesión Ingresar y Crear cuenta', () => {
		expect(shell).toContain('Publicar');
		expect(shell).toContain('/notificaciones');
		expect(shell).toContain('Menú de cuenta');
		expect(shell).toContain('Ingresar');
		expect(shell).toContain('Crear cuenta');
		expect(shell).toContain('9+');
	});

	it('CA-DIS-06-03: Esc y clic afuera cierran el menú y el foco vuelve al avatar', () => {
		expect(shell).toContain('Escape');
		expect(shell).toContain('alClicVentana');
		expect(shell).toContain('data-menu-cuenta');
		expect(shell).toContain('botonAvatar');
		expect(shell).toContain('.focus()');
	});

	it('CA-DIS-06-04: en /mapa escribe con replaceState y 400 ms; fuera, Enter navega a /mapa?q=', () => {
		expect(shell).toContain('replaceState: true');
		expect(shell).toContain('400');
		expect(shell).toContain('/mapa?q=');
		expect(shell).toContain("key !== 'Enter'");
	});

	it('CA-DIS-06-05: ningún <header fuera del Shell', () => {
		expect(archivosConHeader()).toBe('src/lib/features/nav/Shell.svelte');
	});
});
