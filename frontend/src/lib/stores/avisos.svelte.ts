/**
 * @module avisos
 * @description Contador de avisos sin leer con consulta periódica cada 30s
 *              solo con la pestaña visible (SOC-06, sin tiempo real).
 */

import { browser } from '$app/environment';
import { notificacionesApi } from '$lib/features/social/api';
import { session } from '$lib/stores/session.svelte';

const INTERVALO = 30_000;

class AvisosStore {
	sinLeer = $state(0);
	private timer: ReturnType<typeof setInterval> | null = null;

	/** Arranca el polling; sin sesión no consulta. */
	iniciar(): void {
		if (!browser || this.timer) return;
		void this.actualizar();
		this.timer = setInterval(() => void this.actualizar(), INTERVALO);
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
