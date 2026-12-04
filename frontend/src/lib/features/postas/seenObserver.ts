// TYPE: Functional
// ROLE: ver marcador original abajo.
// RESPONSIBILITY: extraído de logic.ts (R4: un archivo por responsabilidad).
import {seenApi} from '$lib/features/postas/api';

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
	const fire = async (): Promise<void> => {
		if (done) return;
		const { session } = await import('$lib/stores.svelte');
		// La sesión hidrata async (/me): hasta `listo` no se sabe si hay
		// sesión; reintenta en vez de descartar. Tope ~55s.
		if (!session.isReady()) {
			intentos += 1;
			if (intentos <= 55) timer = setTimeout(() => void fire(), 1000);
			else done = true;
			return;
		}
		// Anónimo: nada que POSTear (el +1 lo cuenta el GET del detalle).
		if (!session.isAuthenticated()) {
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
				void fire();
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
