/**
 * @module avisos
 * @description Contador de avisos sin leer: SSE en vivo (INFRA-04) con
 *              fallback a consulta periódica cada 30s si el canal falla.
 */

import { browser } from '$app/environment';
import { notificacionesApi } from '$lib/features/social/api';
import { session } from '$lib/stores/session.svelte';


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

	/** Refresca solo con pestaña visible y sesión. */
	const actualizar = async (): Promise<void> => {
		if (!browser || document.visibilityState !== 'visible') return;
		if (!session.isAuthenticated()) {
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

	let empezado = false;

	/** Arranca el vivo: el WS despierta y el fallback sondea (G4: un solo sondeo, en events). */
	const iniciar = (): void => {
		if (!browser || empezado) return;
		empezado = true;
		void actualizar();
		// INFRA-04: SSE alcanza (un solo sentido); si falla, queda el polling de events.
		void import('$lib/events').then(({ eventos }) => {
			eventos.subscribe(() => void actualizar());
			eventos.subscribeFallback(() => void actualizar());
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
