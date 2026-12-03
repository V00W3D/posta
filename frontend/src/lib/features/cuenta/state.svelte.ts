// TYPE: Functional
// ROLE: Auth page state: shell and sessions stores.
// RESPONSIBILITY: Svelte runes state for auth pages and sessions.
// DEFINES: ver marcadores por bloque.
import { confirmDialog } from '$lib/diseno/primitives/confirm.svelte';
import { sessionsApi, type SessionActive } from '$lib/features/cuenta/api';
import { vigilarCaps } from '$lib/features/cuenta/logic';
import { activarAuthNav } from '$lib/features/cuenta/logic';
import { puedeCerrarSesion } from '$lib/features/ajustes';
import { toast } from '$lib/stores.svelte';
import { ERROR_SESSIONS_CLOSE, ERROR_SESSION_CURRENT } from '$lib/voz/messages';
import { onDestroy, onMount } from 'svelte';

// ── auth-page.svelte.ts: auth-page.svelte.ts ──
/**
 * @module auth-page
 * @description Estado compartido de login/crear-cuenta: navegación auth
 *              (flechas + swipe), vigilancia de Bloq Mayús, shake de error
 *              y limpieza del banner. El banner y el botón quedan en cada
 *              página porque difieren lo suficiente.
 */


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
 * Crea el estado compartido de login/crear-cuenta (navegación + Bloq Mayús + shake).
 * @param ruta - Página actual, para la navegación vecina.
 */
export const crearAuthPage = (ruta: '/ingresar' | '/crear-cuenta'): AuthPage => {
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

// ── sessions-state.svelte.ts:  Estado vivo de sesiones (lista + cierres), compartido entre /sesiones ──
/** Crea el estado de sesiones del usuario (lista, carga y cierres). */
export const createSessions = () => {
	let sessions = $state<SessionActive[]>([]);
	let loading = $state(true);
	let failed = $state(false);
	let closing = $state<string | null>(null);

	// Propósito: lista propia; si falla, marca reintento sin romper el resto.
	const load = async (): Promise<void> => {
		loading = true;
		failed = false;
		try {
			sessions = await sessionsApi.listar();
		} catch {
			sessions = [];
			failed = true;
		} finally {
			loading = false;
		}
	};

	// Propósito: cierra un dispositivo entero con confirmación y toast. Si el
	// dispositivo es éste, se cierran sólo sus otras instancias: la pestaña en la
	// que estás no se puede matar desde acá (para eso está Cerrar sesión).
	const closeOne = async (s: SessionActive): Promise<void> => {
		const cerrables = s.instancias.filter((i) => !i.actual);
		if (cerrables.length === 0) {
			toast.show('error', ERROR_SESSION_CURRENT);
			return;
		}
		let ok = false;
		try {
			ok = await confirmDialog.request({
				title: cerrables.length > 1 ? 'Cerrar este dispositivo' : 'Cerrar este dispositivo',
				message:
					cerrables.length > 1
						? `${s.etiqueta}: se cierran sus ${cerrables.length} sesiones abiertas.`
						: `${s.etiqueta}: esa sesión pierde el acceso.`,
				okLabel: 'Cerrar',
				danger: true
			});
		} catch {
			return;
		}
		if (!ok) return;
		closing = s.clave;
		try {
			for (const i of cerrables) await sessionsApi.cerrarUna(i.family_id);
			toast.show('success', cerrables.length > 1 ? 'Sesiones cerradas' : 'Sesión cerrada');
			sessions = sessions.filter((x) => x.clave !== s.clave);
		} catch (e) {
			toast.show('error', e instanceof Error ? e.message : ERROR_SESSIONS_CLOSE);
			void load();
		} finally {
			closing = null;
		}
	};

	// Propósito: cerrar una instancia suelta, como una pestaña. Sin confirmación:
	// la lista está a la vista y volver a entrar es barato.
	const closeInstance = async (s: SessionActive, inst: { family_id: string }): Promise<void> => {
		closing = s.clave;
		try {
			await sessionsApi.cerrarUna(inst.family_id);
			toast.show('success', 'Sesión cerrada');
			void load();
		} catch (e) {
			toast.show('error', e instanceof Error ? e.message : ERROR_SESSIONS_CLOSE);
		} finally {
			closing = null;
		}
	};

	// Propósito: cierra las demás con confirmación; la actual nunca se toca.
	// Si falla, toast con el motivo y la lista queda igual.
	const closeOthers = async (): Promise<void> => {
		let ok = false;
		try {
			ok = await confirmDialog.request({
				title: 'Cerrar las demás sesiones',
				message: 'Se cierran todas las sesiones menos esta. ¿Seguís?',
				okLabel: 'Cerrar las demás',
				danger: true
			});
		} catch {
			return;
		}
		if (!ok) return;
		closing = 'todas';
		try {
			await sessionsApi.cerrarOtras();
			toast.show('success', 'Sesión cerrada');
			sessions = sessions.filter((x) => x.actual);
		} catch (e) {
			toast.show('error', e instanceof Error ? e.message : ERROR_SESSIONS_CLOSE);
		} finally {
			closing = null;
		}
	};

	return {
		sessions: () => sessions,
		loading: () => loading,
		failed: () => failed,
		closing: () => closing,
		load,
		closeOne,
		closeInstance,
		closeOthers
	};
};
