/**
 * @module auth-nav
 * @description Navegación entre pantallas de auth: flechas del teclado
 *              (<- ->) y swipe horizontal en táctil. Login a la izquierda,
 *              register a la derecha: -> avanza, <- vuelve.
 */

import { goto } from '$app/navigation';
import { browser } from '$app/environment';

/** Página adyacente según la página actual y la dirección (-1 atrás, +1 adelante). */
const adyacente = (ruta: string, direccion: 1 | -1): string | null => {
	if (ruta === '/login' && direccion === 1) return '/register';
	if (ruta === '/register' && direccion === -1) return '/login';
	return null;
}

/**
 * Activa la navegación auth en la página dada. Devuelve la limpieza
 * para `onMount` (quita el listener de teclado).
 */
export const activarAuthNav = (ruta: '/login' | '/register'): () => void => {
	if (!browser) return () => {};
	const teclado = (e: KeyboardEvent) => {
		if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
		if ((e.target as HTMLElement)?.tagName === 'INPUT' && e.key === 'ArrowLeft') return;
		if ((e.target as HTMLElement)?.tagName === 'INPUT' && e.key === 'ArrowRight') return;
		const destino = adyacente(ruta, e.key === 'ArrowRight' ? 1 : -1);
		if (destino) void goto(destino);
	};
	window.addEventListener('keydown', teclado);
	return () => window.removeEventListener('keydown', teclado);
}

/**
 * Acciones táctiles para el `<main>` de auth: swipe <- va a register,
 * swipe -> vuelve a login. Umbral 60px para no pelear con el scroll.
 */
export const swipeAuth = (nodo: HTMLElement, ruta: '/login' | '/register'): { destroy: () => void } => {
	let inicioX: number | null = null;
	const tocar = (e: TouchEvent) => {
		inicioX = e.touches[0].clientX;
	};
	const soltar = (e: TouchEvent) => {
		if (inicioX === null) return;
		const dx = e.changedTouches[0].clientX - inicioX;
		inicioX = null;
		if (Math.abs(dx) < 60) return;
		const destino = adyacente(ruta, dx < 0 ? 1 : -1);
		if (destino) void goto(destino);
	};
	nodo.addEventListener('touchstart', tocar, { passive: true });
	nodo.addEventListener('touchend', soltar, { passive: true });
	return {
		destroy: (): void => {
			nodo.removeEventListener('touchstart', tocar);
			nodo.removeEventListener('touchend', soltar);
		}
	};
}
