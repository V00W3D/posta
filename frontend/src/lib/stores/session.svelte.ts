/**
 * @module session
 * @description Sesión del usuario en el cliente — solo en memoria (vive lo
 *              que la pestaña). La sesión real vive en la cookie `posta_sid`
 *              HttpOnly que maneja el backend. Al arrancar se valida con
 *              `GET /auth/me` (401 = visitante, sin redirigir). Nada en
 *              localStorage. El logout se propaga entre pestañas con
 *              BroadcastChannel('posta-auth').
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

/** Canal entre pestañas para login/logout (reemplaza el evento storage). */
export const AUTH_CHANNEL = 'posta-auth';

/** Usuario en memoria: lo que devuelve GET /auth/me. */
export interface SesionUsuario {
	id: string;
	username: string;
	tipo_cuenta: string;
	rol: string;
	email_verificado: boolean;
	/** UI-40: false cuando subió la versión y hay que reaceptar. */
	terminos_aceptados?: boolean;
}

let canal: BroadcastChannel | null = null;

/** Usuario actual (null = visitante o aún sin validar). */
let usuario = $state<SesionUsuario | null>(null);

/** true cuando ya se resolvió el /auth/me inicial (aunque sea 401). */
let listo = $state(false);

function avisar(tipo: 'login' | 'logout'): void {
	if (!browser) return;
	try {
		canal ??= new BroadcastChannel(AUTH_CHANNEL);
		canal.postMessage({ tipo });
	} catch {
		// Sin BroadcastChannel no hay a quién avisar.
	}
}

/**
 * Recarga los recursos atados a la identidad (hoy: categorías).
 * Import dinámico para no ciclar session ↔ categorias en el grafo estático.
 */
function recargarRecursos(): void {
	void import('$lib/stores/categorias.svelte').then((m) => m.categorias.reload());
}

/**
 * Valida la sesión contra el backend (GET /auth/me con la cookie).
 * 401 = visitante: queda null sin redirigir (el 401 del arranque nunca
 * expulsa). Solo se llama una vez al arrancar y ante aviso de otra pestaña.
 */
async function iniciar(): Promise<void> {
	if (!browser) return;
	try {
		const { http } = await import('$lib/core/http');
		const me = await http.get<{
			user_id: string;
			username: string;
			tipo_cuenta: string;
			rol: string;
			email_verificado?: boolean;
			terminos_aceptados?: boolean;
		}>('/auth/me');
		usuario = { id: me.user_id, username: me.username, tipo_cuenta: me.tipo_cuenta, rol: me.rol, email_verificado: me.email_verificado ?? false, terminos_aceptados: me.terminos_aceptados };
	} catch {
		usuario = null;
	} finally {
		listo = true;
	}
}

/**
 * Suscribe el canal entre pestañas. Devuelve void: la validación inicial
 * la dispara el layout con `iniciar()` para no ciclar session ↔ http.
 */
function init(): void {
	if (!browser || typeof window === 'undefined') return;
	try {
		canal ??= new BroadcastChannel(AUTH_CHANNEL);
		canal.onmessage = (ev: MessageEvent<{ tipo?: string }>) => {
			if (ev.data?.tipo === 'logout') {
				usuario = null;
				recargarRecursos();
			} else if (ev.data?.tipo === 'login') {
				void iniciar().then(() => recargarRecursos());
			}
		};
	} catch {
		// Sin BroadcastChannel cada pestaña vive aislada.
	}
}

/** Guarda el usuario tras login (ya validado contra el backend). */
function login(next: SesionUsuario): void {
	usuario = next;
	listo = true;
	avisar('login');
	recargarRecursos();
}

/** Limpia la sesión en memoria y avisa a las otras pestañas. */
function logout(): void {
	usuario = null;
	// INFRA-04: al cerrar sesión se corta el canal SSE.
	if (browser) void import('$lib/eventos').then((m) => m.eventos.cerrar());
	avisar('logout');
	recargarRecursos();
}

/** Sesión actual: identidad en memoria y ownership. */
export const session = {
	/** Id del usuario logueado ('' sin sesión validada). */
	get userId(): string {
		return usuario?.id ?? '';
	},

	/** true si hay usuario validado en memoria. */
	get autenticado(): boolean {
		return usuario !== null;
	},

	/** true cuando ya se resolvió el /auth/me inicial. */
	get listo(): boolean {
		return listo;
	},

	/** true mientras /auth/me inicial no responde (alias de !listo, anti-parpadeo). */
	get cargando(): boolean {
		return !listo;
	},

	/** Nombre del usuario logueado ('' sin sesión). */
	get username(): string {
		return usuario?.username ?? '';
	},

	/** Rol del usuario logueado ('' sin sesión). */
	get rol(): string {
		return usuario?.rol ?? '';
	},

	/** Tipo de cuenta del usuario logueado ('' sin sesión). */
	get tipo_cuenta(): string {
		return usuario?.tipo_cuenta ?? '';
	},

	/** UI-40: false cuando hay que reaceptar términos (undefined = sin dato). */
	get terminos_aceptados(): boolean | undefined {
		return usuario?.terminos_aceptados;
	},

	/** UI-40: marca los términos como aceptados tras POST /me/terminos. */
	marcarTerminos(): void {
		if (usuario) usuario.terminos_aceptados = true;
	},

	/** true si el email está verificado (false sin sesión). */
	get email_verificado(): boolean {
		return usuario?.email_verificado ?? false;
	},

	init,
	iniciar,
	login,
	logout,

	/** ¿Este author_id es el usuario validado? Sin usuario cargado, nunca. */
	esAutor(authorId: string): boolean {
		return usuario !== null && usuario.id !== '' && authorId === usuario.id;
	}
};
