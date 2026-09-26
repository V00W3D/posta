/**
 * @module session
 * @description Sesión del usuario en el cliente — token Bearer + user id con
 *              persistencia (localStorage si "recuérdame", sessionStorage si
 *              no) e identidad de desarrollo como fallback. `http` manda
 *              `Bearer` cuando hay token sin que ninguna feature cambie.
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

const TOKEN_KEY = 'posta.token';
const USER_KEY = 'posta.user_id';
const NAME_KEY = 'posta.username';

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

function readStorage(key: string): string | null {
	if (!browser) return null;
	try {
		return localStorage.getItem(key) ?? sessionStorage.getItem(key);
	} catch {
		return null;
	}
}

/** Token Bearer (se setea en el login, se restaura con `init`). */
let token = $state<string | null>(null);

/** Id del usuario logueado (se setea en el login, se restaura con `init`). */
let loggedUserId = $state<string | null>(null);

/** Nombre del usuario logueado (viene en LoginOutput, para avatar y saludo). */
let loggedUsername = $state<string | null>(null);

/** Lee los storages una vez al arrancar el cliente. */
function init(): void {
	const t = readStorage(TOKEN_KEY);
	const u = readStorage(USER_KEY);
	const n = readStorage(NAME_KEY);
	if (t) token = t;
	if (u) loggedUserId = u;
	if (n) loggedUsername = n;
	if (!browser || typeof window === 'undefined') return;
	// Propósito: sincronizar login/logout entre pestañas sin cambiar el
	// modelo de storage; ante cambio de token se relee o se limpia.
	window.addEventListener('storage', (ev) => {
		if (ev.key !== null && ev.key !== TOKEN_KEY && ev.key !== USER_KEY && ev.key !== NAME_KEY)
			return;
		const nt = readStorage(TOKEN_KEY);
		if (!nt && token !== null) {
			token = null;
			loggedUserId = null;
			loggedUsername = null;
			recargarRecursos();
			return;
		}
		if (nt && nt !== token) {
			token = nt;
			loggedUserId = readStorage(USER_KEY);
			loggedUsername = readStorage(NAME_KEY);
			recargarRecursos();
		}
	});
}

/**
 * Guarda la sesión: remember true → localStorage, false → sessionStorage.
 * Limpia el otro storage para no dejar tokens duplicados.
 * Invalida el catálogo de categorías (puede variar por usuario).
 */
function login(nextToken: string, userId: string, username: string, remember: boolean): void {
	token = nextToken;
	loggedUserId = userId;
	loggedUsername = username;
	if (!browser) return;
	const keep = remember ? localStorage : sessionStorage;
	const drop = remember ? sessionStorage : localStorage;
	try {
		drop.removeItem(TOKEN_KEY);
		drop.removeItem(USER_KEY);
		drop.removeItem(NAME_KEY);
		keep.setItem(TOKEN_KEY, nextToken);
		keep.setItem(USER_KEY, userId);
		keep.setItem(NAME_KEY, username);
	} catch {
		// Storage lleno o bloqueado: la sesión queda solo en memoria.
	}
	recargarRecursos();
}

/** Limpia la sesión en memoria y en ambos storages (más catálogo). */
function logout(): void {
	token = null;
	loggedUserId = null;
	loggedUsername = null;
	if (!browser) return;
	try {
		localStorage.removeItem(TOKEN_KEY);
		localStorage.removeItem(USER_KEY);
		localStorage.removeItem(NAME_KEY);
		sessionStorage.removeItem(TOKEN_KEY);
		sessionStorage.removeItem(USER_KEY);
		sessionStorage.removeItem(NAME_KEY);
	} catch {
		// Sin storage no hay nada que limpiar.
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

	/** Token Bearer actual (null sin login). */
	get token(): string | null {
		return token;
	},

	/** true si hay sesión real con token. */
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
