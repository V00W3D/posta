/**
 * @module http
 * @description Cliente HTTP único de Posta — base URL, auth, query strings,
 *              unwrap de `{data}` y errores tipados. Toda feature habla con
 *              la API a través de este objeto; nada hace `fetch` directo.
 *
 *              La base sale de `VITE_API_URL` (`.env`) con fallback local,
 *              así `vite dev --host` funciona desde cualquier dispositivo
 *              de la red. El auth sale de `session` con `Bearer`
 *              (sin bypass por header). Todo viaja con
 *              `credentials: 'include'` para que la cookie `posta_rt`
 *              (refresh HttpOnly del backend) vaya sola.
 *
 *              Decisión 401: ante un 401 de cualquier endpoint salvo /login,
 *              /register y /auth/refresh, se intenta UNA vez
 *              `POST /auth/refresh` (rotación con la cookie) y se reintenta
 *              la llamada original; si falla, expulsión (logout local con
 *              aviso entre pestañas + ir a /login, más `POST /logout`
 *              best-effort para revocar y limpiar la cookie). Single-flight
 *              entre pestañas con lock en localStorage (`posta-refresh-lock`,
 *              10s): dos pestañas refrescando a la vez serían vistas como
 *              REUSO por el backend y revocarían toda la familia.
 *
 * @example
 * ```ts
 * import { http } from '$lib/core/http';
 * const postas = await http.get<Posta[]>('/postas');
 * ```
 */

import { browser } from '$app/environment';
import { session } from '$lib/stores/session.svelte';
import {
	REFRESH_LOCK_KEY,
	REFRESH_LOCK_TTL_MS,
	releaseRefreshLock,
	shouldAttemptRefresh,
	tryAcquireRefreshLock
} from '$lib/core/refresh-coord';

/** Error HTTP tipado: mensaje + status (0 = red) + código y request-id del backend. */
export class ApiError extends Error {
	status: number;
	code?: string;
	requestId?: string;

	constructor(message: string, status: number, code?: string, requestId?: string) {
		super(message);
		this.name = 'ApiError';
		this.status = status;
		if (code !== undefined) this.code = code;
		if (requestId !== undefined) this.requestId = requestId;
	}
}

/** Base configurable por entorno (`VITE_API_URL`, único prefijo que expone
 *  Vite por `import.meta.env`); fallback al backend local. */
export const BASE_URL: string = import.meta.env.VITE_API_URL ?? 'http://127.0.0.1:8081';

export interface RequestOptions extends RequestInit {
	/** Params serializados con URLSearchParams (números incluidos). */
	query?: Record<string, string | number | boolean | null | undefined>;
}

function buildUrl(path: string, query?: RequestOptions['query']): string {
	const p = path.startsWith('/') ? path : `/${path}`;
	if (!query) return `${BASE_URL}${p}`;
	const params = new URLSearchParams();
	for (const [key, value] of Object.entries(query)) {
		if (value !== null && value !== undefined) params.set(key, String(value));
	}
	const qs = params.toString();
	return qs ? `${BASE_URL}${p}?${qs}` : `${BASE_URL}${p}`;
}

function headers(body: unknown): HeadersInit {
	const out: Record<string, string> = {};
	if (body !== undefined) out['Content-Type'] = 'application/json';
	const auth = session.authHeaders();
	if (auth.token) {
		out['Authorization'] = `Bearer ${auth.token}`;
	}
	return out;
}

async function toApiError(res: Response): Promise<ApiError> {
	let message = `Error del servidor (${res.status})`;
	let code: string | undefined;
	try {
		const body = (await res.json()) as
			{ error?: { message?: string; code?: string } | string } | undefined;
		const err = body?.error;
		if (typeof err === 'string') {
			message = err;
		} else if (err?.message) {
			message = err.message;
			code = err.code;
		}
	} catch {
		// Sin JSON: queda el mensaje genérico.
	}
	// Request-id para correlacionar con los logs (reglas R6): el backend lo
	// manda en header en cada respuesta, incluso en errores.
	const requestId = res.headers.get('x-request-id') ?? undefined;
	return new ApiError(message, res.status, code, requestId);
}

/** true mientras hay un redirect a /login en vuelo (evita ráfagas). */
let redirigiendoLogin = false;

/** Refresh en vuelo dentro de esta pestaña (single-flight local). */
let refreshEnVuelo: Promise<boolean> | null = null;

/**
 * Limpia la sesión y manda a /login una sola vez (solo en cliente).
 * Intenta `POST /logout` best-effort (revoca + limpia la cookie) y luego
 * logout local (que avisa a las otras pestañas con `posta-logout`).
 */
function expulsarSesion(path: string): void {
	if (!browser) return;
	if (path === '/login' || path === '/register' || path === '/auth/refresh') return;
	if (redirigiendoLogin) return;
	redirigiendoLogin = true;
	const auth = session.authHeaders();
	const h: Record<string, string> = {};
	if (auth.token) h['Authorization'] = `Bearer ${auth.token}`;
	fetch(`${BASE_URL}/logout`, { method: 'POST', headers: h, credentials: 'include' }).catch(
		() => {}
	);
	session.logout();
	void import('$app/navigation').then(({ goto }) =>
		goto('/login').finally(() => (redirigiendoLogin = false))
	);
}

