/**
 * @module http
 * @description Cliente HTTP único de Posta — base URL, query strings,
 *              unwrap de `{data}` y errores tipados. Toda feature habla con
 *              la API a través de este objeto; nada hace `fetch` directo.
 *
 *              La base sale de `VITE_API_URL` (`.env`); vacía en dev se deriva
 *              del host de la página (mismo sitio que la app) para que la
 *              cookie de sesión no se pierda por ser de tercer sitio, así
 *              `vite dev --host` funciona desde cualquier dispositivo
 *              de la red. La sesión viaja solo en la cookie `posta_sid`
 *              HttpOnly: siempre `credentials: 'include'` y jamás
 *              `Authorization: Bearer` ni token en memoria. Sin refresh ni
 *              reintento de 401: ante 401 en acción protegida se limpia y se
 *              va a `/ingresar?redirect=` una sola vez (el 401 de `/me`
 *              al arrancar NO redirige: es visitante).
 *
 * @example
 * ```ts
 * import { http } from '$lib/nucleo/http';
 * const postas = await http.get<Posta[]>('/postas');
 * ```
 */

import { browser } from '$app/environment';
import { caida } from '$lib/voz/messages';
// NOTA: sin import estático de stores (ciclo http→stores→async→http);
// la sesión se pide por import dinámico solo al expulsar (401).

/** Error HTTP tipado: mensaje + status (0 = red) + código, campo, sugerencia y request-id del backend. */
const MARCA_API = 'esApiError';
export type ApiError = Error & {
	status: number;
	code?: string;
	field?: string;
	sugerencia?: string;
	requestId?: string;
	[MARCA_API]: true;
};
/**
 * Construye un ApiError tipado con estado, código, campo, sugerencia y request-id.
 * @param message - Mensaje visible del error.
 * @param status - Estado HTTP (0 = fallo de red).
 * @param code - Código de negocio del backend, si lo mandó.
 * @param requestId - Id de correlación con los logs, si lo mandó.
 * @param field - Campo del form al que apunta el error, si aplica.
 * @param sugerencia - Sugerencia clicable del 409, si la trae.
 * @returns Error con la marca de ApiError.
 */
/** Símbolo exportado `apiError`. */
export const apiError = (
	message: string,
	status: number,
	code?: string,
	requestId?: string,
	field?: string,
	sugerencia?: string
): ApiError =>
	Object.assign(new Error(message), {
		name: 'ApiError',
		status,
		...(code !== undefined ? { code } : {}),
		...(requestId !== undefined ? { requestId } : {}),
		...(field !== undefined ? { field } : {}),
		...(sugerencia !== undefined ? { sugerencia } : {}),
		[MARCA_API]: true as const
	});
/**
 * Type guard de ApiError por marca interna (no por mensaje).
 * @param e - Valor desconocido a comprobar.
 * @returns `true` si es un ApiError construido por este módulo.
 */
/** Símbolo exportado `esApiError`. */
export const esApiError = (e: unknown): e is ApiError =>
	e instanceof Error && (e as unknown as Record<string, unknown>)[MARCA_API] === true;

/** Base configurable por entorno (`VITE_API_URL`, único prefijo que expone
 *  Vite por `import.meta.env`); sin valor explícito se arma con el host de la
 *  página para que la app y el API queden en EL MISMO SITIO.
 *  Por qué: la sesión viaja en la cookie `posta_sid` HttpOnly SameSite=Lax;
 *  `localhost:1420` → `127.0.0.1:8081` es un pedido entre sitios distintos, el
 *  navegador tira la cookie como de tercer sitio y `/me` responde 401 aunque
 *  el login haya contestado 201 (el form de login lo mostraba como "usuario o
 *  contraseña incorrectos"). Mismo host + distinto puerto sí es mismo sitio. */
const PUERTO_API = '8081';
/**
 * Origen del API derivado de la página (vacío en SSR o fuera de http(s)).
 * En desarrollo el API vive en otro puerto del mismo host; en producción el
 * backend sirve la web y el API juntos, así que la ruta es relativa. Meterse
 * `:8081` en producción apunta a un puerto que nadie escucha.
 */
const baseDelSitio = (): string => {
	if (typeof location === 'undefined' || !/^https?:$/.test(location.protocol)) return '';
	const desarrollo =
		location.port === '1420' ||
		location.hostname === 'localhost' ||
		location.hostname === '127.0.0.1' ||
		/^192\.168\.|^100\./.test(location.hostname);
	return desarrollo ? `${location.protocol}//${location.hostname}:${PUERTO_API}` : '';
};
/** Valor explícito de entorno (build/prod): manda sobre el derivado. */
const baseExplicita = ((import.meta.env.VITE_API_URL as string | undefined) ?? '').trim();
// Vacío = mismo origen: es el caso de producción, donde el backend sirve la web.
export const BASE_URL: string = baseExplicita || baseDelSitio();

