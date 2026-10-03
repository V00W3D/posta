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
 *
 * @param ruta - Página actual, para la navegación vecino.
 */
/**
 * Estado compartido de una página de auth (navegación, Bloq Mayús, shake).
 */
export type AuthPage = {
	/** true si Bloq Mayús está activo (aviso junto al password). */
	getCapsLock: () => boolean;
	/** true durante 450ms tras un error (sacude el form). */
	getSacudir: () => boolean;
	/**
	 * Limpia el banner con el setter de la página (se llama en onfocus).
	 *
	 * @param fijar - Setter del error de la página (ej. `(v) => (error = v)`).
	 */
	limpiarError: (fijar: (v: string) => void) => void;
	/** Agita el form 450ms (banner de error visible). */
	agitar: () => void;
	/** Limpia el timeout del shake (se llama en onDestroy). */
	destruir: () => void;
};

/**
 * Crea el estado compartido de login/register (navegación + Bloq Mayús + shake).
 * @param ruta - Página actual, para la navegación vecina.
 */
export const crearAuthPage = (ruta: '/login' | '/register'): AuthPage => {
	let capsLock = $state(false);
	let sacudir = $state(false);
	/** Id del timeout del shake (se limpia en onDestroy). */
	let shakeId: ReturnType<typeof setTimeout> | null = null;

	/** Limpia el timeout del shake (se llama en onDestroy). */
	const destruir = (): void => {
		if (shakeId !== null) {
			clearTimeout(shakeId);
			shakeId = null;
		}
	};

	onMount(() => {
		const limpiarNav = activarAuthNav(ruta);
		const limpiarCaps = vigilarCaps(
			(v) => (capsLock = v),
			() => capsLock
		);
		return () => {
			limpiarNav();
			limpiarCaps();
		};
	});
	// Limpia el shake pendiente si la página se desmonta (back/swipe/flechas).
	onDestroy(() => destruir());

	/**
	 * Limpia el banner con el setter de la página (se llama en onfocus).
	 *
	 * @param fijar - Setter del error de la página (ej. `(v) => (error = v)`).
	 */
	const limpiarError = (fijar: (v: string) => void): void => {
		fijar('');
	};

	/** Agita el form 450ms (banner de error visible). */
	const agitar = (): void => {
		sacudir = true;
		if (shakeId !== null) clearTimeout(shakeId);
		shakeId = setTimeout(() => {
			sacudir = false;
			shakeId = null;
		}, 450);
	};

	return {
		getCapsLock: (): boolean => capsLock,
		getSacudir: (): boolean => sacudir,
		limpiarError,
		agitar,
		destruir
	};
};
