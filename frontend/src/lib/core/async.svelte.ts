/**
 * @module async
 * @description Abstracciones async padre — el `try/catch/finally` con
 *              loading+error se escribe UNA vez acá, no en cada consumidor.
 *              `createResource` para datos que se cargan (con dedupe de
 *              requests concurrentes y load-once); `createAction` para
 *              acciones con pending propio, toasts y callback.
 *
 * @example
 * ```ts
 * const cartelera = createResource(postasApi.listar);
 * await cartelera.load(); // cartelera.data / .loading / .error
 * const publicar = createAction(crearPosta, { ok: '¡Publicado!', onDone: cerrar });
 * ```
 */

import { toast } from '$lib/stores/toast.svelte';
import { esApiError } from '$lib/core/http';

/** Error normalizado de un recurso: mensaje visible más estado y código. */
export type ResourceError = {
	message: string;
	status: number;
	code?: string;
};

/** Recurso async con getters reactivos y carga load-once con dedupe. */
export type Resource<T> = {
	/** Últimos datos cargados (`null` si todavía no). */
	getData: () => T | null;
	/** `true` mientras hay un fetch en vuelo. */
	getLoading: () => boolean;
	/** Error de la última carga, o `null`. */
	getError: () => ResourceError | null;
	/** Carga una vez (salta si ya hay datos); concurrentes comparten el vuelo. */
	load: () => Promise<T | null>;
	/** Fuerza refetch aunque haya datos (cancela el vuelo anterior). */
	reload: () => Promise<T | null>;
	/** Invalida sin refetchear: la próxima carga sale de la red. */
	invalidate: () => void;
};

/**
 * Recurso async con load-once y dedupe: si ya hay datos no refetchea, y si
 * hay un request en vuelo los llamados concurrentes comparten su promesa
 * en vez de disparar N requests (el bug de `/categorias` × N+2).
 */
/** Símbolo exportado `createResource`. */
export const createResource = <T,>(fetcher: () => Promise<T>): Resource<T> => {
	let data = $state<T | null>(null);
	let loading = $state(false);
	let error = $state<ResourceError | null>(null);
	let inflight: Promise<T> | null = null;
	// Generación vigente: cada reload la incrementa; los resultados de
	// generaciones viejas se descartan para que un refetch anterior lento
	// no pise datos más nuevos.
	let generacion = 0;

	const fetchShared = async (miGeneracion: number): Promise<T | null> => {
		if (inflight) return inflight;
		loading = true;
		error = null;
		inflight = fetcher();
		try {
			const value = await inflight;
			if (miGeneracion !== generacion) return data;
			data = value;
			return data;
		} catch (e) {
			if (miGeneracion !== generacion) return data;
			if (esApiError(e)) error = { message: e.message, status: e.status, code: e.code };
			else error = { message: e instanceof Error ? e.message : 'Error inesperado', status: 0 };
			return null;
		} finally {
			if (miGeneracion === generacion) {
				loading = false;
				inflight = null;
			}
		}
	}

	return {
		getData: (): T | null => data,
		getLoading: (): boolean => loading,
		getError: (): ResourceError | null => error,
		load: () => (data !== null ? Promise.resolve(data) : fetchShared(generacion)),
		reload: () => {
			data = null;
			generacion++;
			inflight = null;
			return fetchShared(generacion);
		},
		/** Invalida sin refetchear: la próxima carga sale de la red. */
		invalidate: () => {
			data = null;
			generacion++;
			inflight = null;
		}
	};
}

/** Opciones de una acción: toast de éxito, fallback de error y callback. */
export type ActionOptions<T> = {
	/** Mensaje de toast success (opcional). */
	ok?: string;
	/** Fallback si el error no es Error. */
	fallback?: string;
	/** Callback con el valor de retorno (opcional). */
	onDone?: (value: T) => void;
};

/** Acción async con pending propio, toast de error y anti-reentradas. */
export type Action<TArgs extends unknown[], T> = {
	/** `true` mientras corre (propio por acción, no compartido). */
	getPending: () => boolean;
	/** Ejecuta (ignora reentradas), toastea y llama onDone. */
	run: (...args: TArgs) => Promise<T | null>;
};

/**
 * Acción async con pending propio: dos acciones distintas nunca comparten
 * spinner (el bug de `actuando` en la tarjeta). Reentradas se ignoran.
 */
export const createAction = <TArgs extends unknown[], T>(
	fn: (...args: TArgs) => Promise<T>,
	opts: ActionOptions<T> = {}
): Action<TArgs, T> => {
	let pending = $state(false);

	const run = async (...args: TArgs): Promise<T | null> => {
		if (pending) return null;
		pending = true;
		try {
			const value = await fn(...args);
			if (opts.ok) toast.show('success', opts.ok);
			opts.onDone?.(value);
			return value;
		} catch (e) {
			toast.show('error', e instanceof Error ? e.message : (opts.fallback ?? 'Error inesperado'));
			return null;
		} finally {
			pending = false;
		}
	}

	return {
		getPending: (): boolean => pending,
		run
	};
}
