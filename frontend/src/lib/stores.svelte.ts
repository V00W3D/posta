// TYPE: Functional
// ROLE: Client runes stores: session, toast, notices, theme and channels.
// RESPONSIBILITY: Five svelte runes stores in one module.
// DEFINES: ver marcadores por bloque.
import { browser } from '$app/environment';
import { createResource } from '$lib/nucleo/async.svelte';
import type { CanalInfo } from '$lib/dominio/post';
import { canalesApi } from '$lib/features/postas/api';
import { notificacionesApi } from '$lib/features/red/api';
import { toast } from '$lib/nucleo/toast.svelte';

// ── canales.svelte.ts:  Catálogo de canales en el cliente — única fuente para tabs/selects. ──
const resource = createResource<CanalInfo[]>(canalesApi.list);

/** Mapa slug → canal, derivado una sola vez (O(1) real por render). */
const bySlug = $derived(new Map((resource.getData() ?? []).map((c) => [c.slug, c])));

/** Catálogo de canales: carga, lista y lookups. */
export const canales = {
	/** Lista para iterar en selects/tabs. */
	getList: (): CanalInfo[] => resource.getData() ?? [],

	/** Carga el catálogo (load-once + dedupe de concurrentes). */
	load: (): Promise<CanalInfo[] | null> => resource.load(),

	/** Fuerza refetch (tras login/logout cambia la identidad). */
	reload: (): Promise<CanalInfo[] | null> => resource.reload(),

	/** Invalida sin refetchear. */
	invalidate: (): void => resource.invalidate(),

	/** Etiqueta en español para un slug (fallback: el slug crudo). */
	labelOf(slug: string): string {
		return bySlug.get(slug)?.label_es ?? slug;
	}
};

