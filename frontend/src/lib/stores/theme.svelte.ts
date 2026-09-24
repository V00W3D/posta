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
		current = current === 'light' ? 'dark' : 'light';
		try {
			localStorage.setItem('posta-theme', current);
		} catch {
			// Storage bloqueado (privado): el tema queda solo en memoria.
		}
		apply(current);
	}
};

// Inicializar al importar (funciona en SSR con default 'light')
if (typeof window !== 'undefined') {
	try {
		var stored: string | null = localStorage.getItem('posta-theme');
	} catch {
		stored = null;
	}
	if (stored === 'dark' || stored === 'light') {
		current = stored;
	} else {
		try {
			current = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
		} catch {
			current = 'light';
		}
	}
	apply(current);
}