function lockStore(): {
	getItem(k: string): string | null;
	setItem(k: string, v: string): void;
	removeItem(k: string): void;
} | null {
	if (!browser) return null;
	try {
		return localStorage;
	} catch {
		return null;
	}
}

/** Espera que otra pestaña suelte el lock (poll cada 200ms, hasta 5s). */
function esperarLockSuelto(
	store: { getItem(k: string): string | null },
	timeoutMs = 5000
): Promise<void> {
	const inicio = Date.now();
	return new Promise((resolve) => {
		function turno(): void {
			let raw: string | null = null;
			try {
				raw = store.getItem(REFRESH_LOCK_KEY);
			} catch {
				resolve();
				return;
			}
			const taken = raw === null ? NaN : Number(raw);
			if (raw === null || !Number.isFinite(taken) || Date.now() - taken >= REFRESH_LOCK_TTL_MS) {
				resolve();
				return;
			}
			if (Date.now() - inicio >= timeoutMs) {
				resolve();
				return;
			}
			setTimeout(turno, 200);
		}
		turno();
	});
}

// Propósito: rota el par con la cookie y guarda el access nuevo en memoria.
// Decide quién refresca con el lock entre pestañas; ante fallo devuelve
// false para que el llamador expulse. Nunca lanza.
async function rotarRefresh(): Promise<boolean> {
	if (refreshEnVuelo) return refreshEnVuelo;
	refreshEnVuelo = (async () => {
		const store = lockStore();
		if (store && !tryAcquireRefreshLock(store, Date.now())) {
			// Otra pestaña está refrescando: se la espera y se usa lo que dejó.
			await esperarLockSuelto(store);
			return session.token !== null;
		}
		try {
			let res: Response;
			try {
				res = await fetch(`${BASE_URL}/auth/refresh`, {
					method: 'POST',
					credentials: 'include'
				});
			} catch {
				return false;
			}
			if (!res.ok) return false;
			const payload = (await res.json().catch(() => null)) as {
				data?: { token?: string };
				token?: string;
			} | null;
			const token =
				(payload !== null && typeof payload === 'object' && 'data' in payload
					? (payload as { data?: { token?: string } }).data?.token
					: (payload as { token?: string } | null)?.token) ?? null;
			if (!token) return false;
			session.setAccess(token);
			return true;
		} finally {
			if (store) releaseRefreshLock(store);
			refreshEnVuelo = null;
		}
	})();
	return refreshEnVuelo;
}

/** Timeout por defecto de cada request (30s): corta fetches colgados. */
const REQUEST_TIMEOUT_MS = 30_000;

/** Espera del reintento transitorio GET (R15/R16): 300ms. */
const REINTENTO_TRANSITORIO_MS = 300;

/**
 * Decide si un fallo transitorio admite UN reintento (R15/R16): solo GET
 * idempotente, ante fallo de red (`status` 0/null) o 503. 429 va por
 * `retardoReintento429` (solo si el servidor manda `Retry-After`); el resto
 * de 4xx y los métodos no idempotentes nunca se reintentan.
 */
export function esReintentableTransitorio(metodo: string, status: number | null): boolean {
	if (metodo.toUpperCase() !== 'GET') return false;
	return status === null || status === 0 || status === 503;
}

/**
 * Retardo en ms para reintentar un 429 solo si trae `Retry-After`
 * (segundos o fecha HTTP); sin header válido devuelve null = no reintentar.
 */
export function retardoReintento429(retryAfter: string | null): number | null {
	if (retryAfter === null || retryAfter.trim() === '') return null;
	const segundos = Number(retryAfter);
	if (Number.isFinite(segundos) && segundos >= 0) return segundos * 1000;
	const fecha = Date.parse(retryAfter);
	if (!Number.isNaN(fecha)) return Math.max(0, fecha - Date.now());
	return null;
}

function esperar(ms: number): Promise<void> {
	return new Promise((resolve) => setTimeout(resolve, ms));
}

async function doFetch(path: string, init: RequestOptions, body?: unknown): Promise<Response> {
	// `query` es propio del cliente: se serializa a la URL y no se pasa a fetch.
	const { query, signal, ...fetchInit } = init;
	// Timeout propio + señal del llamador: si el llamador ya trae señal se
	// combina (cualquiera de las dos aborta); si no, rige solo el timeout.
	const timeout = AbortSignal.timeout(REQUEST_TIMEOUT_MS);
	const combined = signal ? AbortSignal.any([signal, timeout]) : timeout;
	return fetch(buildUrl(path, query), {
		...fetchInit,
		signal: combined,
		credentials: 'include',
		headers: { ...headers(body), ...fetchInit.headers },
		body: body === undefined ? undefined : JSON.stringify(body)
	});
}

