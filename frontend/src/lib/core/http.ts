/**
 * @module http
 * @description Cliente HTTP único de Posta — base URL, auth, query strings,
 *              unwrap de `{data}` y errores tipados. Toda feature habla con
 *              la API a través de este objeto; nada hace `fetch` directo.
 *
 *              La base sale de `VITE_API_URL` (`.env`) con fallback local,
 *              así `vite dev --host` funciona desde cualquier dispositivo
 *              de la red. El auth sale de `session` con `Bearer`
 *              (fallback `X-Dev-User` solo en `vite dev`).
 *
 *              Decisión 401: ante un 401 de cualquier endpoint salvo /login
 *              y /register, la sesión se limpia (logout silencioso, sin
 *              llamar al backend para no enroscarse) y se redirige a /login
 *              una sola vez (guard contra ráfagas). Así un token vencido o
 *              revocado no deja la app en estado fantasma. La forma de
 *              ApiError no cambia: el error igual se lanza para que cada
 *              feature muestre su banner.
 *
 * @example
 * ```ts
 * import { http } from '$lib/core/http';
 * const postas = await http.get<Posta[]>('/postas');
 * ```
 */

import { browser } from '$app/environment';
import { session } from '$lib/stores/session.svelte';

/** Error HTTP tipado: mensaje + status (0 = red) + código del backend. */
export class ApiError extends Error {
	status: number;
	code?: string;

	constructor(message: string, status: number, code?: string) {
		super(message);
		this.name = 'ApiError';
		this.status = status;
		if (code !== undefined) this.code = code;
	}
}

/** Base configurable por entorno (`VITE_API_URL`, único prefijo que expone
 *  Vite por `import.meta.env`); fallback al backend local. */
export const BASE_URL: string =
	import.meta.env.VITE_API_URL ?? 'http://127.0.0.1:8080';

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
	} else if (auth.devUserId) {
		out['X-Dev-User'] = auth.devUserId;
	}
	return out;
}

async function toApiError(res: Response): Promise<ApiError> {
	let message = `Error del servidor (${res.status})`;
	let code: string | undefined;
	try {
		const body = (await res.json()) as
			| { error?: { message?: string; code?: string } | string }
			| undefined;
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
	return new ApiError(message, res.status, code);
}

/** true mientras hay un redirect a /login en vuelo (evita ráfagas). */
let redirigiendoLogin = false;

/** Limpia la sesión y manda a /login una sola vez (solo en cliente).
 *  Auditoría mínima vigente: ante 401 intenta POST /logout best-effort
 *  (sin bloquear ni enroscarse: .catch vacío) y luego logout local. */
function expulsarSesion(path: string): void {
	if (!browser) return;
	if (path === '/login' || path === '/register') return;
	if (redirigiendoLogin) return;
	redirigiendoLogin = true;
	const auth = session.authHeaders();
	if (auth.token) {
		fetch(`${BASE_URL}/logout`, {
			method: 'POST',
			headers: { Authorization: `Bearer ${auth.token}` }
		}).catch(() => {});
	}
	session.logout();
	void import('$app/navigation').then(({ goto }) =>
		goto('/login').finally(() => (redirigiendoLogin = false))
	);
}

/** Timeout por defecto de cada request (30s): corta fetches colgados. */
const REQUEST_TIMEOUT_MS = 30_000;

async function request<T>(path: string, init: RequestOptions = {}, body?: unknown): Promise<T> {
	let res: Response;
	// `query` es propio del cliente: se serializa a la URL y no se pasa a fetch.
	const { query, signal, ...fetchInit } = init;
	// Timeout propio + señal del llamador: si el llamador ya trae señal se
	// combina (cualquiera de las dos aborta); si no, rige solo el timeout.
	const timeout = AbortSignal.timeout(REQUEST_TIMEOUT_MS);
	const combined = signal ? AbortSignal.any([signal, timeout]) : timeout;
	try {
		res = await fetch(buildUrl(path, query), {
			...fetchInit,
			signal: combined,
			headers: { ...headers(body), ...fetchInit.headers },
			body: body === undefined ? undefined : JSON.stringify(body)
		});
	} catch {
		throw new ApiError('No se pudo conectar con el servidor', 0);
	}
	if (!res.ok) {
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
	/** POST binario (p. ej. WAV `audio/wav`): misma base, auth y 401 que el resto. */
	postRaw: async <T>(path: string, body: BodyInit, contentType: string): Promise<T> => {
		const auth = session.authHeaders();
		const h: Record<string, string> = { 'Content-Type': contentType };
		if (auth.token) h['Authorization'] = `Bearer ${auth.token}`;
		else if (auth.devUserId) h['X-Dev-User'] = auth.devUserId;
		let res: Response;
		try {
			res = await fetch(buildUrl(path), { method: 'POST', headers: h, body });
		} catch {
			throw new ApiError('No se pudo conectar con el servidor', 0);
		}
		if (!res.ok) {
			const err = await toApiError(res);
			if (err.status === 401) expulsarSesion(path);
			throw err;
		}
		return (await res.json()) as T;
	}
};
