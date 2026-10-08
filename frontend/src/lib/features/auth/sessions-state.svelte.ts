// TYPE: Functional
// ROLE: Estado vivo de sesiones (lista + cierres), compartido entre /sesiones
// y el resumen de /ajustes para no duplicar la lógica (K = 1).
// RESPONSIBILITY: Cargar, cerrar una y cerrar las demás con confirmación.
// MAIN OPERATION: createSessions

import { sessionsApi, type SessionActive } from '$lib/features/auth/api';
import { puedeCerrarSesion } from '$lib/features/settings';
import { ERROR_SESSION_CURRENT, ERROR_SESSIONS_CLOSE } from '$lib/voz/messages';
import { toast } from '$lib/stores/toast.svelte';
import { confirmDialog } from '$lib/design-system/primitives/confirm.svelte';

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

	// Propósito: cierre puntual con confirmación y toast; la actual nunca se
	// cierra desde la lista (CA-UI-14-01): se sale con Cerrar sesión del masthead.
	const closeOne = async (s: SessionActive): Promise<void> => {
		if (!puedeCerrarSesion(s.actual)) {
			toast.show('error', ERROR_SESSION_CURRENT);
			return;
		}
		let ok = false;
		try {
			ok = await confirmDialog.request({
				title: 'Cerrar esta sesión',
				message: `${s.navegador} en ${s.sistema}. Ese dispositivo pierde el acceso.`,
				okLabel: 'Cerrar sesión',
				danger: true
			});
		} catch {
			return;
		}
		if (!ok) return;
		closing = s.family_id;
		try {
			await sessionsApi.cerrarUna(s.family_id);
			toast.show('success', 'Sesión cerrada');
			sessions = sessions.filter((x) => x.family_id !== s.family_id);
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
		closeOthers
	};
};
