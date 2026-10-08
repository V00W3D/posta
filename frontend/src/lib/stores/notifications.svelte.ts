/**
 * @module avisos
 * @description Contador de avisos sin leer: SSE en vivo (INFRA-04) con
 *              fallback a consulta periódica cada 30s si el canal falla.
 */

import { browser } from '$app/environment';
import { notificacionesApi } from '$lib/features/social/api';
import { session } from '$lib/stores/session.svelte';

// D3: sondeo de respaldo en ms.
const INTERVALO_MS = 30_000;

/** Store del contador de avisos: getters, arranque del vivo y refresco manual. */
export type AvisosStore = {
	getSinLeer: () => number;
	setSinLeer: (v: number) => void;
	/** Arranca el vivo por SSE y el polling de respaldo; sin sesión no consulta. */
	iniciar: () => void;
	/** Refresca solo con pestaña visible y sesión. */
	actualizar: () => Promise<void>;
	limpiar: () => void;
};

const crearAvisos = (): AvisosStore => {
	let sinLeer = $state(0);
	let timer: ReturnType<typeof setInterval> | null = null;

	/** Refresca solo con pestaña visible y sesión. */
	const actualizar = async (): Promise<void> => {
		if (!browser || document.visibilityState !== 'visible') return;
		if (!session.getAutenticado()) {
			sinLeer = 0;
			return;
		}
		try {
			const r = await notificacionesApi.contador();
			sinLeer = r.sin_leer;
		} catch {
			// Sin red el contador queda como estaba.
		}
	};

	/** Arranca el vivo por SSE y el polling de respaldo; sin sesión no consulta. */
	const iniciar = (): void => {
		if (!browser || timer) return;
		void actualizar();
		timer = setInterval(() => void actualizar(), INTERVALO_MS);
		// INFRA-04: SSE alcanza (un solo sentido); si falla, queda el polling.
		void import('$lib/events').then(({ eventos }) => {
			eventos.onEvento = () => void actualizar();
			eventos.onFallback = () => void actualizar();
			void import('$lib/core/http').then(({ BASE_URL }) => eventos.conectar(BASE_URL));
		});
	};

	const limpiar = (): void => {
		sinLeer = 0;
	};

	return {
		getSinLeer: (): number => sinLeer,
		setSinLeer: (v: number): void => {
			sinLeer = v;
		},
		iniciar,
		actualizar,
		limpiar
	};
};

/** Instancia única del contador de avisos sin leer. */
export const avisos = crearAvisos();
