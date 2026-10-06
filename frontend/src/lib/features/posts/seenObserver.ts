// TYPE: Functional
// ROLE: Observador de dwell real para el visto (POST-16, estilo WhatsApp).
// RESPONSIBILITY: Disparar el registro una sola vez tras 3s visible con sesión.
// MAIN OPERATION: watchSeen observa el elemento y llama a seenApi.mark al cumplirse el dwell.

import { seenApi } from '$lib/features/posts/api';
import { session } from '$lib/stores/session.svelte';

/** Segundos visibles antes de contar el visto (dwell real, no mero render). */
export const SEEN_DWELL_MS = 3000;

// Propósito: el visto exige permanencia visible (dwell real): solo tras
// 3s en viewport con sesión se registra, una sola vez por montaje. Sin
// sesión no se registra nada (el anónimo +1 lo cuenta el GET del detalle).
// Si falla el POST, se ignora en silencio (el visto no rompe la lectura).
/**
 * Observa el elemento y registra el visto tras el dwell con sesión.
 * @param element Tarjeta o detalle a observar. @param postId Posta vista. @returns Limpieza del observer y el timer.
 */
export const watchSeen = (element: Element, postId: string): (() => void) => {
	let timer: ReturnType<typeof setTimeout> | null = null;
	let done = false;
	let intentos = 0;
	const fire = (): void => {
		if (done) return;
		// La sesión hidrata async (/auth/me): hasta `listo` no se sabe si hay
		// sesión; reintenta en vez de descartar. Tope ~55s.
		if (!session.getListo()) {
			intentos += 1;
			if (intentos <= 55) timer = setTimeout(fire, 1000);
			else done = true;
			return;
		}
		// Anónimo: nada que POSTear (el +1 lo cuenta el GET del detalle).
		if (!session.getAutenticado()) {
			done = true;
			return;
		}
		done = true;
		void seenApi.mark(postId).catch(() => {});
	};
	const observer = new IntersectionObserver((entries) => {
		const visible = entries.some((e) => e.isIntersecting);
		if (visible && !timer && !done) {
			timer = setTimeout(() => {
				timer = null;
				fire();
			}, SEEN_DWELL_MS);
		} else if (!visible && timer) {
			clearTimeout(timer);
			timer = null;
		}
	});
	observer.observe(element);
	return () => {
		if (timer) clearTimeout(timer);
		observer.disconnect();
	};
};