/** Opciones de request: init de fetch más query serializada y control del 401. */
export type RequestOptions = RequestInit & {
	/** Params serializados con URLSearchParams (números incluidos). */
	query?: Record<string, string | number | boolean | null | undefined>;
	/** En true, un 401 no expulsa a /ingresar (el llamador lo maneja: p. ej. chat en detalle público). */
	sinExpulsar?: boolean;
};

/** Rutas que nunca expulsan a /ingresar ante 401 (login, registro y /auth/me del arranque). */
const esRutaPublica = (path: string): boolean => {
	return path === '/ingresar' || path === '/crear-cuenta' || path === '/me' || path === '/recuperar' || path.startsWith('/recuperar/');
};

const buildUrl = (path: string, query?: RequestOptions['query']): string => {
	const p = path.startsWith('/') ? path : `/${path}`;
	if (!query) return `${BASE_URL}${p}`;
	const params = new URLSearchParams();
	for (const [key, value] of Object.entries(query)) {
		if (value !== null && value !== undefined) params.set(key, String(value));
	}
	const qs = params.toString();
	return qs ? `${BASE_URL}${p}?${qs}` : `${BASE_URL}${p}`;
}

const headers = (body: unknown): HeadersInit => {
	const out: Record<string, string> = {};
	if (body !== undefined) out['Content-Type'] = 'application/json';
	return out;
}

const toApiError = async (res: Response): Promise<ApiError> => {
	let message = `Error del servidor (${res.status})`;
	let code: string | undefined;
	let field: string | undefined;
	let sugerencia: string | undefined;
	try {
		const body = (await res.json()) as
			| {
					error?: { message?: string; code?: string; field?: string; sugerencia?: string } | string;
					field?: string;
					code?: string;
					message?: string;
					sugerencia?: string;
			  }
			| undefined;
		const err = body?.error;
		if (typeof err === 'string') {
			message = err;
		} else if (err?.message) {
			message = err.message;
			code = err.code;
			field = err.field;
			// Propósito: el 409 de registro y grupos trae `sugerencia` libre
			// en el envelope (cause del backend); viaja en el error para
			// ofrecerla clicable sin otro pedido. Efecto: ApiError.sugerencia.
			if (typeof err.sugerencia === 'string') sugerencia = err.sugerencia;
		} else if (body && typeof body === 'object' && 'message' in body && typeof body.message === 'string') {
			message = body.message;
			if (typeof body.code === 'string') code = body.code;
			if (typeof body.field === 'string') field = body.field;
			if (typeof body.sugerencia === 'string') sugerencia = body.sugerencia;
		}
	} catch {
		// Sin JSON: queda el mensaje genérico.
	}
	// Request-id para correlacionar con los logs (reglas R6): el backend lo
	// manda en header en cada respuesta, incluso en errores.
	const requestId = res.headers.get('x-request-id') ?? undefined;
	return apiError(message, res.status, code, requestId, field, sugerencia);
}

/** true mientras hay un redirect a /ingresar en vuelo (evita ráfagas). */
let redirigiendoLogin = false;

/**
 * Limpia la sesión y manda a /ingresar una sola vez (solo en cliente).
 * Intenta `POST /logout` best-effort (revoca y limpia la cookie) y luego
 * logout local (que avisa a las otras pestañas por BroadcastChannel).
 * Conserva el destino solo si es interno (empieza con / sin //).
 */