async function request<T>(path: string, init: RequestOptions = {}, body?: unknown): Promise<T> {
	let res: Response;
	try {
		res = await doFetch(path, init, body);
	} catch {
		if (esReintentableTransitorio(init.method ?? 'GET', 0)) {
			await esperar(REINTENTO_TRANSITORIO_MS);
			try {
				res = await doFetch(path, init, body);
			} catch {
				throw new ApiError('No se pudo conectar con el servidor', 0);
			}
		} else {
			throw new ApiError('No se pudo conectar con el servidor', 0);
		}
	}
	// Reintento transitorio GET (R15/R16): 503 con 300ms; 429 solo con Retry-After.
	if (esReintentableTransitorio(init.method ?? 'GET', res.status) && res.status === 503) {
		await esperar(REINTENTO_TRANSITORIO_MS);
		try {
			res = await doFetch(path, init, body);
		} catch {
			throw new ApiError('No se pudo conectar con el servidor', 0);
		}
	} else if ((init.method ?? 'GET').toUpperCase() === 'GET' && res.status === 429) {
		const retardo = retardoReintento429(res.headers.get('Retry-After'));
		if (retardo !== null) {
			await esperar(retardo);
			try {
				res = await doFetch(path, init, body);
			} catch {
				throw new ApiError('No se pudo conectar con el servidor', 0);
			}
		}
	}
	if (res.status === 401 && shouldAttemptRefresh(path, false)) {
		const ok = await rotarRefresh();
		if (ok) {
			try {
				res = await doFetch(path, init, body);
			} catch {
				throw new ApiError('No se pudo conectar con el servidor', 0);
			}
			if (!res.ok) {
				const err = await toApiError(res);
				if (err.status === 401) expulsarSesion(path);
				throw err;
			}
		} else {
			const err = await toApiError(res);
			expulsarSesion(path);
			throw err;
		}
	} else if (!res.ok) {
		const err = await toApiError(res);
		if (err.status === 401) expulsarSesion(path);
		throw err;
	}
	// 204 No Content (p. ej. DELETE) no tiene cuerpo que parsear.
	if (res.status === 204) return undefined as T;
	const payload = (await res.json()) as { data?: T } | T;
	if (payload !== null && typeof payload === 'object' && 'data' in payload) {
		return (payload as { data: T }).data;
	}
	return payload as T;
}

/** Cliente HTTP de Posta: get/post/patch/del con `{data}` ya desenvuelto. */
export const http = {
	get: <T>(path: string, opts?: RequestOptions): Promise<T> =>
		request<T>(path, { ...opts, method: 'GET' }),
	post: <T>(path: string, body?: unknown, opts?: RequestOptions): Promise<T> =>
		request<T>(path, { ...opts, method: 'POST' }, body),
	patch: <T>(path: string, body?: unknown, opts?: RequestOptions): Promise<T> =>
		request<T>(path, { ...opts, method: 'PATCH' }, body),
	del: <T>(path: string, opts?: RequestOptions): Promise<T> =>
		request<T>(path, { ...opts, method: 'DELETE' }),
	put: <T>(path: string, body?: unknown, opts?: RequestOptions): Promise<T> =>
		request<T>(path, { ...opts, method: 'PUT' }, body),
	/** POST binario (p. ej. WAV `audio/wav`): misma base, auth, cookie y 401 que el resto. */
	postRaw: async <T>(path: string, body: BodyInit, contentType: string): Promise<T> => {
		const auth = session.authHeaders();
		const h: Record<string, string> = { 'Content-Type': contentType };
		if (auth.token) h['Authorization'] = `Bearer ${auth.token}`;
		let res: Response;
		try {
			res = await fetch(buildUrl(path), {
				method: 'POST',
				headers: h,
				body,
				credentials: 'include'
			});
		} catch {
			throw new ApiError('No se pudo conectar con el servidor', 0);
		}
		if (res.status === 401 && shouldAttemptRefresh(path, false)) {
			const ok = await rotarRefresh();
			if (ok) {
				const auth2 = session.authHeaders();
				const h2: Record<string, string> = { 'Content-Type': contentType };
				if (auth2.token) h2['Authorization'] = `Bearer ${auth2.token}`;
				try {
					res = await fetch(buildUrl(path), {
						method: 'POST',
						headers: h2,
						body,
						credentials: 'include'
					});
				} catch {
					throw new ApiError('No se pudo conectar con el servidor', 0);
				}
			}
			if (!res.ok) {
				const err = await toApiError(res);
				if (err.status === 401) expulsarSesion(path);
				throw err;
			}
			return (await res.json()) as T;
		}
		if (!res.ok) {
			const err = await toApiError(res);
			if (err.status === 401) expulsarSesion(path);
			throw err;
		}
		return (await res.json()) as T;
	},
	/**
	 * Refresh silencioso del arranque (solo si "recuérdame"): rota con la
	 * cookie y guarda el access en memoria. Nunca lanza (false = pedir login).
	 */
	intentarRefreshSilencioso: async (): Promise<boolean> => {
		if (!browser || session.token !== null) return session.token !== null;
		try {
			return await rotarRefresh();
		} catch {
			return false;
		}
	}
};
