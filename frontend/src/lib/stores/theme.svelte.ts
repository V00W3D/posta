/**
 * @module theme
 * @description Store de theming para Posta — light/dark con persistencia en
 *              localStorage y sincronización de `data-theme` en `<html>`.
 *              Se expone como objeto (`theme.current`) en vez de getters
 *              sueltos. Única regla de tema: el par store + inline de
 *              `app.html` (misma precedencia localStorage > sistema > light;
 *              el inline evita el flash antes del primer paint).
 *
 * @example
 * ```svelte
 * <script>
 *   import { theme } from '$lib/stores/theme.svelte';
 * </script>
 * <button onclick={theme.toggle}>
 *   {theme.current === 'dark' ? '☀️' : '🌙'}
 * </button>
 * ```
 */

let current = $state<'light' | 'dark'>('light');

/** Aplica el tema al atributo data-theme de `<html>`. */
function apply(t: 'light' | 'dark'): void {
	if (typeof document === 'undefined') return;
	document.documentElement.setAttribute('data-theme', t);
}

/** Tema actual + toggle, con persistencia. */
export const theme = {
	/** Tema activo (`'light'` en SSR). */
	get current(): 'light' | 'dark' {
		return current;
	},

	/** Alterna light/dark y persiste en localStorage. */
	toggle(): void {
		set(current === 'light' ? 'dark' : 'light');
	},

	/** Lee storage/sistema una vez (idempotente). Llamar en cliente al arrancar. */
	init(): void {
		if (iniciado) return;
		iniciado = true;
		if (typeof window === 'undefined') return;
		let stored: string | null = null;
		try {
			stored = localStorage.getItem('posta-theme');
		} catch {
			stored = null;
		}
		if (stored === 'dark' || stored === 'light') {
			set(stored);
		} else {
			try {
				set(window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
			} catch {
				set('light');
			}
		}
	}
};

/** Asigna y aplica al DOM en un solo paso. */
function set(t: 'light' | 'dark'): void {
	current = t;
	try {
		localStorage.setItem('posta-theme', t);
	} catch {
		// Storage bloqueado (privado): el tema queda solo en memoria.
	}
	apply(t);
}

// Inicialización perezosa (el inline de app.html cubre el primer paint,
// así no hay flash aunque el store arranque en 'light'). Llamar una vez
// desde el layout en cliente.
let iniciado = false;
