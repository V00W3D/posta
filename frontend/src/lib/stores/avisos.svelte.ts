/**
 * @module avisos
 * @description Contador de avisos sin leer: SSE en vivo (INFRA-04) con
 *              fallback a consulta periódica cada 30s si el canal falla.
 */

import { browser } from '$app/environment';
import { notificacionesApi } from '$lib/features/social/api';
import { session } from '$lib/stores/session.svelte';

const INTERVALO = 30_000;

class AvisosStore {
	sinLeer = $state(0);
	private timer: ReturnType<typeof setInterval> | null = null;

	/** Arranca el vivo por SSE y el polling de respaldo; sin sesión no consulta. */
	iniciar(): void {
		if (!browser || this.timer) return;
		void this.actualizar();
		this.timer = setInterval(() => void this.actualizar(), INTERVALO);
		// INFRA-04: SSE alcanza (un solo sentido); si falla, queda el polling.
		void import('$lib/eventos').then(({ eventos }) => {
			eventos.onEvento = () => void this.actualizar();
			eventos.onFallback = () => void this.actualizar();
			void import('$lib/core/http').then(({ BASE_URL }) => eventos.conectar(BASE_URL));
		});
	}

	/** Refresca solo con pestaña visible y sesión. */
	async actualizar(): Promise<void> {
		if (!browser || document.visibilityState !== 'visible') return;
		if (!session.autenticado) {
			this.sinLeer = 0;
			return;
		}
		try {
			const r = await notificacionesApi.contador();
			this.sinLeer = r.sin_leer;
		} catch {
			// Sin red el contador queda como estaba.
		}
	}

	limpiar(): void {
		this.sinLeer = 0;
	}
}

export const avisos = new AvisosStore();
