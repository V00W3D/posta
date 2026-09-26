/**
 * @module session
 * @description Sesión del usuario en el cliente — access de 15 min SOLO en
 *              memoria (variable de módulo, jamás en storage) + refresh en
 *              cookie `posta_rt` HttpOnly que maneja el backend. En storage
 *              solo viven identidad no sensible (user id, username) y la
 *              preferencia "recuérdame": con ella en true se intenta un
 *              refresh silencioso al arrancar; en false se pide login.
 *              El logout se propaga entre pestañas con `posta-logout`.
 *
 * @example
 * ```svelte
 * <script>
 *   import { session } from '$lib/stores/session.svelte';
 * </script>
 * {#if session.esAutor(posta.author_id)}…{/if}
 * ```
 */

import { browser } from '$app/environment';
import { LOGOUT_EVENT_KEY } from '$lib/core/refresh-coord';

const USER_KEY = 'posta.user_id';
const NAME_KEY = 'posta.username';
const REMEMBER_KEY = 'posta.remember';

/**
 * Id de desarrollo: solo existe en `vite dev` (`import.meta.env.DEV`) y
 * sale de `VITE_DEV_USER_ID` (.env). Sin esa variable no hay identidad:
 * se exige configurarla en vez de publicar como otro usuario (el UUID
 * hardcodeado anterior se eliminó por ese riesgo).
 */
function devUserId(): string {
	if (!import.meta.env.DEV) return '';
	const v = import.meta.env.VITE_DEV_USER_ID;
	if (typeof v === 'string' && v) return v;
	// Sin VITE_DEV_USER_ID no hay fallback: publicar como otro usuario
	// sería peor que no publicar. En dev sin .env no hay identidad.
	return '';
}

function readLocal(key: string): string | null {
	if (!browser) return null;
	try {
		return localStorage.getItem(key);
	} catch {
		return null;
	}
}

/** Access Bearer en memoria: nunca se persiste (vive lo que la pestaña). */
let token = $state<string | null>(null);

/** Id del usuario logueado (identidad no sensible, sí persistida). */
let loggedUserId = $state<string | null>(null);

/** Nombre del usuario logueado (viene en LoginOutput, para avatar y saludo). */
let loggedUsername = $state<string | null>(null);

/**
 * Lee identidad + preferencia una vez al arrancar. Devuelve true si hay
 * que intentar el refresh silencioso (recuérdame + identidad guardada);
 * el refresh real lo hace `http` para no ciclar session ↔ http.
 */
function init(): boolean {
	const u = readLocal(USER_KEY);
	const n = readLocal(NAME_KEY);
	if (u) loggedUserId = u;
	if (n) loggedUsername = n;
	if (!browser || typeof window === 'undefined') return false;
	// Propósito: sincronizar login/logout entre pestañas sin token en
	// storage; el evento dedicado `posta-logout` expulsa a las demás.
	window.addEventListener('storage', (ev) => {
		if (ev.key === LOGOUT_EVENT_KEY && ev.newValue) {
			limpiarLocal();
			recargarRecursos();
			return;
		}
		if (ev.key === USER_KEY || ev.key === NAME_KEY) {
			loggedUserId = readLocal(USER_KEY);
			loggedUsername = readLocal(NAME_KEY);
			recargarRecursos();
		}
	});
	return readLocal(REMEMBER_KEY) === '1' && loggedUserId !== null && token === null;
}

/**
 * Guarda la sesión: el access queda solo en memoria; identidad y
 * preferencia en localStorage (o se borran si no recuerda). El refresh
 * lo pone el backend en cookie HttpOnly, acá no se toca.
 * Invalida el catálogo de categorías (puede variar por usuario).
 */
function login(nextToken: string, userId: string, username: string, remember: boolean): void {
	token = nextToken;
	loggedUserId = userId;
	loggedUsername = username;
	if (!browser) return;
	try {
		if (remember) {
			localStorage.setItem(USER_KEY, userId);
			localStorage.setItem(NAME_KEY, username);
			localStorage.setItem(REMEMBER_KEY, '1');
		} else {
			localStorage.setItem(USER_KEY, userId);
			localStorage.setItem(NAME_KEY, username);
			localStorage.removeItem(REMEMBER_KEY);
		}
	} catch {
		// Storage lleno o bloqueado: la sesión queda solo en memoria.
	}
	recargarRecursos();
}

/** Access nuevo tras un refresh (memoria + identidad si vino). */
function setAccess(nextToken: string, userId?: string, username?: string): void {
	token = nextToken;
	if (userId !== undefined) {
		loggedUserId = userId;
		if (browser) {
			try {
				localStorage.setItem(USER_KEY, userId);
			} catch {
				// Solo memoria.
			}
		}
	}
	if (username !== undefined) {
		loggedUsername = username;
		if (browser) {
			try {
				localStorage.setItem(NAME_KEY, username);
			} catch {
				// Solo memoria.
			}
		}
	}
}

function limpiarLocal(): void {
	token = null;
	loggedUserId = null;
	loggedUsername = null;
	if (!browser) return;
	try {
		localStorage.removeItem(USER_KEY);
		localStorage.removeItem(NAME_KEY);
		localStorage.removeItem(REMEMBER_KEY);
	} catch {
		// Sin storage no hay nada que limpiar.
	}
}

/** Limpia la sesión en memoria y avisa a las otras pestañas (más catálogo). */
function logout(): void {
	limpiarLocal();
	if (browser) {
		try {
			localStorage.setItem(LOGOUT_EVENT_KEY, String(Date.now()));
		} catch {
			// Sin storage no hay a quién avisar.
		}
	}
	recargarRecursos();
}

/**
 * Recarga los recursos atados a la identidad (hoy: categorías).
 * Import dinámico para no ciclar session ↔ categorias en el grafo estático.
 */
function recargarRecursos(): void {
	void import('$lib/stores/categorias.svelte').then((m) => m.categorias.reload());
}

/** Id efectivo: logueado o desarrollo (vacío en prod sin login). */
function effectiveUserId(): string {
	return loggedUserId ?? devUserId();
}

/** Sesión actual: identidad, auth para `http` y ownership. */
export const session = {
	/** Id de usuario efectivo (logueado o desarrollo). Vacío en prod sin login. */
	get userId(): string {
		return effectiveUserId();
	},

	/** Access Bearer actual en memoria (null sin login o al recargar). */
	get token(): string | null {
		return token;
	},

	/** true si hay access en memoria (el refresh silencioso puede completarlo). */
	get autenticado(): boolean {
		return token !== null;
	},

	/** Nombre del usuario logueado (vacío sin login). */
	get username(): string {
		return loggedUsername ?? '';
	},

	init,
	login,
	logout,
	setAccess,

	/** Headers de auth para `http`: Bearer si hay token, X-Dev-User si no. */
	authHeaders(): { token: string | null; devUserId: string | null } {
		if (token) return { token, devUserId: null };
		return { token: null, devUserId: effectiveUserId() };
	},

	/** ¿Este author_id es el usuario actual? (la autorización real es del backend). */
	esAutor(authorId: string): boolean {
		const id = effectiveUserId();
		return id !== '' && authorId === id;
	}
};