const expulsarSesion = (path: string): void => {
	if (!browser) return;
	if (esRutaPublica(path)) return;
	if (redirigiendoLogin) return;
	redirigiendoLogin = true;
	fetch(`${BASE_URL}/sesiones/actual`, { method: 'DELETE', credentials: 'include' }).catch(() => {});
	void import('$lib/stores.svelte').then((m) => m.session.logout());
	let destino = '/ingresar';
	try {
		const actual = window.location.pathname + window.location.search;
		if (actual.startsWith('/') && !actual.startsWith('//') && actual !== '/ingresar') {
			destino = `/ingresar?redirect=${encodeURIComponent(actual)}`;
		}
	} catch {
		// Sin location no hay destino que conservar.
	}
	void import('$app/navigation').then(({ goto }) =>
		goto(destino).finally(() => (redirigiendoLogin = false))
	);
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
/** Símbolo exportado `esReintentableTransitorio`. */
export const esReintentableTransitorio = (metodo: string, status: number | null): boolean => {
	if (metodo.toUpperCase() !== 'GET') return false;
	return status === null || status === 0 || status === 503;
}

/**
 * Retardo en ms para reintentar un 429 solo si trae `Retry-After`
 * (segundos o fecha HTTP); sin header válido devuelve null = no reintentar.
 */
export const retardoReintento429 = (retryAfter: string | null): number | null => {
	if (retryAfter === null || retryAfter.trim() === '') return null;
	const segundos = Number(retryAfter);
	if (Number.isFinite(segundos) && segundos >= 0) return segundos * 1000;
	const fecha = Date.parse(retryAfter);
	if (!Number.isNaN(fecha)) return Math.max(0, fecha - Date.now());
	return null;
}

const esperar = (ms: number): Promise<void> => {
	return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Genera el id de traza del pedido (el backend lo propaga a sus logs). */
const newRequestId = (): string => {
	// El backend exige uuid v4 para Idempotency-Key. `crypto.randomUUID` no
	// existe fuera de contexto seguro (http:// con IP de red: así se prueba
	// desde el teléfono), así que se arma con getRandomValues, que sí existe.
	try {
		if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
	} catch {
		/* sigue con el armado manual */
	}
	const b = new Uint8Array(16);
	crypto.getRandomValues(b);
	b[6] = (b[6]! & 0x0f) | 0x40;
	b[8] = (b[8]! & 0x3f) | 0x80;
	const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
	return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

const doFetch = async (
	path: string,
	init: RequestOptions,
	body?: unknown,
	requestId: string = newRequestId()
): Promise<Response> => {
	// `query` es propio del cliente: se serializa a la URL y no se pasa a fetch.
	const { query, signal, ...fetchInit } = init;
	// Timeout propio + señal del llamador: si el llamador ya trae señal se
	// combina (cualquiera de las dos aborta); si no, rige solo el timeout.
	const timeout = AbortSignal.timeout(REQUEST_TIMEOUT_MS);
	const combined = signal ? AbortSignal.any([signal, timeout]) : timeout;
	// Unsafe methods carry Idempotency-Key (backend default-on): retries
	// of the same logical request share it; explicit call-site keys win.
	const unsafeMethod = (fetchInit.method ?? 'GET').toUpperCase() !== 'GET' && (fetchInit.method ?? 'GET').toUpperCase() !== 'HEAD';
	return fetch(buildUrl(path, query), {
		...fetchInit,
		signal: combined,
		credentials: 'include',
		headers: {
			...headers(body),
			'X-Request-Id': requestId,
			...(unsafeMethod ? { 'Idempotency-Key': requestId } : {}),
			...fetchInit.headers
		},
		body: body === undefined ? undefined : JSON.stringify(body)
	});
}

const request = async <T>(path: string, init: RequestOptions = {}, body?: unknown): Promise<T> => {
	// Un solo id para el pedido lógico: los reintentos comparten la traza.
	const requestId = newRequestId();
	let res: Response;
	try {
		res = await doFetch(path, init, body, requestId);
	} catch {
		if (esReintentableTransitorio(init.method ?? 'GET', 0)) {
			await esperar(REINTENTO_TRANSITORIO_MS);
			try {
				res = await doFetch(path, init, body, requestId);
			} catch {
				throw apiError(caida('conectar con el servidor'), 0);
			}
		} else {
			throw apiError(caida('conectar con el servidor'), 0);
		}
	}
	// Reintento transitorio GET (R15/R16): 503 con 300ms; 429 solo con Retry-After.
	if (esReintentableTransitorio(init.method ?? 'GET', res.status) && res.status === 503) {
		await esperar(REINTENTO_TRANSITORIO_MS);
		try {
			res = await doFetch(path, init, body, requestId);
		} catch {
			throw apiError(caida('conectar con el servidor'), 0);
		}
	} else if ((init.method ?? 'GET').toUpperCase() === 'GET' && res.status === 429) {
		const retardo = retardoReintento429(res.headers.get('Retry-After'));
		if (retardo !== null) {
			await esperar(retardo);
			try {
				res = await doFetch(path, init, body, requestId);
			} catch {
				throw apiError(caida('conectar con el servidor'), 0);
			}
		}
	}
	if (!res.ok) {
		const err = await toApiError(res);
		if (err.status === 401 && !init.sinExpulsar) expulsarSesion(path);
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
	del: <T>(path: string, body?: unknown, opts?: RequestOptions): Promise<T> =>
		request<T>(path, { ...opts, method: 'DELETE' }, body),
	put: <T>(path: string, body?: unknown, opts?: RequestOptions): Promise<T> =>
		request<T>(path, { ...opts, method: 'PUT' }, body),
	/** POST binario (p. ej. WAV `audio/wav`): misma base, cookie y 401 que el resto. */
	postRaw: async <T>(path: string, body: BodyInit, contentType: string): Promise<T> => {
		let res: Response;
		try {
			res = await fetch(buildUrl(path), {
				method: 'POST',
				headers: { 'Content-Type': contentType },
				body,
				credentials: 'include'
			});
		} catch {
			throw apiError(caida('conectar con el servidor'), 0);
		}
		if (!res.ok) {
			const err = await toApiError(res);
			if (err.status === 401) expulsarSesion(path);
			throw err;
		}
		return (await res.json()) as T;
	},
	/** GET binario (p. ej. PDF `application/pdf`): misma base, cookie y 401 que el resto. */
	getBlob: async (path: string): Promise<Blob> => {
		let res: Response;
		try {
			res = await fetch(buildUrl(path), { method: 'GET', credentials: 'include' });
		} catch {
			throw apiError(caida('conectar con el servidor'), 0);
		}
		if (!res.ok) {
			const err = await toApiError(res);
			if (err.status === 401) expulsarSesion(path);
			throw err;
		}
		return await res.blob();
	}
};
