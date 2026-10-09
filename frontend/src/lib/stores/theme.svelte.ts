/**
 * @module theme
 * @description Tema visual del cliente (DIS-08): claro/oscuro/auto.
 *              Fuente única: localStorage `posta-tema` + `data-tema` en
 *              <html>. El header lo alterna con sol/luna; /ajustes/apariencia
 *              ofrece los tres modos sobre el mismo estado.
 */

import { browser } from '$app/environment';

/** Modos de tema (coinciden con `data-tema` y el contrato de apariencia). */
export type Theme = 'claro' | 'oscuro' | 'auto';

const KEY = 'posta-tema';

const isTheme = (v: unknown): v is Theme =>
	v === 'claro' || v === 'oscuro' || v === 'auto';

/** Lee el tema guardado (SSR: claro). */
export const readTheme = (): Theme => {
	try {
		const raw = localStorage.getItem(KEY);
		if (isTheme(raw)) return raw;
	} catch {
		// Sin storage: default.
	}
	return 'claro';
}

/** Estado compartido del tema (header + ajustes leen lo mismo). */
export const themeState = $state({ current: 'claro' as Theme, ready: false });

/** Aplica el tema al documento y lo persiste. */
export const setTheme = (next: Theme): void => {
	themeState.current = next;
	if (!browser) return;
	try {
		localStorage.setItem(KEY, next);
		document.documentElement.dataset['tema'] = next;
	} catch {
		// Sin DOM/storage: el estado en memoria igual vale.
	}
}

/** Inicializa desde lo guardado (una vez, al arrancar el layout). */
export const initTheme = (): void => {
	if (themeState.ready) return;
	themeState.ready = true;
	setTheme(browser ? readTheme() : 'claro');
}

/** Alterna claro↔oscuro (auto cuenta como claro: va a oscuro). */
export const toggleTheme = (): void => {
	setTheme(themeState.current === 'oscuro' ? 'claro' : 'oscuro');
}

/** True si el tema efectivo es oscuro (para elegir sol o luna). */
export const isDark = (): boolean => themeState.current === 'oscuro';
