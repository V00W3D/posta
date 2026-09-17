/**
 * @module theme
 * @description Store de theming para Posta — gestiona light/dark mode
 *              con persistencia en localStorage y sincronización del
 *              atributo `data-theme` en `<html>`.
 *
 * @example
 * ```svelte
 * <script>
 *   import { getTheme, toggleTheme } from '$lib/stores/theme.svelte';
 * </script>
 * <button onclick={toggleTheme}>
 *   {getTheme() === 'dark' ? '☀️' : '🌙'}
 * </button>
 * ```
 */

/** Estado interno del tema (no exportado directamente). */
let theme = $state<'light' | 'dark'>('light');

/** Retorna el tema actual (getter seguro para export). */
export function getTheme(): 'light' | 'dark' {
	return theme;
}

/** Aplica el tema al atributo data-theme de <html>. */
function applyTheme(t: 'light' | 'dark'): void {
	if (typeof document === 'undefined') return;
	document.documentElement.setAttribute('data-theme', t);
}

/** Inicializa el tema desde localStorage al cargar (solo en browser). */
function initTheme(): void {
	if (typeof window === 'undefined') return;
	const stored = localStorage.getItem('posta-theme');
	if (stored === 'dark' || stored === 'light') {
		theme = stored;
	} else {
		theme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
	}
	applyTheme(theme);
}

/** Alterna entre light y dark, persistiendo en localStorage. */
export function toggleTheme(): void {
	theme = theme === 'light' ? 'dark' : 'light';
	localStorage.setItem('posta-theme', theme);
	applyTheme(theme);
}

// Inicializar al importar (funciona en SSR con default 'light')
if (typeof window !== 'undefined') {
	initTheme();
}
