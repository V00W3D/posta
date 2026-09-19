// TYPE: Functional
// ROLE: API de la feature carteles — objetos delgados sobre core/http.
// RESPONSIBILITY: Solo mapear endpoint → función tipada. Base URL, auth,
//                  errores y unwrap de `{data}` viven en lib/core/http.ts.
//                  Los tipos viven en lib/domain/cartel.ts.
// MAIN OPERATION: cartelesApi, categoriasApi, zonaApi.

import { http } from '$lib/core/http';
import type { Cartel, CartelInput, Categoria, VerificarZonaResult } from '$lib/domain/cartel';

/** CRUD de postas sobre core/http (la entidad es posta; `cartelesApi`
 *  conserva el nombre histórico del módulo en el frontend). */
export const cartelesApi = {
	/** Lista la cartelera activa. */
	listar: (): Promise<Cartel[]> => http.get<Cartel[]>('/postas'),

	/** Crea un cartel (requiere X-Dev-User en dev, lo pone http). */
	crear: (input: CartelInput): Promise<Cartel> => http.post<Cartel>('/postas', input),

	/** Resuelve un cartel — idempotente en el backend. */
	resolver: (id: string): Promise<Cartel> =>
		http.patch<Cartel>(`/postas/${id}/resolver`),

	/** Baja blanda — 204 sin cuerpo. */
	borrar: (id: string): Promise<void> => http.del<void>(`/postas/${id}`)
};

/** Catálogo de categorías (fuente de verdad del backend). */
export const categoriasApi = {
	listar: (): Promise<Categoria[]> => http.get<Categoria[]>('/categorias')
};

/**
 * Verifica si un punto (lat, lng) cae dentro de una zona publicada.
 *
 * @param lat - Latitud del punto (-90 a 90).
 * @param lng - Longitud del punto (-180 a 180).
 * @param signal - AbortSignal opcional (cancela verificaciones viejas).
 * @returns Resultado con `{ dentro, zona }`.
 *
 * @example
 * ```ts
 * const r = await zonaApi.verificar(-26.8308, -65.2053);
 * if (r.dentro) console.log(`Dentro de: ${r.zona}`);
 * ```
 */
export const zonaApi = {
	verificar: (lat: number, lng: number, signal?: AbortSignal): Promise<VerificarZonaResult> =>
		http.get<VerificarZonaResult>('/zona/verificar', { query: { lat, lng }, signal })
};
