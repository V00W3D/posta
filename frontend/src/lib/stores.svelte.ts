// TYPE: Functional
// ROLE: Client runes stores: session, toast, notices, theme and channels.
// RESPONSIBILITY: Five svelte runes stores in one module.
// DEFINES: ver marcadores por bloque.
import { browser } from '$app/environment';
import { createResource } from '$lib/core/async.svelte';
import type { CanalInfo } from '$lib/domain/post';
import { canalesApi } from '$lib/features/posts/api';
import { notificacionesApi } from '$lib/features/social/api';
import { caida } from '$lib/voz/messages';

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
 * 401 = visitante: queda null sin redirigir (el 401 del arranque nunca
 * expulsa). Solo se llama una vez al arrancar y ante aviso de otra pestaña.
 */
const refresh = async (): Promise<void> => {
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

/** Lee el tema guardado (SSR: claro). */
export const readTheme = (): Theme => {
	try {
		const raw = localStorage.getItem(KEY);
		if (isTheme(raw)) return raw;
	} catch {
		// Sin storage: default.
	}
	return 'claro';
}

/** Estado compartido del tema (header + ajustes leen lo mismo). */
export const themeState = $state({ current: 'claro' as Theme, ready: false });

/** Aplica el tema al documento y lo persiste. */
export const setTheme = (next: Theme): void => {
	themeState.current = next;
	if (!browser) return;
	try {
		localStorage.setItem(KEY, next);
		document.documentElement.dataset['tema'] = next;
	} catch {
		// Sin DOM/storage: el estado en memoria igual vale.
	}
}

/** Inicializa desde lo guardado (una vez, al arrancar el layout). */
export const initTheme = (): void => {
	if (themeState.ready) return;
	themeState.ready = true;
	setTheme(browser ? readTheme() : 'claro');
}

/** Alterna claro↔oscuro (auto cuenta como claro: va a oscuro). */
export const toggleTheme = (): void => {
	setTheme(themeState.current === 'oscuro' ? 'claro' : 'oscuro');
}

/** True si el tema efectivo es oscuro (para elegir sol o luna). */
export const isDark = (): boolean => themeState.current === 'oscuro';

// ── toast.svelte.ts: toast.svelte.ts ──
/**
 * @module toast
 * @description Store de notificaciones toast — reemplaza window.alert/confirm
 *              con feedback no invasivo. Cada toast tiene id, tipo, mensaje y
 *              TTL; se apilan y se autoeliminan. Se expone como objeto.
 *              TTL por defecto: 5 s sin acción, 10 s con acción (DIS-12).
 *
 * @example
 * ```svelte
 * <script>
 *   import { toast } from '$lib/stores.svelte';
 * </script>
 * <button onclick={() => toast.show('success', '¡Publicada!')}>
 *   Publicar
 * </button>
 * ```
 */

/** Un aviso toast: id, tipo, mensaje, acción opcional y TTL efectivo en ms. */
export type Toast = {
	id: number;
	type: 'info' | 'success' | 'error' | 'warning';
	message: string;
	/** Acción opcional ("Deshacer"): etiqueta + callback. */
	action?: string;
	onaction?: () => void;
	/** TTL efectivo en ms (para reanudar tras pausa por foco). */
	ttl: number;
};

let list = $state<Toast[]>([]);
let nextId = 0;

/** Máximo de toasts visibles a la vez. */
const MAX_TOASTS = 4;

/** Timer de autoeliminación por id (para cancelarlo en dismiss/rearme). */
const timers = new Map<number, ReturnType<typeof setTimeout>>();

/** (Re)arma el auto-dismiss de un toast. */
const rearmar = (id: number, ttl: number): void => {
	const previo = timers.get(id);
	if (previo !== undefined) clearTimeout(previo);
	timers.set(
		id,
		setTimeout(() => toast.dismiss(id), ttl)
	);
}


/** Cola de toasts: lista, show y dismiss. */
export const toast = {
	/** Toasts activos (para renderizar). */
	getList: (): Toast[] => list,

	/**
	 * Agrega un toast con autoeliminación.
	 *
	 * Dedupe: mismo tipo + mensaje activo no duplica (renueva el TTL).
	 * Cap: máximo 4 visibles; el más viejo sale al entrar uno nuevo.
	 * TTL por defecto: 5 s sin acción, 10 s con acción (DIS-12).
	 *
	 * @param type - Tipo de notificación.
	 * @param message - Mensaje visible.
	 * @param ttl - Tiempo de vida en ms (default: 5000, 10000 con acción).
	 * @returns El id (útil para dismiss manual).
	 */
	show(type: Toast['type'], message: string, ttl?: number, action?: string, onaction?: () => void): number {
		const text = message?.trim() ? message : caida('operacion');
		const efectivo = ttl ?? (action ? 10_000 : 5_000);
		const dup = list.find((t) => t.type === type && t.message === text);
		if (dup) {
			dup.ttl = efectivo;
			rearmar(dup.id, efectivo);
			return dup.id;
		}
		const id = nextId++;
		list = [...list.slice(-(MAX_TOASTS - 1)), { id, type, message: text, action, onaction, ttl: efectivo }];
		rearmar(id, efectivo);
		return id;
	},

	/**
	 * Atajo de error: extrae el mensaje de lo que sea (Error, string,
	 * respuesta del backend) con respaldo de voz. Una sola forma de fallar.
	 *
	 * @param err - Lo capturado en el catch.
	 * @param key - Clave de respaldo para `caida` (default: 'operacion').
	 * @returns El id (útil para dismiss manual).
	 */
	error(err: unknown, key = 'operacion'): number {
		const message =
			err instanceof Error && err.message
				? err.message
				: typeof err === 'string' && err
					? err
					: caida(key);
		return toast.show('error', message);
	},

	/** Pausa el auto-dismiss mientras el aviso tiene el foco (DIS-12). */
	pausar(id: number): void {
		const t = timers.get(id);
		if (t !== undefined) {
			clearTimeout(t);
			timers.delete(id);
		}
	},

	/** Reanuda el auto-dismiss al perder el foco (DIS-12). */
	reanudar(id: number): void {
		const item = list.find((t) => t.id === id);
		if (item !== undefined && !timers.has(id)) rearmar(id, item.ttl);
	},

	/** Elimina un toast por id (cancela su autoeliminación). */
	dismiss(id: number): void {
		const t = timers.get(id);
		if (t !== undefined) {
			clearTimeout(t);
			timers.delete(id);
		}
		list = list.filter((t) => t.id !== id);
	}
};
