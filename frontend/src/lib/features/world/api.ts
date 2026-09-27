// TYPE: Functional
// ROLE: API de la feature world — ciudad, feed global y terreno propio.
// RESPONSIBILITY: Solo mapear endpoint → función tipada. Base URL, auth,
//                  errores y unwrap de `{data}` viven en lib/core/http.ts.
// MAIN OPERATION: worldApi (plots, feed, renombrarTerreno).

import { http } from '$lib/core/http';
import type { Posta } from '$lib/domain/posta';

/** Una parcela de la ciudad pública (GET /world/plots). */
export interface Parcela {
	username: string;
	terreno_nombre: string;
	plot: { x: number; y: number };
	n_postas: number;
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
		http.patch<{ terreno_nombre: string }>('/cuenta/terreno', { terreno_nombre })
};
