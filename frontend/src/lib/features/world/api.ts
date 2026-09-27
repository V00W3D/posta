// TYPE: Functional
// ROLE: API de la feature world — ciudad, feed global y terreno propio.
// RESPONSIBILITY: Solo mapear endpoint → función tipada. Base URL, auth,
//                  errores y unwrap de `{data}` viven en lib/core/http.ts.
// MAIN OPERATION: worldApi (plots, feed, renombrarTerreno, atributos, mapa).

import { http } from '$lib/core/http';
import type { Posta } from '$lib/domain/posta';
import type { AtributoEdit } from '$lib/features/world/atributos';

/** Una parcela de la ciudad pública (GET /world/plots). */
export interface Parcela {
	username: string;
	terreno_nombre: string;
	plot: { x: number; y: number };
	n_postas: number;
	atributos?: Array<{ clave: string; valor: string }>;
}

/** Un atributo del perfil (GET/PUT /cuenta/atributos). */
export interface Atributo {
	clave: string;
	valor: string;
	visible: boolean;
}
export const worldApi = {
	/** Ciudad pública: terrenos con dueño y conteo de postas. */
	plots: (): Promise<Parcela[]> => http.get<Parcela[]>('/world/plots'),

	/** Feed global paginado (limit 1–50, offset ≥ 0). Sin total en body:
	 *  hay más mientras el lote venga lleno. */
	feed: (limit = 20, offset = 0): Promise<Posta[]> =>
		http.get<Posta[]>('/feed', { query: { limit, offset } }),

	/** Renombra el terreno propio (3–30 caracteres, requiere sesión). */
	renombrarTerreno: (terreno_nombre: string): Promise<{ terreno_nombre: string }> =>
		http.patch<{ terreno_nombre: string }>('/cuenta/terreno', { terreno_nombre }),

	/** Mis datos (todos, incluidos privados; requiere sesión). */
	misAtributos: (): Promise<Atributo[]> => http.get<Atributo[]>('/cuenta/atributos'),

	/** Reemplaza mis datos con el set completo (máx 20, 1–30 c/u). */
	guardarAtributos: (atributos: AtributoEdit[]): Promise<Atributo[]> =>
		http.put<Atributo[]>('/cuenta/atributos', { atributos }),

	/** Datos visibles de un terreno (para el seleccionado del mapa). */
	atributosDe: (username: string): Promise<Atributo[]> =>
		http.get<Atributo[]>(`/usuarios/${encodeURIComponent(username)}/atributos`),

	/** Claves del mapa con conteo de terrenos. */
	clavesMapa: (): Promise<Array<{ clave: string; terrenos: number }>> =>
		http.get<Array<{ clave: string; terrenos: number }>>('/mapa/claves'),

	/** Valores de una clave con conteo (chips del filtro). */
	valoresMapa: (clave: string): Promise<Array<{ valor: string; terrenos: number }>> =>
		http.get<Array<{ valor: string; terrenos: number }>>('/mapa/valores', { query: { clave } })
};
