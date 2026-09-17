/**
 * @module theme
 * @description Store de theming para Posta — gestiona light/dark mode
 *              con persistencia en localStorage y sincronización del
 *              atributo `data-theme` en `<html>`.
 *
 * @example
 * ```svelte
 * <script>
 *   import { theme, toggleTheme } from '$lib/stores/theme.svelte';
 * </script>
 * <button onclick={toggleTheme}>
 *   {theme === 'dark' ? '☀️' : '🌙'}
 * </button>
 * ```
 */

/** Tema activo. `'light'` es el default cuando no hay nada en localStorage. */
let theme = $state<'light' | 'dark'>('light');

/** Inicializa el tema desde localStorage al cargar el módulo (solo en browser). */
function initTheme(): void {
	if (typeof window === 'undefined') return;
	const stored = localStorage.getItem('posta-theme');
	if (stored === 'dark' || stored === 'light') {
		theme = stored;
	} else {
		// Respeta preferencia del sistema la primera vez
		theme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
	}
	applyTheme(theme);
}

/** Aplica el tema al atributo data-theme de <html>. */
function applyTheme(t: 'light' | 'dark'): void {
	if (typeof document === 'undefined') return;
	document.documentElement.setAttribute('data-theme', t);
}

/** Alterna entre light y dark, persistiendo en localStorage. */
function toggleTheme(): void {
	theme = theme === 'light' ? 'dark' : 'light';
	localStorage.setItem('posta-theme', theme);
	applyTheme(theme);
}

// Inicializar al importar (funciona en SSR con default 'light')
if (typeof window !== 'undefined') {
	initTheme();
}

export { theme, toggleTheme };