// ── notifications.svelte.ts: notifications.svelte.ts ──
/**
 * @module avisos
 * @description Contador de avisos sin leer: SSE en vivo (INFRA-04) con
 *              fallback a consulta periódica cada 30s si el canal falla.
 */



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

	/**
	 * Arranca el vivo: el WS despierta y el fallback sondea (G4: un solo sondeo).
	 * Sin sesión no se abre el socket: el hub responde 401 y el cliente quedaba
	 * reintentando en cada pantalla pública (login, registro, recupero).
	 */
	const iniciar = (): void => {
		if (!browser || empezado) return;
		empezado = true;
		void actualizar();
		if (!session.isAuthenticated()) return;
		// INFRA-04: SSE alcanza (un solo sentido); si falla, queda el polling de events.
		void import('$lib/events').then(({ eventos }) => {
			eventos.subscribe(() => void actualizar());
			eventos.subscribeFallback(() => void actualizar());
			void import('$lib/nucleo/http').then(({ BASE_URL }) => eventos.conectar(BASE_URL));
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

// ── session.svelte.ts: session.svelte.ts ──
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
 *   import { session } from '$lib/stores.svelte';
 * </script>
 * {#if session.esAutor(posta.author_id)}…{/if}
 * ```
 */


/** Canal entre pestañas para login/logout (reemplaza el evento storage). */
export const AUTH_CHANNEL = 'posta-auth';

/** Usuario en memoria: lo que devuelve GET /auth/me. */
export type SessionUser = {
	id: string;
	username: string;
	tipo_cuenta: string;
	rol: string;
	email_verificado: boolean;
	/** UI-40: false cuando subió la versión y hay que reaceptar. */
	terminos_aceptados?: boolean;
};

let channel: BroadcastChannel | null = null;

/** Usuario actual (null = visitante o aún sin validar). */
let user = $state<SessionUser | null>(null);

/** true cuando ya se resolvió el /auth/me inicial (aunque sea 401). */
let ready = $state(false);

const notify = (type: 'login' | 'logout'): void => {
	if (!browser) return;
	try {
		channel ??= new BroadcastChannel(AUTH_CHANNEL);
		channel.postMessage({ type });
	} catch {
		// Sin BroadcastChannel no hay a quién avisar.
	}
}

/**
 * Recarga los recursos atados a la identidad (hoy: canales; mismo módulo: llamada directa).
 */
const recargarRecursos = (): void => {
	void canales.reload();
}

/**
 * Valida la sesión contra el backend (GET /auth/me con la cookie).
 * 401 = visitante: queda null sin redirigir (`sinExpulsar`: el 401 del
 * arranque nunca expulsa). Solo se llama al arrancar y ante aviso de otra
 * pestaña.
 */
const refresh = async (): Promise<void> => {
	if (!browser) return;
	try {
		const { http } = await import('$lib/nucleo/http');
		const me = await http.get<{
			user_id: string;
			username: string;
			tipo_cuenta: string;
			rol: string;
			email_verificado?: boolean;
			terminos_aceptados?: boolean;
		}>('/me', { sinExpulsar: true });
		user = { id: me.user_id, username: me.username, tipo_cuenta: me.tipo_cuenta, rol: me.rol, email_verificado: me.email_verificado ?? false, terminos_aceptados: me.terminos_aceptados };
	} catch {
		user = null;
	} finally {
		ready = true;
	}
}

/**
 * Suscribe el canal entre pestañas. Devuelve void: la validación inicial
 * la dispara el layout con `refresh()` para no ciclar session ↔ http.
 */
const init = (): void => {
	if (!browser || typeof window === 'undefined') return;
	try {
		channel ??= new BroadcastChannel(AUTH_CHANNEL);
		channel.onmessage = (ev: MessageEvent<{ type?: string }>) => {
			if (ev.data?.type === 'logout') {
				user = null;
				recargarRecursos();
			} else if (ev.data?.type === 'login') {
				void refresh().then(() => recargarRecursos());
			}
		};
	} catch {
		// Sin BroadcastChannel cada pestaña vive aislada.
	}
}

/** Guarda el usuario tras login (ya validado contra el backend). */
const login = (next: SessionUser): void => {
	user = next;
	ready = true;
	notify('login');
	recargarRecursos();
}

/** Limpia la sesión en memoria y avisa a las otras pestañas. */
const logout = (): void => {
	user = null;
	// INFRA-04: al cerrar sesión se corta el canal SSE.
	if (browser) void import('$lib/events').then((m) => m.eventos.cerrar());
	notify('logout');
	recargarRecursos();
}

/** Sesión actual: identidad en memoria y ownership. */
export const session = {
	/** Id del usuario logueado ('' sin sesión validada). */
	getUserId: (): string => user?.id ?? '',

	/** true si hay usuario validado en memoria. */
	isAuthenticated: (): boolean => user !== null,

	/** true cuando ya se resolvió el /auth/me inicial. */
	isReady: (): boolean => ready,

	/** true mientras /auth/me inicial no responde (alias de !ready, anti-parpadeo). */
	isLoading: (): boolean => !ready,

	/** Nombre del usuario logueado ('' sin sesión). */
	getUsername: (): string => user?.username ?? '',

	/** Rol del usuario logueado ('' sin sesión). */
	getRole: (): string => user?.rol ?? '',

	/** Tipo de cuenta del usuario logueado ('' sin sesión). */
	getTipoCuenta: (): string => user?.tipo_cuenta ?? '',

	/** UI-40: false cuando hay que reaceptar términos (undefined = sin dato). */
	getTermsAccepted: (): boolean | undefined => user?.terminos_aceptados,

	/** UI-40: marca los términos como aceptados tras POST /me/terminos. */
	markTerms(): void {
		if (user) user.terminos_aceptados = true;
	},

	/** true si el email está verificado (false sin sesión). */
	isEmailVerified: (): boolean => user?.email_verificado ?? false,

	init,
	refresh,
	login,
	logout,

	/** ¿Este author_id es el usuario validado? Sin usuario cargado, nunca. */
	esAutor(authorId: string): boolean {
		return user !== null && user.id !== '' && authorId === user.id;
	}
};

// ── theme.svelte.ts: theme.svelte.ts ──
/**
 * @module theme
 * @description Tema visual del cliente (DIS-08): claro/oscuro/auto.
 *              Fuente única: localStorage `posta-tema` + `data-tema` en
 *              <html>. El header lo alterna con sol/luna; /ajustes/apariencia
 *              ofrece los tres modos sobre el mismo estado.
 */


/** Modos de tema (coinciden con `data-tema` y el contrato de apariencia). */
export type Theme = 'claro' | 'oscuro' | 'auto';

const KEY = 'posta-tema';

const isTheme = (v: unknown): v is Theme =>
	v === 'claro' || v === 'oscuro' || v === 'auto';

/** Lee el tema guardado (SSR y primer uso: oscuro). */
export const readTheme = (): Theme => {
	try {
		const raw = localStorage.getItem(KEY);
		if (isTheme(raw)) return raw;
	} catch {
		// Sin storage: default.
	}
	return 'oscuro';
}

/** Estado compartido del tema (header + ajustes leen lo mismo). */
export const themeState = $state({ current: 'oscuro' as Theme, ready: false });

/** Tema efectivo: 'auto' sigue al sistema, el resto se aplica tal cual. */
const resuelto = (modo: Theme): 'claro' | 'oscuro' =>
	modo === 'auto' ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'oscuro' : 'claro') : modo;

/** Re-resuelve el tema mientras el modo sea 'auto' (el sistema cambia solo). */
const seguirSistema = (): void => {
	if (!browser) return;
	const mq = matchMedia('(prefers-color-scheme: dark)');
	mq.addEventListener('change', () => {
		if (themeState.current === 'auto') setTheme('auto');
	});
};

/** Aplica el tema al documento y lo persiste. `data-tema` guarda el tema
 *  efectivo (claro|oscuro) y `data-modo`, la preferencia elegida. */
export const setTheme = (next: Theme): void => {
	themeState.current = next;
	if (!browser) return;
	try {
		localStorage.setItem(KEY, next);
		document.documentElement.dataset['tema'] = resuelto(next);
		document.documentElement.dataset['modo'] = next;
	} catch {
		// Sin DOM/storage: el estado en memoria igual vale.
	}
}

/** Inicializa desde lo guardado (una vez, al arrancar el layout). */
export const initTheme = (): void => {
	if (themeState.ready) return;
	themeState.ready = true;
	setTheme(browser ? readTheme() : 'oscuro');
	seguirSistema();
}

/**
 * Corre run una sola vez cuando la sesión termina de cargar (el gate
 * esperar-sesión que estaba copiado en cada ruta con su variante).
 *
 * @param flag - Marca local ({ done: false }) para correr una sola vez.
 * @param run - Lo que la página hace con la sesión ya decidida.
 */
/** Símbolo exportado `onSessionSettled`. */
export const onSessionSettled = (flag: { done: boolean }, run: () => void): void => {
	if (!session.isLoading() && !flag.done) {
		flag.done = true;
		run();
	}
}

/** Alterna claro↔oscuro (auto cuenta como claro: va a oscuro). */
export const toggleTheme = (): void => {
	setTheme(themeState.current === 'oscuro' ? 'claro' : 'oscuro');
}

/** True si el tema efectivo es oscuro (para elegir sol o luna). */
export const isDark = (): boolean => themeState.current === 'oscuro';

/** Re-export del toast (vive en core/toast; aquí por compatibilidad). */
export { toast };
/** Tipo del aviso toast (re-export por compatibilidad). */
export type { Toast } from '$lib/nucleo/toast.svelte';
