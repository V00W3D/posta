/**
 * @module auth-caps
 * @description Bloq Mayús compartido para login/register: lee el estado real
 *              al enfocar (evento sintético, fiable) e invierte en cada
 *              pulsación de la tecla (getModifierState miente durante el
 *              propio evento en varios navegadores).
 */

import { browser } from '$app/environment';

/**
 * Activa la vigilancia. `leer` devuelve el estado actual (para $state).
 * Devuelve la limpieza para `onMount`.
 */
export function vigilarCaps(
	fijar: (activo: boolean) => void,
	leer: () => boolean
): () => void {
	if (!browser) return () => {};
	const alEnfocar = (e: FocusEvent) => {
		if ((e.target as HTMLElement | null)?.tagName === 'INPUT') {
			fijar(new KeyboardEvent('keydown').getModifierState('CapsLock'));
		}
	};
	const tecla = (e: KeyboardEvent) => {
		if (e.key === 'CapsLock') fijar(!leer());
	};
	window.addEventListener('focusin', alEnfocar);
	window.addEventListener('keydown', tecla);
	return () => {
		window.removeEventListener('focusin', alEnfocar);
		window.removeEventListener('keydown', tecla);
	};
}
