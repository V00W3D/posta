/**
 * @module auth-page
 * @description Estado compartido de login/register: navegación auth
 *              (flechas + swipe), vigilancia de Bloq Mayús, shake de error
 *              y limpieza del banner. El banner y el botón quedan en cada
 *              página porque difieren lo suficiente.
 */

import { onDestroy, onMount } from 'svelte';
import { activarAuthNav } from '$lib/features/auth/auth-nav';
import { vigilarCaps } from '$lib/features/auth/auth-caps';

/**
 * Prepara una página de auth: activa navegación + Bloq Mayús en onMount
 * y expone el estado reactivo común. El error lo guarda cada página;
 * acá solo se centraliza cómo limpiarlo y cómo agitar el form.
 */
export class AuthPage {
	/** true si Bloq Mayús está activo (aviso junto al password). */
	capsLock = $state(false);
	/** true durante 450ms tras un error (sacude el form). */
	sacudir = $state(false);
	/** Id del timeout del shake (se limpia en onDestroy). */
	private shakeId: ReturnType<typeof setTimeout> | null = null;

	/** @param ruta - Página actual, para la navegación vecino. */
	constructor(private ruta: '/login' | '/register') {
		onMount(() => {
			const limpiarNav = activarAuthNav(this.ruta);
			const limpiarCaps = vigilarCaps(
				(v) => (this.capsLock = v),
				() => this.capsLock
			);
			return () => {
				limpiarNav();
				limpiarCaps();
			};
		});
		// Limpia el shake pendiente si la página se desmonta (back/swipe/flechas).
		onDestroy(() => this.destruir());
	}

	/**
	 * Limpia el banner con el setter de la página (se llama en onfocus).
	 *
	 * @param fijar - Setter del error de la página (ej. `(v) => (error = v)`).
	 */
	limpiarError(fijar: (v: string) => void): void {
		fijar('');
	}

	/** Agita el form 450ms (banner de error visible). */
	agitar(): void {
		this.sacudir = true;
		if (this.shakeId !== null) clearTimeout(this.shakeId);
		this.shakeId = setTimeout(() => {
			this.sacudir = false;
			this.shakeId = null;
		}, 450);
	}

	/** Limpia el timeout del shake (se llama en onDestroy). */
	destruir(): void {
		if (this.shakeId !== null) {
			clearTimeout(this.shakeId);
			this.shakeId = null;
		}
	}
}
